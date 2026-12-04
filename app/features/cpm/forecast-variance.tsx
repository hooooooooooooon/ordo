import type { Snapshot } from '../../core/model.ts';
import type { StatusedRow } from '../../core/statused-cpm.ts';
import { baselinePayload } from '../../core/project-controls.ts';
import { forecastVariance } from '../../core/forecast-variance.ts';
import { DataTable } from '../../components/shared/data-table.tsx';

const columns = [
  'Activity',
  'Actual 착수 편차',
  'Actual 완료 편차',
  'Forecast 착수 편차',
  'Forecast 종료 편차',
].map((label) => ({ key: label, label }));
const value = (day: number | null | undefined) =>
  day == null ? '—' : (day > 0 ? '+' : '') + String(day);

export function ForecastVariance({
  snapshot,
  rows,
  names,
}: {
  snapshot: Snapshot;
  rows: readonly StatusedRow[];
  names: ReadonlyMap<string, string>;
}) {
  const baseline = snapshot.baselines.find((b) => b.id === snapshot.activeBaselineId);
  if (!baseline) return null;
  const items = new Map(baselinePayload(baseline).activities.map((a) => [a.id, a]));
  const ids = new Set(rows.map((r) => r.id));
  return (
    <>
      <div className="ui-section-heading">
        <h2>Actual / Forecast 편차 · {baseline.name}</h2>
      </div>
      <div className="body muted">
        선택된 Baseline 대비 달력일 경계 차이입니다. 양수는 지연, 음수는 조기입니다. 저장 Forecast
        조회 시 당시 계산과 실제 진행을 사용합니다. 미확정 실제 날짜는 추정하지 않습니다.
      </div>
      <DataTable label="Actual Forecast 편차" columns={columns} empty={!rows.length && !items.size}>
        {rows.map((row) => {
          const variance = forecastVariance(row, items.get(row.id));
          return (
            <tr key={row.id}>
              <td>{names.get(row.id) ?? row.id}</td>
              <td>{variance ? value(variance.actualStart) : 'Baseline 없음'}</td>
              <td>{value(variance?.actualFinish)}</td>
              <td>{value(variance?.forecastStart)}</td>
              <td>{value(variance?.forecastFinish)}</td>
            </tr>
          );
        })}
        {[...items.values()]
          .filter((a) => !ids.has(a.id))
          .map((a) => (
            <tr key={a.id}>
              <td>{a.name} · 계산 대상 아님</td>
              <td>—</td>
              <td>—</td>
              <td>—</td>
              <td>—</td>
            </tr>
          ))}
      </DataTable>
    </>
  );
}
