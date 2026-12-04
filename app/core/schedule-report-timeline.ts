import { DAY_MS, fromDay } from './model.ts';
import type { ScheduleReport, ScheduleReportRow } from './schedule-report.ts';

// A reporting grid is not a work calendar or the editable SVG date axis.
// Each Gregorian month is given four nominal weeks / eight equal visual slots.
export const REPORT_SLOTS_PER_MONTH = 8;
export const REPORT_TIMELINE_POLICY = 'gregorian-month-8-slots-v1';

export type ReportSlot = {
  start: number;
  end: number;
};
export type ReportMonth = ReportSlot & {
  label: string;
  firstSlot: number;
};
export type ReportTimeline = {
  policy: typeof REPORT_TIMELINE_POLICY;
  months: ReportMonth[];
  slots: ReportSlot[];
};

function monthStart(day: number) {
  const date = new Date(day * DAY_MS);
  date.setUTCDate(1);
  return date.getTime() / DAY_MS;
}

function nextMonth(day: number) {
  const date = new Date(day * DAY_MS);
  date.setUTCMonth(date.getUTCMonth() + 1);
  return date.getTime() / DAY_MS;
}

export function buildReportTimeline(report: ScheduleReport, maxMonths = 2047): ReportTimeline {
  const timeline: ReportTimeline = {
    policy: REPORT_TIMELINE_POLICY,
    months: [],
    slots: [],
  };
  if (!Number.isInteger(maxMonths) || maxMonths < 1) throw Error('Invalid report month limit');
  if (!report.rows.length) return timeline;
  let first = Infinity;
  let last = -Infinity;
  for (const row of report.rows) {
    if (
      !Number.isInteger(row.start) ||
      !Number.isInteger(row.end) ||
      !Number.isFinite(row.start * DAY_MS) ||
      !Number.isFinite(row.end * DAY_MS) ||
      (row.milestone ? row.end !== row.start : row.end <= row.start)
    )
      throw Error('Invalid report interval');
    first = Math.min(first, row.start);
    // A milestone at a month boundary belongs to the new month. A normal
    // activity ending at that boundary does not occupy the new month.
    last = Math.max(last, row.milestone ? row.start : row.end - 1);
  }
  let start = monthStart(first);
  if (!Number.isFinite(start) || !Number.isFinite(monthStart(last)))
    throw Error('Invalid report date');
  while (start <= last) {
    if (timeline.months.length >= maxMonths) throw Error('Report exceeds month limit');
    const end = nextMonth(start);
    if (!Number.isFinite(end) || end <= start) throw Error('Invalid report month boundary');
    timeline.months.push({
      start,
      end,
      label: fromDay(start).slice(0, 7),
      firstSlot: timeline.slots.length,
    });
    // Integer civil-day boundaries preserve the entire month without
    // inventing or discarding dates in 28, 29, 30 or 31-day months.
    for (let i = 0; i < REPORT_SLOTS_PER_MONTH; i++) {
      timeline.slots.push({
        start: start + Math.floor(((end - start) * i) / REPORT_SLOTS_PER_MONTH),
        end: start + Math.floor(((end - start) * (i + 1)) / REPORT_SLOTS_PER_MONTH),
      });
    }
    start = end;
  }
  return timeline;
}

function containingSlot(timeline: ReportTimeline, day: number) {
  let lo = 0;
  let hi = timeline.slots.length;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    const slot = timeline.slots[mid]!;
    if (day < slot.start) hi = mid;
    else if (day >= slot.end) lo = mid + 1;
    else return mid;
  }
  throw Error('Date outside report timeline');
}

// Exact day coordinate on the compressed report axis, in slot-width units.
// The exclusive end of the final month is a valid boundary.
export function reportDayPosition(timeline: ReportTimeline, day: number): number {
  if (!Number.isInteger(day)) throw Error('Invalid report day');
  if (timeline.slots.length && day === timeline.slots.at(-1)!.end)
    return timeline.slots.length;
  const index = containingSlot(timeline, day);
  const slot = timeline.slots[index]!;
  return index + (day - slot.start) / (slot.end - slot.start);
}

// A cell-based output occupies any slot intersecting the interval.
// Graphic outputs may instead use the exact fractional boundary coordinates.
export function reportOccupiedSlots(timeline: ReportTimeline, row: ScheduleReportRow) {
  const first = containingSlot(timeline, row.start);
  const last = containingSlot(timeline, row.milestone ? row.start : row.end - 1);
  return { first, end: last + 1 };
}
