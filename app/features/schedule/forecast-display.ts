import type { Snapshot } from '../../core/model.ts';
import { forecastIsCurrent, forecastPayload } from '../../core/forecast-revision.ts';
import { analyzeStatusedCpm, type StatusedResult } from '../../core/statused-cpm.ts';
import { checkDay } from '../../core/calendar.ts';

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
    if (date === null) throw Error('Missing saved Data Date');
    checkDay(date);
    const known = new Set(payload.inputs.activities.map((a) => a.id));
    const live = new Set(snapshot.activities.map((a) => a.id));
    if (result.calculationPossible) {
      if (result.dataDate !== date) throw Error('Forecast Data Date mismatch');
      const seen = new Set<string>();
      for (const row of result.rows) {
        if (!known.has(row.id) || seen.has(row.id)) throw Error('Invalid forecast activity');
        seen.add(row.id);
        const start = row.remainingStart;
        const end = row.remainingFinish;
        if (start !== null && end !== null) {
          checkDay(start);
          checkDay(end);
          if (end < start) throw Error('Invalid forecast interval');
        } else if (start !== end) throw Error('Incomplete forecast interval');
      }
    }
    return {
      result,
      savedDate: date,
      name: record.name,
      stale: !forecastIsCurrent(record, snapshot),
      missingActivities: [...known].filter((id) => !live.has(id)).length,
    };
  } catch (error) {
    return { name: record.name, error: String(error) };
  }
}
