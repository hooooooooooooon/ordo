import { useState } from 'react';
import type { Activity, Dependency } from '../../core/model.ts';
import type { DependencyPatch } from '../../client/workspace-contract.ts';
import { Button } from '../../components/ui/button.tsx';
import { Select, type SelectOption } from '../../components/ui/select.tsx';
import { Input } from '../../components/ui/input.tsx';

type Props = {
  activities: readonly Activity[];
  dependency?: Dependency;
  violation: string;
  busy: boolean;
  onSave(patch: DependencyPatch): Promise<boolean>;
};
const kinds = ['FS', 'SS', 'FF', 'SF'].map((value) => ({ value, label: value }));

export function RelationshipRow({ activities, dependency, violation, busy, onSave }: Props) {
  const [from, setFrom] = useState(dependency?.predecessor_id ?? '');
  const [to, setTo] = useState(dependency?.successor_id ?? '');
  const [kind, setKind] = useState(dependency?.kind ?? 'FS');
  const [lag, setLag] = useState(String(dependency?.lag_days ?? 0));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const options: SelectOption[] = [
    { value: '', label: '선택' },
    ...activities.map((a) => ({ value: a.id, label: a.group_name + ' / ' + a.name })),
  ];
  const disabled = busy || saving;

  async function save() {
    if (!from || !to || from === to || !lag.trim() || !Number.isSafeInteger(Number(lag))) {
      setError('선후행 대상과 정수 Lag를 확인하세요.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      const ok = await onSave({
        ...(dependency ? { id: dependency.id } : {}),
        predecessor_id: from,
        successor_id: to,
        kind,
        lag_days: Number(lag),
      });
      if (ok && !dependency) {
        setFrom('');
        setTo('');
        setKind('FS');
        setLag('0');
      }
    } finally {
      setSaving(false);
    }
  }
  return (
    <tr>
      <td>
        <Select
          aria-label="선행 Activity"
          value={from}
          disabled={disabled}
          options={options}
          onChange={(event) => setFrom(event.target.value)}
        />
      </td>
      <td>
        <Select
          aria-label="후행 Activity"
          value={to}
          disabled={disabled}
          options={options}
          onChange={(event) => setTo(event.target.value)}
        />
      </td>
      <td>
        <Select
          aria-label="관계 유형"
          value={kind}
          disabled={disabled}
          options={kinds}
          onChange={(event) => setKind(event.target.value)}
        />
      </td>
      <td>
        <Input
          aria-label="Lag (일)"
          className="lag-input"
          type="number"
          step="1"
          value={lag}
          disabled={disabled}
          onChange={(event) => setLag(event.target.value)}
        />
      </td>
      <td>{violation}</td>
      <td>
        <div className="ui-inline-actions">
          <Button disabled={disabled} onClick={() => void save()}>
            {dependency ? '저장' : '추가'}
          </Button>
          {dependency && (
            <Button
              variant="danger"
              disabled={disabled}
              onClick={() => void onSave({ id: dependency.id, deleted: true })}
            >
              삭제
            </Button>
          )}
        </div>
        {error && (
          <div role="alert" className="ui-validation">
            {error}
          </div>
        )}
      </td>
    </tr>
  );
}
