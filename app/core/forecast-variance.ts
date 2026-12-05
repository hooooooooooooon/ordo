import type { Activity } from './model.ts';
import type { StatusedRow } from './statused-cpm.ts';

// Civil-day endpoint variances against the selected Baseline, not Float or
// working-day duration. Do not infer actual dates from calculated dates.
export function forecastVariance(
  row: StatusedRow,
  baseline: Pick<Activity, 'id' | 'start_day' | 'end_day'> | undefined,
) {
  if (!baseline || baseline.id !== row.id) return null;
  return {
    actualStart: row.actualStart === null ? null : row.actualStart - baseline.start_day,
    actualFinish: row.actualFinish === null ? null : row.actualFinish - baseline.end_day,
    forecastStart: row.actualStart === null ? row.calculatedStart - baseline.start_day : null,
    forecastFinish: row.actualFinish === null ? row.calculatedFinish - baseline.end_day : null,
  };
}
