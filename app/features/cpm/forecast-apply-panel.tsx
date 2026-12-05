import { useMemo, useState } from 'react';
import { prepareForecastApply } from '../../core/forecast-apply.ts';
import type { ForecastRevision } from '../../core/forecast-revision.ts';
import { fromDay, type Snapshot } from '../../core/model.ts';
import { Button } from '../../components/ui/button.tsx';
import { ConfirmDialog } from '../../components/shared/confirm-dialog.tsx';
import { DataTable } from '../../components/shared/data-table.tsx';

type Props = {
  snapshot: Snapshot;
  record: ForecastRevision;
  busy: boolean;
  onApply(id: string): Promise<boolean>;
};
const columns = ['Activity', '계획 착수', '계획 종료', '적용 대상'].map((label) => ({
  key: label,
  label,
}));
const exclusionLabels = {
  'not-applicable': '미적용',
  complete: '완료',
  'in-progress': '진행 중',
};

export function ForecastApplyPanel({ snapshot, record, busy, onApply }: Props) {
  const plan = useMemo(() => prepareForecastApply(record, snapshot), [record, snapshot]);
  const [confirmation, setConfirmation] = useState<number | null>(null);
  const names = new Map(snapshot.activities.map((activity) => [activity.id, activity.name]));
  return (
    <>
      <div className="ui-section-heading row">
        <h2>Forecast Apply</h2>
        <span className="spacer" />
        <Button
          variant="primary"
          disabled={busy || !plan.allowed}
          onClick={() => setConfirmation(snapshot.project.revision)}
        >
          계획 일정 적용
        </Button>
      </div>
      <div className="body">
        <p className="muted">
          미착수 업무의 계획 날짜만 변경합니다. 실제 진행, Baseline 및 저장 Forecast는 변경하지
          않습니다. 진행 중 업무의 잔여 일정은 Forecast에서 확인합니다.
        </p>
        {!plan.allowed && (
          <p role="status" className="ui-validation">
            적용 불가: {plan.reason}
          </p>
        )}
        {plan.allowed && (
          <p>
            변경 {plan.patches.length}개 · 제외 {plan.excluded.length}개
          </p>
        )}
      </div>
      {plan.allowed && (
        <DataTable label="Forecast 적용 대상" columns={columns}>
          {plan.patches.map((patch) => (
            <tr key={patch.id}>
              <td>{names.get(patch.id)}</td>
              <td>{fromDay(patch.start_day)}</td>
              <td>{fromDay(patch.end_day)}</td>
              <td>변경</td>
            </tr>
          ))}
          {plan.excluded.map((item) => (
            <tr key={item.id}>
              <td>{names.get(item.id)}</td>
              <td>—</td>
              <td>—</td>
              <td>{exclusionLabels[item.reason]}</td>
            </tr>
          ))}
        </DataTable>
      )}
      {confirmation !== null && (
        <ConfirmDialog
          title="Forecast Apply"
          description="검증된 미착수 업무의 계획 날짜를 한 Revision으로 변경하고 별도 적용 이력을 남깁니다."
          confirmLabel="적용 확인"
          destructive={false}
          onClose={() => setConfirmation(null)}
          onConfirm={async () => {
            if (busy || !plan.allowed || snapshot.project.revision !== confirmation) return false;
            return onApply(record.id);
          }}
        />
      )}
    </>
  );
}
