import type { Snapshot } from './model.ts';
import type { CpmResult } from './cpm.ts';
import { analyzeProjectCpm } from './project-cpm.ts';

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
  | { allowed: true; changes: Change[]; result: CpmResult }
  | { allowed: false; reason: string };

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
