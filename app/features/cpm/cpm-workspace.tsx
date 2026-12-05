import { useMemo, useState } from 'react';
import { preparePlannedApply } from '../../core/planned-apply.ts';
import { analyzeProjectCpm } from '../../core/project-cpm.ts';
import { Button } from '../../components/ui/button.tsx';
import { ConfirmDialog } from '../../components/shared/confirm-dialog.tsx';
import type { Snapshot, ActivityPatch } from '../../core/model.ts';
import type { DependencyPatch } from '../../client/workspace-contract.ts';
import { WorkspaceHeading } from '../../components/layout/workspace-heading.tsx';
import { DataTable } from '../../components/shared/data-table.tsx';
import { RelationshipRow } from './relationship-row.tsx';
import { CpmResults } from './cpm-results.tsx';
import { PlannedApplicationHistory } from './planned-application-history.tsx';
import { PlannedReversalHistory } from './planned-reversal-history.tsx';
import { boundaryDiagnostics } from '../../core/boundary-diagnostics.ts';
import { BoundaryDiagnostics } from './boundary-diagnostics.tsx';

type Props = {
  snapshot: Snapshot;
  busy: boolean;
  onSave(patch: DependencyPatch): Promise<boolean>;
  onApply(patches: ActivityPatch[]): Promise<boolean>;
  onApplyConstrained(): Promise<boolean>;
  onReversePlanned(id: string): Promise<boolean>;
};
const columns = [
  '선행 Activity',
  '후행 Activity',
  '유형',
  'Lag (일)',
  '저장 일정 위반',
  '편집',
].map((label) => ({ key: label, label }));

export function CpmWorkspace({
  snapshot,
  busy,
  onSave,
  onApply,
  onApplyConstrained,
  onReversePlanned,
}: Props) {
  const analysis = useMemo(() => {
    try {
      return { result: analyzeProjectCpm(snapshot), error: '' };
    } catch (error) {
      return { result: null, error: String(error) };
    }
  }, [snapshot]);
  const [confirmation, setConfirmation] = useState<{
    revision: number;
    patches: ActivityPatch[];
    constrained: boolean;
    count: number;
  } | null>(null);
  const [applyError, setApplyError] = useState('');
  const hasConstraints = (snapshot.activityConstraints?.length ?? 0) > 0;
  const missesTarget =
    (analysis.result?.targetOverrunDays ?? 0) > 0 ||
    (analysis.result?.rows.some((row) => (row.targetTotalFloat ?? 0) < 0) ?? false);
  const constrainedPlan = useMemo(
    () => (hasConstraints ? preparePlannedApply(snapshot) : null),
    [hasConstraints, snapshot],
  );
  const byId = new Map(snapshot.activities.map((a) => [a.id, a]));
  const patches: ActivityPatch[] = (analysis.result?.rows ?? []).flatMap((row) => {
    const a = byId.get(row.id);
    return a && (a.start_day !== row.earlyStart || a.end_day !== row.earlyFinish)
      ? [{ id: row.id, start_day: row.earlyStart, end_day: row.earlyFinish }]
      : [];
  });
  const count = hasConstraints
    ? constrainedPlan?.allowed
      ? constrainedPlan.changes.length
      : 0
    : patches.length;
  const names = new Map(snapshot.activities.map((a) => [a.id, a.group_name + ' / ' + a.name]));
  const deficits = new Map(analysis.result?.violations.map((v) => [v.id, v.deficit]) ?? []);
  const excluded = new Set(analysis.result?.excludedEdges ?? []);
  return (
    <section className="react-workspace">
      <WorkspaceHeading title="CPM" description="Calendar 기반 계획 네트워크 분석">
        <Button
          variant="primary"
          disabled={busy || !count || !!analysis.error || missesTarget}
          onClick={() => {
            setApplyError('');
            setConfirmation({
              revision: snapshot.project.revision,
              patches,
              constrained: hasConstraints,
              count,
            });
          }}
        >
          계산 일정 적용 ({count})
        </Button>
      </WorkspaceHeading>
      <div className="body">
        <p className="muted">
          가장 이른 저장 착수일 기준의 계산 미리보기입니다. 기간·Float는 업무 Calendar의 근무일,
          Lag는 후행 업무 Calendar 기준입니다. 저장 일정 위반은 달력일 차이입니다. 실제 진척·Data
          Date는 별도 Statused CPM에서 처리합니다. 제약조건은 계산에 반영되며 종료일은 미포함
          경계일입니다. 명시적으로 적용하기 전에는 저장 일정을 변경하지 않습니다.
        </p>
        {constrainedPlan && !constrainedPlan.allowed && (
          <p role="alert" className="ui-validation">
            제약조건 배치 적용 불가: {constrainedPlan.reason}
          </p>
        )}
        {missesTarget && (
          <p className="ui-validation" role="alert">
            목표 종료일을 충족하지 못한 계산 일정입니다.
          </p>
        )}
        {analysis.error && (
          <p role="alert" className="ui-validation">
            {analysis.error}
          </p>
        )}
      </div>
      <div className="ui-section-heading">
        <h2>선후행 관계</h2>
      </div>
      <DataTable label="선후행 관계" columns={columns}>
        {snapshot.dependencies.map((d) => (
          <RelationshipRow
            key={[d.id, d.predecessor_id, d.successor_id, d.kind, d.lag_days].join(':')}
            activities={snapshot.activities}
            dependency={d}
            busy={busy}
            onSave={onSave}
            violation={
              excluded.has(d.id) ? '미적용' : deficits.has(d.id) ? deficits.get(d.id) + '일' : '—'
            }
          />
        ))}
        <RelationshipRow
          key="new"
          activities={snapshot.activities}
          busy={busy}
          onSave={onSave}
          violation="—"
        />
      </DataTable>
      {applyError && (
        <p role="alert" className="ui-validation">
          {applyError}
        </p>
      )}
      {analysis.result && (
        <>
          <CpmResults result={analysis.result} names={names} />
          <BoundaryDiagnostics {...boundaryDiagnostics(snapshot, analysis.result)} names={names} />
        </>
      )}
      <PlannedApplicationHistory
        key={'application:' + snapshot.project.id}
        snapshot={snapshot}
        busy={busy}
        onReverse={onReversePlanned}
      />
      <PlannedReversalHistory key={'reversal:' + snapshot.project.id} snapshot={snapshot} />
      {confirmation && (
        <ConfirmDialog
          confirmLabel="확인"
          destructive={false}
          title="계산 일정 적용"
          description={
            confirmation.count +
            '개 업무의 착수·종료일을 하나의 Revision으로 변경합니다. ' +
            (confirmation.constrained
              ? '독립 적용 이력을 남기며 일반 실행 취소는 지원하지 않습니다.'
              : '실행 취소가 가능합니다.')
          }
          onClose={() => setConfirmation(null)}
          onConfirm={async () => {
            if (
              snapshot.project.revision !== confirmation.revision ||
              busy ||
              hasConstraints !== confirmation.constrained ||
              (confirmation.constrained && !constrainedPlan?.allowed) ||
              missesTarget
            ) {
              setApplyError('계산 이후 일정이 변경되었습니다. 다시 계산 결과를 확인하세요.');
              setConfirmation(null);
              return false;
            }
            return confirmation.constrained ? onApplyConstrained() : onApply(confirmation.patches);
          }}
        />
      )}
    </section>
  );
}
