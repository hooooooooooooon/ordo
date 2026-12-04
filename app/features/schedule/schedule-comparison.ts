import type { Snapshot } from '../../core/model.ts';
import { baselinePayload } from '../../core/project-controls.ts';

export type ComparisonSpan = { start: number; end: number; ongoing?: boolean };
export type ScheduleComparison = {
  baseline: ReadonlyMap<string, ComparisonSpan>;
  actual: ReadonlyMap<string, ComparisonSpan>;
  dataDate: number | null;
};

type Inputs = Pick<Snapshot, 'baselines' | 'activeBaselineId' | 'activityProgress' | 'dataDate'>;

export function scheduleComparison(snapshot: Inputs): ScheduleComparison {
  const active = snapshot.baselines.find((b) => b.id === snapshot.activeBaselineId);
  const baseline = new Map<string, ComparisonSpan>();
  if (active)
    for (const a of baselinePayload(active).activities)
      baseline.set(a.id, { start: a.start_day, end: a.end_day });
  const actual = new Map<string, ComparisonSpan>();
  for (const p of snapshot.activityProgress) {
    if (p.actual_start === null) continue;
    const end = p.actual_finish ?? snapshot.dataDate;
    if (end === null || end < p.actual_start) continue;
    actual.set(p.activity_id, {
      start: p.actual_start,
      end,
      ongoing: p.actual_finish === null,
    });
  }
  return { baseline, actual, dataDate: snapshot.dataDate };
}
