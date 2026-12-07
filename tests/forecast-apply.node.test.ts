import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore, Conflict } from '../app/server/store.ts';
import { prepareForecastApply, type ForecastApplication } from '../app/core/forecast-apply.ts';
import type { Snapshot } from '../app/core/model.ts';
import {
  prepareForecastReversal,
  readForecastApplication,
  readForecastReversal,
} from '../app/core/forecast-reversal.ts';

test('apply changes only unstarted plan endpoints and records a separate immutable audit', () => {
  const store = openStore(':memory:');
  try {
    let p = store.command({ op: 'create', name: 'Apply', demo: true }) as Snapshot;
    const other = store.command({ op: 'create', name: 'Other', demo: true }) as Snapshot;
    const command = (op: string, values: object = {}) =>
      store.command({
        op,
        project: p.project.id,
        revision: p.project.revision,
        ...values,
      }) as Snapshot;
    const milestone = p.activities[0]!;
    const started = p.activities[1]!;
    const day = started.start_day + 2;
    p = command('data_date', { data_date: day });
    p = command('progress_save', {
      patch: {
        activity_id: milestone.id,
        actual_start: milestone.start_day,
        actual_finish: milestone.end_day,
        original_duration: 0,
        remaining_duration: 0,
        progress: 100,
        activity_status: 'complete',
      },
    });
    p = command('progress_save', {
      patch: {
        activity_id: started.id,
        actual_start: started.start_day,
        actual_finish: null,
        original_duration: 21,
        remaining_duration: 19,
        progress: 10,
        activity_status: 'in_progress',
      },
    });
    p = command('baseline_create', { name: 'Original' });
    p = command('forecast_save', { name: 'Frozen' });
    const record = p.forecastRevisions?.[0];
    assert.ok(record);
    const before = p;
    const plan = prepareForecastApply(record, p);
    assert.ok(plan.allowed, !plan.allowed ? plan.reason : '');
    assert.ok(plan.patches.length > 0);
    assert.ok(plan.excluded.some((item) => item.id === milestone.id && item.reason === 'complete'));
    assert.ok(
      plan.excluded.some((item) => item.id === started.id && item.reason === 'in-progress'),
    );
    const apply = { forecast_id: record.id, confirmed: true };
    assert.throws(() => command('forecast_apply', { ...apply, confirmed: false }));
    assert.throws(
      () => command('forecast_apply', { ...apply, revision: p.project.revision - 1 }),
      Conflict,
    );
    assert.throws(() =>
      command('forecast_apply', {
        ...apply,
        project: other.project.id,
        revision: other.project.revision,
      }),
    );
    // Force a mid-transaction database failure, including the final audit insert.
    store.db.exec(
      "CREATE TRIGGER fail_application BEFORE INSERT ON forecast_applications BEGIN SELECT RAISE(ABORT,'test rollback'); END",
    );
    assert.throws(() => command('forecast_apply', apply), /test rollback/);
    assert.deepEqual(store.snapshot(p.project.id), before);
    store.db.exec('DROP TRIGGER fail_application');
    p = command('forecast_apply', apply);
    assert.equal(p.project.revision, before.project.revision + 1);
    assert.deepEqual(p.activityProgress, before.activityProgress);
    assert.deepEqual(p.baselines, before.baselines);
    assert.deepEqual(p.forecastRevisions, before.forecastRevisions);
    for (const a of p.activities) {
      const expected: { start_day: number; end_day: number } | undefined = plan.patches.find(
        (patch) => patch.id === a.id,
      );
      const old = before.activities.find((item) => item.id === a.id)!;
      assert.equal(a.start_day, expected?.start_day ?? old.start_day);
      assert.equal(a.end_day, expected?.end_day ?? old.end_day);
    }
    const application = p.forecastApplications?.[0];
    assert.ok(application);
    assert.equal(application.forecast_id, record.id);
    assert.equal(application.applied_revision, p.project.revision);
    const evidence = readForecastApplication(application, record, p.project.id);
    assert.ok(evidence.ok);
    for (const damaged of [
      { ...evidence.payload, changes: evidence.payload.changes.slice(1) },
      { ...evidence.payload, excluded: evidence.payload.excluded.slice(1) },
      { ...evidence.payload, changes: [evidence.payload.changes[0]!, ...evidence.payload.changes] },
    ]) {
      const bad: ForecastApplication = { ...application, payload_json: JSON.stringify(damaged) };
      assert.equal(readForecastApplication(bad, record, p.project.id).ok, false);
      assert.equal(prepareForecastReversal(bad, p).allowed, false);
    }
    assert.equal(readForecastApplication(application, record, other.project.id).ok, false);
    assert.throws(() =>
      store.db
        .prepare('UPDATE forecast_applications SET payload_json=? WHERE id=?')
        .run('{}', application.id),
    );
    assert.throws(() => command('forecast_apply', apply), /Forecast inputs changed/);
    assert.deepEqual(store.snapshot(p.project.id), p);
  } finally {
    store.db.close();
  }
});

test('changed inputs and conflicting dates cannot be applied', () => {
  const store = openStore(':memory:');
  try {
    let p = store.command({ op: 'create', name: 'Conflicts', demo: true }) as Snapshot;
    const a = p.activities[1]!;
    const command = (op: string, values: object = {}) =>
      store.command({
        op,
        project: p.project.id,
        revision: p.project.revision,
        ...values,
      }) as Snapshot;
    p = command('data_date', { data_date: a.start_day + 2 });
    p = command('forecast_save', { name: 'Old' });
    const old = p.forecastRevisions?.[0];
    assert.ok(old);
    p = command('constraints_save', {
      patch: { activity_id: a.id, constraints: [{ kind: 'MS', day: a.start_day }] },
    });
    assert.equal(prepareForecastApply(old, p).allowed, false);
    p = command('forecast_save', { name: 'Impossible' });
    const impossible = p.forecastRevisions?.find((item) => item.name === 'Impossible');
    assert.ok(impossible);
    assert.equal(prepareForecastApply(impossible, p).allowed, false);
    const before = p;
    assert.throws(() => command('forecast_apply', { forecast_id: impossible.id, confirmed: true }));
    assert.deepEqual(store.snapshot(p.project.id), before);
  } finally {
    store.db.close();
  }
});

test('forecast reversal restores exact previous plan and preserves all immutable records', () => {
  const store = openStore(':memory:');
  try {
    let p = store.command({ op: 'create', name: 'Reversal', demo: true }) as Snapshot;
    const command = (op: string, values: object = {}) =>
      store.command({
        op,
        project: p.project.id,
        revision: p.project.revision,
        ...values,
      }) as Snapshot;
    p = command('data_date', { data_date: p.activities[1]!.start_day + 2 });
    p = command('baseline_create', { name: 'Original' });
    p = command('forecast_save', { name: 'Candidate' });
    const original = p;
    p = command('forecast_apply', { forecast_id: p.forecastRevisions![0]!.id, confirmed: true });
    const application = p.forecastApplications![0]!;
    const applied = p;
    const reverse = { application_id: application.id, confirmed: true };
    assert.throws(() => command('forecast_reverse', { ...reverse, confirmed: false }));
    assert.throws(
      () => command('forecast_reverse', { ...reverse, revision: p.project.revision - 1 }),
      Conflict,
    );
    store.db.exec(
      "CREATE TRIGGER fail_reversal BEFORE INSERT ON forecast_reversals BEGIN SELECT RAISE(ABORT,'rollback reversal'); END",
    );
    assert.throws(() => command('forecast_reverse', reverse), /rollback reversal/);
    assert.deepEqual(store.snapshot(p.project.id), applied);
    store.db.exec('DROP TRIGGER fail_reversal');
    p = command('forecast_reverse', reverse);
    assert.equal(p.project.revision, applied.project.revision + 1);
    assert.deepEqual(p.activities, original.activities);
    assert.deepEqual(p.activityProgress, original.activityProgress);
    assert.deepEqual(p.baselines, original.baselines);
    assert.deepEqual(p.forecastRevisions, original.forecastRevisions);
    assert.deepEqual(p.forecastApplications, applied.forecastApplications);
    assert.equal(p.forecastReversals?.[0]?.application_id, application.id);
    const reversal = p.forecastReversals![0]!;
    const saved = p.forecastRevisions![0]!;
    const evidence = readForecastReversal(reversal, application, saved, p.project.id);
    assert.ok(evidence.ok);
    const damaged = {
      ...reversal,
      payload_json: JSON.stringify({ changes: evidence.changes.slice(1) }),
    };
    assert.equal(readForecastReversal(damaged, application, saved, p.project.id).ok, false);
    assert.equal(
      readForecastReversal(
        { ...reversal, reversed_revision: reversal.reversed_revision + 1 },
        application,
        saved,
        p.project.id,
      ).ok,
      false,
    );
    assert.throws(() => command('forecast_reverse', reverse), /already reversed/);
    assert.throws(() =>
      store.db
        .prepare('UPDATE forecast_reversals SET payload_json=? WHERE id=?')
        .run('{}', p.forecastReversals![0]!.id),
    );
    p = command('forecast_apply', { forecast_id: p.forecastRevisions![0]!.id, confirmed: true });
    const second = p.forecastApplications![0]!;
    p = command('rename', { name: 'Later edit' });
    assert.throws(
      () => command('forecast_reverse', { application_id: second.id, confirmed: true }),
      /latest project revision/,
    );
    assert.deepEqual(store.snapshot(p.project.id), p);
  } finally {
    store.db.close();
  }
});
