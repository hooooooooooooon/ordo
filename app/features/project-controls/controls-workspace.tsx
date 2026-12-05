import { useState } from 'react';
import { fromDay, toDay, type Snapshot } from '../../core/model.ts';
import { baselinePayload, baselineVariance } from '../../core/project-controls.ts';
import { baselineWorkingComparisons } from '../../core/baseline-working-variance.ts';
import type { WorkspaceActions } from '../../client/workspace-contract.ts';
import { WorkspaceHeading } from '../../components/layout/workspace-heading.tsx';
import { Button } from '../../components/ui/button.tsx';
import { Input } from '../../components/ui/input.tsx';
import { NameDialog } from '../../components/shared/name-dialog.tsx';
import { ConfirmDialog } from '../../components/shared/confirm-dialog.tsx';
import { DataTable } from '../../components/shared/data-table.tsx';

import { ConstraintWorkspace } from './constraint-workspace.tsx';

type Props = { snapshot: Snapshot; busy: boolean; actions: WorkspaceActions };
const progressLabels = { not_started: '미착수', in_progress: '진행 중', complete: '완료' };

function DataDateEditor({ snapshot, busy, actions }: Props) {
  const [date, setDate] = useState(snapshot.dataDate === null ? '' : fromDay(snapshot.dataDate));
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(false);
  async function save() {
    setError('');
    try {
      if (!(await actions.setDataDate(toDay(date)))) setError('Data Date 저장 실패');
    } catch (e) {
      setError(String(e));
    }
  }
  return (
    <div className="body">
      <label className="row">
        Data Date
        <Input type="date" value={date} disabled={busy} onChange={(e) => setDate(e.target.value)} />
      </label>
      <div className="row">
        <Button variant="primary" disabled={busy || !date} onClick={() => void save()}>
          Data Date 저장
        </Button>
        <Button disabled={busy || snapshot.dataDate === null} onClick={() => setConfirm(true)}>
          Data Date 초기화
        </Button>
      </div>
      {error && (
        <p className="ui-validation" role="alert">
          {error}
        </p>
      )}
      {confirm && (
        <ConfirmDialog
          title="Data Date 초기화"
          description="실제 진행 날짜가 남아 있으면 초기화할 수 없습니다."
          confirmLabel="초기화"
          onClose={() => setConfirm(false)}
          onConfirm={() => actions.setDataDate(null)}
        />
      )}
    </div>
  );
}

function TargetFinishEditor({ snapshot, busy, actions }: Props) {
  const [date, setDate] = useState(
    snapshot.targetFinishDay == null ? '' : fromDay(snapshot.targetFinishDay),
  );
  const [error, setError] = useState('');
  async function save(day: string) {
    setError('');
    try {
      if (!(await actions.setTargetFinish(day ? toDay(day) : null)))
        setError('목표 종료일 저장 실패');
    } catch (e) {
      setError(String(e));
    }
  }
  return (
    <div className="body">
      <label className="row">
        목표 종료 경계일
        <Input type="date" value={date} disabled={busy} onChange={(e) => setDate(e.target.value)} />
      </label>
      <div className="row">
        <Button variant="primary" disabled={busy || !date} onClick={() => void save(date)}>
          목표 종료일 저장
        </Button>
        <Button disabled={busy || snapshot.targetFinishDay == null} onClick={() => void save('')}>
          목표 종료일 해제
        </Button>
      </div>
      <p className="muted">
        계산 종료와 별도로 목표 기준 Float를 산정합니다. 저장 일정은 변경하지 않습니다.
      </p>
      {error && (
        <p className="ui-validation" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function ControlsWorkspace({ snapshot, busy, actions }: Props) {
  const [create, setCreate] = useState(false);
  const active = snapshot.baselines.find((b) => b.id === snapshot.activeBaselineId);
  const frozen = active ? baselinePayload(active) : null;
  const prior = frozen?.activities ?? [];
  const working = frozen ? baselineWorkingComparisons(frozen) : null;
  const priorById = new Map(prior.map((a) => [a.id, a]));
  const currentById = new Map(snapshot.activities.map((a) => [a.id, a]));
  const progressById = new Map(snapshot.activityProgress.map((p) => [p.activity_id, p]));
  return (
    <section className="react-workspace">
      <WorkspaceHeading
        title="Project Controls"
        description="Data Date · Actual Progress · Baseline · Constraints"
      />
      <DataDateEditor
        key={snapshot.dataDate ?? 'none'}
        snapshot={snapshot}
        busy={busy}
        actions={actions}
      />
      <TargetFinishEditor
        key={snapshot.targetFinishDay ?? 'no-target'}
        snapshot={snapshot}
        busy={busy}
        actions={actions}
      />
      <div className="ui-section-heading row">
        <h2>Baseline</h2>
        <span className="spacer" />
        <Button variant="primary" disabled={busy} onClick={() => setCreate(true)}>
          + Baseline
        </Button>
        <Button disabled={busy || !active} onClick={() => void actions.selectBaseline(null)}>
          비교 해제
        </Button>
      </div>
      <DataTable
        label="Baseline 목록"
        columns={['명칭', '확정 시점', '원본 Revision', '비교'].map((label) => ({
          key: label,
          label,
        }))}
        empty={!snapshot.baselines.length}
      >
        {snapshot.baselines.map((b) => (
          <tr key={b.id}>
            <td>{b.name}</td>
            <td>{b.created_at}</td>
            <td>{b.source_revision}</td>
            <td>
              {b.id === active?.id ? (
                '활성'
              ) : (
                <Button disabled={busy} onClick={() => void actions.selectBaseline(b.id)}>
                  비교 선택
                </Button>
              )}
            </td>
          </tr>
        ))}
      </DataTable>
      <div className="ui-section-heading">
        <h2>Activity 진행 및 계획 편차</h2>
      </div>
      <DataTable
        label="진행 및 편차"
        columns={[
          'Activity',
          '실제 진행',
          '착수 편차 (달력일)',
          '완료 편차 (달력일)',
          'Baseline 기간 (근무일)',
          '계획 기간 (동일 Calendar)',
          '기간 편차 (근무일)',
          '편집',
        ].map((label) => ({ key: label, label }))}
        empty={!snapshot.activities.length && !prior.length}
      >
        {snapshot.activities.map((a) => {
          const variance = baselineVariance(a, priorById.get(a.id));
          const progress = progressById.get(a.id);
          const workingVariance = working?.planned(a);
          return (
            <tr key={a.id}>
              <td>{a.name}</td>
              <td>
                {progress
                  ? progressLabels[progress.activity_status] + ' · ' + progress.progress + '%'
                  : '미보고'}
              </td>
              <td>{variance?.start ?? (active ? '신규' : '—')}</td>
              <td>{variance?.finish ?? (active ? '신규' : '—')}</td>
              <td>{workingVariance?.baselineDuration ?? '—'}</td>
              <td>{workingVariance?.plannedDuration ?? '—'}</td>
              <td>{workingVariance?.durationVariance ?? '—'}</td>
              <td>
                <Button disabled={busy} onClick={() => actions.editActivity(a.id)}>
                  상세
                </Button>
              </td>
            </tr>
          );
        })}
        {prior
          .filter((a) => !currentById.has(a.id))
          .map((a) => (
            <tr key={a.id}>
              <td>
                {a.name} · {fromDay(a.start_day)} ~ {fromDay(a.end_day)}
              </td>
              <td>현재 계획에서 삭제됨</td>
              <td>—</td>
              <td>—</td>
              <td>{working?.planned(a)?.baselineDuration ?? '—'}</td>
              <td>—</td>
              <td>—</td>
              <td>Baseline 기록</td>
            </tr>
          ))}
      </DataTable>
      <ConstraintWorkspace snapshot={snapshot} busy={busy} actions={actions} />
      {create && (
        <NameDialog
          title="Baseline 확정"
          label="Baseline 명칭"
          onClose={() => setCreate(false)}
          onSubmit={actions.createBaseline}
        />
      )}
    </section>
  );
}
