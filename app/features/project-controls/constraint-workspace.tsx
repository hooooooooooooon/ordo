import { useState } from 'react';
import {
  validateConstraints,
  type ConstraintInput,
  type DatedConstraintKind,
  type Placement,
} from '../../core/constraints.ts';
import { fromDay, toDay, type Snapshot } from '../../core/model.ts';
import { Button } from '../../components/ui/button.tsx';
import { Input } from '../../components/ui/input.tsx';
import type { WorkspaceActions } from '../../client/workspace-contract.ts';

const dated: { kind: DatedConstraintKind; label: string }[] = [
  { kind: 'SNET', label: 'Start No Earlier Than' },
  { kind: 'SNLT', label: 'Start No Later Than' },
  { kind: 'FNET', label: 'Finish No Earlier Than' },
  { kind: 'FNLT', label: 'Finish No Later Than' },
  { kind: 'MS', label: 'Mandatory Start' },
  { kind: 'MF', label: 'Mandatory Finish' },
];
type Props = { snapshot: Snapshot; busy: boolean; actions: WorkspaceActions };

function ConstraintEditor({ snapshot, busy, actions, activityId }: Props & { activityId: string }) {
  const saved = (snapshot.activityConstraints ?? []).filter(
    (item) => item.activity_id === activityId,
  );
  const [placement, setPlacement] = useState<Placement | ''>(() => {
    const policy = saved.find((item) => item.kind === 'ASAP' || item.kind === 'ALAP');
    return policy?.kind === 'ALAP' ? 'ALAP' : policy?.kind === 'ASAP' ? 'ASAP' : '';
  });
  const [dates, setDates] = useState<Partial<Record<DatedConstraintKind, string>>>(() =>
    Object.fromEntries(
      saved.flatMap((item) => (item.day === null ? [] : [[item.kind, fromDay(item.day)]])),
    ),
  );
  const [error, setError] = useState('');
  async function save() {
    setError('');
    try {
      const values: ConstraintInput[] = [];
      if (placement) values.push({ kind: placement, day: null });
      for (const { kind } of dated) {
        const value = dates[kind];
        if (value) values.push({ kind, day: toDay(value) });
      }
      if (!(await actions.saveConstraints(activityId, validateConstraints(values))))
        setError('제약조건 저장 실패');
    } catch (e) {
      setError(String(e));
    }
  }
  return (
    <div className="body">
      <label className="row">
        Placement
        <select
          value={placement}
          disabled={busy}
          onChange={(e) => setPlacement(e.target.value as Placement | '')}
        >
          <option value="">기본 (ASAP)</option>
          <option value="ASAP">ASAP</option>
          <option value="ALAP">ALAP</option>
        </select>
      </label>
      {dated.map(({ kind, label }) => (
        <div className="row" key={kind}>
          <label className="row">
            {label}
            <Input
              type="date"
              value={dates[kind] ?? ''}
              min="0001-01-01"
              max="9999-12-31"
              disabled={busy}
              onChange={(e) => setDates((old) => ({ ...old, [kind]: e.target.value }))}
            />
          </label>
          <Button
            disabled={busy || !dates[kind]}
            onClick={() => setDates((old) => ({ ...old, [kind]: '' }))}
          >
            해제
          </Button>
        </div>
      ))}
      <p className="muted">
        날짜 미입력은 제약조건 없음입니다. 저장 일정 및 실제 진행은 변경하지 않습니다. 충족 여부는
        CPM 계산 결과에서 확인합니다.
      </p>
      <Button variant="primary" disabled={busy} onClick={() => void save()}>
        제약조건 저장
      </Button>
      {error && (
        <p className="ui-validation" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function ConstraintWorkspace(props: Props) {
  const { snapshot, busy } = props;
  const [selected, setSelected] = useState('');
  const activityId = snapshot.activities.some((item) => item.id === selected)
    ? selected
    : (snapshot.activities[0]?.id ?? '');
  return (
    <>
      <div className="ui-section-heading">
        <h2>Activity Constraints</h2>
      </div>
      <div className="body">
        <label className="row">
          Activity
          <select
            aria-label="Activity"
            value={activityId}
            disabled={busy}
            onChange={(e) => setSelected(e.target.value)}
          >
            {!activityId && <option value="">Activity 없음</option>}
            {snapshot.activities.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {activityId && (
        <ConstraintEditor
          key={[snapshot.project.id, snapshot.project.revision, activityId].join(':')}
          {...props}
          activityId={activityId}
        />
      )}
    </>
  );
}
