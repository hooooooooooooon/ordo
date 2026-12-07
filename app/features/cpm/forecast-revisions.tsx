import { useState } from 'react';
import { forecastInputKey, readForecast } from '../../core/forecast-revision.ts';
import type { Snapshot } from '../../core/model.ts';
import { Button } from '../../components/ui/button.tsx';
import { NameDialog } from '../../components/shared/name-dialog.tsx';
import { DataTable } from '../../components/shared/data-table.tsx';

type Props = {
  snapshot: Snapshot;
  busy: boolean;
  selectedId: string | null;
  onSelect(id: string | null): void;
  onSave(name: string): Promise<boolean>;
};
const columns = ['Forecast', '저장 시점', '원본 Revision', '입력 상태', '계산', '조회'].map(
  (label) => ({ key: label, label }),
);

export function ForecastRevisions({ snapshot, busy, selectedId, onSelect, onSave }: Props) {
  const [sourceRevision, setSourceRevision] = useState<number | null>(null);
  const records = snapshot.forecastRevisions ?? [];
  return (
    <>
      <div className="ui-section-heading row">
        <h2>Forecast Revisions</h2>
        <span className="spacer" />
        <Button disabled={busy || selectedId === null} onClick={() => onSelect(null)}>
          현재 계산
        </Button>
        <Button
          variant="primary"
          disabled={busy || selectedId !== null || snapshot.dataDate === null}
          onClick={() => setSourceRevision(snapshot.project.revision)}
        >
          Forecast 저장
        </Button>
      </div>
      <DataTable label="저장 Forecast 목록" columns={columns} empty={!records.length}>
        {records.map((record) => {
          const decoded = readForecast(record);
          const payload = decoded.ok ? decoded.payload : null;
          const current =
            payload !== null &&
            record.project_id === snapshot.project.id &&
            forecastInputKey(payload.inputs) === forecastInputKey(snapshot);
          return (
            <tr key={record.id}>
              <td>{record.name}</td>
              <td>{record.created_at}</td>
              <td>{record.source_revision}</td>
              <td>{payload ? (current ? '일치' : '입력 변경') : '조회 불가'}</td>
              <td>
                {!payload
                  ? '지원하지 않는 저장 데이터'
                  : payload.result.calculationPossible
                    ? payload.result.constraintFeasible === false
                      ? '제약조건 충돌'
                      : '계산 완료'
                    : '계산 불가'}
              </td>
              <td>
                <Button
                  disabled={busy || selectedId === record.id || !decoded.ok}
                  title={!decoded.ok ? decoded.error : undefined}
                  onClick={() => onSelect(record.id)}
                >
                  {selectedId === record.id ? '조회 중' : '재개방'}
                </Button>
              </td>
            </tr>
          );
        })}
      </DataTable>
      {sourceRevision !== null && (
        <NameDialog
          title="Forecast 저장"
          label="Forecast 명칭"
          onClose={() => setSourceRevision(null)}
          onSubmit={async (name) => {
            if (busy || sourceRevision !== snapshot.project.revision) return false;
            return onSave(name);
          }}
        />
      )}
    </>
  );
}
