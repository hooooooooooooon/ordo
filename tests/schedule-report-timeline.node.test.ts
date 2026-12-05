import test from 'node:test';
import assert from 'node:assert/strict';
import { toDay } from '../app/core/model.ts';
import type { ScheduleReport, ScheduleReportRow } from '../app/core/schedule-report.ts';
import {
  buildReportTimeline,
  reportDayPosition,
  reportOccupiedSlots,
} from '../app/core/schedule-report-timeline.ts';

function row(start: string, end: string, milestone = false): ScheduleReportRow {
  return {
    id: start,
    wbsCode: null,
    activityCode: null,
    discipline: '건축',
    name: 'Activity',
    start: toDay(start),
    end: toDay(end),
    milestone,
  };
}

function report(rows: ScheduleReportRow[]): ScheduleReport {
  return { projectId: 'p', projectName: 'Report', revision: 1, dataDate: null, rows };
}

test('report grid covers real leap-month boundaries without changing stored intervals', () => {
  const rows = [
    row('2028-01-31', '2028-03-01'),
    row('2028-03-01', '2028-03-01', true),
    row('2028-04-30', '2028-05-01'),
  ];
  const input = report(rows);
  const before = structuredClone(input);
  const timeline = buildReportTimeline(input);
  assert.deepEqual(
    timeline.months.map((m) => [m.label, m.end - m.start, m.firstSlot]),
    [
      ['2028-01', 31, 0],
      ['2028-02', 29, 8],
      ['2028-03', 31, 16],
      ['2028-04', 30, 24],
    ],
  );
  assert.equal(timeline.slots.length, 32);
  for (const [i, slot] of timeline.slots.entries()) {
    assert.ok(slot.end - slot.start >= 3 && slot.end - slot.start <= 4);
    if (i) assert.equal(slot.start, timeline.slots[i - 1]!.end);
    assert.equal(reportDayPosition(timeline, slot.start), i);
  }
  assert.equal(reportDayPosition(timeline, toDay('2028-05-01')), 32);
  assert.ok(reportDayPosition(timeline, toDay('2028-01-31')) > 7);
  assert.deepEqual(reportOccupiedSlots(timeline, rows[0]!), { first: 7, end: 16 });
  assert.deepEqual(reportOccupiedSlots(timeline, rows[1]!), { first: 16, end: 17 });
  assert.deepEqual(reportOccupiedSlots(timeline, rows[2]!), { first: 31, end: 32 });
  assert.deepEqual(input, before);
});

test('report timeline handles non-leap February, an empty report and capacity limits', () => {
  const input = report([row('2027-02-01', '2027-03-01')]);
  const timeline = buildReportTimeline(input);
  assert.equal(timeline.months.length, 1);
  assert.equal(timeline.months[0]!.end - timeline.months[0]!.start, 28);
  assert.equal(reportDayPosition(timeline, toDay('2027-03-01')), 8);
  assert.deepEqual(buildReportTimeline(report([])).slots, []);
  assert.throws(() => buildReportTimeline(report([row('2027-01-01', '2027-03-01')]), 1));
  assert.throws(() => buildReportTimeline(report([row('2027-01-01', '2027-01-01')])));
  assert.throws(() => reportDayPosition(timeline, toDay('2027-01-31')));
});
