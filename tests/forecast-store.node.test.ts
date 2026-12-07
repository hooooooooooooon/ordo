import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore, Conflict } from '../app/server/store.ts';
import {
  captureForecast,
  forecastIsCurrent,
  forecastPayload,
  readForecast,
} from '../app/core/forecast-revision.ts';
import type { Snapshot } from '../app/core/model.ts';

test('forecast revisions preserve calculation inputs and results without changing the plan', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ordo-forecast-'));
  const path = join(dir, 'project.sqlite');
  let store = openStore(path);
  try {
    let p = store.command({ op: 'create', name: 'Forecast', demo: true }) as Snapshot;
    const other = store.command({ op: 'create', name: 'Other', demo: true }) as Snapshot;
    const a = p.activities.find((item) => !item.milestone)!;
    const command = (op: string, values: object = {}) =>
      store.command({
        op,
        project: p.project.id,
        revision: p.project.revision,
        ...values,
      }) as Snapshot;
    p = command('data_date', { data_date: a.start_day });
    const before = p;
    const expected = captureForecast(before);
    assert.equal(expected.result.calculationPossible, true);
    p = command('forecast_save', { name: 'First' });
    const saved = p.forecastRevisions?.[0];
    assert.ok(saved);
    assert.equal(saved.source_revision, before.project.revision);
    assert.equal(p.project.revision, before.project.revision + 1);
    assert.equal(forecastIsCurrent(saved, p), true);
    assert.deepEqual(forecastPayload(saved), expected);
    assert.deepEqual(p.activities, before.activities);
    assert.deepEqual(p.activityProgress, before.activityProgress);
    assert.deepEqual(p.baselines, before.baselines);
    assert.equal(forecastIsCurrent(saved, other), false);
    assert.deepEqual(store.snapshot(other.project.id).forecastRevisions, []);
    assert.throws(() =>
      store.db.prepare('UPDATE forecast_revisions SET name=? WHERE id=?').run('Changed', saved.id),
    );
    assert.throws(
      () => command('forecast_save', { name: 'Stale', revision: before.project.revision }),
      Conflict,
    );
    assert.equal(store.snapshot(p.project.id).forecastRevisions?.length, 1);
    p = command('rename', { name: 'Renamed' });
    assert.equal(forecastIsCurrent(saved, p), true);
    p = command('data_date', { data_date: a.start_day + 1 });
    assert.equal(forecastIsCurrent(saved, p), false);
    assert.deepEqual(forecastPayload(saved), expected);
    p = command('forecast_save', { name: 'Second' });
    assert.equal(p.forecastRevisions?.length, 2);
    const copy = command('duplicate', { name: 'Copy' });
    assert.deepEqual(copy.forecastRevisions, []);
    store.db.close();
    store = openStore(path);
    p = store.snapshot(p.project.id);
    const reopened = p.forecastRevisions?.find((item) => item.id === saved.id);
    assert.ok(reopened);
    assert.deepEqual(reopened, saved);
    assert.deepEqual(forecastPayload(reopened), expected);
    assert.equal(forecastIsCurrent(reopened, p), false);
    assert.equal(p.forecastRevisions?.length, 2);
  } finally {
    store.db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('historical reader refuses unknown policies and invalid result witnesses', () => {
  const store = openStore(':memory:');
  try {
    let p = store.command({ op: 'create', name: 'Reader', demo: true }) as Snapshot;
    const command = (op: string, values: object = {}) =>
      store.command({
        op,
        project: p.project.id,
        revision: p.project.revision,
        ...values,
      }) as Snapshot;
    p = command('data_date', { data_date: p.activities[1]!.start_day });
    p = command('forecast_save', { name: 'Saved' });
    const record = p.forecastRevisions![0]!;
    const payload = forecastPayload(record);
    assert.equal(readForecast(record).ok, true);
    const forged = (value: unknown) =>
      readForecast({ ...record, payload_json: JSON.stringify(value) });
    assert.equal(forged({ ...payload, policy: 'unknown' }).ok, false);
    assert.equal(forged({ ...payload, result: { calculationPossible: true } }).ok, false);
    assert.ok(payload.result.calculationPossible);
    const result = payload.result;
    assert.equal(forged({ ...payload, result: { ...result, rows: [] } }).ok, false);
    const invalid = structuredClone(result);
    invalid.rows[0]!.remainingFinish = Number.MAX_SAFE_INTEGER;
    assert.equal(forged({ ...payload, result: invalid }).ok, false);
    const duplicate = structuredClone(payload);
    duplicate.inputs.activities.push(duplicate.inputs.activities[0]!);
    assert.equal(forged(duplicate).ok, false);
    const unrelated = structuredClone(payload);
    unrelated.inputs.dependencies.push({
      id: 'invalid-edge',
      project_id: record.project_id,
      predecessor_id: 'unrelated',
      successor_id: unrelated.inputs.activities[0]!.id,
      kind: 'FS',
      lag_days: 0,
    });
    assert.equal(forged(unrelated).ok, false);
    const foreign = structuredClone(payload);
    foreign.inputs.activities[0]!.project_id = 'foreign';
    assert.equal(forged(foreign).ok, false);
    const unknownCalendar = structuredClone(payload);
    unknownCalendar.inputs.defaultCalendarId = 'unknown-calendar';
    assert.equal(forged(unknownCalendar).ok, false);
    const first = result.rows[0]!;
    const second = result.rows[1]!;
    const edge = {
      id: 'diagnostic-edge',
      project_id: record.project_id,
      predecessor_id: first.id,
      successor_id: second.id,
      kind: 'FS',
      lag_days: 0,
    };
    const inputs = { ...payload.inputs, dependencies: [...payload.inputs.dependencies, edge] };
    assert.equal(
      forged({
        ...payload,
        inputs,
        result: {
          ...result,
          violations: [
            ...result.violations,
            {
              relationshipId: edge.id,
              activityId: first.id,
              required: first.calculatedStart + 1,
              actual: first.calculatedStart,
              source: 'forecast',
            },
          ],
        },
      }).ok,
      false,
    );
    assert.equal(
      forged({
        ...payload,
        inputs,
        result: { ...result, excludedEdges: [...result.excludedEdges, edge.id] },
      }).ok,
      false,
    );
    assert.deepEqual(forecastPayload(record), payload);
  } finally {
    store.db.close();
  }
});
