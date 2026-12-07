import { useState } from 'react';
import { fromDay, toDay, today, type Snapshot } from '../../core/model.ts';
import { DC_PROFILE, DC_PROFILE_VERSION } from '../../core/dc-schedule-standard.ts';
import {
  previewScheduleTemplate,
  type ScheduleTemplateInput,
} from '../../core/schedule-template.ts';
import type { WorkspaceActions } from '../../client/workspace-contract.ts';
import { Button } from '../../components/ui/button.tsx';
import { Dialog } from '../../components/ui/dialog.tsx';
import { Input } from '../../components/ui/input.tsx';

type Props = {
  snapshot: Snapshot;
  busy: boolean;
  actions: WorkspaceActions;
  onClose(): void;
};

export function ScheduleTemplateDialog({ snapshot, busy, actions, onClose }: Props) {
  const [date, setDate] = useState(fromDay(today()));
  const [includeReview, setIncludeReview] = useState(false);
  const [error, setError] = useState('');
  const [revision] = useState(snapshot.project.revision);
  let preview: ReturnType<typeof previewScheduleTemplate> | null = null;
  let previewError = '';
  let input: ScheduleTemplateInput | undefined;
  try {
    input = {
      profile: DC_PROFILE,
      version: DC_PROFILE_VERSION,
      anchor: toDay(date),
      includeReview,
    } as const;
    preview = previewScheduleTemplate(snapshot, input);
  } catch (e) {
    previewError = String(e);
  }
  const calendar =
    snapshot.calendars.find((c) => c.id === snapshot.defaultCalendarId)?.name ?? '전일 근무';
  const names = new Map(preview?.activities.map((a) => [a.id, a.name]));
  return (
    <Dialog
      title="표준 공정 생성"
      description="DC 신축 v1 · 공정 및 소요일수는 초기 추정이며 인허가 법정기간이 아닙니다."
      busy={busy}
      onClose={onClose}
    >
      <div className="form-grid">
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
            onChange={(e) => setIncludeReview(e.target.checked)}
          />
          건축심의 업무 포함
        </label>
        <p className="muted">적용 Calendar: {calendar}. 법정 공휴일·기관 일정은 별도 확인하세요.</p>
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
          disabled={busy || !preview || revision !== snapshot.project.revision}
          onClick={async () => {
            if (!input || !preview || revision !== snapshot.project.revision) return;
            if (await actions.generateSchedule(input)) onClose();
            else setError('적용 실패 · 프로젝트 상태 메시지를 확인하세요.');
          }}
        >
          표준 공정 적용
        </Button>
      </div>
    </Dialog>
  );
}
