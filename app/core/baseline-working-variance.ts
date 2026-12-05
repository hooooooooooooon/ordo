import { compileCalendar, type CompiledCalendar } from './calendar.ts';
import type { Activity } from './model.ts';
import { projectCalendarOptions } from './project-cpm.ts';
import type { BaselinePayload } from './project-controls.ts';
import type { StatusedRow } from './statused-cpm.ts';

type Interval = Pick<Activity, 'id' | 'start_day' | 'end_day'>;

function signedCount(calendar: CompiledCalendar, from: number, to: number) {
  return to >= from ? calendar.count(from, to) : -calendar.count(to, from) || 0;
}

// All comparisons use the baseline activity's frozen calendar. Never fall back
// to live assignments; missing baseline matches are not zero variance.
export function baselineWorkingComparisons(baseline: BaselinePayload) {
  const options = projectCalendarOptions(baseline);
  const fallback = compileCalendar(options.defaultCalendar);
  const calendars = new Map(
    [...options.calendars].map(([id, pattern]) => [id, compileCalendar(pattern)]),
  );
  const activities = new Map(baseline.activities.map((activity) => [activity.id, activity]));
  function reference(id: string) {
    const activity = activities.get(id);
    if (!activity) return null;
    const calendarId = options.activityCalendarIds.get(id);
    const calendar = calendarId === undefined ? fallback : calendars.get(calendarId);
    if (!calendar) throw Error('Unknown frozen activity calendar');
    return {
      activity,
      calendar,
      duration: calendar.count(activity.start_day, activity.end_day),
    };
  }
  function planned(current: Interval) {
    const ref = reference(current.id);
    if (!ref) return null;
    const { activity, calendar, duration } = ref;
    return {
      baselineDuration: duration,
      plannedDuration: calendar.count(current.start_day, current.end_day),
      durationVariance: calendar.count(current.start_day, current.end_day) - duration,
      startVariance: signedCount(calendar, activity.start_day, current.start_day),
      finishVariance: signedCount(calendar, activity.end_day, current.end_day),
    };
  }
  function statused(row: StatusedRow) {
    const ref = reference(row.id);
    if (!ref) return null;
    const { activity, calendar, duration } = ref;
    const actualElapsed =
      row.actualStart === null || row.actualFinish === null
        ? null
        : calendar.count(row.actualStart, row.actualFinish);
    const forecastElapsed =
      row.actualFinish === null ? calendar.count(row.calculatedStart, row.calculatedFinish) : null;
    return {
      baselineDuration: duration,
      actualElapsed,
      actualDurationVariance: actualElapsed === null ? null : actualElapsed - duration,
      forecastElapsed,
      forecastDurationVariance: forecastElapsed === null ? null : forecastElapsed - duration,
      actualStart:
        row.actualStart === null
          ? null
          : signedCount(calendar, activity.start_day, row.actualStart),
      actualFinish:
        row.actualFinish === null
          ? null
          : signedCount(calendar, activity.end_day, row.actualFinish),
      forecastStart:
        row.actualStart === null
          ? signedCount(calendar, activity.start_day, row.calculatedStart)
          : null,
      forecastFinish:
        row.actualFinish === null
          ? signedCount(calendar, activity.end_day, row.calculatedFinish)
          : null,
    };
  }
  return { planned, statused };
}
