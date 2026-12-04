import { useState } from 'react';
import { fromDay, toDay, today, type Snapshot, type ProjectCalendar } from '../../core/model.ts';
import type { WorkspaceActions } from '../../client/workspace-contract.ts';
import { Button } from '../../components/ui/button.tsx';
import { Input } from '../../components/ui/input.tsx';
import { Checkbox } from '../../components/ui/checkbox.tsx';
import { Select } from '../../components/ui/select.tsx';
import { WorkspaceHeading } from '../../components/layout/workspace-heading.tsx';
import { DataTable } from '../../components/shared/data-table.tsx';
import { ConfirmDialog } from '../../components/shared/confirm-dialog.tsx';

const days = ['월', '화', '수', '목', '금', '토', '일'];
type Draft = {
  id?: string;
  name: string;
  week_mask: number;
  exceptions: { day: number; working: boolean }[];
};
const emptyDraft: Draft = { name: '', week_mask: 31, exceptions: [] };
type Props = { snapshot: Snapshot; busy: boolean; actions: WorkspaceActions };
export function CalendarWorkspace({ snapshot, busy, actions }: Props) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [exceptionDate, setExceptionDate] = useState(fromDay(today()));
  const [exceptionWorking, setExceptionWorking] = useState(false);
  const [error, setError] = useState('');
  const [remove, setRemove] = useState<ProjectCalendar | null>(null);
  const [pendingDefault, setPendingDefault] = useState<string | null | undefined>(undefined);
  const options = snapshot.calendars.map((c) => ({ value: c.id, label: c.name }));
  const assignments = new Map(
    snapshot.activityCalendars.map((a) => [a.activity_id, a.calendar_id]),
  );
  function addException() {
    if (!draft) return;
    try {
      const day = toDay(exceptionDate);
      setDraft({
        ...draft,
        exceptions: [
          ...draft.exceptions.filter((e) => e.day !== day),
          { day, working: exceptionWorking },
        ].sort((a, b) => a.day - b.day),
      });
      setError('');
    } catch (e) {
      setError(String(e));
    }
  }
  return (
    <section className="react-workspace">
      <WorkspaceHeading title="Calendars" description="프로젝트 및 업무별 근무일">
        <Button
          variant="primary"
          disabled={busy}
          onClick={() => {
            setDraft({ ...emptyDraft });
            setError('');
          }}
        >
          + Calendar
        </Button>
      </WorkspaceHeading>
      <div className="body">
        <label className="row">
          프로젝트 기본 Calendar
          <Select
            value={snapshot.defaultCalendarId ?? ''}
            disabled={busy}
            options={[{ value: '', label: '매일 근무 (기존 방식)' }, ...options]}
            onChange={(e) => setPendingDefault(e.target.value || null)}
          />
        </label>
        <p className="muted">
          Calendar 변경은 계산 기간과 Lag 해석에만 적용됩니다. 저장된 착수·종료일은 자동 변경되지
          않습니다.
        </p>
      </div>
      <DataTable
        label="Calendar 목록"
        columns={['명칭', '근무요일', '예외일', '편집'].map((label) => ({ key: label, label }))}
        empty={!snapshot.calendars.length}
      >
        {snapshot.calendars.map((c) => (
          <tr key={c.id}>
            <td>{c.name}</td>
            <td>{days.filter((_, i) => c.week_mask & (1 << i)).join(' · ')}</td>
            <td>{snapshot.calendarExceptions.filter((e) => e.calendar_id === c.id).length}</td>
            <td>
              <div className="row">
                <Button
                  disabled={busy}
                  onClick={() => {
                    setDraft({
                      id: c.id,
                      name: c.name,
                      week_mask: c.week_mask,
                      exceptions: snapshot.calendarExceptions
                        .filter((e) => e.calendar_id === c.id)
                        .map((e) => ({ day: e.day, working: e.working === 1 })),
                    });
                    setError('');
                  }}
                >
                  편집
                </Button>
                <Button disabled={busy} onClick={() => setRemove(c)}>
                  삭제
                </Button>
              </div>
            </td>
          </tr>
        ))}
      </DataTable>
      {draft && (
        <form
          className="body"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await actions.saveCalendar(draft)) setDraft(null);
          }}
        >
          <label className="row">
            Calendar 명칭
            <Input
              required
              value={draft.name}
              disabled={busy}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </label>
          <div className="row my-3">
            {days.map((day, i) => (
              <Checkbox
                key={day}
                label={day}
                checked={!!(draft.week_mask & (1 << i))}
                disabled={busy}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    week_mask: e.target.checked
                      ? draft.week_mask | (1 << i)
                      : draft.week_mask & ~(1 << i),
                  })
                }
              />
            ))}
          </div>
          <div className="row">
            <Input
              type="date"
              aria-label="예외일"
              value={exceptionDate}
              disabled={busy}
              onChange={(e) => setExceptionDate(e.target.value)}
            />
            <Checkbox
              label="근무일 예외"
              checked={exceptionWorking}
              disabled={busy}
              onChange={(e) => setExceptionWorking(e.target.checked)}
            />
            <Button disabled={busy} onClick={addException}>
              예외일 추가
            </Button>
          </div>
          {draft.exceptions.map((e) => (
            <div className="row my-1" key={e.day}>
              <span>
                {fromDay(e.day)} · {e.working ? '근무' : '휴일'}
              </span>
              <Button
                disabled={busy}
                onClick={() =>
                  setDraft({
                    ...draft,
                    exceptions: draft.exceptions.filter((x) => x.day !== e.day),
                  })
                }
              >
                제거
              </Button>
            </div>
          ))}
          {error && (
            <p role="alert" className="ui-validation">
              {error}
            </p>
          )}
          <div className="row mt-3">
            <Button type="submit" variant="primary" disabled={busy || !draft.week_mask}>
              Calendar 저장
            </Button>
            <Button disabled={busy} onClick={() => setDraft(null)}>
              취소
            </Button>
          </div>
        </form>
      )}
      <div className="ui-section-heading">
        <h2>Activity Calendar</h2>
      </div>
      <DataTable
        label="Activity Calendar"
        columns={['Activity', 'Calendar'].map((label) => ({ key: label, label }))}
        empty={!snapshot.activities.length}
      >
        {snapshot.activities.map((a) => (
          <tr key={a.id}>
            <td>
              {a.group_name} / {a.name}
            </td>
            <td>
              <Select
                aria-label={a.name + ' Calendar'}
                disabled={busy}
                value={assignments.get(a.id) ?? ''}
                options={[{ value: '', label: '프로젝트 기본' }, ...options]}
                onChange={(e) => void actions.setActivityCalendar(a.id, e.target.value || null)}
              />
            </td>
          </tr>
        ))}
      </DataTable>
      {remove && (
        <ConfirmDialog
          title="Calendar 삭제"
          description={remove.name + ' (기본 또는 Activity에서 사용 중이면 삭제할 수 없습니다.)'}
          onClose={() => setRemove(null)}
          onConfirm={() => actions.saveCalendar({ id: remove.id, deleted: true })}
        />
      )}
      {pendingDefault !== undefined && (
        <ConfirmDialog
          confirmLabel="확인"
          destructive={false}
          title="프로젝트 기본 Calendar 변경"
          description="기존 저장 일정은 유지하고 이후 CPM 계산에 적용합니다."
          onClose={() => setPendingDefault(undefined)}
          onConfirm={() => actions.setDefaultCalendar(pendingDefault)}
        />
      )}
    </section>
  );
}
