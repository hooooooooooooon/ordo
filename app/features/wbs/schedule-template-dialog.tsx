import { useState } from 'react';
import { fromDay, toDay, today, type Snapshot } from '../../core/model.ts';
import { DC_PROFILE } from '../../core/dc-schedule-standard.ts';
import type { CoolingProfile } from '../../core/dc-schedule-standard-v2.ts';
import {
  previewScheduleTemplate,
  reviewScheduleTemplate,
  type ScheduleTemplateInput,
} from '../../core/schedule-template.ts';
import type { WorkspaceActions } from '../../client/workspace-contract.ts';
import { Button } from '../../components/ui/button.tsx';
import { Dialog } from '../../components/ui/dialog.tsx';
import { Input } from '../../components/ui/input.tsx';
import { Select } from '../../components/ui/select.tsx';

type Props = {
  snapshot: Snapshot;
  busy: boolean;
  actions: WorkspaceActions;
  onClose(): void;
  onApplied?(): void;
  reviewOnly?: boolean;
};

export function ScheduleTemplateDialog({
  snapshot,
  busy,
  actions,
  onClose,
  onApplied,
  reviewOnly = false,
}: Props) {
  const [date, setDate] = useState(fromDay(today()));
  const [version, setVersion] = useState<1 | 2>(2);
  const [includeReview, setIncludeReview] = useState(false);
  const [cooling, setCooling] = useState<CoolingProfile>('undecided');
  const [includeCertification, setIncludeCertification] = useState(false);
  const [weekdays, setWeekdays] = useState(!reviewOnly && !snapshot.calendars.length);
  const [overrides, setOverrides] = useState<Record<string, number>>({});
  const [error, setError] = useState('');
  const [revision] = useState(snapshot.project.revision);
  let preview: ReturnType<typeof previewScheduleTemplate> | null = null;
  let comparison: ReturnType<typeof reviewScheduleTemplate> | null = null;
  let previewError = '';
  let input: ScheduleTemplateInput | undefined;
  try {
    const base = { profile: DC_PROFILE, anchor: toDay(date), includeReview } as const;
    input =
      version === 1
        ? { ...base, version }
        : {
            ...base,
            version,
            cooling,
            includeCertification,
            createDefaultWeekdays: weekdays,
            durationOverrides: overrides,
          };
    if (reviewOnly) {
      comparison = reviewScheduleTemplate(snapshot, input);
      preview = comparison.reference;
    } else preview = previewScheduleTemplate(snapshot, input);
  } catch (e) {
    previewError = String(e);
  }
  const calendar =
    version === 2 && weekdays
      ? '표준 설계 주5일 (새로 생성)'
      : (snapshot.calendars.find((c) => c.id === snapshot.defaultCalendarId)?.name ?? '전일 근무');
  const names = new Map(preview?.activities.map((a) => [a.id, a.name]));
  function changeDuration(code: string, value: string) {
    if (value === '') {
      setOverrides((previous) => {
        const next = { ...previous };
        delete next[code];
        return next;
      });
      return;
    }
    const days = Number(value);
    if (Number.isSafeInteger(days) && days >= 1 && days <= 365)
      setOverrides((previous) => ({ ...previous, [code]: days }));
  }
  return (
    <Dialog
      title={reviewOnly ? '기존 일정 표준 비교' : '표준 공정 생성'}
      description="DC 신축 · 공정 및 소요일수는 초기 추정이며 인허가 법정기간이 아닙니다."
      busy={busy}
      onClose={onClose}
    >
      <div className="form-grid">
        <label>
          표준 공정 버전
          <Select
            value={String(version)}
            disabled={busy}
            options={[
              { value: '2', label: 'DC 신축 상세 v2' },
              { value: '1', label: 'DC 신축 기본 v1' },
            ]}
            onChange={(e) => {
              setVersion(e.target.value === '1' ? 1 : 2);
              setOverrides({});
            }}
          />
        </label>
        <label>
          착수 기준일
          <Input
            type="date"
            value={date}
            disabled={busy}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <label>
          <input
            type="checkbox"
            checked={includeReview}
            disabled={busy}
            onChange={(e) => {
              setIncludeReview(e.target.checked);
              setOverrides({});
            }}
          />
          건축심의 업무 포함
        </label>
        {version === 2 && (
          <>
            <label>
              냉각 방식
              <Select
                value={cooling}
                disabled={busy}
                options={[
                  { value: 'undecided', label: '미정 · 대안 비교 포함' },
                  { value: 'air', label: '공랭 방열' },
                  { value: 'liquid', label: '액체냉각 / CDU' },
                ]}
                onChange={(e) => {
                  setCooling(e.target.value as CoolingProfile);
                  setOverrides({});
                }}
              />
            </label>
            <label>
              <input
                type="checkbox"
                checked={includeCertification}
                disabled={busy}
                onChange={(e) => {
                  setIncludeCertification(e.target.checked);
                  setOverrides({});
                }}
              />
              선택 인증 업무 포함
            </label>
            {!reviewOnly && !snapshot.calendars.length && (
              <label>
                <input
                  type="checkbox"
                  checked={weekdays}
                  disabled={busy}
                  onChange={(e) => setWeekdays(e.target.checked)}
                />
                주5일 기본 Calendar 생성
              </label>
            )}
          </>
        )}
        <p className="muted">
          적용 Calendar: {calendar}. 공휴일·기관 일정 및 실제 적용성은 별도 확인하세요.
        </p>
      </div>
      {preview && (
        <div className="body">
          <p>
            WBS {preview.wbs.length} · Activity {preview.activities.length} · 관계{' '}
            {preview.dependencies.length}
          </p>
          <p>체크리스트 {preview.checklistCount}개 연결 (기존 항목의 수행값은 유지)</p>
          <p>예상 종료 경계일: {preview.cpm.finish === null ? '—' : fromDay(preview.cpm.finish)}</p>
          {!!preview.cpm.targetOverrunDays && (
            <p role="alert">목표 종료일 초과: {preview.cpm.targetOverrunDays}일</p>
          )}
          {version === 2 && (
            <details>
              <summary>업무 기간 조정 (근무일)</summary>
              <Button disabled={busy} onClick={() => setOverrides({})}>
                기본 기간 복원
              </Button>
              {preview.tasks
                .filter((t) => t.days > 0)
                .map((task) => (
                  <label key={task.code} className="row">
                    <span>
                      {task.code} · {task.name}
                    </span>
                    <Input
                      aria-label={task.code + ' 기간'}
                      type="number"
                      min={1}
                      max={365}
                      step={1}
                      value={task.days}
                      disabled={busy}
                      onChange={(e) => changeDuration(task.code, e.target.value)}
                    />
                  </label>
                ))}
            </details>
          )}
          <details>
            <summary>예상 Critical Activity 및 Float</summary>
            <ul>
              {preview.cpm.rows.map((row) => (
                <li key={row.id}>
                  {row.id} · {names.get(row.id)} · {row.duration}일 · Float {row.totalFloat}일
                  {row.critical ? ' · CP' : ''}
                </li>
              ))}
            </ul>
          </details>
          <p className="muted">
            새 WBS 및 일정만 생성하며 기존 일정의 덮어쓰기와 자동 Baseline 확정은 하지 않습니다.
          </p>
        </div>
      )}
      {comparison && (
        <div className="body" aria-label="표준 비교 결과">
          <p>
            구조 일치 {comparison.matched} · 누락 {comparison.missing} · 검토 {comparison.conflicts}
          </p>
          <p>
            표준 외 WBS {comparison.extraWbs} · Activity {comparison.extraActivities}
          </p>
          <p className="muted">
            표준 기준 CPM은 기존 일정의 재계산 결과가 아닙니다. 일치 판정은 구조 비교이며 저장 기간,
            진척, 실제 승인과 별개입니다.
          </p>
          <details>
            <summary>코드 기반 비교 상세</summary>
            <ul>
              {comparison.rows.map((row) => (
                <li key={row.kind + ':' + row.code}>
                  {row.kind} {row.code} ·{' '}
                  {row.status === 'matched' ? '일치' : row.status === 'missing' ? '누락' : '검토'} ·{' '}
                  {row.detail}
                </li>
              ))}
            </ul>
          </details>
        </div>
      )}
      {(error || previewError) && (
        <p role="alert" className="ui-validation">
          {error || previewError}
        </p>
      )}
      <div className="ui-dialog-actions">
        <Button disabled={busy} onClick={onClose}>
          취소
        </Button>
        <Button
          variant="primary"
          disabled={reviewOnly || busy || !preview || revision !== snapshot.project.revision}
          onClick={async () => {
            if (reviewOnly || !input || !preview || revision !== snapshot.project.revision) return;
            if (await actions.generateSchedule(input)) {
              onApplied?.();
              onClose();
            } else setError('적용 실패 · 프로젝트 상태 메시지를 확인하세요.');
          }}
        >
          표준 공정 적용
        </Button>
      </div>
    </Dialog>
  );
}
