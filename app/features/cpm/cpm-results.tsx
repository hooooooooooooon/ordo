import type { CpmResult } from '../../core/cpm.ts';
import { fromDay } from '../../core/model.ts';
import { DataTable } from '../../components/shared/data-table.tsx';
import { ConstraintDiagnostics } from './constraint-diagnostics.tsx';

const columns = [
  'Activity',
  '기간 (근무일)',
  'ES',
  'EF',
  'LS',
  'LF',
  'TF (근무일)',
  'FF (근무일)',
  '주공정',
].map((label) => ({ key: label, label, numeric: label.includes('근무일') }));

export function CpmResults({
  result,
  names,
}: {
  result: CpmResult;
  names: ReadonlyMap<string, string>;
}) {
  const constrained = result.constraintFeasible !== undefined;
  const baseColumns = constrained
    ? [
        ...columns,
        { key: 'placedStart', label: '배치 착수', numeric: false },
        { key: 'placedFinish', label: '배치 종료', numeric: false },
        { key: 'negative', label: 'Negative Float', numeric: true },
      ]
    : columns;
  const resultColumns =
    result.targetFinish === undefined
      ? baseColumns
      : [
          ...baseColumns,
          { key: 'targetFloat', label: '목표 TF (근무일)', numeric: true },
          { key: 'targetNegative', label: '목표 Negative Float', numeric: true },
        ];
  return (
    <>
      <div className="body">
        <h2>계산 결과</h2>
        <p>
          {result.start === null || result.finish === null
            ? '적용 Activity 없음'
            : fromDay(result.start) +
              ' ~ ' +
              fromDay(result.finish) +
              ' / ' +
              (result.finish - result.start) +
              ' 달력일'}
        </p>
        {result.targetFinish !== undefined && (
          <p>
            목표 종료 경계일: {fromDay(result.targetFinish)} / 초과 (달력일):{' '}
            {result.targetOverrunDays ?? '—'}
          </p>
        )}
        <p className="muted">
          저장 일정 위반 {result.violations.length}건 / 미적용 관계 {result.excludedEdges.length}건
        </p>
      </div>
      <DataTable columns={resultColumns} label="CPM 계산 결과" empty={!result.rows.length}>
        {result.rows.map((row) => (
          <tr key={row.id} className={row.critical ? 'critical-row' : undefined}>
            <td>{names.get(row.id) ?? row.id}</td>
            <td className="numeric">{row.duration}</td>
            <td>{fromDay(row.earlyStart)}</td>
            <td>{fromDay(row.earlyFinish)}</td>
            <td>{fromDay(row.lateStart)}</td>
            <td>{fromDay(row.lateFinish)}</td>
            <td className="numeric">{row.totalFloat}</td>
            <td className="numeric">{row.freeFloat}</td>
            <td>{row.critical ? 'Critical' : ''}</td>
            {constrained && (
              <>
                <td>{fromDay(row.scheduledStart!)}</td>
                <td>{fromDay(row.scheduledFinish!)}</td>
                <td className="numeric">{row.negativeFloat}</td>
              </>
            )}
            {result.targetFinish !== undefined && (
              <>
                <td className="numeric">{row.targetTotalFloat}</td>
                <td className="numeric">{row.targetNegativeFloat}</td>
              </>
            )}
          </tr>
        ))}
      </DataTable>
      {result.constraintFeasible !== undefined && (
        <ConstraintDiagnostics
          violations={result.constraintViolations ?? []}
          names={names}
          feasible={result.constraintFeasible}
        />
      )}
    </>
  );
}
