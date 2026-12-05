import { useState } from 'react';
import { fromDay, toDay, type Checklist } from '../../core/model.ts';
import type { WorkspaceActions } from '../../client/workspace-contract.ts';
import { Input } from '../../components/ui/input.tsx';
import { Select } from '../../components/ui/select.tsx';
import { Button } from '../../components/ui/button.tsx';
import { ConfirmDialog } from '../../components/shared/confirm-dialog.tsx';
import { DefinitionDialog } from '../library/definition-dialog.tsx';
import { sourceLabel } from '../library/source-label.ts';

type Props = {
  item: Checklist;
  links: number;
  busy: boolean;
  actions: Pick<WorkspaceActions, 'saveChecklist' | 'saveDefinition'>;
};
export function ChecklistRow({ item, links, busy, actions }: Props) {
  const [applicable, setApplicable] = useState(!!item.applicable);
  const [value, setValue] = useState(item.value);
  const [unit, setUnit] = useState(item.unit);
  const [owner, setOwner] = useState(item.owner);
  const [status, setStatus] = useState(item.status);
  const [evidence, setEvidence] = useState(item.evidence);
  const [day, setDay] = useState(item.target_day === null ? '' : fromDay(item.target_day));
  const [dialog, setDialog] = useState<'edit' | 'copy' | 'delete' | null>(null);
  const [error, setError] = useState('');
  const close = () => setDialog(null);
  async function save() {
    setError('');
    try {
      if (
        !(await actions.saveChecklist({
          id: item.id,
          applicable: +applicable,
          value,
          unit,
          owner,
          status,
          evidence,
          target_day: day ? toDay(day) : null,
        }))
      )
        setError('저장 실패');
    } catch (e) {
      setError(String(e));
    }
  }
  return (
    <tr>
      <td>
        {item.group_name} / {item.section}
      </td>
      <td>{item.title}</td>
      <td>{sourceLabel(item)}</td>
      <td>
        <input
          type="checkbox"
          aria-label="적용"
          checked={applicable}
          disabled={busy}
          onChange={(e) => setApplicable(e.target.checked)}
        />
      </td>
      <td>
        <Input
          aria-label="결정값"
          value={value}
          disabled={busy}
          onChange={(e) => setValue(e.target.value)}
        />
      </td>
      <td>
        <Input
          aria-label="단위"
          value={unit}
          disabled={busy}
          onChange={(e) => setUnit(e.target.value)}
        />
      </td>
      <td>
        <Input
          aria-label="담당"
          value={owner}
          disabled={busy}
          onChange={(e) => setOwner(e.target.value)}
        />
      </td>
      <td>
        <Select
          aria-label="상태"
          value={status}
          disabled={busy}
          onChange={(e) => setStatus(e.target.value)}
          options={[...new Set([status, '미검토', '검토중', '확정', '완료', '보류'])].map((s) => ({
            value: s,
            label: s,
          }))}
        />
      </td>
      <td>
        <Input
          aria-label="근거"
          value={evidence}
          disabled={busy}
          onChange={(e) => setEvidence(e.target.value)}
        />
      </td>
      <td>
        <Input
          aria-label="목표 확정일"
          type="date"
          value={day}
          disabled={busy}
          onChange={(e) => setDay(e.target.value)}
        />
      </td>
      <td className="numeric">{links}</td>
      <td>
        <div className="ui-inline-actions">
          <Button disabled={busy} onClick={() => void save()}>
            저장
          </Button>
          <Button disabled={busy} onClick={() => setDialog('edit')}>
            정의 수정
          </Button>
          <Button disabled={busy} onClick={() => setDialog('copy')}>
            라이브러리 등록
          </Button>
          <Button disabled={busy} variant="danger" onClick={() => setDialog('delete')}>
            삭제
          </Button>
        </div>
        {error && (
          <p className="ui-validation" role="alert">
            {error}
          </p>
        )}
        {dialog === 'edit' && (
          <DefinitionDialog
            title="프로젝트 정의 수정"
            initial={item}
            includeMetadata={false}
            onClose={close}
            onSave={(fields) => actions.saveChecklist({ id: item.id, ...fields })}
          />
        )}
        {dialog === 'copy' && (
          <DefinitionDialog
            title="사용자 라이브러리 등록"
            initial={item}
            onClose={close}
            onSave={actions.saveDefinition}
          />
        )}
        {dialog === 'delete' && (
          <ConfirmDialog
            title="체크리스트 삭제"
            description="이 프로젝트 항목과 Activity 연결을 삭제합니다. 원본 라이브러리는 유지됩니다."
            onClose={close}
            onConfirm={() => actions.saveChecklist({ id: item.id, deleted: true })}
          />
        )}
      </td>
    </tr>
  );
}
