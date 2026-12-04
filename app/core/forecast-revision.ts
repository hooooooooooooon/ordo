import type { Snapshot } from './model.ts';
import { analyzeStatusedCpm, type StatusedResult } from './statused-cpm.ts';

export const FORECAST_POLICY = 'retained-logic-v1' as const;
export type ForecastInputs = Pick<
  Snapshot,
  | 'activities'
  | 'dependencies'
  | 'calendars'
  | 'calendarExceptions'
  | 'defaultCalendarId'
  | 'activityCalendars'
  | 'dataDate'
  | 'activityProgress'
  | 'activityConstraints'
>;
export type ForecastPayload = {
  policy: typeof FORECAST_POLICY;
  inputs: ForecastInputs;
  result: StatusedResult;
};
export type ForecastRevision = {
  id: string;
  project_id: string;
  name: string;
  source_revision: number;
  created_at: string;
  payload_json: string;
};

export function captureForecastInputs(snapshot: ForecastInputs): ForecastInputs {
  const {
    activities,
    dependencies,
    calendars,
    calendarExceptions,
    defaultCalendarId,
    activityCalendars,
    dataDate,
    activityProgress,
    activityConstraints,
  } = snapshot;
  return structuredClone({
    activities,
    dependencies,
    calendars,
    calendarExceptions,
    defaultCalendarId,
    activityCalendars,
    dataDate,
    activityProgress,
    activityConstraints: activityConstraints ?? [],
  });
}

// Compare calculation inputs, not project revision, names, presentation order,
// baseline selection or other project metadata. Array order is not authority.
export function forecastInputKey(inputs: ForecastInputs): string {
  const rows = <T>(items: readonly T[]) => items.map((item) => JSON.stringify(item)).sort();
  return JSON.stringify({
    dataDate: inputs.dataDate,
    defaultCalendarId: inputs.defaultCalendarId,
    activities: rows(
      inputs.activities.map(({ id, project_id, start_day, end_day, milestone, applicable }) => [
        id,
        project_id,
        start_day,
        end_day,
        milestone,
        applicable,
      ]),
    ),
    dependencies: rows(
      inputs.dependencies.map(
        ({ id, project_id, predecessor_id, successor_id, kind, lag_days }) => [
          id,
          project_id,
          predecessor_id,
          successor_id,
          kind,
          lag_days,
        ],
      ),
    ),
    calendars: rows(
      inputs.calendars.map(({ id, project_id, week_mask }) => [id, project_id, week_mask]),
    ),
    exceptions: rows(
      inputs.calendarExceptions.map(({ project_id, calendar_id, day, working }) => [
        project_id,
        calendar_id,
        day,
        working,
      ]),
    ),
    assignments: rows(
      inputs.activityCalendars.map(({ project_id, activity_id, calendar_id }) => [
        project_id,
        activity_id,
        calendar_id,
      ]),
    ),
    progress: rows(
      inputs.activityProgress.map((p) => [
        p.project_id,
        p.activity_id,
        p.activity_status,
        p.actual_start,
        p.actual_finish,
        p.original_duration,
        p.remaining_duration,
        p.progress,
      ]),
    ),
    constraints: rows(
      (inputs.activityConstraints ?? []).map(({ project_id, activity_id, kind, day }) => [
        project_id,
        activity_id,
        kind,
        day,
      ]),
    ),
  });
}

export function captureForecast(snapshot: ForecastInputs): ForecastPayload {
  const inputs = captureForecastInputs(snapshot);
  return { policy: FORECAST_POLICY, inputs, result: analyzeStatusedCpm(inputs) };
}

export function forecastPayload(record: ForecastRevision): ForecastPayload {
  const payload = JSON.parse(record.payload_json) as ForecastPayload;
  if (payload.policy !== FORECAST_POLICY) throw Error('Unsupported forecast policy');
  return payload;
}

export function forecastIsCurrent(record: ForecastRevision, snapshot: Snapshot): boolean {
  if (record.project_id !== snapshot.project.id) return false;
  const payload = forecastPayload(record);
  return forecastInputKey(payload.inputs) === forecastInputKey(snapshot);
}
