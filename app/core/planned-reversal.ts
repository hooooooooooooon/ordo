import type { Snapshot } from './model.ts';
import { plannedApplicationPayload, type PlannedApplication } from './planned-apply.ts';
import { forecastInputKey } from './forecast-revision.ts';
import { validateDates } from './timeline.ts';

export const PLANNED_REVERSAL_POLICY = 'exact-head-planned-reversal-v1';
export type PlannedReversal = {
  id: string;
  project_id: string;
  application_id: string;
  source_revision: number;
  reversed_revision: number;
  created_at: string;
  payload_json: string;
};
type Change = ReturnType<typeof plannedApplicationPayload>['changes'][number];
type ReversalPlan =
  { allowed: true; changes: Change[] } | { allowed: false; reason: string };

// A historical restoration, not a new CPM application. In particular the
// pre-application plan may violate the same constraints that prompted Apply.
export function preparePlannedReversal(
  record: PlannedApplication,
  snapshot: Snapshot,
): ReversalPlan {
  try {
    if (record.project_id !== snapshot.project.id) throw Error('Foreign planned application');
    if (snapshot.plannedReversals?.some((r) => r.application_id === record.id))
      throw Error('Planned application already reversed');
    if (snapshot.project.revision !== record.applied_revision)
      throw Error('Planned application is no longer the latest revision');
    const frozen = plannedApplicationPayload(record);
    const current = new Map(snapshot.activities.map((a) => [a.id, a]));
    const started = new Set(
      snapshot.activityProgress
        .filter((p) => p.activity_status !== 'not_started')
        .map((p) => p.activity_id),
    );
    const changes = frozen.changes.map((change) => {
      const a = current.get(change.id);
      if (
        !a ||
        a.project_id !== record.project_id ||
        !a.applicable ||
        started.has(a.id) ||
        a.start_day !== change.after.start_day ||
        a.end_day !== change.after.end_day
      )
        throw Error('Current plan differs from application audit');
      validateDates({ ...a, ...change.before });
      return { id: change.id, before: change.after, after: change.before };
    });
    const patches = new Map(changes.map((c) => [c.id, c.after]));
    const candidate = {
      ...snapshot,
      dataDate: null,
      activities: snapshot.activities.map((a) => ({ ...a, ...patches.get(a.id) })),
    };
    // Reuse the canonical calculation-input comparison, not Forecast results.
    // Data Date is not a Planned calculation input. The exact Revision guard
    // separately excludes any later Data Date or other project edit.
    if (forecastInputKey(candidate) !== forecastInputKey({ ...frozen.inputs, dataDate: null }))
      throw Error('Restored plan differs from frozen calculation inputs');
    return { allowed: true, changes };
  } catch (error) {
    return { allowed: false, reason: String(error) };
  }
}
