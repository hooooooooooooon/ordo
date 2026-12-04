import { useState, useRef, useEffect, useMemo, type RefObject } from 'react';
import { fromDay, today, type Snapshot } from '../../core/model.ts';
import { analyzeStatusedCpm } from '../../core/statused-cpm.ts';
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
  const [view, setView] = useState(saved?.view ?? defaults),
    [collapsed, setCollapsed] = useState<ReadonlySet<string>>(saved?.collapsed ?? new Set()),
    [resetKey, setResetKey] = useState(0);
  const [detailWidth, setDetailWidth] = useState(saved?.detailWidth ?? 288);
  const scroll = useRef(saved?.scroll ?? { x: 0, y: 0 });
  useEffect(
    () => () => {
      cache.current.set(snapshot.project.id, {
        view,
        collapsed,
        scroll: scroll.current,
        detailWidth,
      });
    },
    [cache, snapshot.project.id, view, collapsed, detailWidth],
  );
  const forecast = useMemo(
    () => (view.showForecast ? analyzeStatusedCpm(snapshot) : undefined),
    [view.showForecast, snapshot],
  );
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
          <Button
            variant="primary"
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
      <ScheduleToolbar
        view={view}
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
        {forecast?.calculationPossible && (
          <>
            <span className="inline-block h-1 w-5 bg-[var(--chart-forecast)]" />
            <span>잔여 Forecast</span>
          </>
        )}
        <span>Data Date: {snapshot.dataDate === null ? '미설정' : fromDay(snapshot.dataDate)}</span>
      </div>
      {forecast && !forecast.calculationPossible && (
        <p className="ui-validation" role="alert">
          Forecast 계산 불가: {forecast.reason}
        </p>
      )}
      <div className="schedule">
        <GanttTimeline
          snapshot={snapshot}
          forecast={forecast}
          view={view}
          selected={state.selectedActivityId}
          collapsed={collapsed}
          busy={state.busy}
          scroll={scroll}
          resetKey={resetKey}
          onSelect={actions.editActivity}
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
          onStatus={actions.report}
        />
        {selected && (
          <>
            <ResizableHandle
              label="Activity 상세 패널 폭"
              value={detailWidth}
              min={240}
              max={520}
              direction={-1}
              onChange={setDetailWidth}
            />
            <ActivityDetailPanel
              key={JSON.stringify(selected)}
              activity={selected}
              snapshot={snapshot}
              busy={state.busy}
              actions={actions}
              width={detailWidth}
            />
          </>
        )}
      </div>
    </section>
  );
}
