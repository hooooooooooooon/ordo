import type {
  RelationBoundary,
  RelationWitness,
  ConstraintWitness,
} from '../../core/boundary-diagnostics.ts';
import { fromDay } from '../../core/model.ts';
import { DataTable } from '../../components/shared/data-table.tsx';

const relationColumns = [
  '선행 Activity',
  '후행 Activity',
  '관계',
  'Lag (근무일)',
  '경계 권위',
  '선행 경계',
  '요구 경계',
  '후행 경계',
  '위반 (달력일)',
  '잔여 재착수 / 위반',
].map((label) => ({ key: label, label }));
const constraintColumns = [
  'Activity',
  '제약조건',
  '적용 상태',
  '요구 경계',
  '계산 경계',
  '판정',
].map((label) => ({ key: label, label }));
const authority = { stored: '저장', calculated: '계산', actual: 'Actual', forecast: 'Forecast' };
const states = {
  excluded: '미적용 Activity',
  historical: '실제 기록 (이동 불가)',
  calculated: '계산 적용',
  placement: '배치 정책',
};
const reasons = { actual: '실제 충돌', calendar: 'Calendar 충돌', boundary: '경계 충돌' };
const date = (day: number | null) => (day === null ? '—' : fromDay(day));

function boundaryCells(boundary: RelationBoundary | null) {
  return boundary ? (
    <>
      <td>
        {authority[boundary.source.authority]} → {authority[boundary.target.authority]}
      </td>
      <td>{date(boundary.source.day)}</td>
      <td>{date(boundary.required)}</td>
      <td>{date(boundary.target.day)}</td>
      <td className="numeric">{boundary.deficit}</td>
      <td>
        {boundary.retainedRestart === null
          ? '—'
          : date(boundary.retainedRestart) + ' / ' + boundary.retainedDeficit}
      </td>
    </>
  ) : (
    <td colSpan={6}>미적용 Activity</td>
  );
}

export function BoundaryDiagnostics({
  relationships,
  constraints,
  names,
}: {
  relationships: readonly RelationWitness[];
  constraints: readonly ConstraintWitness[];
  names: ReadonlyMap<string, string>;
}) {
  return (
    <>
      <div className="ui-section-heading">
        <h2>선후행 경계 진단</h2>
      </div>
      <DataTable label="선후행 경계 진단" columns={relationColumns} empty={!relationships.length}>
        {relationships.flatMap((edge) => {
          const rows = edge.stored ? [edge.stored, edge.calculated] : [edge.calculated];
          return rows.map((boundary, index) => (
            <tr key={edge.id + ':' + index}>
              <td>{names.get(edge.predecessor) ?? edge.predecessor}</td>
              <td>{names.get(edge.successor) ?? edge.successor}</td>
              <td>{edge.kind}</td>
              <td className="numeric">{edge.lag}</td>
              {boundaryCells(boundary)}
            </tr>
          ));
        })}
      </DataTable>
      {constraints.length > 0 && (
        <>
          <div className="ui-section-heading">
            <h2>제약조건 적용 범위</h2>
          </div>
          <DataTable label="제약조건 적용 범위" columns={constraintColumns}>
            {constraints.map((item) => (
              <tr key={item.activityId + ':' + item.kind}>
                <td>{names.get(item.activityId) ?? item.activityId}</td>
                <td>{item.kind}</td>
                <td>{states[item.state]}</td>
                <td>{date(item.required)}</td>
                <td>{date(item.calculated)}</td>
                <td>
                  {item.violation
                    ? reasons[item.violation.reason]
                    : item.state === 'excluded' || item.required === null
                      ? '—'
                      : '충족'}
                </td>
              </tr>
            ))}
          </DataTable>
        </>
      )}
    </>
  );
}
