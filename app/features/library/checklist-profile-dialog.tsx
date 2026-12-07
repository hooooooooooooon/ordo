import { useState } from 'react';
import type { Snapshot } from '../../core/model.ts';
import type { CoolingProfile } from '../../core/dc-schedule-standard-v2.ts';
import {
  previewChecklistProfile,
  type ChecklistProfileInput,
} from '../../core/schedule-template.ts';
import { Dialog } from '../../components/ui/dialog.tsx';
import { Button } from '../../components/ui/button.tsx';
import { Select } from '../../components/ui/select.tsx';

type Props = {
  snapshot: Snapshot;
  busy: boolean;
  onClose(): void;
  onApply(input: ChecklistProfileInput): Promise<boolean>;
};

export function ChecklistProfileDialog({ snapshot, busy, onClose, onApply }: Props) {
  const [version, setVersion] = useState<1 | 2>(2);
  const [cooling, setCooling] = useState<CoolingProfile>('undecided');
  const [includeReview, setReview] = useState(false);
  const [includeCertification, setCertification] = useState(false);
  const [source] = useState(() => ({
    id: snapshot.project.id,
    revision: snapshot.project.revision,
  }));
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState('');
  const input: ChecklistProfileInput =
    version === 1
      ? { profile: 'DC-NEW', version, includeReview }
      : { profile: 'DC-NEW', version, includeReview, cooling, includeCertification };
  const plan = previewChecklistProfile(snapshot, input);
  const stale = source.id !== snapshot.project.id || source.revision !== snapshot.project.revision;
  const disabled = busy || applying || stale;
  const counts = new Map<string, number>();
  for (const item of plan.missing)
    counts.set(item.discipline, (counts.get(item.discipline) ?? 0) + 1);
  return (
    <Dialog
      title="DC 체크리스트 프로필 적용"
      description="선택 조건의 미적용 항목만 추가합니다. 기존 항목·결정값·일정·연결은 변경하지 않습니다."
      busy={busy || applying}
      onClose={onClose}
    >
      <div className="grid gap-3">
        <label className="grid gap-1">
          표준 공정 버전
          <Select
            value={String(version)}
            options={[
              { value: '1', label: '기본 v1' },
              { value: '2', label: '상세 v2' },
            ]}
            disabled={disabled}
            onChange={(e) => setVersion(e.target.value === '1' ? 1 : 2)}
          />
        </label>
        {version === 2 && (
          <label className="grid gap-1">
            냉각 방식
            <Select
              value={cooling}
              options={[
                { value: 'undecided', label: '냉각 방식 미정' },
                { value: 'air', label: '공랭' },
                { value: 'liquid', label: '액체냉각' },
              ]}
              disabled={disabled}
              onChange={(e) => setCooling(e.target.value as CoolingProfile)}
            />
          </label>
        )}
        <label>
          <input
            type="checkbox"
            checked={includeReview}
            disabled={disabled}
            onChange={(e) => setReview(e.target.checked)}
          />{' '}
          건축심의 업무 포함
        </label>
        {version === 2 && (
          <label>
            <input
              type="checkbox"
              checked={includeCertification}
              disabled={disabled}
              onChange={(e) => setCertification(e.target.checked)}
            />{' '}
            선택 인증 업무 포함
          </label>
        )}
        <p>
          대상 {plan.selected.length}개 · 기존 {plan.existing.length}개 · 신규 {plan.missing.length}
          개
        </p>
        <div className="grid gap-1 text-xs">
          {[...counts].map(([discipline, count]) => (
            <div key={discipline}>
              {discipline} · {count}개
            </div>
          ))}
        </div>
        <p className="muted">
          법정 적용 여부는 PM이 검토합니다. 다른 조건으로 다시 적용해도 기존 항목을 삭제하거나
          미적용으로 변경하지 않습니다.
        </p>
        {stale && <p role="alert">프로젝트가 변경되었습니다. 닫고 다시 열어 주세요.</p>}
        {error && <p role="alert">{error}</p>}
      </div>
      <div className="ui-dialog-actions">
        <Button disabled={busy || applying} onClick={onClose}>
          취소
        </Button>
        <Button
          variant="primary"
          disabled={disabled || !plan.missing.length}
          onClick={async () => {
            setApplying(true);
            setError('');
            try {
              if (await onApply(input)) onClose();
              else setError('적용 실패. 상태 메시지를 확인하세요.');
            } finally {
              setApplying(false);
            }
          }}
        >
          신규 {plan.missing.length}개 적용
        </Button>
      </div>
    </Dialog>
  );
}
