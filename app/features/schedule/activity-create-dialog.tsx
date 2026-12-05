import { useState } from 'react';
import { groups, today, fromDay, toDay, type WbsNode } from '../../core/model.ts';
import { validateDates } from '../../core/timeline.ts';
import { summarizeWbs } from '../../core/wbs.ts';
import type { ActivityDraft } from '../../client/workspace-contract.ts';
import { Dialog } from '../../components/ui/dialog.tsx';
import { Button } from '../../components/ui/button.tsx';
import { Input } from '../../components/ui/input.tsx';
import { Select } from '../../components/ui/select.tsx';
import { Checkbox } from '../../components/ui/checkbox.tsx';

export type ActivitySeed = {
  group: string;
  start?: number;
  end?: number;
  milestone?: boolean;
  wbsId?: string | null;
};
type Props = {
  seed: ActivitySeed;
  wbs: readonly WbsNode[];
  onClose(): void;
  onSave(draft: ActivityDraft): Promise<boolean>;
};
export function ActivityCreateDialog({ seed, wbs, onClose, onSave }: Props) {
  const [name, setName] = useState('');
  const [group, setGroup] = useState(seed.group);
  const [wbsId, setWbsId] = useState(seed.wbsId ?? '');
  const options = summarizeWbs(wbs, [], []).map(({ node, depth }) => ({
    value: node.id,
    label: '　'.repeat(depth) + node.code + ' · ' + node.name,
  }));
  const [start, setStart] = useState(fromDay(seed.start ?? today()));
  const [end, setEnd] = useState(fromDay(seed.end ?? (seed.start ?? today()) + 7));
  const [milestone, setMilestone] = useState(!!seed.milestone);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <Dialog title={milestone ? '마일스톤 추가' : 'Activity 추가'} onClose={onClose} busy={busy}>
      <form
        className="ui-dialog-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy || !name.trim()) return;
          setBusy(true);
          setError('');
          try {
            const draft: ActivityDraft = {
              name: name.trim(),
              group_name: group,
              start_day: toDay(start),
              end_day: toDay(milestone ? start : end),
              milestone: +milestone,
              applicable: 1,
              printable: 1,
              status: '미착수',
              note: '',
              ...(wbsId ? { create_wbs_id: wbsId } : {}),
            };
            validateDates(draft);
            if (await onSave(draft)) onClose();
            else setError('저장 실패. 상태 메시지를 확인하세요.');
          } catch (e) {
            setError(String(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          업무명
          <Input
            autoFocus
            required
            maxLength={300}
            value={name}
            disabled={busy}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          공종
          <Select
            aria-label="공종"
            value={group}
            disabled={busy}
            options={groups.map((g) => ({ value: g, label: g }))}
            onChange={(e) => setGroup(e.target.value)}
          />
        </label>
        <label>
          WBS
          <Select
            aria-label="WBS"
            value={wbsId}
            disabled={busy}
            options={[{ value: '', label: '미지정' }, ...options]}
            onChange={(e) => setWbsId(e.target.value)}
          />
        </label>
        <label>
          착수일
          <Input
            type="date"
            required
            value={start}
            disabled={busy}
            onChange={(e) => setStart(e.target.value)}
          />
        </label>
        <label>
          종료 경계일 (당일 미포함)
          <Input
            type="date"
            required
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
        {error && (
          <p role="alert" className="ui-validation">
            {error}
          </p>
        )}
        <div className="ui-dialog-actions">
          <Button disabled={busy} onClick={onClose}>
            취소
          </Button>
          <Button variant="primary" type="submit" disabled={busy || !name.trim()}>
            저장
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
