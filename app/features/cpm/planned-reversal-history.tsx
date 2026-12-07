import { useState } from 'react';
import { fromDay, type Snapshot } from '../../core/model.ts';
import { readPlannedReversal } from '../../core/planned-reversal.ts';
import { DataTable } from '../../components/shared/data-table.tsx';
import { Button } from '../../components/ui/button.tsx';

const columns = ['원본 적용 Revision', '복원 Revision', '변경', '조회'].map((label) => ({
  key: label,
  label,
}));
const detailColumns = ['Activity', '적용 착수', '적용 종료', '복원 착수', '복원 종료'].map(
  (label) => ({ key: label, label }),
);

export function PlannedReversalHistory({ snapshot }: { snapshot: Snapshot }) {
  const [selected, setSelected] = useState<string | null>(null);
  const applications = new Map((snapshot.plannedApplications ?? []).map((a) => [a.id, a]));
  const records = (snapshot.plannedReversals ?? []).map((record) => {
    const application = applications.get(record.application_id);
    const decoded = application
      ? readPlannedReversal(record, application, snapshot.project.id)
      : { ok: false as const, error: '원본 적용 기록 없음' };
    return { record, decoded };
  });
  const detail = records.find(({ record }) => record.id === selected);
  const names = new Map(
    detail?.decoded.ok ? detail.decoded.original.inputs.activities.map((a) => [a.id, a.name]) : [],
  );
  return (
    <>
      <div className="ui-section-heading">
        <h2>Planned 역적용 이력</h2>
      </div>
      <DataTable label="Planned 역적용 이력" columns={columns} empty={!records.length}>
        {records.map(({ record, decoded }) => (
          <tr key={record.id}>
            <td>{record.source_revision}</td>
            <td>{record.reversed_revision}</td>
            <td>{decoded.ok ? decoded.payload.changes.length : '조회 불가'}</td>
            <td>
              <Button
                aria-expanded={selected === record.id}
                onClick={() => setSelected(selected === record.id ? null : record.id)}
              >
                {selected === record.id ? '닫기' : '복원 조회'}
              </Button>
            </td>
          </tr>
        ))}
      </DataTable>
      {detail && !detail.decoded.ok && <p role="alert">{detail.decoded.error}</p>}
      {detail?.decoded.ok && (
        <>
          <p className="muted">
            원본 {detail.record.application_id} / {detail.decoded.original.policy} /{' '}
            {detail.decoded.payload.policy}
          </p>
          <DataTable label="Planned 복원 변경" columns={detailColumns}>
            {detail.decoded.payload.changes.map((change) => (
              <tr key={change.id}>
                <td>{names.get(change.id) ?? change.id}</td>
                <td>{fromDay(change.before.start_day)}</td>
                <td>{fromDay(change.before.end_day)}</td>
                <td>{fromDay(change.after.start_day)}</td>
                <td>{fromDay(change.after.end_day)}</td>
              </tr>
            ))}
          </DataTable>
        </>
      )}
    </>
  );
}
