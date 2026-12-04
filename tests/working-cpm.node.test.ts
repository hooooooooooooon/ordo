import test from 'node:test';
import assert from 'node:assert/strict';
import { toDay } from '../app/core/model.ts';
import { ALL_DAYS, WEEKDAYS, compileCalendar } from '../app/core/calendar.ts';
import { analyzeCpm, type CpmActivity, type CpmEdge } from '../app/core/cpm.ts';
import type { ConstraintInput } from '../app/core/constraints.ts';
import { analyzeWorkingCpm } from '../app/core/working-cpm.ts';

const d = toDay;
const a = (id: string, start: string, end: string): CpmActivity => ({
  id,
  start_day: d(start),
  end_day: d(end),
  applicable: 1,
  milestone: Number(start === end),
});
const edge = (from: string, to: string, kind: string, lag = 0): CpmEdge => ({
  id: from + to + kind,
  predecessor_id: from,
  successor_id: to,
  kind,
  lag_days: lag,
});
test('working boundaries handle weekends, holidays, weekend openings and signed lag', () => {
  const cal = compileCalendar({
    weekMask: 31,
    exceptions: [
      { day: d('2026-12-07'), working: false },
      { day: d('2026-12-05'), working: true },
    ],
  });
  assert.equal(cal.count(d('2026-12-04'), d('2026-12-09')), 3);
  assert.equal(cal.shift(d('2026-12-04'), 2), d('2026-12-06'));
  assert.equal(cal.next(d('2026-12-06')), d('2026-12-08'));
  assert.equal(cal.shift(d('2026-12-08'), -1), d('2026-12-05'));
  assert.equal(cal.shift(d('2026-12-06'), 0), d('2026-12-06'));
  assert.throws(() => compileCalendar({ weekMask: 0, exceptions: [] }));
  assert.throws(() =>
    compileCalendar({
      weekMask: 31,
      exceptions: [
        { day: 1, working: false },
        { day: 1, working: true },
      ],
    }),
  );
});
test('calendar lag inversion and finish bounds agree with brute force over representative dates', () => {
  const c = compileCalendar({
    weekMask: 31,
    exceptions: [{ day: d('2026-12-07'), working: false }],
  });
  const from = d('2026-12-01'),
    to = d('2026-12-20');
  for (let target = from; target <= to; target++) {
    for (let lag = -4; lag <= 4; lag++) {
      const last = c.latestSourceForLag(target, lag);
      assert.ok(c.shift(last, lag) <= target);
      assert.ok(c.shift(last + 1, lag) > target);
    }
    for (let duration = 0; duration <= 4; duration++) {
      const early = c.earliestStartForFinish(target, duration),
        late = c.latestStartForFinish(target, duration);
      assert.ok(c.finish(early, duration) >= target);
      assert.ok(c.finish(c.previous(early - 1), duration) < target);
      assert.ok(c.finish(late, duration) <= target);
      assert.ok(c.finish(c.next(late + 1), duration) > target);
    }
  }
});
test('all-day working CPM matches original calendar-day CPM for all relationship kinds', () => {
  const activities = [
    a('A', '2026-12-04', '2026-12-08'),
    a('B', '2026-12-04', '2026-12-09'),
    a('C', '2026-12-04', '2026-12-04'),
  ];
  for (const kind of ['FS', 'SS', 'FF', 'SF'])
    for (const lag of [-2, 0, 2]) {
      const edges = [edge('A', 'B', kind, lag), edge('B', 'C', 'FS')];
      assert.deepEqual(
        analyzeWorkingCpm(activities, edges, { defaultCalendar: ALL_DAYS }),
        analyzeCpm(activities, edges),
      );
    }
});
test('mixed-calendar CPM respects successor lag, weekends and workday float without mutating input', () => {
  const activities = [
    a('A', '2026-12-04', '2026-12-05'),
    a('B', '2026-12-04', '2026-12-06'),
    a('C', '2026-12-04', '2026-12-05'),
  ];
  const before = structuredClone(activities);
  const result = analyzeWorkingCpm(activities, [edge('A', 'B', 'FS', 1)], {
    defaultCalendar: WEEKDAYS,
    calendars: new Map([['continuous', ALL_DAYS]]),
    activityCalendarIds: new Map([['B', 'continuous']]),
  });
  assert.equal(result.rows.find((r) => r.id === 'A')?.earlyFinish, d('2026-12-05'));
  assert.equal(result.rows.find((r) => r.id === 'B')?.earlyStart, d('2026-12-06'));
  assert.equal(result.finish, d('2026-12-08'));
  assert.equal(result.rows.find((r) => r.id === 'C')?.totalFloat, 1);
  assert.deepEqual(activities, before);
  assert.throws(() => analyzeWorkingCpm(activities, [edge('A', 'B', 'FS'), edge('B', 'A', 'FS')]));
  assert.throws(() =>
    analyzeWorkingCpm([a('weekend', '2026-12-05', '2026-12-06')], [], {
      defaultCalendar: WEEKDAYS,
    }),
  );
});

test('mixed calendar network preserves natural placement across contractual targets', () => {
  const activities = [
    a('A', '2026-12-04', '2026-12-05'),
    a('B', '2026-12-04', '2026-12-06'),
    a('C', '2026-12-09', '2026-12-09'),
    { ...a('X', '2026-12-04', '2026-12-04'), applicable: 0 },
  ];
  const edges = [
    edge('A', 'B', 'FS', 1),
    edge('A', 'B', 'SS', -1),
    edge('A', 'B', 'FF', -1),
    edge('A', 'B', 'SF', 1),
    edge('B', 'C', 'FS', -1),
    edge('C', 'X', 'FS', 5),
  ];
  const options = {
    defaultCalendar: WEEKDAYS,
    calendars: new Map([
      [
        'shift',
        {
          weekMask: 127,
          exceptions: [
            { day: d('2026-12-05'), working: false },
            { day: d('2026-12-07'), working: false },
          ],
        },
      ],
    ]),
    activityCalendarIds: new Map([['B', 'shift']]),
    constraints: new Map<string, ConstraintInput[]>([
      ['A', [{ kind: 'MS' as const, day: d('2026-12-04') }]],
      ['C', [{ kind: 'MF' as const, day: d('2026-12-09') }]],
    ]),
  };
  const natural = analyzeWorkingCpm(activities, edges, options);
  assert.equal(natural.finish, d('2026-12-09'));
  assert.equal(natural.constraintFeasible, true);
  assert.deepEqual(natural.excludedEdges, ['CXFS']);
  assert.equal(natural.rows.find((r) => r.id === 'B')?.scheduledStart, d('2026-12-08'));
  for (const [target, overrun, float] of [
    ['2026-12-06', 3, -2],
    ['2026-12-09', 0, 0],
    ['2026-12-10', 0, 1],
  ] as const) {
    const result = analyzeWorkingCpm(activities, edges, { ...options, targetFinish: d(target) });
    assert.equal(result.finish, natural.finish);
    assert.equal(result.targetOverrunDays, overrun);
    assert.deepEqual(
      result.rows.map(
        ({ targetTotalFloat: _total, targetNegativeFloat: _negative, ...row }) => row,
      ),
      natural.rows,
    );
    const b = result.rows.find((row) => row.id === 'B')!;
    assert.equal(b.targetTotalFloat, float);
    assert.equal(b.targetNegativeFloat, Math.min(0, float));
  }
  const conflicting = analyzeWorkingCpm(activities, edges, {
    ...options,
    constraints: new Map<string, ConstraintInput[]>([
      ...options.constraints,
      ['B', [{ kind: 'FNLT' as const, day: d('2026-12-07') }]],
    ]),
  });
  assert.equal(conflicting.constraintFeasible, false);
  assert.ok(conflicting.constraintViolations?.some((v) => v.activityId === 'B'));
});
