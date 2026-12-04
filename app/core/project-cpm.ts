import type { Snapshot } from './model.ts';
import type { ConstraintInput } from './constraints.ts';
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
  | 'activityConstraints'
  | 'targetFinishDay'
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

export function projectConstraintInputs(
  snapshot: Pick<Inputs, 'activities' | 'activityConstraints'>,
) {
  const constraints = new Map<string, ConstraintInput[]>();
  const activities = new Map(snapshot.activities.map((item) => [item.id, item]));
  for (const item of snapshot.activityConstraints ?? []) {
    if (activities.get(item.activity_id)?.project_id !== item.project_id)
      throw Error('Invalid constraint project or activity');
    const list = constraints.get(item.activity_id) ?? [];
    list.push(item);
    constraints.set(item.activity_id, list);
  }
  return constraints;
}

export function analyzeProjectCpm(snapshot: Inputs) {
  return analyzeWorkingCpm(snapshot.activities, snapshot.dependencies, {
    ...projectCalendarOptions(snapshot),
    constraints: projectConstraintInputs(snapshot),
    targetFinish: snapshot.targetFinishDay ?? undefined,
  });
}
