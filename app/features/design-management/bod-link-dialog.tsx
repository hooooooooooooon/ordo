import { useState } from 'react';
import type { BodLink, BodLinkInput, BodLinkKind, Snapshot } from '../../core/model.ts';
import { Dialog } from '../../components/ui/dialog.tsx';
import { Button } from '../../components/ui/button.tsx';
import { Select } from '../../components/ui/select.tsx';

const kinds: readonly { value: BodLinkKind; label: string }[] = [
  { value: 'activity', label: 'Activity' },
  { value: 'checklist', label: 'Checklist' },
  { value: 'decision', label: '의사결정' },
  { value: 'deliverable', label: '성과품' },
];

function targets(snapshot: Snapshot, kind: BodLinkKind) {
  if (kind === 'activity')
    return snapshot.activities.map((row) => ({
      id: row.id,
      label: row.name + ' · ' + row.status,
    }));
  const rows =
    kind === 'checklist'
      ? snapshot.checklists
      : kind === 'decision'
        ? snapshot.decisions
        : snapshot.deliverables;
  return rows.map((row) => ({ id: row.id, label: row.title + ' · ' + row.status }));
}

function targetOf(link: BodLink): { kind: BodLinkKind; id: string } {
  if (link.activity_id !== null) return { kind: 'activity', id: link.activity_id };
  if (link.checklist_id !== null) return { kind: 'checklist', id: link.checklist_id };
  if (link.decision_id !== null) return { kind: 'decision', id: link.decision_id };
  return { kind: 'deliverable', id: link.deliverable_id! };
}

type Props = {
  snapshot: Snapshot;
  bodId: string;
  busy: boolean;
  onClose(): void;
  onChange(input: BodLinkInput): Promise<boolean>;
};

export function BodLinkDialog({ snapshot, bodId, busy, onClose, onChange }: Props) {
  const [kind, setKind] = useState<BodLinkKind>('activity');
  const [target, setTarget] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const disabled = busy || saving;
  const bod = snapshot.bod.find((row) => row.id === bodId);
  const binding = snapshot.bodBindings?.find((row) => row.bod_id === bodId);
  const links = snapshot.bodLinks?.filter((row) => row.bod_id === bodId) ?? [];
  const options = targets(snapshot, kind).filter(
    (row) => !links.some((link) => targetOf(link).kind === kind && targetOf(link).id === row.id),
  );
  const selected = options.find((row) => row.id === target);

  async function change(target_kind: BodLinkKind, target_id: string, on: boolean) {
    setSaving(true);
    setError('');
    try {
      const ok = await onChange({
        project: snapshot.project.id,
        revision: snapshot.project.revision,
        bod_id: bodId,
        target_kind,
        target_id,
        on,
      });
      if (ok) setTarget('');
      else setError('연결 변경 실패. 상태 메시지를 확인하세요.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      title="BoD 연결 관리"
      description="연결은 변경 영향 검토를 위한 참조입니다. 계획·실적·체크리스트 완료·승인 상태는 자동 변경하지 않습니다."
      busy={disabled}
      onClose={onClose}
    >
      <div className="grid gap-2">
        <strong>{bod?.title}</strong>
        <span className="muted">
          {binding ? binding.definition_key + ' · v' + binding.version : '독립 프로젝트 항목'}
        </span>
        <label className="grid gap-1">
          연결 종류
          <Select
            value={kind}
            options={kinds}
            disabled={disabled}
            onChange={(event) => {
              setKind(event.target.value as BodLinkKind);
              setTarget('');
            }}
          />
        </label>
        <label className="grid gap-1">
          연결 대상
          <Select
            value={target}
            disabled={disabled}
            options={[
              { value: '', label: '대상 선택' },
              ...options.map((row) => ({ value: row.id, label: row.label })),
            ]}
            onChange={(event) => setTarget(event.target.value)}
          />
        </label>
        <Button
          disabled={disabled || !selected || !bod}
          onClick={() => void change(kind, target, true)}
        >
          선택 연결
        </Button>
        <h3>연결 및 영향 검토 ({links.length})</h3>
        {links.map((link) => {
          const ref = targetOf(link);
          const row = targets(snapshot, ref.kind).find((item) => item.id === ref.id);
          const checklist = snapshot.checklists.find((item) => item.id === link.checklist_id);
          const changed =
            (binding?.definition_key ?? null) !== link.bod_definition_key ||
            (binding?.version ?? null) !== link.bod_definition_version ||
            (checklist?.source_version ?? null) !== link.checklist_version;
          return (
            <div key={link.id} className="grid gap-1">
              <div>
                {kinds.find((item) => item.value === ref.kind)?.label} · {row?.label ?? ref.id}
              </div>
              <div className="muted">
                {link.bod_definition_key
                  ? link.bod_definition_key + ' · v' + link.bod_definition_version
                  : 'BoD 정의 미연결'}
                {link.checklist_template_key &&
                  ' / ' + link.checklist_template_key + ' · v' + link.checklist_version}
              </div>
              {changed && <span role="status">정의 버전 변경 · 관계 재검토 필요</span>}
              <Button disabled={disabled} onClick={() => void change(ref.kind, ref.id, false)}>
                연결 해제
              </Button>
            </div>
          );
        })}
        {error && <p role="alert">{error}</p>}
      </div>
      <div className="ui-dialog-actions">
        <Button disabled={disabled} onClick={onClose}>
          닫기
        </Button>
      </div>
    </Dialog>
  );
}
