import type { Activity, Snapshot } from './model.ts';
import type { ForecastApplication } from './forecast-apply.ts';
import { checkDay } from './calendar.ts';
import { validateDates } from './timeline.ts';
import { forecastInputKey, forecastPayload, type ForecastRevision } from './forecast-revision.ts';

type Interval = Pick<Activity, 'start_day' | 'end_day'>;
export type ApplicationChange = { id: string; before: Interval; after: Interval };
export type ApplicationPayload = {
  audit_version?: 2;
  activity_names?: { id: string; name: string }[];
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
  if (payload.audit_version !== undefined || payload.activity_names !== undefined) {
    if (
      payload.audit_version !== 2 ||
      !Array.isArray(payload.activity_names) ||
      payload.activity_names.length !== ids.size
    )
      throw Error('Invalid application name evidence');
    const pending = new Set(ids);
    for (const entry of payload.activity_names) {
      if (
        !entry ||
        !pending.delete(entry.id) ||
        typeof entry.name !== 'string' ||
        !entry.name.trim()
      )
        throw Error('Invalid application name evidence');
    }
  }
  return payload;
}

// Validate historical evidence against the frozen policy result, not today's
// calculation engine or current plan. Unchanged unstarted activities are not
// audit changes; every excluded activity must still be accounted for.
function checkedApplication(
  record: ForecastApplication,
  saved: ForecastRevision,
  projectId: string,
) {
  if (
    !record.id ||
    !saved.id ||
    !projectId ||
    record.project_id !== projectId ||
    saved.project_id !== projectId ||
    record.forecast_id !== saved.id ||
    !Number.isSafeInteger(saved.source_revision) ||
    saved.source_revision < 0 ||
    !Number.isSafeInteger(record.source_revision) ||
    record.source_revision <= saved.source_revision ||
    !Number.isSafeInteger(record.applied_revision) ||
    record.applied_revision !== record.source_revision + 1
  )
    throw Error('Invalid forecast application link or revision');
  const frozen = forecastPayload(saved);
  const result = frozen.result;
  if (
    !result.calculationPossible ||
    result.constraintFeasible === false ||
    (result.targetOverrunDays ?? 0) > 0 ||
    result.violations.length ||
    result.rows.some((r) => (r.totalFloat ?? 0) < 0 || (r.targetTotalFloat ?? 0) < 0)
  )
    throw Error('Invalid applied forecast');
  const activities = new Map(frozen.inputs.activities.map((a) => [a.id, a]));
  const progress = new Map(frozen.inputs.activityProgress.map((p) => [p.activity_id, p]));
  const rows = new Map(result.rows.map((row) => [row.id, row]));
  if (
    activities.size !== frozen.inputs.activities.length ||
    progress.size !== frozen.inputs.activityProgress.length ||
    [...progress.keys()].some((id) => !activities.has(id))
  )
    throw Error('Invalid frozen activity or progress');
  const changes = new Map<string, ApplicationChange>();
  const exclusions = new Map<string, ApplicationPayload['excluded'][number]['reason']>();
  for (const a of activities.values()) {
    validateDates(a);
    const status = progress.get(a.id)?.activity_status;
    if (!a.applicable || status === 'complete' || status === 'in_progress') {
      exclusions.set(
        a.id,
        !a.applicable ? 'not-applicable' : status === 'complete' ? 'complete' : 'in-progress',
      );
      continue;
    }
    const row = rows.get(a.id);
    if (
      !row ||
      row.actualStart !== null ||
      row.actualFinish !== null ||
      row.remainingStart === null ||
      row.remainingFinish === null
    )
      throw Error('Missing frozen application endpoints');
    const before = { start_day: a.start_day, end_day: a.end_day };
    const after = { start_day: row.remainingStart, end_day: row.remainingFinish };
    validateDates({ ...a, ...after });
    if (before.start_day !== after.start_day || before.end_day !== after.end_day)
      changes.set(a.id, { id: a.id, before, after });
  }
  const payload = applicationPayload(record);
  if (payload.changes.length !== changes.size || payload.excluded.length !== exclusions.size)
    throw Error('Incomplete forecast application audit');
  for (const change of payload.changes) {
    const expected = changes.get(change.id);
    if (
      !expected ||
      expected.before.start_day !== change.before.start_day ||
      expected.before.end_day !== change.before.end_day ||
      expected.after.start_day !== change.after.start_day ||
      expected.after.end_day !== change.after.end_day
    )
      throw Error('Application differs from frozen forecast');
  }
  for (const excluded of payload.excluded)
    if (exclusions.get(excluded.id) !== excluded.reason)
      throw Error('Exclusion differs from frozen forecast');
  return {
    payload,
    frozen,
    names: payload.activity_names ?? frozen.inputs.activities.map(({ id, name }) => ({ id, name })),
    nameSource: payload.activity_names ? ('application' as const) : ('forecast' as const),
  };
}

export function readForecastApplication(
  record: ForecastApplication,
  saved: ForecastRevision,
  projectId: string,
) {
  try {
    return { ok: true as const, ...checkedApplication(record, saved, projectId) };
  } catch (error) {
    return { ok: false as const, error: String(error) };
  }
}

export function readForecastReversal(
  record: ForecastReversal,
  application: ForecastApplication,
  saved: ForecastRevision,
  projectId: string,
) {
  try {
    if (
      !record.id ||
      record.project_id !== projectId ||
      record.application_id !== application.id ||
      record.source_revision !== application.applied_revision ||
      !Number.isSafeInteger(record.reversed_revision) ||
      record.reversed_revision !== record.source_revision + 1
    )
      throw Error('Invalid forecast reversal link or revision');
    const original = checkedApplication(application, saved, projectId);
    // Legacy exact-head reversal payload has no independent policy tag.
    const payload = JSON.parse(record.payload_json) as { changes: ApplicationChange[] };
    const expected = new Map(original.payload.changes.map((change) => [change.id, change]));
    if (!Array.isArray(payload?.changes) || payload.changes.length !== expected.size)
      throw Error('Incomplete forecast reversal audit');
    for (const change of payload.changes) {
      const source = expected.get(change.id);
      if (
        !source ||
        change.before.start_day !== source.after.start_day ||
        change.before.end_day !== source.after.end_day ||
        change.after.start_day !== source.before.start_day ||
        change.after.end_day !== source.before.end_day
      )
        throw Error('Reversal differs from original forecast application');
      expected.delete(change.id);
    }
    return {
      ok: true as const,
      changes: payload.changes,
      frozen: original.frozen,
      names: original.names,
      nameSource: original.nameSource,
    };
  } catch (error) {
    return { ok: false as const, error: String(error) };
  }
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
    const { frozen, payload } = checkedApplication(record, saved, snapshot.project.id);
    if (!frozen.result.calculationPossible) throw Error('Invalid applied forecast');
    const original = new Map(frozen.inputs.activities.map((a) => [a.id, a]));
    const forecastRows = new Map(frozen.result.rows.map((r) => [r.id, r]));
    const current = new Map(snapshot.activities.map((a) => [a.id, a]));
    const progress = new Map(snapshot.activityProgress.map((p) => [p.activity_id, p]));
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
    const patches = new Map(changes.map((change) => [change.id, change.after]));
    const candidate = {
      ...snapshot,
      activities: snapshot.activities.map((a) => ({ ...a, ...patches.get(a.id) })),
    };
    if (forecastInputKey(candidate) !== forecastInputKey(frozen.inputs))
      throw Error('Restored plan differs from frozen forecast inputs');
    return { allowed: true, changes };
  } catch (error) {
    return { allowed: false, reason: String(error) };
  }
}
