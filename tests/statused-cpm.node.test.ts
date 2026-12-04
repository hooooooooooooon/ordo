import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeStatusedCpm } from '../app/core/statused-cpm.ts';
import type { Activity, Dependency } from '../app/core/model.ts';
import type { ProgressRecord } from '../app/core/project-controls.ts';

function activity(id: string, duration = 2): Activity {
  return {
    id,
    project_id: 'p',
    name: id,
    group_name: '건축',
    start_day: 100,
    end_day: 100 + duration,
    milestone: 0,
    sort_order: 0,
    applicable: 1,
    printable: 1,
    status: '완료',
    note: '',
  };
}
function edge(kind: string, lag_days: number, successor_id = 'b'): Dependency {
  return {
    id: kind + successor_id,
    project_id: 'p',
    predecessor_id: 'a',
    successor_id,
    kind,
    lag_days,
  };
}
function running(
  activity_id: string,
  actual_start: number,
  remaining_duration: number,
): ProgressRecord {
  return {
    project_id: 'p',
    activity_id,
    actual_start,
    actual_finish: null,
    original_duration: 20,
    remaining_duration,
    activity_status: 'in_progress',
    progress: 10,
  };
}
function input(dependencies: Dependency[]): Parameters<typeof analyzeStatusedCpm>[0] {
  return {
    activities: [activity('a'), activity('b')],
    dependencies,
    dataDate: 110,
    activityProgress: [running('a', 100, 4)],
    calendars: [],
    calendarExceptions: [],
    defaultCalendarId: null,
    activityCalendars: [],
  };
}

test('statused relationships consume actual or forecast endpoints and signed successor-calendar lag', () => {
  for (const [kind, lag, start] of [
    ['FS', -2, 112],
    ['SS', 12, 112],
    ['FF', 1, 113],
    ['SF', 13, 111],
  ] as const) {
    const snapshot = input([edge(kind, lag)]);
    const before = structuredClone(snapshot);
    const result = analyzeStatusedCpm(snapshot);
    assert.ok(result.calculationPossible, !result.calculationPossible ? result.reason : '');
    const a = result.rows.find((row) => row.id === 'a')!;
    const b = result.rows.find((row) => row.id === 'b')!;
    assert.equal(a.actualStart, 100);
    assert.equal(a.remainingStart, 110);
    assert.equal(a.calculatedFinish, 114);
    assert.equal(b.remainingStart, start);
    assert.equal(b.remainingFinish, start + 2);
    assert.equal(b.durationSource, 'unreported-plan');
    assert.equal(result.applyAllowed, false);
    assert.deepEqual(snapshot, before);
  }
});

test('retained logic delays residual work without moving actual start or completed activities', () => {
  const snapshot = input([edge('FS', 1), edge('FS', 0, 'c')]);
  snapshot.activities.push(activity('c'));
  snapshot.activityProgress.push(running('b', 105, 2), {
    project_id: 'p',
    activity_id: 'c',
    actual_start: 104,
    actual_finish: 106,
    original_duration: 2,
    remaining_duration: 0,
    activity_status: 'complete',
    progress: 100,
  });
  const result = analyzeStatusedCpm(snapshot);
  assert.ok(result.calculationPossible, !result.calculationPossible ? result.reason : '');
  const a = result.rows.find((row) => row.id === 'a')!;
  const b = result.rows.find((row) => row.id === 'b')!;
  const c = result.rows.find((row) => row.id === 'c')!;
  assert.equal(b.calculatedStart, 105);
  assert.equal(b.remainingStart, 115);
  assert.equal(b.calculatedFinish, 117);
  assert.equal(c.calculatedStart, 104);
  assert.equal(c.calculatedFinish, 106);
  assert.equal(c.remainingStart, null);
  assert.equal(c.totalFloat, null);
  assert.equal(a.totalFloat, 0);
  assert.equal(b.freeFloat, 0);
  assert.deepEqual(
    result.violations.map((v) => v.source),
    ['forecast', 'forecast'],
  );
  assert.equal(result.finish, 117);
});

test('statused CPM rejects missing data date and cycles and uses successor calendars', () => {
  const missing = input([]);
  missing.dataDate = null;
  assert.equal(analyzeStatusedCpm(missing).calculationPossible, false);
  const cyclic = input([edge('FS', 0)]);
  cyclic.dependencies.push({
    ...edge('FS', 0),
    id: 'back',
    predecessor_id: 'b',
    successor_id: 'a',
  });
  assert.equal(analyzeStatusedCpm(cyclic).calculationPossible, false);
  const mixed = input([edge('FS', 1)]);
  mixed.activities[1] = { ...activity('b'), start_day: 102, end_day: 104 };
  mixed.calendars.push({ id: 'week', project_id: 'p', name: 'Weekdays', week_mask: 31 });
  mixed.activityCalendars.push({ project_id: 'p', activity_id: 'b', calendar_id: 'week' });
  const result = analyzeStatusedCpm(mixed);
  assert.ok(result.calculationPossible, !result.calculationPossible ? result.reason : '');
  const b = result.rows.find((row) => row.id === 'b')!;
  assert.equal(b.remainingStart, 117);
  assert.equal(b.remainingFinish, 119);
});

test('constraints preserve actual endpoints and propagate a residual deadline deficit', () => {
  const snapshot = input([edge('FS', 0)]);
  snapshot.activityConstraints = [
    { project_id: 'p', activity_id: 'a', kind: 'MS', day: 101 },
    { project_id: 'p', activity_id: 'a', kind: 'FNET', day: 116 },
    { project_id: 'p', activity_id: 'b', kind: 'FNLT', day: 117 },
  ];
  const before = structuredClone(snapshot);
  const result = analyzeStatusedCpm(snapshot);
  assert.ok(result.calculationPossible, !result.calculationPossible ? result.reason : '');
  const a = result.rows.find((row) => row.id === 'a')!;
  const b = result.rows.find((row) => row.id === 'b')!;
  assert.equal(a.actualStart, 100);
  assert.equal(a.calculatedStart, 100);
  assert.equal(a.remainingStart, 112);
  assert.equal(a.remainingFinish, 116);
  assert.equal(b.remainingFinish, 118);
  assert.equal(a.negativeFloat, -1);
  assert.equal(b.negativeFloat, -1);
  assert.equal(result.constraintFeasible, false);
  assert.equal(result.applyAllowed, false);
  assert.deepEqual(
    result.constraintViolations?.map((item) => [item.kind, item.reason]),
    [
      ['MS', 'actual'],
      ['FNLT', 'boundary'],
    ],
  );
  assert.deepEqual(snapshot, before);
});

test('retained logic ALAP places only movable work and rechecks relations', () => {
  const snapshot = input([edge('FS', 0)]);
  snapshot.activities.push(activity('c', 15));
  snapshot.activityConstraints = [
    { project_id: 'p', activity_id: 'a', kind: 'ALAP', day: null },
    { project_id: 'p', activity_id: 'b', kind: 'SNET', day: 120 },
  ];
  const result = analyzeStatusedCpm(snapshot);
  assert.ok(result.calculationPossible, !result.calculationPossible ? result.reason : '');
  const a = result.rows.find((row) => row.id === 'a')!;
  const b = result.rows.find((row) => row.id === 'b')!;
  assert.equal(a.actualStart, 100);
  assert.equal(a.remainingStart, 116);
  assert.equal(a.remainingFinish, 120);
  assert.equal(b.remainingStart, 120);
  assert.equal(result.constraintFeasible, true);
  assert.deepEqual(result.violations, []);
});
