import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL_DAYS, WEEKDAYS } from '../app/core/calendar.ts';
import { analyzeWorkingCpm } from '../app/core/working-cpm.ts';
import type { CpmActivity, CpmEdge } from '../app/core/cpm.ts';
import type { ConstraintInput } from '../app/core/constraints.ts';
import { toDay } from '../app/core/model.ts';

const day = toDay('2026-12-04');
const activity = (id: string, duration: number): CpmActivity => ({
  id,
  start_day: day,
  end_day: day + duration,
  applicable: 1,
  milestone: Number(duration === 0),
});
const fs = (from: string, to: string): CpmEdge => ({
  id: from + to,
  predecessor_id: from,
  successor_id: to,
  kind: 'FS',
  lag_days: 0,
});

test('lower and upper bounds propagate and negative float remains signed', () => {
  const activities = [activity('a', 2), activity('b', 2)];
  const constraints = new Map<string, ConstraintInput[]>([
    ['a', [{ kind: 'SNET', day: day + 1 }]],
    ['b', [{ kind: 'FNLT', day: day + 4 }]],
  ]);
  const result = analyzeWorkingCpm(activities, [fs('a', 'b')], {
    defaultCalendar: ALL_DAYS,
    constraints,
  });
  assert.equal(result.rows[0]?.earlyStart, day + 1);
  assert.equal(result.rows[1]?.earlyFinish, day + 5);
  assert.equal(result.rows[0]?.negativeFloat, -1);
  assert.equal(result.rows[1]?.negativeFloat, -1);
  assert.equal(result.constraintFeasible, false);
  assert.equal(result.constraintViolations?.[0]?.kind, 'FNLT');
  assert.equal(result.constraintViolations?.[0]?.calculated, day + 5);
  assert.deepEqual(result.placementViolations, []);
});

test('ALAP places work late without breaking an ASAP successor', () => {
  const activities = [activity('a', 2), activity('b', 1), activity('c', 10)];
  const constraints = new Map<string, ConstraintInput[]>([
    ['a', [{ kind: 'ALAP', day: null }]],
    ['b', [{ kind: 'SNET', day: day + 5 }]],
  ]);
  const result = analyzeWorkingCpm(activities, [fs('a', 'b')], { constraints });
  assert.equal(result.rows[0]?.earlyStart, day);
  assert.equal(result.rows[0]?.lateStart, day + 7);
  assert.equal(result.rows[0]?.scheduledStart, day + 3);
  assert.equal(result.rows[0]?.scheduledFinish, day + 5);
  assert.equal(result.rows[1]?.scheduledStart, day + 5);
  assert.equal(result.constraintFeasible, true);
  assert.deepEqual(result.placementViolations, []);
});

test('mandatory finish uses exclusive finish and rejects impossible calendar dates', () => {
  const activities = [activity('a', 1)];
  const constraints = new Map<string, ConstraintInput[]>([['a', [{ kind: 'MF', day: day + 1 }]]]);
  const result = analyzeWorkingCpm(activities, [], {
    defaultCalendar: WEEKDAYS,
    constraints,
  });
  assert.equal(result.constraintFeasible, true);
  assert.equal(result.rows[0]?.scheduledFinish, day + 1);
  constraints.set('a', [{ kind: 'MF', day: day + 2 }]);
  const impossible = analyzeWorkingCpm(activities, [], {
    defaultCalendar: WEEKDAYS,
    constraints,
  });
  assert.equal(impossible.constraintFeasible, false);
  assert.equal(impossible.constraintViolations?.[0]?.reason, 'calendar');
});

test('simultaneous mandatory start and finish preserve duration or report an infeasible window', () => {
  const activities = [activity('a', 2), activity('b', 1)];
  const constraints = new Map<string, ConstraintInput[]>([
    [
      'a',
      [
        { kind: 'MS', day: day + 1 },
        { kind: 'MF', day: day + 3 },
      ],
    ],
    ['b', [{ kind: 'ASAP', day: null }]],
  ]);
  const result = analyzeWorkingCpm(activities, [fs('a', 'b')], { constraints });
  assert.equal(result.constraintFeasible, true);
  assert.equal(result.rows[0]?.scheduledStart, day + 1);
  assert.equal(result.rows[0]?.scheduledFinish, day + 3);
  assert.equal(result.rows[1]?.scheduledStart, day + 3);
  constraints.set('a', [
    { kind: 'MS', day: day + 1 },
    { kind: 'MF', day: day + 4 },
  ]);
  const invalid = analyzeWorkingCpm(activities, [fs('a', 'b')], { constraints });
  assert.equal(invalid.constraintFeasible, false);
  assert.equal(invalid.rows[0]?.negativeFloat, -1);
  assert.equal(invalid.constraintViolations?.[0]?.kind, 'MS');
  assert.equal(invalid.rows[0]?.scheduledStart, day + 2);
  assert.equal(invalid.rows[0]?.scheduledFinish, day + 4);
  assert.deepEqual(invalid.placementViolations, []);
});
