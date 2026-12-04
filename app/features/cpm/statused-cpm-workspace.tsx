import { useMemo, useState } from 'react';
import { analyzeStatusedCpm } from '../../core/statused-cpm.ts';
import { readForecast } from '../../core/forecast-revision.ts';
import { fromDay, type Snapshot } from '../../core/model.ts';
import { DataTable } from '../../components/shared/data-table.tsx';
import { WorkspaceHeading } from '../../components/layout/workspace-heading.tsx';
import { ConstraintDiagnostics } from './constraint-diagnostics.tsx';
import { ForecastRevisions } from './forecast-revisions.tsx';
import { ForecastApplyPanel } from './forecast-apply-panel.tsx';
import { ForecastApplicationHistory } from './forecast-application-history.tsx';
import { ForecastVariance } from './forecast-variance.tsx';
import { boundaryDiagnostics } from '../../core/boundary-diagnostics.ts';
import { BoundaryDiagnostics } from './boundary-diagnostics.tsx';

const columns = [
  'Activity',
  'Actual Start',
  'Actual Finish',
  '계산 착수',
  '계산 종료',
  '잔여 착수',
  '잔여 종료',
  '잔여기간',
  'Total Float',
  'Free Float',
  '관계 위반',
].map((label) => ({ key: label, label }));
const violationColumns = ['관계', '후행 Activity', '요구 경계', '실제 경계', '선행 근거'].map(
  (label) => ({ key: label, label }),
);
const date = (day: number | null) => (day === null ? '—' : fromDay(day));

type Props = {
  snapshot: Snapshot;
  busy: boolean;
  onSave(name: string): Promise<boolean>;
  onApply(id: string): Promise<boolean>;
  onReverse(id: string): Promise<boolean>;
};

export function StatusedCpmWorkspace({ snapshot, busy, onSave, onApply, onReverse }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = snapshot.forecastRevisions?.find((record) => record.id === selectedId);
  const decoded = useMemo(() => (selected ? readForecast(selected) : null), [selected]);
  const saved = decoded?.ok ? decoded.payload : null;
  const live = useMemo(() => analyzeStatusedCpm(snapshot), [snapshot]);
  const result =
    decoded && !decoded.ok
      ? { calculationPossible: false as const, reason: decoded.error }
      : (saved?.result ?? live);
  const inputs = saved?.inputs ?? snapshot;
  const names = new Map(inputs.activities.map((a) => [a.id, a.name]));
  const relationships = new Map(inputs.dependencies.map((d) => [d.id, d]));
  return (
    <section className="react-workspace">
      <WorkspaceHeading title="Statused CPM" description="Data Date 기반 잔여 작업 계산" />
      <div className="body">
        <p>{selected ? '저장 Forecast: ' + selected.name : '현재 계산'}</p>
        <p>Data Date: {decoded && !decoded.ok ? '조회 불가' : date(inputs.dataDate)}</p>
        <p className="muted">
          Retained Logic · 실제 착수와 완료는 고정됩니다. 미보고 업무만 계획 근무기간을 추정값으로
          사용합니다. 저장 Forecast는 원본 입력과 계산 결과를 보존하며 명시적 Apply는 별도
          검증합니다.
        </p>
        {!result.calculationPossible && (
          <p className="ui-validation" role="alert">
            계산 불가: {result.reason}
          </p>
        )}
      </div>
      <ForecastRevisions
        snapshot={snapshot}
        busy={busy}
        selectedId={selected?.id ?? null}
        onSelect={setSelectedId}
        onSave={onSave}
      />
      {selected && saved && (
        <ForecastApplyPanel
          key={selected.id}
          snapshot={snapshot}
          record={selected}
          busy={busy}
          onApply={onApply}
        />
      )}
      <ForecastApplicationHistory snapshot={snapshot} busy={busy} onReverse={onReverse} />
      {result.calculationPossible && (
        <>
          <div className="ui-section-heading">
            <h2>계산 종료 경계일: {date(result.finish)}</h2>
          </div>
          {result.targetFinish !== undefined && (
            <div className="body">
              목표 종료 경계일: {date(result.targetFinish)} / 초과 (달력일):{' '}
              {result.targetOverrunDays ?? '—'}
            </div>
          )}
          <DataTable
            label="Statused CPM 계산 결과"
            columns={
              result.targetFinish === undefined
                ? columns
                : [
                    ...columns,
                    { key: 'targetFloat', label: '목표 TF (근무일)' },
                    { key: 'targetNegative', label: '목표 Negative Float' },
                  ]
            }
            empty={!result.rows.length}
          >
            {result.rows.map((row) => (
              <tr key={row.id}>
                <td>{names.get(row.id)}</td>
                <td>{date(row.actualStart)}</td>
                <td>{date(row.actualFinish)}</td>
                <td>{date(row.calculatedStart)}</td>
                <td>{date(row.calculatedFinish)}</td>
                <td>{date(row.remainingStart)}</td>
                <td>{date(row.remainingFinish)}</td>
                <td>
                  {row.remainingDuration}일
                  {row.durationSource === 'unreported-plan' ? ' (추정)' : ''}
                </td>
                <td>{row.totalFloat ?? '—'}</td>
                <td>{row.freeFloat ?? '—'}</td>
                <td>{row.outOfSequence ? 'Out-of-sequence' : '—'}</td>
                {result.targetFinish !== undefined && (
                  <>
                    <td>{row.targetTotalFloat ?? '—'}</td>
                    <td>{row.targetNegativeFloat ?? '—'}</td>
                  </>
                )}
              </tr>
            ))}
          </DataTable>
          <ForecastVariance snapshot={snapshot} rows={result.rows} names={names} />
          <BoundaryDiagnostics {...boundaryDiagnostics(inputs, result)} names={names} />
          <div className="ui-section-heading">
            <h2>실제 진행 관계 위반</h2>
          </div>
          <DataTable
            label="Out-of-sequence 관계"
            columns={violationColumns}
            empty={!result.violations.length}
          >
            {result.violations.map((v) => {
              const edge = relationships.get(v.relationshipId);
              const name = edge
                ? names.get(edge.predecessor_id) + ' · ' + edge.kind
                : v.relationshipId;
              return (
                <tr key={v.relationshipId}>
                  <td>{name}</td>
                  <td>{names.get(v.activityId)}</td>
                  <td>{date(v.required)}</td>
                  <td>{date(v.actual)}</td>
                  <td>{v.source === 'actual' ? '실제' : 'Forecast'}</td>
                </tr>
              );
            })}
          </DataTable>
          <div className="body muted">미적용 Activity 관계: {result.excludedEdges.length}개</div>
          {result.constraintFeasible !== undefined && (
            <ConstraintDiagnostics
              violations={result.constraintViolations ?? []}
              names={names}
              feasible={result.constraintFeasible}
            />
          )}
        </>
      )}
    </section>
  );
}
