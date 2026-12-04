import type { Snapshot } from '../../core/model.ts';
import { forecastIsCurrent, forecastPayload } from '../../core/forecast-revision.ts';
import { analyzeStatusedCpm, type StatusedResult } from '../../core/statused-cpm.ts';

export type ForecastDisplay = {
  result?: StatusedResult;
  savedDate?: number;
  name?: string;
  stale?: boolean;
  missingActivities?: number;
  error?: string;
};

// Historical display never recalculates the saved result or mutates the live plan.
// The current actuals and current Baseline remain independent comparison layers.
export function forecastDisplay(snapshot: Snapshot, revisionId?: string): ForecastDisplay {
  if (!revisionId) return { result: analyzeStatusedCpm(snapshot) };
  const record = snapshot.forecastRevisions?.find((r) => r.id === revisionId);
  if (!record || record.project_id !== snapshot.project.id)
    return { error: '저장 Forecast를 찾을 수 없습니다.' };
  try {
    const payload = forecastPayload(record);
    const result = payload.result;
    const date = payload.inputs.dataDate;
    const known = new Set(payload.inputs.activities.map((a) => a.id));
    const live = new Set(snapshot.activities.map((a) => a.id));
    return {
      result,
      savedDate: date ?? undefined,
      name: record.name,
      stale: !forecastIsCurrent(record, snapshot),
      missingActivities: [...known].filter((id) => !live.has(id)).length,
    };
  } catch (error) {
    return { name: record.name, error: String(error) };
  }
}
