import { useEffect, useState } from 'react';
import type {
  BodDefinition,
  BodDefinitionPreview,
  BodSelection,
} from '../../core/bod-definitions.ts';
import type { Snapshot } from '../../core/model.ts';
import { api } from '../../client/api-client.ts';
import { Dialog } from '../../components/ui/dialog.tsx';
import { Button } from '../../components/ui/button.tsx';
import { Select } from '../../components/ui/select.tsx';

type Props = {
  snapshot: Snapshot;
  busy: boolean;
  onClose(): void;
  onApply(preview: BodDefinitionPreview, items: BodSelection[]): Promise<boolean>;
};

export function BodDefinitionDialog({ snapshot, busy, onClose, onApply }: Props) {
  const [source] = useState(() => ({
    id: snapshot.project.id,
    revision: snapshot.project.revision,
  }));
  const [definitions, setDefinitions] = useState<BodDefinition[]>([]);
  const [selected, setSelected] = useState<BodSelection[]>([]);
  const [preview, setPreview] = useState<BodDefinitionPreview | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const stale = source.id !== snapshot.project.id || source.revision !== snapshot.project.revision;
  const disabled = busy || pending || stale;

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

  async function inspect() {
    setPending(true);
    setError('');
    try {
      setPreview(
        await api<BodDefinitionPreview>({
          op: 'bod_definition_preview',
          project: source.id,
          revision: source.revision,
          items: selected,
        }),
      );
    } catch (reason) {
      setPreview(null);
      setError(String(reason));
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog
      title="BoD 정의 선택"
      description="신규 빈 항목을 추가하거나 기존 항목을 명시적으로 연결합니다. 기존 프로젝트 값은 변경하지 않습니다."
      busy={busy || pending}
      onClose={onClose}
    >
      <div className="grid gap-2">
        {definitions.map((item) => (
          <div key={item.definition_key + ':' + item.version} className="grid gap-1">
            <label>
              <input
                type="checkbox"
                checked={selected.some(
                  (entry) =>
                    entry.definition_key === item.definition_key && entry.version === item.version,
                )}
                disabled={disabled}
                onChange={(event) => {
                  const remaining = selected.filter(
                    (entry) => entry.definition_key !== item.definition_key,
                  );
                  setSelected(
                    event.target.checked
                      ? [
                          ...remaining,
                          { definition_key: item.definition_key, version: item.version },
                        ]
                      : remaining,
                  );
                  setPreview(null);
                }}
              />{' '}
              {item.title} · v{item.version}
            </label>
            <span className="muted">
              {item.discipline} / {item.stage} · {item.definition_key} ·{' '}
              {item.source_kind === 'organization'
                ? '조직 로컬'
                : item.source_kind === 'user'
                  ? '사용자 로컬'
                  : '표준'}
            </span>
            {selected.some(
              (entry) =>
                entry.definition_key === item.definition_key && entry.version === item.version,
            ) && (
              <Select
                aria-label={item.title + ' 연결 대상'}
                disabled={disabled}
                value={
                  selected.find((entry) => entry.definition_key === item.definition_key)?.bod_id ??
                  ''
                }
                options={[
                  { value: '', label: '신규 항목 생성' },
                  ...snapshot.bod.map((row) => ({
                    value: row.id,
                    label: row.title + (row.unit ? ' (' + row.unit + ')' : ''),
                    disabled: snapshot.bodBindings?.some((binding) => binding.bod_id === row.id),
                  })),
                ]}
                onChange={(event) => {
                  const bod_id = event.target.value;
                  setSelected(
                    selected.map((entry) =>
                      entry.definition_key === item.definition_key
                        ? {
                            definition_key: entry.definition_key,
                            version: entry.version,
                            ...(bod_id ? { bod_id } : {}),
                          }
                        : entry,
                    ),
                  );
                  setPreview(null);
                }}
              />
            )}
          </div>
        ))}
        {preview && (
          <div className="grid gap-1" aria-label="BoD 적용 미리보기">
            {preview.rows.map(({ definition, status, target, issues }) => (
              <div key={definition.definition_key}>
                <strong>{definition.title}</strong> ·{' '}
                {
                  {
                    add: '신규',
                    bind: '기존 항목 연결',
                    existing: '기존 적용',
                    title_conflict: '제목 충돌',
                    binding_conflict: '연결 충돌',
                  }[status]
                }
                {target && (
                  <div className="muted">
                    프로젝트: {target.title} · {target.value || '미입력'} {target.unit}
                  </div>
                )}
                {issues.map((issue) => (
                  <div key={issue} role="alert">
                    {issue}
                  </div>
                ))}
                <div className="muted">
                  입력: {definition.value_kind} {definition.unit} / 적용: {definition.applicability}
                </div>
                {definition.alternatives.length > 0 && (
                  <div className="muted">대안: {definition.alternatives.join(' / ')}</div>
                )}
                <div className="muted">
                  근거: {definition.evidence} / 승인: {definition.approval}
                </div>
              </div>
            ))}
          </div>
        )}
        {stale && <p role="alert">프로젝트 변경 후 다시 열어 주세요.</p>}
        {error && <p role="alert">{error}</p>}
      </div>
      <div className="ui-dialog-actions">
        <Button disabled={busy || pending} onClick={onClose}>
          취소
        </Button>
        <Button disabled={disabled || !selected.length} onClick={() => void inspect()}>
          미리보기
        </Button>
        <Button
          variant="primary"
          disabled={
            disabled ||
            !preview ||
            preview.rows.some((row) => row.status !== 'add' && row.status !== 'bind')
          }
          onClick={async () => {
            if (!preview) return;
            setPending(true);
            setError('');
            try {
              if (await onApply(preview, selected)) onClose();
              else setError('적용 실패. 상태 메시지를 확인하세요.');
            } finally {
              setPending(false);
            }
          }}
        >
          선택 BoD 적용
        </Button>
      </div>
    </Dialog>
  );
}
