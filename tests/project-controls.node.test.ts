import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore, Conflict } from '../app/server/store.ts';
import type { Snapshot } from '../app/core/model.ts';
import { baselinePayload, baselineVariance } from '../app/core/project-controls.ts';

test('project controls protect the plan, actuals, revisions and frozen baseline across reopen', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ordo-controls-'));
  const path = join(dir, 'project.sqlite');
  let store = openStore(path);
  try {
    let p = store.command({ op: 'create', name: 'Controls', demo: true }) as Snapshot;
    const other = store.command({ op: 'create', name: 'Other', demo: true }) as Snapshot;
    const a = p.activities[1]!;
    const plan = p.activities.map((activity) => ({ ...activity }));
    const update = (op: string, fields: object) => {
      p = store.command({
        op,
        project: p.project.id,
        revision: p.project.revision,
        ...fields,
      }) as Snapshot;
    };
    assert.equal(p.dataDate, null);
    assert.equal(p.activityProgress.length, 0);
    update('data_date', { data_date: a.start_day + 2 });
    const progress = {
      activity_id: a.id,
      actual_start: a.start_day,
      actual_finish: null,
      original_duration: 21,
      remaining_duration: 19,
      progress: 10,
      activity_status: 'in_progress',
    };
    update('progress_save', { patch: progress });
    assert.deepEqual(
      p.activities.map((activity) => ({ ...activity })),
      plan,
    );
    assert.throws(() => update('data_date', { data_date: a.start_day - 1 }));
    assert.throws(() => update('progress_save', { patch: { ...progress, progress: 100 } }));
    assert.throws(() => update('progress_save', { patch: { ...progress, actual_start: null } }));
    assert.throws(
      () => update('data_date', { data_date: null, revision: p.project.revision - 1 }),
      Conflict,
    );
    const revision = p.project.revision;
    update('baseline_create', { name: 'Approved plan' });
    const baseline = p.baselines[0]!;
    assert.equal(baseline.source_revision, revision);
    update('baseline_select', { baseline_id: baseline.id });
    assert.throws(() =>
      store.command({
        op: 'baseline_select',
        project: other.project.id,
        revision: other.project.revision,
        baseline_id: baseline.id,
      }),
    );
    update('save', {
      table: 'activities',
      patches: [{ id: a.id, start_day: a.start_day + 1, end_day: a.end_day + 1 }],
    });
    assert.equal(p.baselines[0]?.payload_json, baseline.payload_json);
    assert.equal(p.activityProgress[0]?.actual_start, a.start_day);
    assert.deepEqual(
      baselineVariance(
        p.activities.find((item) => item.id === a.id)!,
        baselinePayload(baseline).activities.find((item) => item.id === a.id),
      ),
      { start: 1, finish: 1 },
    );
    update('baseline_create', { name: 'Second plan' });
    assert.equal(p.baselines.length, 2);
    assert.equal(p.activeBaselineId, baseline.id);
    const copy = store.command({
      op: 'duplicate',
      project: p.project.id,
      name: 'New plan',
    }) as Snapshot;
    assert.equal(copy.dataDate, null);
    assert.deepEqual(copy.activityProgress, []);
    assert.deepEqual(copy.baselines, []);
    assert.equal(copy.activeBaselineId, null);
    assert.throws(() =>
      update('save', { table: 'activities', patches: [{ id: a.id, deleted: true }] }),
    );
    update('progress_save', { patch: { activity_id: a.id, deleted: true } });
    update('save', { table: 'activities', patches: [{ id: a.id, deleted: true }] });
    assert.equal(p.activityProgress.length, 0);
    assert.ok(
      baselinePayload(p.baselines.find((b) => b.id === baseline.id)!).activities.some(
        (x) => x.id === a.id,
      ),
    );
    store.db.close();
    store = openStore(path);
    const restored = store.snapshot(p.project.id);
    assert.equal(restored.activeBaselineId, baseline.id);
    assert.equal(
      restored.baselines.find((b) => b.id === baseline.id)?.payload_json,
      baseline.payload_json,
    );
    store.command({ op: 'delete', project: p.project.id, revision: p.project.revision });
  } finally {
    store.db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
