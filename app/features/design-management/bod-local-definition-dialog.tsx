import { useEffect, useState } from 'react';
import type { BodDefinition, LocalBodDefinitionInput } from '../../core/bod-definitions.ts';
import { api } from '../../client/api-client.ts';
import { Dialog } from '../../components/ui/dialog.tsx';
import { Button } from '../../components/ui/button.tsx';
import { Input } from '../../components/ui/input.tsx';
import { Select } from '../../components/ui/select.tsx';

type Props = {
  busy: boolean;
  onClose(): void;
  onSave(input: LocalBodDefinitionInput): Promise<boolean>;
};

const empty = (): LocalBodDefinitionInput => ({
  source_kind: 'user',
  title: '',
  discipline: '',
  stage: '',
  value_kind: 'text',
  unit: '',
  alternatives: [],
  applicability: '',
  evidence: '',
  approval: '',
});

const fields = [
  ['title', '정의명'],
  ['discipline', '공종'],
  ['stage', '설계단계'],
  ['unit', '단위'],
  ['applicability', '적용 조건'],
  ['evidence', '증빙 요구'],
  ['approval', '승인 요구'],
] as const;

export function BodLocalDefinitionDialog({ busy, onClose, onSave }: Props) {
  const [definitions, setDefinitions] = useState<BodDefinition[]>([]);
  const [draft, setDraft] = useState(empty);
  const [alternatives, setAlternatives] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const disabled = busy || saving;
  useEffect(() => {
    let active = true;
    void api<BodDefinition[]>({ op: 'bod_definition_list' })
      .then((items) => {
        if (active) setDefinitions(items);
      })
      .catch((reason: unknown) => {
        if (active) setError(String(reason));
      });
    return () => {
      active = false;
    };
  }, []);
  const latest = new Map<string, BodDefinition>();
  for (const item of definitions) {
    if (item.source_kind !== 'user' && item.source_kind !== 'organization') continue;
    if ((latest.get(item.definition_key)?.version ?? 0) < item.version)
      latest.set(item.definition_key, item);
  }

  return (
    <Dialog
      title="로컬 BoD 정의 관리"
      description="정의는 이 PC의 SQLite에만 저장됩니다. 수정은 새 버전을 생성하며 기존 프로젝트에 자동 적용하지 않습니다."
      busy={disabled}
      onClose={onClose}
    >
      <div className="grid gap-2">
        <label className="grid gap-1">
          편집할 로컬 정의
          <Select
            disabled={disabled}
            value={draft.definition_key ?? ''}
            options={[
              { value: '', label: '신규 정의' },
              ...[...latest.values()].map((item) => ({
                value: item.definition_key,
                label: item.title + ' · v' + item.version,
              })),
            ]}
            onChange={(event) => {
              const item = latest.get(event.target.value);
              if (!item || (item.source_kind !== 'user' && item.source_kind !== 'organization')) {
                setDraft(empty());
                setAlternatives('');
                return;
              }
              setDraft({
                ...item,
                source_kind: item.source_kind,
                expected_version: item.version,
              });
              setAlternatives(item.alternatives.join('\n'));
            }}
          />
        </label>
        <label className="grid gap-1">
          저장 범위
          <Select
            disabled={disabled || !!draft.definition_key}
            value={draft.source_kind}
            options={[
              { value: 'user', label: '사용자 로컬' },
              { value: 'organization', label: '조직 로컬' },
            ]}
            onChange={(event) =>
              setDraft({
                ...draft,
                source_kind: event.target.value === 'organization' ? 'organization' : 'user',
              })
            }
          />
        </label>
        {fields.map(([key, label]) => (
          <label key={key} className="grid gap-1">
            {label}
            <Input
              disabled={disabled}
              value={draft[key]}
              onChange={(event) => setDraft({ ...draft, [key]: event.target.value })}
            />
          </label>
        ))}
        <label className="grid gap-1">
          입력 유형
          <Select
            disabled={disabled}
            value={draft.value_kind}
            options={[
              { value: 'text', label: '문자' },
              { value: 'number', label: '숫자' },
              { value: 'choice', label: '선택지' },
            ]}
            onChange={(event) =>
              setDraft({ ...draft, value_kind: event.target.value as BodDefinition['value_kind'] })
            }
          />
        </label>
        <label className="grid gap-1">
          선택지 (한 줄에 하나)
          <textarea
            className="ui-input"
            rows={3}
            disabled={disabled}
            value={alternatives}
            onChange={(event) => setAlternatives(event.target.value)}
          />
        </label>
        {error && <p role="alert">{error}</p>}
      </div>
      <div className="ui-dialog-actions">
        <Button disabled={disabled} onClick={onClose}>
          취소
        </Button>
        <Button
          variant="primary"
          disabled={disabled || fields.some(([key]) => key !== 'unit' && !draft[key].trim())}
          onClick={async () => {
            setSaving(true);
            setError('');
            try {
              const input = {
                ...draft,
                alternatives: alternatives
                  .split('\n')
                  .map((item) => item.trim())
                  .filter(Boolean),
              };
              if (await onSave(input)) onClose();
              else setError('저장 실패. 상태 메시지를 확인하세요.');
            } finally {
              setSaving(false);
            }
          }}
        >
          {draft.definition_key ? '새 버전 저장' : '정의 저장'}
        </Button>
      </div>
    </Dialog>
  );
}
