import type { Snapshot } from './model.ts';
import { ALL_DAYS, type CalendarPattern } from './calendar.ts';
import { analyzeWorkingCpm } from './working-cpm.ts';

type Inputs = Pick<
  Snapshot,
  | 'activities'
  | 'dependencies'
  | 'calendars'
  | 'calendarExceptions'
  | 'defaultCalendarId'
  | 'activityCalendars'
>;
export function projectCalendarOptions(snapshot: Inputs) {
  const calendars = new Map<string, CalendarPattern>();
  for (const calendar of snapshot.calendars) {
    calendars.set(calendar.id, {
      weekMask: calendar.week_mask,
      exceptions: snapshot.calendarExceptions
        .filter((e) => e.calendar_id === calendar.id)
        .map((e) => ({ day: e.day, working: e.working === 1 })),
    });
  }
  const defaultCalendar =
    snapshot.defaultCalendarId === null ? ALL_DAYS : calendars.get(snapshot.defaultCalendarId);
  if (!defaultCalendar) throw Error('Unknown default calendar');
  return {
    defaultCalendar,
    calendars,
    activityCalendarIds: new Map(
      snapshot.activityCalendars.map((a) => [a.activity_id, a.calendar_id]),
    ),
  };
}

export function analyzeProjectCpm(snapshot: Inputs) {
  return analyzeWorkingCpm(
    snapshot.activities,
    snapshot.dependencies,
    projectCalendarOptions(snapshot),
  );
}
