import type { Snapshot } from '../../core/model.ts';
import type { StatusedRow } from '../../core/statused-cpm.ts';
import { baselinePayload } from '../../core/project-controls.ts';
import { forecastVariance } from '../../core/forecast-variance.ts';
import { baselineWorkingComparisons } from '../../core/baseline-working-variance.ts';
import { DataTable } from '../../components/shared/data-table.tsx';

const columns = [
  'Activity',
  'Actual 착수 편차',
  'Actual 완료 편차',
  'Forecast 착수 편차',
  'Forecast 종료 편차',
].map((label) => ({ key: label, label }));
const workingColumns = [
  'Activity',
  'Baseline 기간',
  'Actual 착수 편차',
  'Actual 완료 편차',
  'Forecast 착수 편차',
  'Forecast 종료 편차',
  'Actual 경과기간 편차',
  'Forecast 경과기간 편차',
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
  const frozen = baselinePayload(baseline);
  const items = new Map(frozen.activities.map((a) => [a.id, a]));
  const working = baselineWorkingComparisons(frozen);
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
      <div className="ui-section-heading">
        <h2>Frozen Calendar 근무일 편차</h2>
      </div>
      <div className="body muted">
        Baseline에 보존된 업무별 Calendar를 사용합니다. Actual 경과기간은 완료 업무만,
        Forecast 경과기간은 미완료 업무만 비교하며 실제 투입 공수나 잔여기간을 뜻하지 않습니다.
      </div>
      <DataTable label="Frozen Calendar 근무일 편차" columns={workingColumns} empty={!rows.length}>
        {rows.map((row) => {
          const v = working.statused(row);
          return (
            <tr key={row.id}>
              <td>{names.get(row.id) ?? row.id}</td>
              <td>{v?.baselineDuration ?? '—'}</td>
              <td>{value(v?.actualStart)}</td>
              <td>{value(v?.actualFinish)}</td>
              <td>{value(v?.forecastStart)}</td>
              <td>{value(v?.forecastFinish)}</td>
              <td>{value(v?.actualDurationVariance)}</td>
              <td>{value(v?.forecastDurationVariance)}</td>
            </tr>
          );
        })}
      </DataTable>
    </>
  );
}
