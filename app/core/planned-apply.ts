import type { Snapshot } from './model.ts';
import type { CpmResult } from './cpm.ts';
import { analyzeProjectCpm } from './project-cpm.ts';
import { checkDay } from './calendar.ts';
import { validateDates } from './timeline.ts';

export const PLANNED_APPLY_POLICY = 'constrained-placement-v1';

export type PlannedApplication = {
  id: string;
  project_id: string;
  source_revision: number;
  applied_revision: number;
  created_at: string;
  payload_json: string;
};

type Interval = { start_day: number; end_day: number };
type Change = { id: string; before: Interval; after: Interval };
type Plan =
  { allowed: true; changes: Change[]; result: CpmResult } | { allowed: false; reason: string };

function validate(result: CpmResult) {
  if (
    result.constraintFeasible !== true ||
    result.constraintViolations?.length ||
    result.placementViolations?.length ||
    (result.targetOverrunDays ?? 0) > 0 ||
    result.rows.some((r) => r.totalFloat < 0 || (r.targetTotalFloat ?? 0) < 0)
  )
    throw Error('Constrained Planned CPM is infeasible');
}

// A distinct authority: only scheduled placement from the current revision,
// never a Forecast, baseline or date patch supplied by the caller.
export function preparePlannedApply(snapshot: Snapshot): Plan {
  try {
    if (!snapshot.activityConstraints?.length) throw Error('No constraints to apply');
    const result = analyzeProjectCpm(snapshot);
    validate(result);
    const byId = new Map(snapshot.activities.map((a) => [a.id, a]));
    const started = new Set(
      snapshot.activityProgress
        .filter((p) => p.activity_status !== 'not_started')
        .map((p) => p.activity_id),
    );
    const changes: Change[] = [];
    for (const row of result.rows) {
      const a = byId.get(row.id);
      if (!a || !a.applicable || a.project_id !== snapshot.project.id)
        throw Error('Invalid planned activity');
      const start = row.scheduledStart;
      const end = row.scheduledFinish;
      if (start === undefined || end === undefined) throw Error('Missing scheduled placement');
      if (a.start_day === start && a.end_day === end) continue;
      if (started.has(a.id)) throw Error('Planned placement would move started activity');
      changes.push({
        id: a.id,
        before: { start_day: a.start_day, end_day: a.end_day },
        after: { start_day: start, end_day: end },
      });
    }
    if (!changes.length) throw Error('No plan changes');
    const patches = new Map(changes.map((c) => [c.id, c.after]));
    const checked = analyzeProjectCpm({
      ...snapshot,
      activities: snapshot.activities.map((a) => ({ ...a, ...patches.get(a.id) })),
    });
    validate(checked);
    if (checked.violations.length) throw Error('Stored plan would violate relationships');
    const next = new Map(checked.rows.map((row) => [row.id, row]));
    for (const row of result.rows) {
      const item = next.get(row.id);
      if (
        !item ||
        item.duration !== row.duration ||
        item.scheduledStart !== row.scheduledStart ||
        item.scheduledFinish !== row.scheduledFinish
      )
        throw Error('Planned placement is not stable after application');
    }
    return { allowed: true, changes, result };
  } catch (error) {
    return { allowed: false, reason: String(error) };
  }
}

export type PlannedApplicationPayload = {
  policy: typeof PLANNED_APPLY_POLICY;
  inputs: Pick<
    Snapshot,
    | 'activities'
    | 'dependencies'
    | 'calendars'
    | 'calendarExceptions'
    | 'defaultCalendarId'
    | 'activityCalendars'
    | 'activityConstraints'
    | 'activityProgress'
    | 'targetFinishDay'
  >;
  result: CpmResult;
  changes: Change[];
};

// Read frozen evidence without recalculating under a potentially newer policy.
export function plannedApplicationPayload(record: PlannedApplication): PlannedApplicationPayload {
  if (
    !Number.isSafeInteger(record.source_revision) ||
    record.source_revision < 0 ||
    !Number.isSafeInteger(record.applied_revision) ||
    record.applied_revision !== record.source_revision + 1
  )
    throw Error('Invalid planned application revision');
  const payload = JSON.parse(record.payload_json) as PlannedApplicationPayload;
  if (payload?.policy !== PLANNED_APPLY_POLICY) throw Error('Unsupported planned policy');
  const { inputs, result, changes } = payload;
  for (const rows of [
    inputs.activities,
    inputs.dependencies,
    inputs.calendars,
    inputs.calendarExceptions,
    inputs.activityCalendars,
    inputs.activityConstraints,
    inputs.activityProgress,
  ]) {
    if (!Array.isArray(rows) || rows.some((row) => row?.project_id !== record.project_id))
      throw Error('Invalid or foreign planned input');
  }
  if (inputs.targetFinishDay !== null) checkDay(inputs.targetFinishDay!);
  const activities = new Map(inputs.activities.map((a) => [a.id, a]));
  if (activities.size !== inputs.activities.length) throw Error('Duplicate planned activity');
  const expected = new Map<string, Change>();
  const seen = new Set<string>();
  const started = new Set(
    inputs.activityProgress
      .filter((p) => p.activity_status !== 'not_started')
      .map((p) => p.activity_id),
  );
  validate(result);
  if (result.targetFinish !== (inputs.targetFinishDay ?? undefined))
    throw Error('Invalid planned target');
  for (const row of result.rows) {
    const a = activities.get(row.id);
    if (!a?.applicable || seen.has(row.id)) throw Error('Invalid planned result activity');
    seen.add(row.id);
    if (a.milestone !== 0 && a.milestone !== 1) throw Error('Invalid planned milestone');
    validateDates(a);
    if (row.scheduledStart === undefined || row.scheduledFinish === undefined)
      throw Error('Missing frozen placement');
    const before = { start_day: a.start_day, end_day: a.end_day };
    const after = { start_day: row.scheduledStart, end_day: row.scheduledFinish };
    validateDates({ ...a, ...after });
    if (before.start_day !== after.start_day || before.end_day !== after.end_day) {
      if (started.has(a.id)) throw Error('Frozen placement moves started activity');
      expected.set(a.id, { id: a.id, before, after });
    }
  }
  if (seen.size !== inputs.activities.filter((a) => a.applicable).length)
    throw Error('Incomplete planned result');
  if (!Array.isArray(changes) || !changes.length || changes.length !== expected.size)
    throw Error('Incomplete planned changes');
  for (const change of changes) {
    const original = expected.get(change.id);
    if (
      !original ||
      original.before.start_day !== change.before.start_day ||
      original.before.end_day !== change.before.end_day ||
      original.after.start_day !== change.after.start_day ||
      original.after.end_day !== change.after.end_day
    )
      throw Error('Planned change differs from frozen evidence');
    expected.delete(change.id);
  }
  return payload;
}

export function readPlannedApplication(record: PlannedApplication) {
  try {
    return { ok: true as const, payload: plannedApplicationPayload(record) };
  } catch (error) {
    return { ok: false as const, error: String(error) };
  }
}
