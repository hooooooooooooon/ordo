import test from 'node:test';
import assert from 'node:assert/strict';
import { baselineWorkingComparisons } from '../app/core/baseline-working-variance.ts';
import type { BaselinePayload } from '../app/core/project-controls.ts';
import type { StatusedRow } from '../app/core/statused-cpm.ts';
import type { Activity } from '../app/core/model.ts';

test('frozen exception and assignment govern signed endpoint and duration variances', () => {
  const a: Activity = {
    id: 'a',
    project_id: 'p',
    group_name: '건축',
    name: 'Design',
    start_day: 4,
    end_day: 11,
    milestone: 0,
    sort_order: 0,
    applicable: 1,
    printable: 1,
    status: '',
    note: '',
  };
  const baseline: BaselinePayload = {
    activities: [a],
    dependencies: [],
    calendars: [{ id: 'c', project_id: 'p', name: 'Weekdays', week_mask: 31 }],
    calendarExceptions: [{ project_id: 'p', calendar_id: 'c', day: 7, working: 0 }],
    defaultCalendarId: null,
    activityCalendars: [{ project_id: 'p', activity_id: 'a', calendar_id: 'c' }],
    activityControls: [],
    wbs: [],
  };
  const comparison = baselineWorkingComparisons(baseline);
  assert.deepEqual(comparison.planned({ ...a, start_day: 3, end_day: 12 }), {
    baselineDuration: 4,
    plannedDuration: 5,
    durationVariance: 1,
    startVariance: 0,
    finishVariance: 1,
  });
  const row: StatusedRow = {
    id: 'a',
    actualStart: 5,
    actualFinish: null,
    calculatedStart: 5,
    calculatedFinish: 12,
    remainingStart: 10,
    remainingFinish: 12,
    remainingDuration: 2,
    durationSource: 'reported',
    totalFloat: 0,
    freeFloat: 0,
    outOfSequence: false,
  };
  const predicted = comparison.statused(row)!;
  assert.equal(predicted.actualElapsed, null);
  assert.equal(predicted.actualStart, 1);
  assert.equal(predicted.forecastStart, null);
  assert.equal(predicted.forecastFinish, 1);
  assert.equal(predicted.forecastDurationVariance, 0);
  const completed = comparison.statused({ ...row, actualFinish: 12 })!;
  assert.equal(completed.forecastElapsed, null);
  assert.equal(completed.actualDurationVariance, 0);
  assert.equal(completed.actualFinish, 1);
  assert.equal(comparison.planned({ ...a, id: 'new' }), null);
});
