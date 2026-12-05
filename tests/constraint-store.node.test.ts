import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore, Conflict } from '../app/server/store.ts';
import type { Snapshot } from '../app/core/model.ts';

test('constraints persist independently, reject stale and cross-project writes, and copy IDs', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ordo-constraints-'));
  const path = join(dir, 'project.sqlite');
  let store = openStore(path);
  try {
    let p = store.command({ op: 'create', name: 'Constraints', demo: true }) as Snapshot;
    const other = store.command({ op: 'create', name: 'Other', demo: true }) as Snapshot;
    const a = p.activities[1]!;
    const plan = p.activities.map((item) => ({ ...item }));
    const constraints = [
      { kind: 'ALAP', day: null },
      { kind: 'MS', day: a.start_day + 1 },
    ];
    const write = (items: unknown[], overrides: object = {}) =>
      store.command({
        op: 'constraints_save',
        project: p.project.id,
        revision: p.project.revision,
        patch: { activity_id: a.id, constraints: items },
        ...overrides,
      }) as Snapshot;
    p = write(constraints);
    assert.deepEqual(
      p.activities.map((item) => ({ ...item })),
      plan,
    );
    assert.deepEqual(
      p.activityConstraints?.map(({ kind, day }) => ({ kind, day })),
      constraints,
    );
    const revision = p.project.revision;
    assert.throws(() => write([], { revision: revision - 1 }), Conflict);
    assert.throws(() => write([{ kind: 'MF', day: null }]));
    assert.throws(() => write([], { project: other.project.id, revision: other.project.revision }));
    assert.throws(() =>
      store.command({
        op: 'save',
        project: p.project.id,
        revision,
        table: 'activities',
        patches: [{ id: a.id, deleted: true }],
      }),
    );
    const unchanged = store.snapshot(p.project.id);
    assert.equal(unchanged.project.revision, revision);
    assert.deepEqual(unchanged.activityConstraints, p.activityConstraints);
    const copy = store.command({
      op: 'duplicate',
      project: p.project.id,
      name: 'New plan',
    }) as Snapshot;
    assert.equal(copy.activityConstraints?.length, 2);
    assert.ok(
      copy.activityConstraints?.every(
        (item) =>
          item.project_id === copy.project.id &&
          item.activity_id !== a.id &&
          copy.activities.some((activity) => activity.id === item.activity_id),
      ),
    );
    store.db.close();
    store = openStore(path);
    p = store.snapshot(p.project.id);
    assert.deepEqual(
      p.activityConstraints?.map(({ kind, day }) => ({ kind, day })),
      constraints,
    );
    p = write([]);
    assert.deepEqual(p.activityConstraints, []);
    p = store.command({
      op: 'save',
      project: p.project.id,
      revision: p.project.revision,
      table: 'activities',
      patches: [{ id: a.id, deleted: true }],
    }) as Snapshot;
    assert.ok(!p.activities.some((item) => item.id === a.id));
  } finally {
    store.db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
