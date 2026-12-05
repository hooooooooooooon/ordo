import { useState } from 'react';
import { groups } from '../../core/model.ts';
import type { DefinitionInput } from '../../client/workspace-contract.ts';
import { Dialog } from '../../components/ui/dialog.tsx';
import { Select } from '../../components/ui/select.tsx';
import { Input } from '../../components/ui/input.tsx';
import { Button } from '../../components/ui/button.tsx';

export type DefinitionSeed = Pick<DefinitionInput, 'group_name' | 'section' | 'title'> & {
  metadata_json?: string;
};
type Props = {
  title: string;
  initial?: DefinitionSeed;
  defaultGroup?: string;
  includeMetadata?: boolean;
  onClose(): void;
  onSave(fields: DefinitionInput): Promise<boolean>;
};
export function DefinitionDialog({
  title,
  initial,
  defaultGroup = '건축',
  includeMetadata = true,
  onClose,
  onSave,
}: Props) {
  const [group, setGroup] = useState(initial?.group_name ?? defaultGroup);
  const [section, setSection] = useState(initial?.section ?? '');
  const [name, setName] = useState(initial?.title ?? '');
  const [metadata] = useState<Record<string, unknown>>(() =>
    JSON.parse(initial?.metadata_json ?? '{}'),
  );
  const [guidance, setGuidance] = useState(
    typeof metadata.guidance === 'string' ? metadata.guidance : '',
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <Dialog title={title} busy={busy} onClose={onClose}>
      <form
        className="ui-dialog-form"
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy || !section.trim() || !name.trim()) return;
          setBusy(true);
          setError('');
          const meta = { ...metadata };
          if (guidance.trim()) meta.guidance = guidance.trim();
          else delete meta.guidance;
          try {
            if (
              await onSave({
                group_name: group,
                section: section.trim(),
                title: name.trim(),
                ...(includeMetadata ? { metadata: meta } : {}),
              })
            )
              onClose();
            else setError('저장 실패. 상태 메시지를 확인하세요.');
          } catch (e) {
            setError(String(e));
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          공종
          <Select
            value={group}
            options={groups.map((g) => ({ value: g, label: g }))}
            disabled={busy}
            onChange={(e) => setGroup(e.target.value)}
          />
        </label>
        <label>
          분류
          <Input
            required
            maxLength={300}
            value={section}
            disabled={busy}
            onChange={(e) => setSection(e.target.value)}
          />
        </label>
        <label>
          항목명
          <Input
            required
            maxLength={300}
            value={name}
            disabled={busy}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        {includeMetadata && (
          <label>
            검토 가이드
            <textarea
              maxLength={10000}
              rows={4}
              value={guidance}
              disabled={busy}
              onChange={(e) => setGuidance(e.target.value)}
            />
          </label>
        )}
        {error && (
          <p className="ui-validation" role="alert">
            {error}
          </p>
        )}
        <div className="ui-dialog-actions">
          <Button disabled={busy} onClick={onClose}>
            취소
          </Button>
          <Button
            variant="primary"
            type="submit"
            disabled={busy || !name.trim() || !section.trim()}
          >
            저장
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
