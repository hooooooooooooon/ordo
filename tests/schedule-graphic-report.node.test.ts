import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../app/server/store.ts';
import type { Snapshot } from '../app/core/model.ts';
import { buildGraphicComparison } from '../app/core/schedule-graphic-comparison.ts';
import { buildScheduleReport } from '../app/core/schedule-report.ts';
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
  assert.equal(output.monthsPerPage, 1);
  assert.equal(output.rowsPerPage, 2);
  assert.equal(output.dataDate, null);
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

test('graphic comparison uses saved baseline and forecast intervals, not current plan or CPM', () => {
  const store = openStore(':memory:');
  try {
    let p = store.command({ op: 'create', name: 'Graphic comparison' }) as Snapshot;
    const command = (op: string, fields: object = {}) =>
      store.command({
        op,
        project: p.project.id,
        revision: p.project.revision,
        ...fields,
      }) as Snapshot;
    const jan = toDay('2028-01-31');
    const feb = toDay('2028-02-10');
    const apr = toDay('2028-04-03');
    p = command('save', {
      table: 'activities',
      patches: [
        { id: 'a', name: 'Complete', group_name: '건축', start_day: jan, end_day: jan + 2 },
        { id: 'b', name: 'Remaining', group_name: '건축', start_day: feb + 4, end_day: feb + 8 },
      ],
    });
    p = command('data_date', { data_date: feb });
    p = command('progress_save', {
      patch: {
        activity_id: 'a',
        actual_start: jan - 1,
        actual_finish: jan + 1,
        original_duration: 2,
        remaining_duration: 0,
        progress: 100,
        activity_status: 'complete',
      },
    });
    p = command('baseline_create', { name: 'Frozen baseline' });
    p = command('forecast_save', { name: 'Frozen forecast' });
    const selection = {
      baselineId: p.baselines[0]!.id,
      forecastId: p.forecastRevisions![0]!.id,
      actual: true,
    };
    p = command('save', {
      table: 'activities',
      patches: [{ id: 'b', start_day: apr, end_day: apr + 4 }],
    });
    const report = buildScheduleReport(p);
    const comparison = buildGraphicComparison(p, report, selection);
    assert.equal(comparison.legend.length, 3);
    assert.equal(
      comparison.legend.find((entry) => entry.kind === 'forecast')?.sourcePolicy,
      'retained-logic-v1',
    );
    assert.deepEqual(
      comparison.spans.find((span) => span.kind === 'forecast' && span.activityId === 'b'),
      { activityId: 'b', kind: 'forecast', start: feb, end: feb + 4 },
    );
    assert.deepEqual(
      comparison.spans.find((span) => span.kind === 'baseline' && span.activityId === 'b'),
      { activityId: 'b', kind: 'baseline', start: feb + 4, end: feb + 8 },
    );
    assert.deepEqual(
      comparison.spans.find((span) => span.kind === 'actual' && span.activityId === 'a'),
      { activityId: 'a', kind: 'actual', start: jan - 1, end: jan + 1, ongoing: false },
    );
    const graphic = buildGraphicReport(report, 1, 2, comparison);
    assert.deepEqual(
      graphic.pages.map((page) => page.months[0]!.label),
      ['2028-01', '2028-02', '2028-03', '2028-04'],
    );
    const january = graphic.pages[0]!.rows.find((item) => item.row.id === 'a')!;
    const february = graphic.pages[1]!.rows.find((item) => item.row.id === 'a')!;
    assert.equal(
      january.layers.find((layer) => layer.kind === 'baseline')?.bar.continuesAfter,
      true,
    );
    assert.equal(
      february.layers.find((layer) => layer.kind === 'baseline')?.bar.continuesBefore,
      true,
    );
    assert.equal(
      january.layers.find((layer) => layer.kind === 'actual')?.bar.continuesAfter,
      false,
    );
    assert.equal(
      february.layers.some((layer) => layer.kind === 'actual'),
      false,
    );
    assert.equal(graphic.pages[1]!.rows.find((item) => item.row.id === 'b')!.layers.length, 2);
    assert.equal(graphic.pages[1]!.rows.find((item) => item.row.id === 'b')!.bar, null);
    assert.ok(graphic.pages[3]!.rows.find((item) => item.row.id === 'b')!.bar);
    assert.throws(() =>
      buildGraphicComparison(p, report, { ...selection, forecastId: 'unrelated' }),
    );
    assert.throws(() => buildGraphicComparison(p, { ...report, revision: -1 }, selection));
    assert.deepEqual(store.snapshot(p.project.id), p);
  } finally {
    store.db.close();
  }
});
