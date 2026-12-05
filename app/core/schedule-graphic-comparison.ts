import { fromDay, type Snapshot } from './model.ts';
import { baselinePayload } from './project-controls.ts';
import { forecastPayload } from './forecast-revision.ts';
import type { ScheduleReport } from './schedule-report.ts';
import type { GraphicComparison } from './schedule-graphic-report.ts';

export type GraphicSelection = {
  baselineId: string;
  forecastId: string;
  actual: boolean;
};

// Compare only printable current rows by stable Activity identity. The frozen
// intervals and source metadata never come from the editable chart or live CPM.
export function buildGraphicComparison(
  snapshot: Snapshot,
  report: ScheduleReport,
  selection: GraphicSelection,
): GraphicComparison {
  if (report.projectId !== snapshot.project.id || report.revision !== snapshot.project.revision)
    throw Error('Report does not match the saved project Revision');
  const ids = new Set(report.rows.map((row) => row.id));
  const output: GraphicComparison = { legend: [], spans: [] };
  if (selection.baselineId) {
    const record = snapshot.baselines.find((b) => b.id === selection.baselineId);
    if (!record || record.project_id !== report.projectId) throw Error('Baseline not found');
    const activities = baselinePayload(record).activities;
    const seen = new Set<string>();
    for (const a of activities) {
      if (a.project_id !== report.projectId || seen.has(a.id))
        throw Error('Invalid frozen baseline identity');
      seen.add(a.id);
      if (ids.has(a.id))
        output.spans.push({
          activityId: a.id,
          kind: 'baseline',
          start: a.start_day,
          end: a.end_day,
        });
    }
    output.legend.push({
      kind: 'baseline',
      label: 'Baseline r' + record.source_revision + ' · ' + record.name,
    });
  }
  if (selection.actual) {
    const seen = new Set<string>();
    for (const p of snapshot.activityProgress) {
      if (p.project_id !== report.projectId || seen.has(p.activity_id))
        throw Error('Invalid actual identity');
      seen.add(p.activity_id);
      if (!ids.has(p.activity_id) || p.actual_start === null) continue;
      const end = p.actual_finish ?? snapshot.dataDate;
      if (end === null || end < p.actual_start) throw Error('Invalid actual interval');
      output.spans.push({
        activityId: p.activity_id,
        kind: 'actual',
        start: p.actual_start,
        end,
        ongoing: p.actual_finish === null,
      });
    }
    output.legend.push({
      kind: 'actual',
      label: 'Actual · DD ' + (snapshot.dataDate === null ? '—' : fromDay(snapshot.dataDate)),
    });
  }
  if (selection.forecastId) {
    const record = snapshot.forecastRevisions?.find((r) => r.id === selection.forecastId);
    if (!record || record.project_id !== report.projectId) throw Error('Forecast not found');
    const payload = forecastPayload(record);
    if (!payload.result.calculationPossible || payload.result.constraintFeasible === false)
      throw Error('Saved Forecast has no feasible comparison result');
    for (const row of payload.result.rows) {
      if (!ids.has(row.id) || row.remainingStart === null || row.remainingFinish === null) continue;
      output.spans.push({
        activityId: row.id,
        kind: 'forecast',
        start: row.remainingStart,
        end: row.remainingFinish,
      });
    }
    output.legend.push({
      kind: 'forecast',
      sourcePolicy: payload.policy,
      label:
        'Forecast r' +
        record.source_revision +
        ' · DD ' +
        fromDay(payload.result.dataDate) +
        ' · ' +
        record.name,
    });
  }
  return output;
}
