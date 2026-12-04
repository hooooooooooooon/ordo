import type { Activity, Snapshot } from './model.ts';
import type { ForecastApplication } from './forecast-apply.ts';
import { checkDay } from './calendar.ts';
import { validateDates } from './timeline.ts';
import { forecastPayload } from './forecast-revision.ts';

type Interval = Pick<Activity, 'start_day' | 'end_day'>;
export type ApplicationChange = { id: string; before: Interval; after: Interval };
export type ApplicationPayload = {
  changes: ApplicationChange[];
  excluded: { id: string; reason: 'not-applicable' | 'complete' | 'in-progress' }[];
};
export type ForecastReversal = {
  id: string;
  project_id: string;
  application_id: string;
  source_revision: number;
  reversed_revision: number;
  created_at: string;
  payload_json: string;
};
type ReversalPlan =
  { allowed: true; changes: ApplicationChange[] } | { allowed: false; reason: string };

function interval(value: Interval) {
  checkDay(value.start_day);
  checkDay(value.end_day);
  if (value.end_day < value.start_day) throw Error('Invalid audit interval');
  return { start_day: value.start_day, end_day: value.end_day };
}

export function applicationPayload(record: ForecastApplication): ApplicationPayload {
  const payload = JSON.parse(record.payload_json) as ApplicationPayload;
  if (
    !Array.isArray(payload.changes) ||
    !payload.changes.length ||
    !Array.isArray(payload.excluded)
  )
    throw Error('Invalid application audit');
  const ids = new Set<string>();
  for (const change of payload.changes) {
    if (typeof change.id !== 'string' || !change.id || ids.has(change.id))
      throw Error('Invalid audit activity');
    ids.add(change.id);
    interval(change.before);
    interval(change.after);
  }
  for (const item of payload.excluded) {
    if (
      typeof item.id !== 'string' ||
      !item.id ||
      ids.has(item.id) ||
      !['not-applicable', 'complete', 'in-progress'].includes(item.reason)
    )
      throw Error('Invalid audit exclusion');
    ids.add(item.id);
  }
  return payload;
}

// Initial reversal contract: exact head only. A later edit, even to an
// unrelated entity, requires a future explicit reconciliation workflow.
export function prepareForecastReversal(
  record: ForecastApplication,
  snapshot: Snapshot,
): ReversalPlan {
  try {
    if (record.project_id !== snapshot.project.id) throw Error('Foreign application');
    if (snapshot.forecastReversals?.some((r) => r.application_id === record.id))
      throw Error('Application already reversed');
    if (
      record.applied_revision !== record.source_revision + 1 ||
      snapshot.project.revision !== record.applied_revision
    )
      throw Error('Application is no longer the latest project revision');
    const saved = snapshot.forecastRevisions?.find((r) => r.id === record.forecast_id);
    if (!saved || saved.project_id !== record.project_id) throw Error('Forecast revision missing');
    const frozen = forecastPayload(saved);
    if (!frozen.result.calculationPossible) throw Error('Invalid applied forecast');
    const original = new Map(frozen.inputs.activities.map((a) => [a.id, a]));
    const forecastRows = new Map(frozen.result.rows.map((r) => [r.id, r]));
    const current = new Map(snapshot.activities.map((a) => [a.id, a]));
    const progress = new Map(snapshot.activityProgress.map((p) => [p.activity_id, p]));
    const payload = applicationPayload(record);
    const changes = payload.changes.map((change) => {
      const a = current.get(change.id);
      const before = original.get(change.id);
      const calculated = forecastRows.get(change.id);
      if (
        !a ||
        !before ||
        !calculated ||
        a.project_id !== record.project_id ||
        !a.applicable ||
        (progress.get(a.id)?.actual_start ?? null) !== null ||
        a.start_day !== change.after.start_day ||
        a.end_day !== change.after.end_day ||
        before.start_day !== change.before.start_day ||
        before.end_day !== change.before.end_day ||
        calculated.remainingStart !== change.after.start_day ||
        calculated.remainingFinish !== change.after.end_day
      )
        throw Error('Application audit no longer matches plan');
      validateDates({ ...a, ...change.before });
      return { id: change.id, before: change.after, after: change.before };
    });
    return { allowed: true, changes };
  } catch (error) {
    return { allowed: false, reason: String(error) };
  }
}
