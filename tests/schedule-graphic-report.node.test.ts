import test from 'node:test';
import assert from 'node:assert/strict';
import { toDay } from '../app/core/model.ts';
import type { ScheduleReport, ScheduleReportRow } from '../app/core/schedule-report.ts';
import { buildGraphicReport } from '../app/core/schedule-graphic-report.ts';

function row(id: string, start: string, end: string, milestone = false): ScheduleReportRow {
  return {
    id,
    wbsCode: null,
    activityCode: null,
    discipline: '건축',
    name: id,
    start: toDay(start),
    end: toDay(end),
    milestone,
  };
}

function report(rows: ScheduleReportRow[]): ScheduleReport {
  return { projectId: 'p', projectName: 'Report', revision: 7, dataDate: null, rows };
}

test('graphic pages clip exact dates and assign a boundary milestone only once', () => {
  const input = report([
    row('cross', '2028-01-31', '2028-02-03'),
    row('boundary', '2028-02-01', '2028-02-01', true),
    row('end', '2028-01-30', '2028-02-01'),
  ]);
  const before = structuredClone(input);
  const output = buildGraphicReport(input, 1, 2);
  assert.equal(output.revision, 7);
  assert.deepEqual(
    output.pages.map((p) => [p.number, p.period, p.rowBand, p.months[0]!.label]),
    [
      [1, 1, 1, '2028-01'],
      [2, 1, 2, '2028-01'],
      [3, 2, 1, '2028-02'],
      [4, 2, 2, '2028-02'],
    ],
  );
  assert.deepEqual(output.pages[0]!.rows[0]!.bar, {
    left: 7.75,
    right: 8,
    milestone: false,
    continuesBefore: false,
    continuesAfter: true,
  });
  assert.equal(output.pages[0]!.rows[1]!.bar, null);
  const continued = output.pages[2]!.rows[0]!.bar!;
  assert.ok(Math.abs(continued.right - 2 / 3) < 1e-10);
  assert.deepEqual(
    { ...continued, right: 0 },
    {
      left: 0,
      right: 0,
      milestone: false,
      continuesBefore: true,
      continuesAfter: false,
    },
  );
  assert.deepEqual(output.pages[2]!.rows[1]!.bar, {
    left: 0,
    right: 0,
    milestone: true,
    continuesBefore: false,
    continuesAfter: false,
  });
  assert.equal(output.pages[1]!.rows[0]!.bar?.continuesAfter, false);
  assert.equal(output.pages[3]!.rows[0]!.bar, null);
  assert.equal(output.pages[2]!.months[0]!.firstSlot, 0);
  assert.equal(output.pages[2]!.slots.at(-1)!.end, toDay('2028-03-01'));
  assert.deepEqual(input, before);
});

test('graphic reports reject invalid pagination and preserve empty reports', () => {
  assert.deepEqual(buildGraphicReport(report([])).pages, []);
  assert.throws(() => buildGraphicReport(report([]), 0));
  assert.throws(() => buildGraphicReport(report([]), 1, 1.5));
});
