import { useLayoutEffect, useRef, type RefObject } from 'react';
import { today, type ActivityPatch, type Snapshot } from '../../core/model.ts';
import { analyzeProjectCpm } from '../../core/project-cpm.ts';
import type { StatusedResult } from '../../core/statused-cpm.ts';
import { scheduleComparison } from './schedule-comparison.ts';
import { buildScheduleLayout } from './schedule-layout.ts';
import { renderGanttSvg } from './gantt-svg.ts';
import { bindGanttGestures } from './gantt-gestures.ts';
import type { ScheduleView } from './schedule-toolbar.tsx';
import type { ActivitySeed } from './activity-create-dialog.tsx';

type Props = {
  snapshot: Snapshot;
  forecast?: StatusedResult;
  forecastDate?: number;
  view: ScheduleView;
  selected: string;
  collapsed: ReadonlySet<string>;
  busy: boolean;
  scroll: RefObject<{ x: number; y: number }>;
  resetKey: number;
  onSelect(id: string): void;
  onToggle(group: string): void;
  onCreate(seed: ActivitySeed): void;
  onPatch(patches: ActivityPatch[]): Promise<boolean>;
  onMoveWbsActivity(id: string, targetId: string): Promise<boolean>;
  onStatus(message: string): void;
};
export function GanttTimeline(props: Props) {
  const host = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  const focus = useRef<{ projectId: string; activityId: string; mode: string } | null>(null);
  useLayoutEffect(() => {
    latest.current = props;
  });
  const { snapshot, forecast, forecastDate, view, selected, collapsed, resetKey } = props;
  useLayoutEffect(() => {
    const pane = host.current;
    if (!pane) return;
    const { activities, dependencies, wbs, activityControls } = snapshot;
    const currentDay = today();
    const comparison = scheduleComparison(snapshot, forecast, forecastDate);
    const layout = buildScheduleLayout(activities, {
      ...view,
      collapsed,
      today: currentDay,
      wbs,
      activityControls,
      comparison,
    });
    let criticalIds: ReadonlySet<string> | undefined;
    if (view.showCritical) {
      try {
        criticalIds = new Set(
          analyzeProjectCpm(snapshot)
            .rows.filter((r) => r.critical)
            .map((r) => r.id),
        );
      } catch (e) {
        latest.current.onStatus('CPM 주공정 표시 불가: ' + String(e));
      }
    }
    const s = renderGanttSvg(layout, {
      ...view,
      selected,
      collapsed,
      currentDay,
      comparison,
      dependencies: view.showDependencies ? dependencies : undefined,
      criticalIds,
      onToggleGroup: (g) => {
        if (!latest.current.busy) latest.current.onToggle(g);
      },
      onSelect: (id) => {
        if (!latest.current.busy) latest.current.onSelect(id);
      },
    });
    pane.replaceChildren(s);
    const cleanup = bindGanttGestures({
      pane,
      s,
      layout,
      activities,
      snap: view.snap,
      showLabel: view.showLabel,
      scrollX: props.scroll.current.x,
      scrollY: props.scroll.current.y,
      isBusy: () => latest.current.busy,
      say: (message) => latest.current.onStatus(message),
      onSelect: (id) => latest.current.onSelect(id),
      newActivity: (group, start, end, wbsId) =>
        latest.current.onCreate({
          group: wbsId === undefined ? group : '설계 총괄',
          start,
          end,
          wbsId,
        }),
      activityPatch: (patches) => latest.current.onPatch(patches),
      moveWbsActivity: (id, targetId) => latest.current.onMoveWbsActivity(id, targetId),
      onScroll: (x, y) => {
        props.scroll.current = { x, y };
      },
    });
    const previous = focus.current;
    focus.current = null;
    if (previous?.projectId === snapshot.project.id && document.activeElement === document.body) {
      const target = Array.from(s.querySelectorAll<SVGElement>('[data-id] [data-mode]')).find(
        (el) =>
          el.getAttribute('data-mode') === previous.mode &&
          el.closest('[data-id]')?.getAttribute('data-id') === previous.activityId,
      );
      target?.focus({ preventScroll: true });
    }
    return () => {
      const active = document.activeElement;
      const activityId = active?.closest('[data-id]')?.getAttribute('data-id');
      const mode = active?.getAttribute('data-mode');
      focus.current =
        active && pane.contains(active) && activityId && mode
          ? { projectId: snapshot.project.id, activityId, mode }
          : null;
      cleanup();
      pane.replaceChildren();
    };
  }, [snapshot, forecast, forecastDate, view, selected, collapsed, resetKey, props.scroll]);
  return <div className="gantt" ref={host} aria-busy={props.busy} />;
}
