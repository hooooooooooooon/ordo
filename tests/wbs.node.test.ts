import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore, Conflict } from '../app/server/store.ts';
import type { Snapshot } from '../app/core/model.ts';
import { groupWbsActivities, summarizeWbs } from '../app/core/wbs.ts';

test('WBS persistence, independent discipline, cycle and project isolation, summary and duplication', () => {
  const store = openStore(':memory:');
  try {
    let p = store.command({ op: 'create', name: 'WBS', demo: true }) as Snapshot;
    const other = store.command({ op: 'create', name: 'Other', demo: true }) as Snapshot;
    const change = (op: string, patch: unknown) =>
      store.command({ op, patch, project: p.project.id, revision: p.project.revision }) as Snapshot;
    assert.equal(p.activityControls.length, p.activities.length);
    p = change('wbs_save', {
      id: 'root',
      parent_id: null,
      code: '01',
      name: 'Design',
      sort_order: 0,
    });
    p = change('wbs_save', {
      id: 'child',
      parent_id: 'root',
      code: '01.01',
      name: 'Package',
      sort_order: 0,
    });
    const activity = p.activities[1]!;
    p = change('activity_control_save', {
      activity_id: activity.id,
      wbs_id: 'child',
      activity_code: 'A100',
    });
    assert.equal(p.activities[1]!.group_name, activity.group_name);
    const summary = summarizeWbs(p.wbs, p.activityControls, p.activities);
    assert.deepEqual(
      summary.map((r) => [r.node.id, r.depth, r.activityCount, r.start, r.end]),
      [
        ['root', 0, 1, activity.start_day, activity.end_day],
        ['child', 1, 1, activity.start_day, activity.end_day],
      ],
    );
    const revision = p.project.revision;
    assert.throws(() =>
      change('wbs_save', {
        id: 'root',
        parent_id: 'child',
        code: '01',
        name: 'Cycle',
        sort_order: 0,
      }),
    );
    assert.throws(() =>
      change('wbs_save', { parent_id: null, code: '01', name: 'Duplicate', sort_order: 0 }),
    );
    assert.throws(() => change('wbs_save', { id: 'child', deleted: true }));
    assert.throws(() =>
      store.command({
        op: 'activity_control_save',
        project: other.project.id,
        revision: other.project.revision,
        patch: { activity_id: other.activities[0]!.id, wbs_id: 'child', activity_code: 'X' },
      }),
    );
    assert.equal(store.snapshot(p.project.id).project.revision, revision);
    const copy = store.command({
      op: 'duplicate',
      project: p.project.id,
      name: 'Copy',
    }) as Snapshot;
    const copiedChild = copy.wbs.find((n) => n.code === '01.01')!;
    assert.notEqual(copiedChild.id, 'child');
    assert.equal(copy.wbs.find((n) => n.id === copiedChild.parent_id)?.code, '01');
    assert.equal(
      copy.activityControls.find((c) => c.activity_code === 'A100')?.wbs_id,
      copiedChild.id,
    );
    store.command({ op: 'delete', project: copy.project.id, revision: copy.project.revision });
    assert.equal(store.snapshot(p.project.id).wbs.length, 2);
  } finally {
    store.db.close();
  }
});

test('create Activity with WBS in one transaction, undo and restore classification', () => {
  const store = openStore(':memory:');
  try {
    let p = store.command({ op: 'create', name: 'Atomic WBS', demo: true }) as Snapshot;
    const command = (op: string, values: object) =>
      store.command({
        op,
        project: p.project.id,
        revision: p.project.revision,
        ...values,
      }) as Snapshot;
    p = command('wbs_save', {
      patch: { id: 'target', parent_id: null, code: '01', name: 'Target', sort_order: 0 },
    });
    const draft = {
      id: 'new-activity',
      group_name: '기계',
      name: 'Assigned',
      start_day: p.activities[1]!.start_day,
      end_day: p.activities[1]!.end_day,
      create_wbs_id: 'target',
    };
    const save = (patches: unknown[]) => command('save', { table: 'activities', patches });
    const before = p;
    assert.throws(() => save([{ ...draft, create_wbs_id: 'missing' }]));
    assert.deepEqual(store.snapshot(p.project.id), before);
    p = save([draft]);
    assert.equal(p.project.revision, before.project.revision + 1);
    assert.equal(p.activities.find((a) => a.id === draft.id)?.group_name, '기계');
    const control = p.activityControls.find((c) => c.activity_id === draft.id);
    assert.equal(control?.wbs_id, 'target');
    assert.throws(() => save([{ id: draft.id, create_wbs_id: null }]));
    p = save([{ id: draft.id, deleted: true }]);
    assert.ok(!p.activityControls.some((c) => c.activity_id === draft.id));
    p = save([draft]);
    assert.deepEqual(
      p.activityControls.find((c) => c.activity_id === draft.id),
      control,
    );
  } finally {
    store.db.close();
  }
});

test('WBS sibling reorder is atomic, preserves children and rejects stale revisions', () => {
  const store = openStore(':memory:');
  try {
    let p = store.command({ op: 'create', name: 'Sibling order', demo: true }) as Snapshot;
    const command = (op: string, values: object) =>
      store.command({
        op,
        project: p.project.id,
        revision: p.project.revision,
        ...values,
      }) as Snapshot;
    for (const [id, parent_id] of [
      ['a', null],
      ['b', null],
      ['child', 'a'],
    ] as const) {
      p = command('wbs_save', { patch: { id, parent_id, code: id, name: id, sort_order: 0 } });
    }
    const before = p;
    assert.throws(() => command('wbs_reorder', { wbs_id: 'a', direction: -1 }));
    assert.throws(() => command('wbs_reorder', { wbs_id: 'child', direction: 1 }));
    assert.throws(
      () =>
        command('wbs_reorder', { wbs_id: 'b', direction: -1, revision: p.project.revision - 1 }),
      Conflict,
    );
    assert.deepEqual(store.snapshot(p.project.id), before);
    p = command('wbs_reorder', { wbs_id: 'b', direction: -1 });
    assert.deepEqual(
      summarizeWbs(p.wbs, p.activityControls, p.activities).map((r) => r.node.id),
      ['b', 'a', 'child'],
    );
    assert.equal(p.project.revision, before.project.revision + 1);
    assert.deepEqual(p.activities, before.activities);
    assert.deepEqual(p.activityControls, before.activityControls);
    assert.equal(p.wbs.find((n) => n.id === 'child')?.parent_id, 'a');
  } finally {
    store.db.close();
  }
});

test('WBS activity ranks swap independently, append on reassignment and reject stale moves', () => {
  const store = openStore(':memory:');
  try {
    let p = store.command({ op: 'create', name: 'Activity order', demo: true }) as Snapshot;
    const command = (op: string, values: object) =>
      store.command({
        op,
        project: p.project.id,
        revision: p.project.revision,
        ...values,
      }) as Snapshot;
    const [a, b] = p.activities;
    const beforeActivities = p.activities;
    const order = (group: string | null) =>
      (groupWbsActivities(p.activities, p.activityControls).get(group) ?? []).map(
        (item) => item.id,
      );
    for (const id of ['one', 'two']) {
      p = command('wbs_save', {
        patch: { id, parent_id: null, code: id, name: id, sort_order: 0 },
      });
    }
    for (const activity of [a!, b!]) {
      p = command('activity_control_save', {
        patch: { activity_id: activity.id, activity_code: activity.id, wbs_id: 'one' },
      });
    }
    assert.deepEqual(order('one'), [a!.id, b!.id]);
    const before = p;
    assert.throws(() => command('wbs_activity_reorder', { activity_id: a!.id, direction: -1 }));
    assert.throws(
      () =>
        command('wbs_activity_reorder', {
          activity_id: b!.id,
          direction: -1,
          revision: p.project.revision - 1,
        }),
      Conflict,
    );
    store.db.exec(
      "CREATE TRIGGER fail_wbs_order BEFORE UPDATE OF wbs_sort_order ON activity_controls BEGIN SELECT RAISE(ABORT,'rollback order'); END",
    );
    assert.throws(
      () => command('wbs_activity_reorder', { activity_id: b!.id, direction: -1 }),
      /rollback order/,
    );
    assert.deepEqual(store.snapshot(p.project.id), before);
    store.db.exec('DROP TRIGGER fail_wbs_order');
    p = command('wbs_activity_reorder', { activity_id: b!.id, direction: -1 });
    assert.deepEqual(order('one'), [b!.id, a!.id]);
    assert.deepEqual(p.activities, beforeActivities);
    assert.throws(() =>
      store.db
        .prepare('UPDATE activity_controls SET wbs_sort_order=0 WHERE activity_id=?')
        .run(a!.id),
    );
    p = command('activity_control_save', {
      patch: { activity_id: b!.id, activity_code: b!.id, wbs_id: 'two' },
    });
    assert.deepEqual(order('one'), [a!.id]);
    assert.deepEqual(order('two'), [b!.id]);
    p = command('activity_control_save', {
      patch: { activity_id: b!.id, activity_code: b!.id, wbs_id: 'one' },
    });
    assert.deepEqual(order('one'), [a!.id, b!.id]);
    const copy = store.command({
      op: 'duplicate',
      project: p.project.id,
      name: 'Order copy',
    }) as Snapshot;
    const node = copy.wbs.find((item) => item.code === 'one')!;
    const sourceNames = order('one').map((id) => p.activities.find((item) => item.id === id)!.name);
    assert.deepEqual(
      groupWbsActivities(copy.activities, copy.activityControls)
        .get(node.id)!
        .map((item) => item.name),
      sourceNames,
    );
    assert.deepEqual(p.activities, beforeActivities);
  } finally {
    store.db.close();
  }
});

for (const prior of ['0010', '0011']) {
  test(`0012 migrates an existing ${prior} file without resetting discipline or project Revision`, () => {
    const dir = mkdtempSync(join(tmpdir(), 'ordo-wbs-order-'));
    const path = join(dir, 'legacy.sqlite');
    try {
      const legacy = new DatabaseSync(path);
      try {
        legacy.exec(
          'PRAGMA foreign_keys=ON; CREATE TABLE schema_migrations(name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)',
        );
        for (const file of readdirSync('migrations')
          .filter((name) => /^\d{4}_/.test(name) && name.slice(0, 4) <= prior)
          .sort()) {
          legacy.exec(readFileSync(join('migrations', file), 'utf8'));
          legacy.prepare('INSERT INTO schema_migrations VALUES(?,?)').run(file, 'legacy');
        }
        legacy.exec(`
          INSERT INTO projects VALUES('project','Legacy',7,'2026-01-01');
          INSERT INTO wbs_nodes(id,project_id,parent_id,code,name,sort_order)
            VALUES('package','project',NULL,'01','Package',0);
          INSERT INTO activities(id,project_id,group_name,name,start_day,end_day,sort_order)
            VALUES('later','project','기계','Later',10,12,20),
                  ('earlier','project','건축','Earlier',10,12,10),
                  ('unassigned','project','전기','Unassigned',10,12,30);
          UPDATE activity_controls SET wbs_id='package' WHERE activity_id IN('earlier','later');
        `);
      } finally {
        legacy.close();
      }
      let store = openStore(path);
      try {
        let p = store.snapshot('project');
        assert.equal(p.project.revision, 7);
        assert.deepEqual(
          p.activities.map((a) => a.sort_order),
          [10, 20, 30],
        );
        assert.equal(
          p.activityControls.find((c) => c.activity_id === 'earlier')?.wbs_sort_order,
          0,
        );
        assert.equal(p.activityControls.find((c) => c.activity_id === 'later')?.wbs_sort_order, 1);
        assert.equal(
          p.activityControls.find((c) => c.activity_id === 'unassigned')?.wbs_sort_order,
          0,
        );
        p = store.command({
          op: 'wbs_activity_reorder',
          project: 'project',
          revision: 7,
          activity_id: 'later',
          target_activity_id: 'earlier',
        }) as Snapshot;
        store.db.close();
        store = openStore(path);
        assert.deepEqual(store.snapshot('project'), p);
        assert.deepEqual(
          groupWbsActivities(p.activities, p.activityControls)
            .get('package')!
            .map((a) => a.id),
          ['later', 'earlier'],
        );
      } finally {
        store.db.close();
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
}

test('target WBS move shifts intervening ranks once and rolls back partial writes', () => {
  const store = openStore(':memory:');
  try {
    let p = store.command({ op: 'create', name: 'Target order' }) as Snapshot;
    const command = (op: string, values: object) =>
      store.command({
        op,
        project: p.project.id,
        revision: p.project.revision,
        ...values,
      }) as Snapshot;
    p = command('wbs_save', {
      patch: { id: 'other', parent_id: null, code: '01', name: 'Other', sort_order: 0 },
    });
    p = command('save', {
      table: 'activities',
      patches: ['a', 'b', 'c', 'd', 'e'].map((id, i) => ({
        id,
        name: id,
        group_name: i % 2 ? '건축' : '기계',
        start_day: 10,
        end_day: 12,
        sort_order: i * 10,
      })),
    });
    p = command('activity_control_save', {
      patch: { activity_id: 'e', activity_code: 'E', wbs_id: 'other' },
    });
    const before = p;
    const move = (activity_id: string, target_activity_id: string) =>
      command('wbs_activity_reorder', { activity_id, target_activity_id });
    const order = () =>
      groupWbsActivities(p.activities, p.activityControls)
        .get(null)!
        .map((a) => a.id);
    assert.deepEqual(order(), ['a', 'b', 'c', 'd']);
    assert.throws(() => move('a', 'e'));
    assert.throws(() => move('a', 'missing'));
    assert.throws(() => move('a', 'a'));
    assert.throws(() =>
      command('wbs_activity_reorder', {
        activity_id: 'a',
        target_activity_id: 'd',
        direction: 1,
      }),
    );
    assert.throws(
      () =>
        command('wbs_activity_reorder', {
          activity_id: 'a',
          target_activity_id: 'd',
          revision: p.project.revision - 1,
        }),
      Conflict,
    );
    store.db.exec(
      "CREATE TRIGGER fail_target_order BEFORE UPDATE OF wbs_sort_order ON activity_controls WHEN OLD.activity_id='c' BEGIN SELECT RAISE(ABORT,'rollback target'); END",
    );
    assert.throws(() => move('a', 'd'), /rollback target/);
    assert.deepEqual(store.snapshot(p.project.id), before);
    store.db.exec('DROP TRIGGER fail_target_order');
    p = move('a', 'd');
    assert.deepEqual(order(), ['b', 'c', 'd', 'a']);
    assert.equal(p.project.revision, before.project.revision + 1);
    assert.deepEqual(p.activities, before.activities);
    p = move('a', 'b');
    assert.deepEqual(order(), ['a', 'b', 'c', 'd']);
    assert.deepEqual(p.activityControls, before.activityControls);
    assert.deepEqual(p.activities, before.activities);
  } finally {
    store.db.close();
  }
});
