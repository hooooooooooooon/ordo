import { useState } from 'react';
import { fromDay, type Snapshot } from '../../core/model.ts';
import { readPlannedApplication } from '../../core/planned-apply.ts';
import { DataTable } from '../../components/shared/data-table.tsx';
import { Button } from '../../components/ui/button.tsx';

const columns = ['원본 Revision', '적용 Revision', '변경', '조회'].map((label) => ({
  key: label,
  label,
}));
const detailColumns = ['Activity', '이전 착수', '이전 종료', '적용 착수', '적용 종료'].map(
  (label) => ({ key: label, label }),
);

export function PlannedApplicationHistory({ snapshot }: { snapshot: Snapshot }) {
  const [selected, setSelected] = useState<string | null>(null);
  const records = snapshot.plannedApplications ?? [];
  const current = records.find((record) => record.id === selected);
  const detail = current ? readPlannedApplication(current) : null;
  const names = new Map(
    detail?.ok ? detail.payload.inputs.activities.map((a) => [a.id, a.name]) : [],
  );
  return (
    <>
      <div className="ui-section-heading">
        <h2>Planned 적용 이력</h2>
      </div>
      <DataTable label="Planned 적용 이력" columns={columns} empty={!records.length}>
        {records.map((record) => {
          const decoded = readPlannedApplication(record);
          return (
            <tr key={record.id}>
              <td>{record.source_revision}</td>
              <td>{record.applied_revision}</td>
              <td>{decoded.ok ? decoded.payload.changes.length : '조회 불가'}</td>
              <td>
                <Button
                  aria-expanded={selected === record.id}
                  onClick={() => setSelected(selected === record.id ? null : record.id)}
                >
                  {selected === record.id ? '닫기' : '변경 조회'}
                </Button>
              </td>
            </tr>
          );
        })}
      </DataTable>
      {detail && !detail.ok && <p role="alert">{detail.error}</p>}
      {detail?.ok && (
        <DataTable label="Planned 적용 변경" columns={detailColumns}>
          {detail.payload.changes.map((change) => (
            <tr key={change.id}>
              <td>{names.get(change.id) ?? change.id}</td>
              <td>{fromDay(change.before.start_day)}</td>
              <td>{fromDay(change.before.end_day)}</td>
              <td>{fromDay(change.after.start_day)}</td>
              <td>{fromDay(change.after.end_day)}</td>
            </tr>
          ))}
        </DataTable>
      )}
    </>
  );
}
