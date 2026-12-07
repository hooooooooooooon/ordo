import { useState } from 'react';
import {
  fromDay,
  toDay,
  type Bod,
  type BodBinding,
  type Decision,
  type Deliverable,
} from '../../core/model.ts';
import type { RecordTable, RecordPatch } from '../../client/workspace-contract.ts';
import { Input } from '../../components/ui/input.tsx';
import { Button } from '../../components/ui/button.tsx';
import { ConfirmDialog } from '../../components/shared/confirm-dialog.tsx';

export type RecordItem = Bod | Decision | Deliverable;
type Props = {
  table: RecordTable;
  item: RecordItem;
  binding?: BodBinding;
  busy: boolean;
  linkCount: number;
  onManageLinks?(): void;
  onSave(patch: RecordPatch): Promise<boolean>;
};
export function RecordRow({
  table,
  item,
  binding,
  busy,
  linkCount,
  onManageLinks,
  onSave,
}: Props) {
  const [title, setTitle] = useState(item.title);
  const [value, setValue] = useState('value' in item ? item.value : '');
  const [unit, setUnit] = useState('unit' in item ? item.unit : '');
  const [owner, setOwner] = useState(item.owner);
  const [status, setStatus] = useState(item.status);
  const [evidence, setEvidence] = useState(item.evidence);
  const [day, setDay] = useState(
    'target_day' in item && item.target_day != null ? fromDay(item.target_day) : '',
  );
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const isBod = table === 'bod',
    isDecision = table === 'decisions';
  const disabled = busy || saving;
  async function save() {
    if (!title.trim()) {
      setError('항목명을 입력하세요.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const patch: RecordPatch = {
        id: item.id,
        title: title.trim(),
        owner,
        status,
        evidence,
        ...(isBod || isDecision ? { value } : {}),
        ...(isBod ? { unit } : {}),
        ...(!isDecision ? { target_day: day ? toDay(day) : null } : {}),
      };
      if (!(await onSave(patch))) setError('저장하지 못했습니다. 상태 메시지를 확인하세요.');
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  }
  return (
    <tr>
      <td>
        <Input
          aria-label="항목명"
          value={title}
          disabled={disabled}
          onChange={(e) => setTitle(e.target.value)}
        />
        {binding && (
          <div className="muted">
            {binding.definition_key} · v{binding.version}
          </div>
        )}
      </td>
      {(isBod || isDecision) && (
        <td>
          <Input
            aria-label="값"
            value={value}
            disabled={disabled}
            onChange={(e) => setValue(e.target.value)}
          />
        </td>
      )}
      {isBod && (
        <td>
          <Input
            aria-label="단위"
            value={unit}
            disabled={disabled}
            onChange={(e) => setUnit(e.target.value)}
          />
        </td>
      )}
      <td>
        <Input
          aria-label="담당"
          value={owner}
          disabled={disabled}
          onChange={(e) => setOwner(e.target.value)}
        />
      </td>
      <td>
        <Input
          aria-label="상태"
          value={status}
          disabled={disabled}
          onChange={(e) => setStatus(e.target.value)}
        />
      </td>
      <td>
        <Input
          aria-label="근거"
          value={evidence}
          disabled={disabled}
          onChange={(e) => setEvidence(e.target.value)}
        />
      </td>
      {!isDecision && (
        <td>
          <Input
            aria-label="목표일"
            type="date"
            value={day}
            disabled={disabled}
            onChange={(e) => setDay(e.target.value)}
          />
        </td>
      )}
      <td>
        <div className="ui-inline-actions">
          <Button disabled={disabled} onClick={() => void save()}>
            저장
          </Button>
          {onManageLinks && (
            <Button
              aria-label={item.title + ' 연결 관리'}
              disabled={disabled}
              onClick={onManageLinks}
            >
              연결 {linkCount}
            </Button>
          )}
          <Button variant="danger" disabled={disabled} onClick={() => setConfirm(true)}>
            삭제
          </Button>
        </div>
        {error && (
          <div className="ui-validation" role="alert">
            {error}
          </div>
        )}
        {confirm && (
          <ConfirmDialog
            title="항목 삭제"
            description={item.title + ' 항목을 삭제합니까?'}
            onClose={() => setConfirm(false)}
            onConfirm={() => onSave({ id: item.id, deleted: true })}
          />
        )}
      </td>
    </tr>
  );
}
