import { useState } from 'react';
import { groups, fromDay, toDay, type Activity, type Snapshot } from '../../core/model.ts';
import { validateDates } from '../../core/timeline.ts';
import type { WorkspaceActions } from '../../client/workspace-contract.ts';
import { Input } from '../../components/ui/input.tsx';
import { Select } from '../../components/ui/select.tsx';
import { Checkbox } from '../../components/ui/checkbox.tsx';
import { Separator } from '../../components/ui/separator.tsx';
import { Button } from '../../components/ui/button.tsx';
import { ConfirmDialog } from '../../components/shared/confirm-dialog.tsx';
import { ProgressEditor } from '../project-controls/progress-editor.tsx';
import { LinkedChecklist } from './linked-checklist.tsx';
import { ActivityClassificationEditor } from './activity-classification-editor.tsx';

type Props = {
  activity: Activity;
  snapshot: Snapshot;
  busy: boolean;
  actions: WorkspaceActions;
  width: number;
  collapsed: boolean;
};
export function ActivityDetailPanel({
  activity: a,
  snapshot,
  busy,
  actions,
  width,
  collapsed,
}: Props) {
  const [name, setName] = useState(a.name),
    [group, setGroup] = useState(a.group_name),
    [start, setStart] = useState(fromDay(a.start_day)),
    [end, setEnd] = useState(fromDay(a.end_day));
  const [milestone, setMilestone] = useState(!!a.milestone),
    [applicable, setApplicable] = useState(!!a.applicable),
    [printable, setPrintable] = useState(!!a.printable),
    [status, setStatus] = useState(a.status),
    [note, setNote] = useState(a.note);
  const [confirm, setConfirm] = useState(false),
    [error, setError] = useState('');
  const record = snapshot.activityProgress.find((p) => p.activity_id === a.id);
  const control = snapshot.activityControls.find((c) => c.activity_id === a.id);
  async function save() {
    setError('');
    try {
      const patch = {
        id: a.id,
        name: name.trim(),
        group_name: group,
        start_day: toDay(start),
        end_day: toDay(milestone ? start : end),
        milestone: +milestone,
        applicable: +applicable,
        printable: +printable,
        status,
        note,
      };
      if (!patch.name) throw Error('업무명을 입력하세요.');
      validateDates(patch);
      if (!(await actions.updateActivities([patch])))
        setError('저장 실패. 상태 메시지를 확인하세요.');
    } catch (e) {
      setError(String(e));
    }
  }
  return (
    <aside
      className="detail"
      style={{ width, maxWidth: '65%' }}
      hidden={collapsed}
      aria-label="Activity 상세"
    >
      <div className="row">
        <h2>Activity 상세</h2>
        <span className="spacer" />
        <Button disabled={busy} onClick={actions.closeActivity}>
          닫기
        </Button>
      </div>
      <label>
        업무명
        <Input value={name} disabled={busy} onChange={(e) => setName(e.target.value)} />
      </label>
      <label>
        공종
        <Select
          value={group}
          disabled={busy}
          options={groups.map((value) => ({ value, label: value }))}
          onChange={(e) => setGroup(e.target.value)}
        />
      </label>
      <label>
        착수일
        <Input
          type="date"
          value={start}
          disabled={busy}
          onChange={(e) => setStart(e.target.value)}
        />
      </label>
      <label>
        종료 경계일 (당일 미포함)
        <Input
          type="date"
          value={milestone ? start : end}
          disabled={busy || milestone}
          onChange={(e) => setEnd(e.target.value)}
        />
      </label>
      <Checkbox
        label="마일스톤"
        checked={milestone}
        disabled={busy}
        onChange={(e) => setMilestone(e.target.checked)}
      />
      <Checkbox
        label="적용"
        checked={applicable}
        disabled={busy}
        onChange={(e) => setApplicable(e.target.checked)}
      />
      <Checkbox
        label="출력"
        checked={printable}
        disabled={busy}
        onChange={(e) => setPrintable(e.target.checked)}
      />
      <label>
        업무 상태 (Actual과 별도)
        <Select
          value={status}
          disabled={busy}
          options={[...new Set([status, '미착수', '진행중', '검토중', '완료', '보류'])].map(
            (value) => ({ value, label: value }),
          )}
          onChange={(e) => setStatus(e.target.value)}
        />
      </label>
      <label>
        비고
        <textarea value={note} disabled={busy} onChange={(e) => setNote(e.target.value)} />
      </label>
      {error && (
        <p className="ui-validation" role="alert">
          {error}
        </p>
      )}
      <Button variant="primary" disabled={busy} onClick={() => void save()}>
        변경 저장
      </Button>
      {control && (
        <>
          <Separator />
          <ActivityClassificationEditor
            key={JSON.stringify(control)}
            control={control}
            snapshot={snapshot}
            busy={busy}
            actions={actions}
          />
        </>
      )}
      <Separator />
      <ProgressEditor
        key={JSON.stringify(record ?? null)}
        activity={a}
        record={record}
        dataDate={snapshot.dataDate}
        busy={busy}
        actions={actions}
      />
      <Separator />
      <LinkedChecklist
        activity={a}
        snapshot={snapshot}
        busy={busy}
        onLink={(id, on) => actions.linkChecklist(a.id, id, on)}
      />
      <Button variant="danger" disabled={busy} onClick={() => setConfirm(true)}>
        Activity 삭제
      </Button>
      {confirm && (
        <ConfirmDialog
          title="Activity 삭제"
          description={a.name + ' 및 해당 연결을 삭제합니까?'}
          onClose={() => setConfirm(false)}
          onConfirm={() => actions.deleteActivity(a.id)}
        />
      )}
    </aside>
  );
}
