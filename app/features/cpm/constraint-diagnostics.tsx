import type { ConstraintViolation } from '../../core/constraints.ts';
import { fromDay } from '../../core/model.ts';
import { DataTable } from '../../components/shared/data-table.tsx';

type Props = {
  violations: (ConstraintViolation & { activityId: string })[];
  names: ReadonlyMap<string, string>;
  feasible: boolean;
};

const columns = ['Activity', '제약조건', '요구 경계', '계산 경계', '충돌 원인'].map((label) => ({
  key: label,
  label,
}));
const reasons = { actual: '실제 기록', calendar: 'Calendar', boundary: '날짜 경계' };

export function ConstraintDiagnostics({ violations, names, feasible }: Props) {
  return (
    <>
      <div className="ui-section-heading">
        <h2>제약조건 판정</h2>
      </div>
      <div className="body">
        {feasible ? (
          <p>계산 배치가 날짜 제약조건을 충족합니다.</p>
        ) : (
          <p className="ui-validation" role="alert">
            제약조건 충돌 또는 Negative Float가 있습니다. 계산 일정을 적용할 수 없습니다.
          </p>
        )}
      </div>
      <DataTable label="제약조건 위반" columns={columns} empty={!violations.length}>
        {violations.map((item) => (
          <tr key={item.activityId + ':' + item.kind}>
            <td>{names.get(item.activityId) ?? item.activityId}</td>
            <td>{item.kind}</td>
            <td>{fromDay(item.required)}</td>
            <td>{fromDay(item.calculated)}</td>
            <td>{reasons[item.reason]}</td>
          </tr>
        ))}
      </DataTable>
    </>
  );
}
