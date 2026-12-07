import { useState, useRef, useEffect, useMemo, type RefObject } from 'react';
import { fromDay, today, type Snapshot } from '../../core/model.ts';
import { canGenerateSchedule } from '../../core/schedule-template.ts';
import { ScheduleTemplateDialog } from '../wbs/schedule-template-dialog.tsx';
import { forecastDisplay } from './forecast-display.ts';
import { monday } from '../../core/timeline.ts';
import type { WorkspaceState, WorkspaceActions } from '../../client/workspace-contract.ts';
import { WorkspaceHeading } from '../../components/layout/workspace-heading.tsx';
import { ResizableHandle } from '../../components/ui/resizable.tsx';
import { Button } from '../../components/ui/button.tsx';
import { ScheduleToolbar, type ScheduleView } from './schedule-toolbar.tsx';
import { GanttTimeline } from './gantt-timeline.tsx';
import { ActivityDetailPanel } from './activity-detail-panel.tsx';
import type { ActivitySeed } from './activity-create-dialog.tsx';

const defaults: ScheduleView = {
  scale: 'week',
  snap: 'half-week',
  zoom: 1,
  hideNA: true,
  printOnly: false,
  summary: false,
  showLabel: true,
  showDependencies: false,
  showCritical: false,
};
export type ScheduleViewCache = {
  view: ScheduleView;
  collapsed: ReadonlySet<string>;
  scroll: { x: number; y: number };
  detailWidth?: number;
  templateReceiptId?: number;
};
export function ScheduleWorkspace({
  state,
  snapshot,
  actions,
  onCreate,
  cache,
}: {
  state: WorkspaceState;
  snapshot: Snapshot;
  actions: WorkspaceActions;
  onCreate(seed: ActivitySeed): void;
  cache: RefObject<Map<string, ScheduleViewCache>>;
}) {
  const saved = cache.current.get(snapshot.project.id);
  const templateReceiptId = snapshot.history.find((h) => h.entity === 'schedule_template')?.id;
  const freshTemplate =
    templateReceiptId !== undefined && saved?.templateReceiptId !== templateReceiptId;
  const [templateOpen, setTemplateOpen] = useState(false);
  const canGenerate = canGenerateSchedule(snapshot);
  const [view, setView] = useState<ScheduleView>(
      freshTemplate
        ? { ...defaults, groupBy: 'wbs', showCritical: true, showDependencies: true }
        : (saved?.view ?? defaults),
    ),
    [collapsed, setCollapsed] = useState<ReadonlySet<string>>(
      freshTemplate ? new Set() : (saved?.collapsed ?? new Set()),
    ),
    [resetKey, setResetKey] = useState(0);
  const [detailWidth, setDetailWidth] = useState(saved?.detailWidth ?? 288);
  const [detailCollapsed, setDetailCollapsed] = useState(false);
  const scroll = useRef(freshTemplate ? { x: 0, y: 0 } : (saved?.scroll ?? { x: 0, y: 0 }));
  useEffect(
    () => () => {
      cache.current.set(snapshot.project.id, {
        view,
        collapsed,
        scroll: scroll.current,
        detailWidth,
        templateReceiptId,
      });
    },
    [cache, snapshot.project.id, view, collapsed, detailWidth, templateReceiptId],
  );
  const display = useMemo(
    () => (view.showForecast ? forecastDisplay(snapshot, view.forecastRevisionId) : undefined),
    [view.showForecast, view.forecastRevisionId, snapshot],
  );
  const forecast = display?.result;
  const selected = snapshot.activities.find((a) => a.id === state.selectedActivityId);
  function reset(originOverride?: number) {
    scroll.current = { x: 0, y: scroll.current.y };
    setView((v) => ({ ...v, originOverride }));
    setResetKey((k) => k + 1);
  }
  return (
    <section className="react-workspace schedule-workspace">
      <WorkspaceHeading title="Master Schedule" description="설계 마스터스케줄 · 실제 달력 기반">
        <div className="row">
          {selected && (
            <Button
              aria-expanded={!detailCollapsed}
              disabled={state.busy}
              onClick={() => setDetailCollapsed((value) => !value)}
            >
              {detailCollapsed ? '상세 열기' : '상세 접기'}
            </Button>
          )}
          {canGenerate && (
            <Button variant="primary" disabled={state.busy} onClick={() => setTemplateOpen(true)}>
              표준 공정 생성
            </Button>
          )}
          <Button
            variant={canGenerate ? undefined : 'primary'}
            disabled={state.busy}
            onClick={() => onCreate({ group: '설계 총괄' })}
          >
            + Activity
          </Button>
          <Button
            disabled={state.busy}
            onClick={() =>
              onCreate({ group: '설계 총괄', start: today(), end: today(), milestone: true })
            }
          >
            + 마일스톤
          </Button>
        </div>
      </WorkspaceHeading>
      {templateOpen && (
        <ScheduleTemplateDialog
          snapshot={snapshot}
          busy={state.busy}
          actions={actions}
          onClose={() => setTemplateOpen(false)}
          onApplied={() => {
            scroll.current = { x: 0, y: 0 };
            setCollapsed(new Set());
            setView({ ...defaults, groupBy: 'wbs', showCritical: true, showDependencies: true });
            setResetKey((key) => key + 1);
          }}
        />
      )}
      <ScheduleToolbar
        view={view}
        forecastRevisions={snapshot.forecastRevisions ?? []}
        busy={state.busy}
        canUndo={state.canUndo}
        canRedo={state.canRedo}
        onChange={(patch) => setView((v) => ({ ...v, ...patch }))}
        onUndo={actions.undo}
        onRedo={actions.redo}
        onToday={() => reset(monday(today()) - 7)}
        onFit={() => reset()}
      />
      <div className="row px-2 py-1 muted" aria-label="일정 비교 범례">
        <span>계획</span>
        <span className="inline-block h-1 w-5 bg-[var(--chart-baseline)]" />
        <span>Baseline</span>
        <span className="inline-block h-1 w-5 bg-[var(--chart-actual)]" />
        <span>Actual (진행 중: Data Date까지의 보고 구간)</span>
        {forecast?.calculationPossible && forecast.constraintFeasible !== false && (
          <>
            <span className="inline-block h-1 w-5 bg-[var(--chart-forecast)]" />
            <span>
              {display?.name ? '저장 잔여 Forecast: ' + display.name : '현재 잔여 Forecast'}
            </span>
          </>
        )}
        <span>Data Date: {snapshot.dataDate === null ? '미설정' : fromDay(snapshot.dataDate)}</span>
        {display?.savedDate !== undefined && (
          <span>
            저장 Data Date: {fromDay(display.savedDate)} ·{' '}
            {display.stale ? '입력 변경' : '입력 일치'}
          </span>
        )}
        {!!display?.missingActivities && (
          <span>현재 계획에 없는 저장 Activity: {display.missingActivities}개 (표시 제외)</span>
        )}
      </div>
      {display?.error && (
        <p className="ui-validation" role="alert">
          저장 Forecast 표시 불가: {display.error}
        </p>
      )}
      {forecast?.calculationPossible && forecast.constraintFeasible === false && (
        <p className="ui-validation" role="alert">
          제약조건 충돌: 잔여 Forecast 표시 제외
        </p>
      )}
      {forecast && !forecast.calculationPossible && (
        <p className="ui-validation" role="alert">
          Forecast 계산 불가: {forecast.reason}
        </p>
      )}
      <div className="schedule">
        <GanttTimeline
          snapshot={snapshot}
          forecast={forecast}
          forecastDate={display?.savedDate}
          view={view}
          selected={state.selectedActivityId}
          collapsed={collapsed}
          busy={state.busy}
          scroll={scroll}
          resetKey={resetKey}
          onSelect={(id) => {
            setDetailCollapsed(false);
            actions.editActivity(id);
          }}
          onToggle={(g) =>
            setCollapsed((previous) => {
              const next = new Set(previous);
              if (next.has(g)) next.delete(g);
              else next.add(g);
              return next;
            })
          }
          onCreate={onCreate}
          onPatch={actions.updateActivities}
          onMoveWbsActivity={actions.moveWbsActivity}
          onStatus={actions.report}
        />
        {selected && (
          <>
            {!detailCollapsed && (
              <ResizableHandle
                label="Activity 상세 패널 폭"
                value={detailWidth}
                min={240}
                max={520}
                direction={-1}
                onChange={setDetailWidth}
              />
            )}
            <ActivityDetailPanel
              key={JSON.stringify(selected)}
              activity={selected}
              snapshot={snapshot}
              busy={state.busy}
              actions={actions}
              width={detailWidth}
              collapsed={detailCollapsed}
            />
          </>
        )}
      </div>
    </section>
  );
}
