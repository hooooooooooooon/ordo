import type { ActivityPatch, Snapshot } from './model.ts';
import { analyzeProjectCpm } from './project-cpm.ts';
import {
  calculateForecastForPolicy,
  forecastIsCurrent,
  forecastPayload,
  type ForecastRevision,
} from './forecast-revision.ts';

export type ForecastApplication = {
  id: string;
  project_id: string;
  forecast_id: string;
  source_revision: number;
  applied_revision: number;
  created_at: string;
  payload_json: string;
};

type PlanPatch = Required<Pick<ActivityPatch, 'id' | 'start_day' | 'end_day'>>;

type Exclusion = {
  id: string;
  reason: 'not-applicable' | 'complete' | 'in-progress';
};
export type ForecastApplyPlan =
  | { allowed: true; patches: PlanPatch[]; excluded: Exclusion[] }
  | { allowed: false; reason: string };

// The saved Forecast remains the authority for residual segments. Only work
// without an actual start may be represented by changing the saved plan interval.
export function prepareForecastApply(
  record: ForecastRevision,
  snapshot: Snapshot,
): ForecastApplyPlan {
  try {
    return prepare(record, snapshot);
  } catch (error) {
    return { allowed: false, reason: String(error) };
  }
}

function prepare(record: ForecastRevision, snapshot: Snapshot): ForecastApplyPlan {
  if (!forecastIsCurrent(record, snapshot)) throw Error('Forecast inputs changed');
  const payload = forecastPayload(record);
  const result = payload.result;
  if (!result.calculationPossible) throw Error('Forecast calculation failed');
  if (
    result.constraintFeasible === false ||
    (result.targetOverrunDays ?? 0) > 0 ||
    result.rows.some((row) => (row.targetTotalFloat ?? 0) < 0) ||
    result.violations.length ||
    result.rows.some((row) => (row.totalFloat ?? 0) < 0)
  )
    throw Error('Forecast contains constraint or relationship conflicts');

  // Do not trust stored or client-provided date patches. Reproduce the frozen
  // result with its versioned policy before deriving the transaction inputs.
  if (
    JSON.stringify(calculateForecastForPolicy(payload.policy, payload.inputs)) !==
    JSON.stringify(result)
  )
    throw Error('Forecast result cannot be reproduced');

  const rows = new Map(result.rows.map((row) => [row.id, row]));
  const progress = new Map(snapshot.activityProgress.map((row) => [row.activity_id, row]));
  const patches: PlanPatch[] = [];
  const excluded: Exclusion[] = [];
  for (const activity of snapshot.activities) {
    const row = rows.get(activity.id);
    if (!activity.applicable) {
      if (row) throw Error('Unexpected forecast activity');
      excluded.push({ id: activity.id, reason: 'not-applicable' });
      continue;
    }
    if (!row || activity.project_id !== snapshot.project.id)
      throw Error('Missing or foreign forecast activity');
    rows.delete(activity.id);
    const actual = progress.get(activity.id);
    if (actual?.activity_status === 'complete' || actual?.activity_status === 'in_progress') {
      excluded.push({
        id: activity.id,
        reason: actual.activity_status === 'complete' ? 'complete' : 'in-progress',
      });
      continue;
    }
    if (
      row.actualStart !== null ||
      row.actualFinish !== null ||
      row.remainingStart === null ||
      row.remainingFinish === null
    )
      throw Error('Forecast endpoints cannot be represented in the plan');
    if (activity.start_day !== row.remainingStart || activity.end_day !== row.remainingFinish)
      patches.push({
        id: activity.id,
        start_day: row.remainingStart,
        end_day: row.remainingFinish,
      });
  }
  if (rows.size) throw Error('Unknown forecast activity');
  if (!patches.length) throw Error('No plan changes');
  const byId = new Map(patches.map((patch) => [patch.id, patch]));
  const candidate = {
    ...snapshot,
    activities: snapshot.activities.map((activity) => ({
      ...activity,
      ...byId.get(activity.id),
    })),
  };
  // Plan and actual/forecast relationships are distinct. Reject a partial
  // application that would leave an invalid stored plan relationship.
  if (analyzeProjectCpm(candidate).violations.length)
    throw Error('Applied plan would violate a stored relationship');
  const checked = calculateForecastForPolicy(payload.policy, candidate);
  if (
    !checked.calculationPossible ||
    checked.constraintFeasible === false ||
    (checked.targetOverrunDays ?? 0) > 0 ||
    checked.rows.some((row) => (row.targetTotalFloat ?? 0) < 0) ||
    checked.violations.length ||
    checked.rows.some((row) => (row.totalFloat ?? 0) < 0)
  )
    throw Error('Applied plan would invalidate the forecast');
  const checkedRows = new Map(checked.rows.map((row) => [row.id, row]));
  for (const row of result.rows) {
    const next = checkedRows.get(row.id);
    if (
      !next ||
      next.calculatedStart !== row.calculatedStart ||
      next.calculatedFinish !== row.calculatedFinish ||
      next.remainingStart !== row.remainingStart ||
      next.remainingFinish !== row.remainingFinish
    )
      throw Error('Applied plan would change forecast endpoints');
  }
  return { allowed: true, patches, excluded };
}
