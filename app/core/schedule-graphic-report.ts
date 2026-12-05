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

export type GraphicReportPage = {
  number: number;
  period: number;
  rowBand: number;
  months: ReportMonth[];
  slots: ReportSlot[];
  rows: { row: ScheduleReportRow; bar: GraphicBar | null }[];
};

export type GraphicReport = {
  projectName: string;
  revision: number;
  policy: string;
  pages: GraphicReportPage[];
};

export const GRAPHIC_MONTHS_PER_PAGE = 6;
export const GRAPHIC_ROWS_PER_PAGE = 24;
const MAX_PAGES = 2000;

// Pure report projection: coordinates are local slot units, not editor pixels.
// All row bands repeat across each time period, including rows with no visible bar.
export function buildGraphicReport(
  report: ScheduleReport,
  monthsPerPage = GRAPHIC_MONTHS_PER_PAGE,
  rowsPerPage = GRAPHIC_ROWS_PER_PAGE,
): GraphicReport {
  if (!Number.isSafeInteger(monthsPerPage) || monthsPerPage < 1)
    throw Error('Invalid graphic period size');
  if (!Number.isSafeInteger(rowsPerPage) || rowsPerPage < 1)
    throw Error('Invalid graphic row size');
  const timeline = buildReportTimeline(report);
  const pages: GraphicReportPage[] = [];
  const result = {
    projectName: report.projectName,
    revision: report.revision,
    policy: timeline.policy,
    pages,
  };
  if (!report.rows.length) return result;
  const periods = Math.ceil(timeline.months.length / monthsPerPage);
  const bands = Math.ceil(report.rows.length / rowsPerPage);
  if (periods * bands > MAX_PAGES) throw Error('Graphic report exceeds page limit');

  const intervals = report.rows.map((row) => ({
    row,
    start: reportDayPosition(timeline, row.start),
    end: reportDayPosition(timeline, row.end),
  }));
  for (let period = 0; period < periods; period++) {
    const monthOffset = period * monthsPerPage;
    const months = timeline.months.slice(monthOffset, monthOffset + monthsPerPage);
    const first = monthOffset * REPORT_SLOTS_PER_MONTH;
    const end = first + months.length * REPORT_SLOTS_PER_MONTH;
    const slots = timeline.slots.slice(first, end);
    for (let band = 0; band < bands; band++) {
      const rows = intervals.slice(band * rowsPerPage, (band + 1) * rowsPerPage).map((item) => {
        const { row, start, end: finish } = item;
        const visible = row.milestone
          ? start >= first && start < end
          : finish > first && start < end;
        const bar: GraphicBar | null = visible
          ? {
              left: Math.max(start, first) - first,
              right: Math.min(finish, end) - first,
              milestone: row.milestone,
              continuesBefore: start < first,
              continuesAfter: finish > end,
            }
          : null;
        return { row: { ...row }, bar };
      });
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
