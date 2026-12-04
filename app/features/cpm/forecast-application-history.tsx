import { useState } from 'react';
import type { Snapshot } from '../../core/model.ts';
import { fromDay } from '../../core/model.ts';
import { readForecast } from '../../core/forecast-revision.ts';
import { applicationPayload, prepareForecastReversal } from '../../core/forecast-reversal.ts';
import { DataTable } from '../../components/shared/data-table.tsx';
import { Button } from '../../components/ui/button.tsx';
import { ConfirmDialog } from '../../components/shared/confirm-dialog.tsx';

const columns = ['Forecast', '적용 Revision', '변경', '상태', '조회', '역적용'].map((label) => ({
  key: label,
  label,
}));
const detailColumns = ['Activity', '이전 착수', '이전 종료', '적용 착수', '적용 종료'].map(
  (label) => ({ key: label, label }),
);

export function ForecastApplicationHistory({
  snapshot,
  busy,
  onReverse,
}: {
  snapshot: Snapshot;
  busy: boolean;
  onReverse(id: string): Promise<boolean>;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<{ id: string; revision: number } | null>(null);
  const records = snapshot.forecastApplications ?? [];
  const current = records.find((r) => r.id === selected);
  const pending = records.find((r) => r.id === confirmation?.id);
  const reversals = new Map((snapshot.forecastReversals ?? []).map((r) => [r.application_id, r]));
  const names = new Map(snapshot.activities.map((a) => [a.id, a.name]));
  const forecasts = new Map((snapshot.forecastRevisions ?? []).map((r) => [r.id, r.name]));
  function read(record: (typeof records)[number]) {
    try {
      return applicationPayload(record);
    } catch {
      return null;
    }
  }
  const detail = current ? read(current) : null;
  const frozen = snapshot.forecastRevisions?.find((r) => r.id === current?.forecast_id);
  const decoded = frozen ? readForecast(frozen) : null;
  const frozenNames = new Map(
    decoded?.ok ? decoded.payload.inputs.activities.map((a) => [a.id, a.name]) : [],
  );
  return (
    <>
      <div className="ui-section-heading">
        <h2>Forecast 적용 이력</h2>
      </div>
      <div className="body muted">
        역적용은 다른 저장 변경이 없는 최신 적용에 한합니다. 원본 Forecast와 적용 기록은 보존됩니다.
      </div>
      <DataTable label="Forecast 적용 이력" columns={columns} empty={!records.length}>
        {records.map((record) => {
          const reversed = reversals.get(record.id);
          const plan = prepareForecastReversal(record, snapshot);
          return (
            <tr key={record.id}>
              <td>{forecasts.get(record.forecast_id) ?? record.forecast_id}</td>
              <td>{record.applied_revision}</td>
              <td>{read(record)?.changes.length ?? '—'}</td>
              <td>{reversed ? '역적용 r' + reversed.reversed_revision : '적용'}</td>
              <td>
                <Button
                  disabled={busy}
                  onClick={() => setSelected(selected === record.id ? null : record.id)}
                >
                  {selected === record.id ? '닫기' : '변경 조회'}
                </Button>
              </td>
              <td>
                <Button
                  disabled={busy || !plan.allowed}
                  title={!plan.allowed ? plan.reason : undefined}
                  onClick={() =>
                    setConfirmation({ id: record.id, revision: snapshot.project.revision })
                  }
                >
                  역적용
                </Button>
              </td>
            </tr>
          );
        })}
      </DataTable>
      {current && !detail && <p role="alert">적용 이력 데이터를 읽을 수 없습니다.</p>}
      {detail && (
        <DataTable label="Forecast 적용 변경" columns={detailColumns}>
          {detail.changes.map((change) => (
            <tr key={change.id}>
              <td>{frozenNames.get(change.id) ?? names.get(change.id) ?? change.id}</td>
              <td>{fromDay(change.before.start_day)}</td>
              <td>{fromDay(change.before.end_day)}</td>
              <td>{fromDay(change.after.start_day)}</td>
              <td>{fromDay(change.after.end_day)}</td>
            </tr>
          ))}
        </DataTable>
      )}
      {confirmation && pending && (
        <ConfirmDialog
          title="Forecast 역적용"
          description="최신 적용의 변경 전 계획 날짜를 복원하고 별도의 역적용 이력을 남깁니다."
          confirmLabel="역적용 확인"
          destructive={false}
          onClose={() => setConfirmation(null)}
          onConfirm={async () => {
            if (busy || snapshot.project.revision !== confirmation.revision) return false;
            if (!prepareForecastReversal(pending, snapshot).allowed) return false;
            return onReverse(pending.id);
          }}
        />
      )}
    </>
  );
}
