import { useState } from 'react';
import { groups, type Activity, type Snapshot } from '../../core/model.ts';
import { Select } from '../../components/ui/select.tsx';
import { Checkbox } from '../../components/ui/checkbox.tsx';

type Props = {
  activity: Activity;
  snapshot: Snapshot;
  busy: boolean;
  onLink(id: string, on: boolean): Promise<boolean>;
};
export function LinkedChecklist({ activity, snapshot, busy, onLink }: Props) {
  const [group, setGroup] = useState(activity.group_name);
  const linked = new Set(
    snapshot.links.filter((l) => l.activity_id === activity.id).map((l) => l.checklist_id),
  );
  return (
    <>
      <h2>연결 체크리스트</h2>
      <Select
        aria-label="연결 체크리스트 공종"
        value={group}
        options={['모든 공종', ...groups].map((value) => ({ value, label: value }))}
        onChange={(e) => setGroup(e.target.value)}
      />
      <div className="links">
        {snapshot.checklists
          .filter((c) => group === '모든 공종' || c.group_name === group || linked.has(c.id))
          .map((c) => (
            <Checkbox
              key={c.id}
              label={c.group_name + ' / ' + c.title}
              checked={linked.has(c.id)}
              disabled={busy}
              onChange={(e) => void onLink(c.id, e.target.checked)}
            />
          ))}
      </div>
      <p className="muted">체크리스트 완료와 Activity 완료는 독립입니다.</p>
    </>
  );
}
