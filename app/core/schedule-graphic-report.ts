import type { ScheduleReport, ScheduleReportRow } from './schedule-report.ts';
import {
  buildReportTimeline,
  REPORT_SLOTS_PER_MONTH,
  reportDayPosition,
  type ReportMonth,
  type ReportSlot,
} from './schedule-report-timeline.ts';

export type GraphicBar = {
  left: number;
  right: number;
  milestone: boolean;
  continuesBefore: boolean;
  continuesAfter: boolean;
};

export type GraphicLayerKind = 'baseline' | 'actual' | 'forecast';
export type GraphicSpan = {
  activityId: string;
  kind: GraphicLayerKind;
  start: number;
  end: number;
  ongoing?: boolean;
};
export type GraphicComparison = {
  legend: { kind: GraphicLayerKind; label: string; sourcePolicy?: string }[];
  spans: GraphicSpan[];
};

export type GraphicReportPage = {
  number: number;
  period: number;
  rowBand: number;
  months: ReportMonth[];
  slots: ReportSlot[];
  rows: {
    row: ScheduleReportRow;
    bar: GraphicBar | null;
    layers: { kind: GraphicLayerKind; bar: GraphicBar; ongoing: boolean }[];
  }[];
};

export type GraphicReport = {
  projectName: string;
  revision: number;
  policy: string;
  dataDate: number | null;
  monthsPerPage: number;
  rowsPerPage: number;
  legend: GraphicComparison['legend'];
  pages: GraphicReportPage[];
};

export const GRAPHIC_MONTHS_PER_PAGE = 6;
export const GRAPHIC_ROWS_PER_PAGE = 24;
const MAX_PAGES = 2000;

function clipBar(start: number, finish: number, first: number, end: number, milestone: boolean) {
  const visible = milestone ? start >= first && start < end : finish > first && start < end;
  if (!visible) return null;
  return {
    left: Math.max(start, first) - first,
    right: Math.min(finish, end) - first,
    milestone,
    continuesBefore: start < first,
    continuesAfter: finish > end,
  };
}

// Pure report projection: coordinates are local slot units, not editor pixels.
// All row bands repeat across each time period, including rows with no visible bar.
export function buildGraphicReport(
  report: ScheduleReport,
  monthsPerPage = GRAPHIC_MONTHS_PER_PAGE,
  rowsPerPage = GRAPHIC_ROWS_PER_PAGE,
  comparison: GraphicComparison = { legend: [], spans: [] },
): GraphicReport {
  if (!Number.isSafeInteger(monthsPerPage) || monthsPerPage < 1)
    throw Error('Invalid graphic period size');
  if (!Number.isSafeInteger(rowsPerPage) || rowsPerPage < 1)
    throw Error('Invalid graphic row size');
  const byId = new Map(report.rows.map((row) => [row.id, row]));
  const additional = comparison.spans.map((span) => {
    const row = byId.get(span.activityId);
    if (!row) throw Error('Unknown report comparison activity');
    return { ...row, start: span.start, end: span.end, milestone: span.start === span.end };
  });
  const timeline = buildReportTimeline({ ...report, rows: [...report.rows, ...additional] });
  const pages: GraphicReportPage[] = [];
  const result = {
    projectName: report.projectName,
    revision: report.revision,
    policy: timeline.policy,
    dataDate: report.dataDate,
    monthsPerPage,
    rowsPerPage,
    legend: comparison.legend.map((entry) => ({ ...entry })),
    pages,
  };
  if (!report.rows.length) return result;
  const periods = Math.ceil(timeline.months.length / monthsPerPage);
  const bands = Math.ceil(report.rows.length / rowsPerPage);
  if (periods * bands > MAX_PAGES) throw Error('Graphic report exceeds page limit');

  const byActivity = new Map<string, GraphicSpan[]>();
  for (const span of comparison.spans) {
    const items = byActivity.get(span.activityId) ?? [];
    if (items.some((item) => item.kind === span.kind)) throw Error('Duplicate comparison span');
    items.push(span);
    byActivity.set(span.activityId, items);
  }
  const intervals = report.rows.map((row) => ({
    row,
    start: reportDayPosition(timeline, row.start),
    end: reportDayPosition(timeline, row.end),
    layers: (byActivity.get(row.id) ?? []).map((span) => ({
      ...span,
      left: reportDayPosition(timeline, span.start),
      right: reportDayPosition(timeline, span.end),
    })),
  }));
  for (let period = 0; period < periods; period++) {
    const monthOffset = period * monthsPerPage;
    const months = timeline.months.slice(monthOffset, monthOffset + monthsPerPage);
    const first = monthOffset * REPORT_SLOTS_PER_MONTH;
    const end = first + months.length * REPORT_SLOTS_PER_MONTH;
    const slots = timeline.slots.slice(first, end);
    for (let band = 0; band < bands; band++) {
      const rows = intervals.slice(band * rowsPerPage, (band + 1) * rowsPerPage).map((item) => ({
        row: { ...item.row },
        bar: clipBar(item.start, item.end, first, end, item.row.milestone),
        layers: item.layers.flatMap((span) => {
          const bar = clipBar(span.left, span.right, first, end, span.start === span.end);
          return bar ? [{ kind: span.kind, bar, ongoing: span.ongoing ?? false }] : [];
        }),
      }));
      pages.push({
        number: pages.length + 1,
        period: period + 1,
        rowBand: band + 1,
        months: months.map((month) => ({ ...month, firstSlot: month.firstSlot - first })),
        slots: slots.map((slot) => ({ ...slot })),
        rows,
      });
    }
  }
  return result;
}
