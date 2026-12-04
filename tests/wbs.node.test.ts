import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore, Conflict } from '../app/server/store.ts';
import type { Snapshot } from '../app/core/model.ts';
import { summarizeWbs } from '../app/core/wbs.ts';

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
