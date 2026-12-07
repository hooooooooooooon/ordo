import { useState } from 'react';
import { fromDay, toDay, type Activity } from '../../core/model.ts';
import {
  validateProgress,
  type ProgressRecord,
  type ProgressStatus,
} from '../../core/project-controls.ts';
import type { WorkspaceActions } from '../../client/workspace-contract.ts';
import { Button } from '../../components/ui/button.tsx';
import { Input } from '../../components/ui/input.tsx';
import { Select } from '../../components/ui/select.tsx';
import { ConfirmDialog } from '../../components/shared/confirm-dialog.tsx';

type Props = {
  activity: Activity;
  record: ProgressRecord | undefined;
  dataDate: number | null;
  busy: boolean;
  actions: WorkspaceActions;
};

const statuses = [
  { value: 'not_started', label: '미착수' },
  { value: 'in_progress', label: '진행 중' },
  { value: 'complete', label: '완료' },
];

export function ProgressEditor({ activity, record, dataDate, busy, actions }: Props) {
  const [status, setStatus] = useState<ProgressStatus>(record?.activity_status ?? 'not_started');
  const [start, setStart] = useState(
    record?.actual_start == null ? '' : fromDay(record.actual_start),
  );
  const [finish, setFinish] = useState(
    record?.actual_finish == null ? '' : fromDay(record.actual_finish),
  );
  const [original, setOriginal] = useState(String(record?.original_duration ?? ''));
  const [remaining, setRemaining] = useState(String(record?.remaining_duration ?? ''));
  const [progress, setProgress] = useState(String(record?.progress ?? ''));
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(false);

  async function save() {
    setError('');
    try {
      if (!original.trim() || !remaining.trim() || !progress.trim())
        throw Error('기간 및 진행률을 직접 입력하세요.');
      const patch = {
        activity_id: activity.id,
        activity_status: status,
        actual_start: start ? toDay(start) : null,
        actual_finish: finish ? toDay(finish) : null,
        original_duration: Number(original),
        remaining_duration: Number(remaining),
        progress: Number(progress),
      };
      validateProgress(activity, dataDate, patch);
      if (!(await actions.saveProgress(patch))) setError('실제 진행 저장 실패');
    } catch (e) {
      setError(String(e));
    }
  }

  return (
    <section className="flex flex-col gap-2" aria-label="실제 진행 관리">
      <h2>Actual Progress · {record ? '보고됨' : '미보고'}</h2>
      <p className="muted">
        Data Date: {dataDate === null ? '미설정' : fromDay(dataDate)} · 계획 일정과 독립
      </p>
      <label>
        실제 진행 상태
        <Select
          value={status}
          options={statuses}
          disabled={busy}
          onChange={(e) => setStatus(e.target.value as ProgressStatus)}
        />
      </label>
      <label>
        Actual Start
        <Input
          type="date"
          value={start}
          disabled={busy}
          onChange={(e) => setStart(e.target.value)}
        />
      </label>
      <label>
        Actual Finish (종료 경계일)
        <Input
          type="date"
          value={finish}
          disabled={busy}
          onChange={(e) => setFinish(e.target.value)}
        />
      </label>
      {[
        { label: 'Original Duration', value: original, set: setOriginal },
        { label: 'Remaining Duration', value: remaining, set: setRemaining },
        { label: 'Progress (%)', value: progress, set: setProgress },
      ].map((field) => (
        <label key={field.label}>
          {field.label}
          <Input
            type="number"
            min={0}
            step={1}
            value={field.value}
            disabled={busy}
            onChange={(e) => field.set(e.target.value)}
          />
        </label>
      ))}
      {error && (
        <p className="ui-validation" role="alert">
          {error}
        </p>
      )}
      <Button variant="primary" disabled={busy} onClick={() => void save()}>
        실제 진행 저장
      </Button>
      {record && (
        <Button disabled={busy} onClick={() => setConfirm(true)}>
          실제 진행 기록 초기화
        </Button>
      )}
      {confirm && (
        <ConfirmDialog
          title="실제 진행 기록 초기화"
          description="현재 실제 진행 기록을 제거합니다. 저장 계획 및 Baseline은 유지됩니다."
          confirmLabel="초기화"
          onClose={() => setConfirm(false)}
          onConfirm={() => actions.saveProgress({ activity_id: activity.id, deleted: true })}
        />
      )}
    </section>
  );
}
