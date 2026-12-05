import type { Snapshot } from '../../core/model.ts';
import type { StatusedResult } from '../../core/statused-cpm.ts';
import { baselinePayload } from '../../core/project-controls.ts';

export type ComparisonSpan = { start: number; end: number; ongoing?: boolean };
export type ScheduleComparison = {
  baseline: ReadonlyMap<string, ComparisonSpan>;
  actual: ReadonlyMap<string, ComparisonSpan>;
  dataDate: number | null;
  forecast?: ReadonlyMap<string, ComparisonSpan>;
  forecastDate?: number;
};

type Inputs = Pick<Snapshot, 'baselines' | 'activeBaselineId' | 'activityProgress' | 'dataDate'>;

export function scheduleComparison(
  snapshot: Inputs,
  result?: StatusedResult,
  forecastDate?: number,
): ScheduleComparison {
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
  const forecast = new Map<string, ComparisonSpan>();
  if (result?.calculationPossible && result.constraintFeasible !== false)
    for (const row of result.rows)
      if (row.remainingStart !== null && row.remainingFinish !== null)
        forecast.set(row.id, { start: row.remainingStart, end: row.remainingFinish });
  return { baseline, actual, forecast, dataDate: snapshot.dataDate, forecastDate };
}
