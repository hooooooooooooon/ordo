import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeWorkingCpm } from '../app/core/working-cpm.ts';
import { analyzeStatusedCpm } from '../app/core/statused-cpm.ts';
import {
  calculateForecastForPolicy,
  captureForecast,
  forecastIsCurrent,
  forecastPayload,
  FORECAST_POLICY,
  TARGET_FORECAST_POLICY,
} from '../app/core/forecast-revision.ts';
import { openStore, Conflict } from '../app/server/store.ts';
import type { Snapshot } from '../app/core/model.ts';

test('project target backward pass propagates signed float without moving natural schedule', () => {
  const activities = [
    { id: 'a', start_day: 100, end_day: 105, milestone: 0, applicable: 1 },
    { id: 'b', start_day: 105, end_day: 110, milestone: 0, applicable: 1 },
  ];
  const edges = [{ id: 'ab', predecessor_id: 'a', successor_id: 'b', kind: 'FS', lag_days: 0 }];
  const normal = analyzeWorkingCpm(activities, edges);
  const early = analyzeWorkingCpm(activities, edges, { targetFinish: 108 });
  assert.equal(early.finish, normal.finish);
  assert.equal(early.targetOverrunDays, 2);
  assert.deepEqual(
    early.rows.map((r) => r.targetNegativeFloat),
    [-2, -2],
  );
  assert.deepEqual(
    early.rows.map((r) => r.freeFloat),
    normal.rows.map((r) => r.freeFloat),
  );
  assert.deepEqual(
    analyzeWorkingCpm(activities, edges, { targetFinish: 112 }).rows.map((r) => r.targetTotalFloat),
    [2, 2],
  );
});

test('target is independent, revision guarded, and captured in a distinct forecast policy', () => {
  const store = openStore(':memory:');
  try {
    let p = store.command({ op: 'create', name: 'Target', demo: true }) as Snapshot;
    const command = (op: string, fields: object) => {
      p = store.command({
        op,
        project: p.project.id,
        revision: p.project.revision,
        ...fields,
      }) as Snapshot;
    };
    const plan = structuredClone(p.activities);
    assert.equal(p.targetFinishDay, null);
    command('data_date', { data_date: p.activities[0]!.start_day });
    const legacy = captureForecast(p);
    assert.equal(legacy.policy, FORECAST_POLICY);
    command('forecast_save', { name: 'Legacy' });
    const legacyRecord = p.forecastRevisions![0]!;
    const natural = analyzeStatusedCpm(p);
    assert.ok(natural.calculationPossible && natural.finish !== null);
    const target = natural.finish - 2;
    command('target_finish', { target_finish_day: target });
    assert.equal(p.targetFinishDay, target);
    assert.deepEqual(structuredClone(p.activities), plan);
    assert.throws(
      () => command('target_finish', { target_finish_day: null, revision: p.project.revision - 1 }),
      Conflict,
    );
    assert.throws(() => command('target_finish', { target_finish_day: 1.5 }));
    const current = captureForecast(p);
    assert.equal(current.policy, TARGET_FORECAST_POLICY);
    assert.deepEqual(calculateForecastForPolicy(FORECAST_POLICY, legacy.inputs), legacy.result);
    assert.deepEqual(
      calculateForecastForPolicy(TARGET_FORECAST_POLICY, current.inputs),
      current.result,
    );
    assert.throws(() => calculateForecastForPolicy(TARGET_FORECAST_POLICY, legacy.inputs));
    assert.throws(() => calculateForecastForPolicy(FORECAST_POLICY, current.inputs));
    assert.ok(current.result.calculationPossible);
    assert.equal(current.result.finish, natural.finish);
    assert.equal(current.result.targetOverrunDays, 2);
    assert.ok(current.result.rows.some((r) => (r.targetNegativeFloat ?? 0) < 0));
    assert.equal(forecastIsCurrent(legacyRecord, p), false);
    assert.deepEqual(forecastPayload(legacyRecord), legacy);
    command('forecast_save', { name: 'Target' });
    const record = p.forecastRevisions!.find((r) => r.name === 'Target')!;
    assert.deepEqual(forecastPayload(record), current);
    command('target_finish', { target_finish_day: null });
    assert.equal(forecastIsCurrent(legacyRecord, p), true);
    assert.equal(forecastIsCurrent(record, p), false);
  } finally {
    store.db.close();
  }
});
