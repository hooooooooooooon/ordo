import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore, Conflict } from '../app/server/store.ts';
import {
  preparePlannedApply,
  readPlannedApplication,
  PLANNED_APPLY_POLICY,
} from '../app/core/planned-apply.ts';
import type { Snapshot } from '../app/core/model.ts';
import { preparePlannedReversal, readPlannedReversal } from '../app/core/planned-reversal.ts';

test('constrained planned apply is authoritative, revision-checked and atomic on disk', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ordo-planned-'));
  const path = join(dir, 'project.sqlite');
  let store = openStore(path);
  try {
    let p = store.command({ op: 'create', name: 'Planned' }) as Snapshot;
    const command = (op: string, values: object = {}) =>
      store.command({
        op,
        project: p.project.id,
        revision: p.project.revision,
        ...values,
      }) as Snapshot;
    const activity = (id: string, start_day: number, end_day: number) => ({
      id,
      name: id,
      group_name: '건축',
      start_day,
      end_day,
      milestone: 0,
      applicable: 1,
      printable: 1,
      sort_order: 0,
      status: '',
      note: '',
    });
    p = command('save', {
      table: 'activities',
      patches: [activity('a', 4, 6), activity('b', 6, 8)],
    });
    p = command('save', {
      table: 'dependencies',
      patches: [{ id: 'ab', predecessor_id: 'a', successor_id: 'b', kind: 'FS', lag_days: 0 }],
    });
    p = command('constraints_save', {
      patch: { activity_id: 'a', constraints: [{ kind: 'SNET', day: 7 }] },
    });
    p = command('baseline_create', { name: 'Original' });
    const before = p;
    const plan = preparePlannedApply(p);
    assert.ok(plan.allowed, !plan.allowed ? plan.reason : '');
    assert.equal(plan.changes.length, 2);
    assert.throws(() => command('planned_apply', { confirmed: false }));
    assert.throws(
      () => command('planned_apply', { confirmed: true, revision: p.project.revision - 1 }),
      Conflict,
    );
    store.db.exec(
      "CREATE TRIGGER fail_planned BEFORE INSERT ON planned_applications BEGIN SELECT RAISE(ABORT,'rollback planned'); END",
    );
    assert.throws(() => command('planned_apply', { confirmed: true }), /rollback planned/);
    assert.deepEqual(store.snapshot(p.project.id), before);
    store.db.exec('DROP TRIGGER fail_planned');
    p = command('planned_apply', {
      confirmed: true,
      patches: [{ id: 'a', start_day: 100, end_day: 101 }],
    });
    assert.equal(p.project.revision, before.project.revision + 1);
    assert.deepEqual(p.activityProgress, before.activityProgress);
    assert.deepEqual(p.baselines, before.baselines);
    assert.deepEqual(p.forecastRevisions, before.forecastRevisions);
    assert.deepEqual(p.forecastApplications, before.forecastApplications);
    for (const change of plan.changes) {
      const a = p.activities.find((item) => item.id === change.id)!;
      assert.deepEqual({ start_day: a.start_day, end_day: a.end_day }, change.after);
    }
    const record = p.plannedApplications![0]!;
    assert.equal(JSON.parse(record.payload_json).policy, PLANNED_APPLY_POLICY);
    assert.equal(record.applied_revision, p.project.revision);
    const decoded = readPlannedApplication(record);
    assert.ok(decoded.ok);
    assert.deepEqual(decoded.payload.changes, plan.changes);
    const corrupt = structuredClone(decoded.payload);
    corrupt.changes[0]!.after.start_day++;
    assert.equal(
      readPlannedApplication({ ...record, payload_json: JSON.stringify(corrupt) }).ok,
      false,
    );
    assert.equal(readPlannedApplication({ ...record, project_id: 'foreign' }).ok, false);
    assert.equal(readPlannedApplication({ ...record, applied_revision: 0 }).ok, false);
    assert.equal(
      readPlannedApplication({
        ...record,
        payload_json: JSON.stringify({ ...decoded.payload, policy: 'unknown' }),
      }).ok,
      false,
    );
    assert.throws(() =>
      store.db
        .prepare('UPDATE planned_applications SET payload_json=? WHERE id=?')
        .run('{}', record.id),
    );
    assert.throws(() => command('planned_apply', { confirmed: true }), /No plan changes/);
    store.db.close();
    store = openStore(path);
    assert.deepEqual(store.snapshot(p.project.id), p);
    assert.deepEqual(
      readPlannedApplication(store.snapshot(p.project.id).plannedApplications![0]!),
      decoded,
    );
    const applied = p;
    const reversal = preparePlannedReversal(record, p);
    assert.ok(reversal.allowed);
    assert.throws(() =>
      command('planned_reverse', { application_id: record.id, confirmed: false }),
    );
    assert.throws(
      () =>
        command('planned_reverse', {
          application_id: record.id,
          confirmed: true,
          revision: p.project.revision - 1,
        }),
      Conflict,
    );
    store.db.exec(
      "CREATE TRIGGER fail_reverse BEFORE INSERT ON planned_reversals BEGIN SELECT RAISE(ABORT,'rollback reversal'); END",
    );
    assert.throws(
      () => command('planned_reverse', { application_id: record.id, confirmed: true }),
      /rollback reversal/,
    );
    assert.deepEqual(store.snapshot(p.project.id), applied);
    store.db.exec('DROP TRIGGER fail_reverse');
    p = command('planned_reverse', { application_id: record.id, confirmed: true });
    assert.deepEqual(p.activities, before.activities);
    assert.deepEqual(p.activityProgress, before.activityProgress);
    assert.deepEqual(p.baselines, before.baselines);
    assert.deepEqual(p.forecastRevisions, before.forecastRevisions);
    assert.deepEqual(p.plannedApplications, applied.plannedApplications);
    assert.equal(p.project.revision, applied.project.revision + 1);
    assert.equal(p.plannedReversals?.[0]?.application_id, record.id);
    const restored = p.plannedReversals![0]!;
    const restoredEvidence = readPlannedReversal(restored, record, p.project.id);
    assert.ok(restoredEvidence.ok);
    assert.deepEqual(restoredEvidence.payload.changes, reversal.changes);
    assert.equal(readPlannedReversal(restored, record, 'foreign').ok, false);
    assert.equal(
      readPlannedReversal({ ...restored, application_id: 'foreign' }, record, p.project.id).ok,
      false,
    );
    assert.equal(
      readPlannedReversal({ ...restored, reversed_revision: 0 }, record, p.project.id).ok,
      false,
    );
    const invalidPayloads = [
      '{',
      JSON.stringify({ ...restoredEvidence.payload, policy: 'unknown' }),
      JSON.stringify({ ...restoredEvidence.payload, changes: [] }),
      JSON.stringify({
        ...restoredEvidence.payload,
        changes: [restoredEvidence.payload.changes[0], restoredEvidence.payload.changes[0]],
      }),
      JSON.stringify({
        ...restoredEvidence.payload,
        changes: plan.changes,
      }),
    ];
    for (const payload_json of invalidPayloads) {
      assert.equal(
        readPlannedReversal({ ...restored, payload_json }, record, p.project.id).ok,
        false,
      );
    }
    assert.equal(preparePlannedReversal(record, p).allowed, false);
    assert.throws(() => command('planned_reverse', { application_id: record.id, confirmed: true }));
    assert.throws(() =>
      store.db
        .prepare('UPDATE planned_reversals SET payload_json=? WHERE id=?')
        .run('{}', p.plannedReversals![0]!.id),
    );
    store.db.close();
    store = openStore(path);
    assert.deepEqual(store.snapshot(p.project.id), p);
    assert.deepEqual(
      readPlannedReversal(p.plannedReversals![0]!, p.plannedApplications![0]!, p.project.id),
      restoredEvidence,
    );
    p = command('planned_apply', { confirmed: true });
    const latest = p.plannedApplications![0]!;
    assert.equal(preparePlannedReversal(latest, p).allowed, true);
    p = command('target_finish', { target_finish_day: 8 });
    assert.equal(preparePlannedReversal(latest, p).allowed, false);
    assert.throws(() => command('planned_reverse', { application_id: latest.id, confirmed: true }));
    assert.equal(preparePlannedApply(p).allowed, false);
    assert.throws(() => command('planned_apply', { confirmed: true }), /infeasible/);
  } finally {
    store.db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('planned and forecast applications share revision protection without sharing audit authority', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ordo-cross-apply-'));
  const path = join(dir, 'project.sqlite');
  let store = openStore(path);
  try {
    let p = store.command({ op: 'create', name: 'Cross application' }) as Snapshot;
    const command = (op: string, fields: object = {}) =>
      store.command({
        op,
        project: p.project.id,
        revision: p.project.revision,
        ...fields,
      }) as Snapshot;
    p = command('save', {
      table: 'activities',
      patches: [
        { id: 'a', name: 'A', group_name: '건축', start_day: 4, end_day: 6 },
        { id: 'b', name: 'B', group_name: '구조', start_day: 6, end_day: 8 },
      ],
    });
    p = command('save', {
      table: 'dependencies',
      patches: [{ id: 'ab', predecessor_id: 'a', successor_id: 'b', kind: 'FS', lag_days: 0 }],
    });
    p = command('constraints_save', {
      patch: { activity_id: 'a', constraints: [{ kind: 'SNET', day: 7 }] },
    });
    p = command('data_date', { data_date: 9 });
    p = command('baseline_create', { name: 'Original' });
    p = command('forecast_save', { name: 'Before planned' });
    const old = p.forecastRevisions![0]!;
    p = command('planned_apply', { confirmed: true });
    const planned = p.plannedApplications![0]!;
    const afterPlanned = p;
    assert.throws(() => command('forecast_apply', { forecast_id: old.id, confirmed: true }));
    assert.throws(() =>
      command('forecast_reverse', { application_id: planned.id, confirmed: true }),
    );
    assert.deepEqual(store.snapshot(p.project.id), afterPlanned);
    p = command('forecast_save', { name: 'After planned' });
    const current = p.forecastRevisions!.find((f) => f.name === 'After planned')!;
    const beforeForecast = p;
    p = command('forecast_apply', { forecast_id: current.id, confirmed: true });
    const applied = p.forecastApplications![0]!;
    const afterForecast = p;
    assert.throws(() =>
      command('planned_reverse', { application_id: planned.id, confirmed: true }),
    );
    assert.throws(() =>
      command('planned_reverse', { application_id: applied.id, confirmed: true }),
    );
    assert.deepEqual(store.snapshot(p.project.id), afterForecast);
    p = command('forecast_reverse', { application_id: applied.id, confirmed: true });
    assert.deepEqual(p.activities, beforeForecast.activities);
    assert.deepEqual(p.baselines, beforeForecast.baselines);
    assert.deepEqual(p.forecastRevisions, beforeForecast.forecastRevisions);
    assert.deepEqual(p.plannedApplications, beforeForecast.plannedApplications);
    assert.throws(() =>
      command('planned_reverse', { application_id: planned.id, confirmed: true }),
    );
    store.db.close();
    store = openStore(path);
    assert.deepEqual(store.snapshot(p.project.id), p);
  } finally {
    store.db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a successful planned application blocks an earlier forecast reversal and stale commands', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ordo-inverse-cross-apply-'));
  const path = join(dir, 'project.sqlite');
  let store = openStore(path);
  try {
    let p = store.command({ op: 'create', name: 'Forecast then planned' }) as Snapshot;
    const other = store.command({ op: 'create', name: 'Other' }) as Snapshot;
    const command = (op: string, fields: object = {}) =>
      store.command({
        op,
        project: p.project.id,
        revision: p.project.revision,
        ...fields,
      }) as Snapshot;
    p = command('save', {
      table: 'activities',
      patches: [
        { id: 'anchor', name: 'Completed anchor', group_name: '건축', start_day: 1, end_day: 2 },
        { id: 'future', name: 'Future', group_name: '건축', start_day: 4, end_day: 6 },
      ],
    });
    p = command('data_date', { data_date: 9 });
    p = command('progress_save', {
      patch: {
        activity_id: 'anchor',
        actual_start: 1,
        actual_finish: 2,
        original_duration: 1,
        remaining_duration: 0,
        progress: 100,
        activity_status: 'complete',
      },
    });
    p = command('constraints_save', {
      patch: { activity_id: 'future', constraints: [{ kind: 'SNET', day: 7 }] },
    });
    p = command('baseline_create', { name: 'Original' });
    p = command('forecast_save', { name: 'Candidate' });
    const before = p;
    p = command('forecast_apply', { forecast_id: p.forecastRevisions![0]!.id, confirmed: true });
    const forecast = p.forecastApplications![0]!;
    const applied = p;
    assert.equal(p.activities.find((a) => a.id === 'future')!.start_day, 9);
    assert.throws(
      () => command('planned_apply', { confirmed: true, revision: before.project.revision }),
      Conflict,
    );
    assert.throws(() =>
      command('forecast_reverse', {
        project: other.project.id,
        revision: other.project.revision,
        application_id: forecast.id,
        confirmed: true,
      }),
    );
    assert.deepEqual(store.snapshot(p.project.id), applied);
    const placement = preparePlannedApply(p);
    assert.ok(placement.allowed, !placement.allowed ? placement.reason : '');
    p = command('planned_apply', { confirmed: true });
    const planned = p.plannedApplications![0]!;
    assert.equal(p.activities.find((a) => a.id === 'future')!.start_day, 7);
    const after = p;
    assert.throws(() =>
      command('forecast_reverse', { application_id: forecast.id, confirmed: true }),
    );
    assert.throws(() =>
      command('forecast_reverse', { application_id: planned.id, confirmed: true }),
    );
    assert.deepEqual(store.snapshot(p.project.id), after);
    p = command('planned_reverse', { application_id: planned.id, confirmed: true });
    assert.deepEqual(p.activities, applied.activities);
    assert.deepEqual(p.activityProgress, before.activityProgress);
    assert.deepEqual(p.baselines, before.baselines);
    assert.deepEqual(p.forecastRevisions, before.forecastRevisions);
    assert.deepEqual(p.forecastApplications, applied.forecastApplications);
    assert.throws(() =>
      command('forecast_reverse', { application_id: forecast.id, confirmed: true }),
    );
    assert.deepEqual(store.snapshot(other.project.id), other);
    store.db.close();
    store = openStore(path);
    assert.deepEqual(store.snapshot(p.project.id), p);
  } finally {
    store.db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
