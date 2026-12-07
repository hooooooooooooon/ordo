import { checkDay } from './calendar.ts';
import type { Activity, Snapshot } from './model.ts';

export type ProgressStatus = 'not_started' | 'in_progress' | 'complete';
export type ProgressRecord = {
  project_id: string;
  activity_id: string;
  actual_start: number | null;
  actual_finish: number | null;
  original_duration: number;
  remaining_duration: number;
  progress: number;
  activity_status: ProgressStatus;
};
export type ProgressPatch = Omit<ProgressRecord, 'project_id'>;
export type BaselineRecord = {
  id: string;
  project_id: string;
  name: string;
  created_at: string;
  source_revision: number;
  payload_json: string;
};
export type BaselinePayload = Pick<
  Snapshot,
  | 'activities'
  | 'dependencies'
  | 'calendars'
  | 'calendarExceptions'
  | 'defaultCalendarId'
  | 'activityCalendars'
  | 'activityControls'
  | 'wbs'
>;

export function validateProgress(
  activity: Pick<Activity, 'milestone'>,
  dataDate: number | null,
  input: ProgressPatch,
) {
  const {
    actual_start: start,
    actual_finish: finish,
    original_duration: original,
    remaining_duration: remaining,
    progress,
    activity_status: status,
  } = input;
  if (dataDate !== null) checkDay(dataDate);
  if (start !== null) checkDay(start);
  if (finish !== null) checkDay(finish);
  if (
    !Number.isSafeInteger(original) ||
    !Number.isSafeInteger(remaining) ||
    original < 0 ||
    remaining < 0 ||
    !Number.isInteger(progress) ||
    progress < 0 ||
    progress > 100
  )
    throw Error('Invalid progress or duration');
  const milestone = activity.milestone === 1;
  if (milestone ? original !== 0 || remaining !== 0 : original === 0)
    throw Error('Invalid original or milestone duration');
  if (
    (start !== null && (dataDate === null || start > dataDate)) ||
    (finish !== null && (dataDate === null || finish > dataDate))
  )
    throw Error('Actual date exceeds or requires Data Date');
  if (status === 'not_started') {
    if (start !== null || finish !== null || progress !== 0 || (!milestone && remaining === 0))
      throw Error('Invalid not-started progress');
  } else if (status === 'in_progress') {
    if (milestone || start === null || finish !== null || progress === 100 || remaining === 0)
      throw Error('Invalid in-progress activity');
  } else if (status === 'complete') {
    if (
      start === null ||
      finish === null ||
      (milestone ? start !== finish : start >= finish) ||
      remaining !== 0 ||
      progress !== 100
    )
      throw Error('Invalid completed activity');
  } else throw Error('Unknown activity progress status');
}

export function captureBaseline(snapshot: BaselinePayload): BaselinePayload {
  const {
    activities,
    dependencies,
    calendars,
    calendarExceptions,
    defaultCalendarId,
    activityCalendars,
    activityControls,
    wbs,
  } = snapshot;
  return structuredClone({
    activities,
    dependencies,
    calendars,
    calendarExceptions,
    defaultCalendarId,
    activityCalendars,
    activityControls,
    wbs,
  });
}

export function baselinePayload(record: BaselineRecord): BaselinePayload {
  return JSON.parse(record.payload_json) as BaselinePayload;
}

// Positive civil-day variance means the current saved plan is later.
// Absence of a baseline activity is distinct from zero variance.
export function baselineVariance(
  current: Pick<Activity, 'id' | 'start_day' | 'end_day'>,
  baseline: Pick<Activity, 'id' | 'start_day' | 'end_day'> | undefined,
) {
  if (!baseline || baseline.id !== current.id) return null;
  return {
    start: current.start_day - baseline.start_day,
    finish: current.end_day - baseline.end_day,
  };
}
