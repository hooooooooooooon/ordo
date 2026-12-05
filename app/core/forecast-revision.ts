import type { Snapshot } from './model.ts';
import { checkDay } from './calendar.ts';
import { analyzeStatusedCpm, type StatusedResult } from './statused-cpm.ts';

export const FORECAST_POLICY = 'retained-logic-v1' as const;
export const TARGET_FORECAST_POLICY = 'retained-logic-target-v2' as const;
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
  | 'targetFinishDay'
>;
export type ForecastPayload = {
  policy: typeof FORECAST_POLICY | typeof TARGET_FORECAST_POLICY;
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
    ...(snapshot.targetFinishDay == null ? {} : { targetFinishDay: snapshot.targetFinishDay }),
  });
}

// Compare calculation inputs, not project revision, names, presentation order,
// baseline selection or other project metadata. Array order is not authority.
export function forecastInputKey(inputs: ForecastInputs): string {
  const rows = <T>(items: readonly T[]) => items.map((item) => JSON.stringify(item)).sort();
  return JSON.stringify({
    dataDate: inputs.dataDate,
    targetFinishDay: inputs.targetFinishDay ?? null,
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

// Explicit policy dispatch is the calculation boundary. The current two
// policies share the retained-logic kernel but have distinct target contracts.
// A future incompatible kernel must receive its own policy, not replace these
// implementations. Historical readers never invoke this calculation.
export function calculateForecastForPolicy(
  policy: ForecastPayload['policy'],
  inputs: ForecastInputs,
): StatusedResult {
  switch (policy) {
    case FORECAST_POLICY:
      if (inputs.targetFinishDay != null) throw Error('Unexpected legacy target finish');
      return analyzeStatusedCpm(inputs);
    case TARGET_FORECAST_POLICY:
      if (inputs.targetFinishDay == null) throw Error('Missing target finish input');
      return analyzeStatusedCpm(inputs);
    default:
      throw Error('Unsupported forecast policy');
  }
}

export function captureForecast(snapshot: ForecastInputs): ForecastPayload {
  const inputs = captureForecastInputs(snapshot);
  const policy = inputs.targetFinishDay == null ? FORECAST_POLICY : TARGET_FORECAST_POLICY;
  return { policy, inputs, result: calculateForecastForPolicy(policy, inputs) };
}

function uniqueKeys(keys: string[]) {
  if (keys.some((key) => typeof key !== 'string' || !key) || new Set(keys).size !== keys.length)
    throw Error('Duplicate or invalid frozen input identity');
  return new Set(keys);
}

// Check frozen referential evidence without recalculating any historical result.
function validateFrozenReferences(inputs: ForecastInputs) {
  const activities = uniqueKeys(inputs.activities.map((a) => a.id));
  const calendars = uniqueKeys(inputs.calendars.map((c) => c.id));
  uniqueKeys(inputs.dependencies.map((d) => d.id));
  uniqueKeys(inputs.activityProgress.map((p) => p.activity_id));
  uniqueKeys(inputs.activityCalendars.map((a) => a.activity_id));
  uniqueKeys(inputs.calendarExceptions.map((e) => JSON.stringify([e.calendar_id, e.day])));
  uniqueKeys(
    (inputs.activityConstraints ?? []).map((c) => JSON.stringify([c.activity_id, c.kind])),
  );
  if (
    (inputs.defaultCalendarId !== null && !calendars.has(inputs.defaultCalendarId)) ||
    inputs.dependencies.some(
      (d) => !activities.has(d.predecessor_id) || !activities.has(d.successor_id),
    ) ||
    inputs.activityProgress.some((p) => !activities.has(p.activity_id)) ||
    inputs.activityCalendars.some(
      (a) => !activities.has(a.activity_id) || !calendars.has(a.calendar_id),
    ) ||
    inputs.calendarExceptions.some((e) => !calendars.has(e.calendar_id)) ||
    (inputs.activityConstraints ?? []).some((c) => !activities.has(c.activity_id))
  )
    throw Error('Unrelated frozen input identity');
}

export function forecastPayload(record: ForecastRevision): ForecastPayload {
  const payload = JSON.parse(record.payload_json) as ForecastPayload;
  if (payload?.policy !== FORECAST_POLICY && payload?.policy !== TARGET_FORECAST_POLICY)
    throw Error('Unsupported forecast policy');
  const { inputs, result } = payload;
  const target = inputs.targetFinishDay;
  if (payload.policy === TARGET_FORECAST_POLICY) {
    if (target == null) throw Error('Missing target finish input');
    checkDay(target);
  } else if (target != null) throw Error('Unexpected legacy target finish');
  const collections = [
    inputs.activities,
    inputs.dependencies,
    inputs.calendars,
    inputs.calendarExceptions,
    inputs.activityCalendars,
    inputs.activityProgress,
    inputs.activityConstraints ?? [],
  ];
  for (const rows of collections) {
    if (!Array.isArray(rows) || rows.some((row) => row?.project_id !== record.project_id))
      throw Error('Invalid or foreign forecast input');
  }
  validateFrozenReferences(inputs);
  if (inputs.dataDate !== null) checkDay(inputs.dataDate);
  if (result.applyAllowed !== false) throw Error('Invalid forecast authority');
  if (result.calculationPossible === false) {
    if (typeof result.reason !== 'string') throw Error('Invalid forecast failure');
    return payload;
  }
  if (result.calculationPossible !== true || result.dataDate !== inputs.dataDate)
    throw Error('Invalid forecast calculation');
  checkDay(result.dataDate);
  if (target != null) {
    if (
      result.targetFinish !== target ||
      result.targetOverrunDays !==
        (result.finish === null ? null : Math.max(0, result.finish - target))
    )
      throw Error('Invalid target finish result');
  } else if (result.targetFinish !== undefined || result.targetOverrunDays !== undefined)
    throw Error('Unexpected legacy target finish result');
  const expected = new Set(inputs.activities.filter((a) => a.applicable).map((a) => a.id));
  const seen = new Set<string>();
  let finish: number | null = null;
  for (const row of result.rows) {
    if (!expected.has(row.id) || seen.has(row.id)) throw Error('Invalid forecast activity');
    seen.add(row.id);
    checkDay(row.calculatedStart);
    checkDay(row.calculatedFinish);
    for (const day of [row.actualStart, row.actualFinish, row.remainingStart, row.remainingFinish])
      if (day !== null) checkDay(day);
    if (
      row.calculatedFinish < row.calculatedStart ||
      (row.remainingStart === null) !== (row.remainingFinish === null) ||
      (row.remainingStart !== null &&
        row.remainingFinish !== null &&
        row.remainingFinish < row.remainingStart) ||
      !Number.isSafeInteger(row.remainingDuration) ||
      row.remainingDuration < 0 ||
      !['reported', 'unreported-plan'].includes(row.durationSource) ||
      typeof row.outOfSequence !== 'boolean'
    )
      throw Error('Invalid forecast interval');
    for (const value of [row.totalFloat, row.freeFloat, row.negativeFloat ?? null])
      if (value !== null && !Number.isSafeInteger(value)) throw Error('Invalid forecast float');
    if (target != null) {
      if (row.remainingStart === null) {
        if (row.targetTotalFloat !== null || row.targetNegativeFloat !== null)
          throw Error('Completed activity has target float');
      } else if (
        typeof row.targetTotalFloat !== 'number' ||
        !Number.isSafeInteger(row.targetTotalFloat) ||
        row.targetNegativeFloat !== Math.min(0, row.targetTotalFloat)
      )
        throw Error('Invalid target float');
    } else if (row.targetTotalFloat !== undefined || row.targetNegativeFloat !== undefined)
      throw Error('Unexpected legacy target float');
    finish = finish === null ? row.calculatedFinish : Math.max(finish, row.calculatedFinish);
  }
  if (seen.size !== expected.size || result.finish !== finish)
    throw Error('Incomplete forecast result');
  const edges = new Map(inputs.dependencies.map((edge) => [edge.id, edge]));
  const expectedExcluded = new Set(
    inputs.dependencies
      .filter((edge) => !expected.has(edge.predecessor_id) || !expected.has(edge.successor_id))
      .map((edge) => edge.id),
  );
  if (!Array.isArray(result.excludedEdges)) throw Error('Invalid excluded relationship');
  const excluded = uniqueKeys(result.excludedEdges);
  if (
    excluded.size !== expectedExcluded.size ||
    [...excluded].some((id) => !expectedExcluded.has(id))
  )
    throw Error('Invalid excluded relationship');
  const rows = new Map(result.rows.map((row) => [row.id, row]));
  const violations = new Set<string>();
  for (const violation of result.violations) {
    const edge = edges.get(violation.relationshipId);
    const row = rows.get(violation.activityId);
    if (
      !edge ||
      !row ||
      edge.successor_id !== row.id ||
      excluded.has(edge.id) ||
      violations.has(edge.id) ||
      !['actual', 'forecast'].includes(violation.source)
    )
      throw Error('Invalid forecast relationship violation');
    const fixed = edge.kind[1] === 'S' ? row.actualStart : row.actualFinish;
    checkDay(violation.required);
    checkDay(violation.actual);
    if (fixed !== violation.actual || violation.required <= violation.actual)
      throw Error('Invalid forecast relationship boundary');
    violations.add(edge.id);
  }
  if (result.constraintFeasible !== undefined && typeof result.constraintFeasible !== 'boolean')
    throw Error('Invalid constraint feasibility');
  for (const violation of result.constraintViolations ?? []) {
    if (!seen.has(violation.activityId)) throw Error('Invalid forecast constraint violation');
    checkDay(violation.required);
    checkDay(violation.calculated);
  }
  return payload;
}

export function forecastIsCurrent(record: ForecastRevision, snapshot: Snapshot): boolean {
  if (record.project_id !== snapshot.project.id) return false;
  const payload = forecastPayload(record);
  return forecastInputKey(payload.inputs) === forecastInputKey(snapshot);
}

export function readForecast(record: ForecastRevision) {
  try {
    return { ok: true as const, payload: forecastPayload(record) };
  } catch (error) {
    return { ok: false as const, error: String(error) };
  }
}
