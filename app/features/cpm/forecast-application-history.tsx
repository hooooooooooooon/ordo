import { useState } from 'react';
import type { Snapshot } from '../../core/model.ts';
import { fromDay } from '../../core/model.ts';
import {
  prepareForecastReversal,
  readForecastApplication,
  readForecastReversal,
} from '../../core/forecast-reversal.ts';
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
  const forecasts = new Map((snapshot.forecastRevisions ?? []).map((r) => [r.id, r]));
  function read(record: (typeof records)[number]) {
    const saved = forecasts.get(record.forecast_id);
    return saved ? readForecastApplication(record, saved, snapshot.project.id) : null;
  }
  const detail = current ? read(current) : null;
  const frozenNames = new Map(
    detail?.ok ? detail.names.map((a) => [a.id, a.name]) : [],
  );
  const reversal = current ? reversals.get(current.id) : undefined;
  const saved = current ? forecasts.get(current.forecast_id) : undefined;
  const reversedDetail =
    reversal && current && saved
      ? readForecastReversal(reversal, current, saved, snapshot.project.id)
      : null;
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
          const evidence = read(record);
          return (
            <tr key={record.id}>
              <td>{forecasts.get(record.forecast_id)?.name ?? record.forecast_id}</td>
              <td>{record.applied_revision}</td>
              <td>{evidence?.ok ? evidence.payload.changes.length : '—'}</td>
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
      {current && !detail?.ok && <p role="alert">적용 이력 데이터를 읽을 수 없습니다.</p>}
      {detail?.ok && (
        <p className="body muted">
          {detail.nameSource === 'application'
            ? 'Activity 명칭: 적용 시점'
            : 'Activity 명칭: Forecast 저장 시점 (기존 기록)'}
        </p>
      )}
      {detail?.ok && (
        <DataTable label="Forecast 적용 변경" columns={detailColumns}>
          {detail.payload.changes.map((change) => (
            <tr key={change.id}>
              <td>{frozenNames.get(change.id) ?? change.id}</td>
              <td>{fromDay(change.before.start_day)}</td>
              <td>{fromDay(change.before.end_day)}</td>
              <td>{fromDay(change.after.start_day)}</td>
              <td>{fromDay(change.after.end_day)}</td>
            </tr>
          ))}
        </DataTable>
      )}
      {reversal && !reversedDetail?.ok && <p role="alert">역적용 이력 검증 실패</p>}
      {reversedDetail?.ok && (
        <DataTable label="Forecast 역적용 변경" columns={detailColumns}>
          {reversedDetail.changes.map((change) => (
            <tr key={change.id}>
              <td>{frozenNames.get(change.id) ?? change.id}</td>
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
