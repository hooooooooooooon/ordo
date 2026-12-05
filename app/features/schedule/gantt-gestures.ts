import { fromDay, type Activity, type ActivityPatch } from '../../core/model.ts';
import {
  dateRange,
  dragDates,
  snapDelta,
  xToDay,
  type DragMode,
  type Snap,
} from '../../core/timeline.ts';
import type { ScheduleLayout } from './schedule-layout.ts';
import { line, rect, renderActivityShape } from './gantt-svg.ts';
import { syncFrozenLayers } from './calendar-header.ts';

type GestureOptions = {
  pane: HTMLElement;
  s: SVGSVGElement;
  layout: ScheduleLayout;
  activities: readonly Activity[];
  snap: Snap;
  showLabel: boolean;
  scrollX: number;
  scrollY: number;
  isBusy(): boolean;
  say(message: string): void;
  onSelect(id: string): void;
  newActivity(group: string, start: number, end: number, wbsId?: string | null): void;
  activityPatch(patches: ActivityPatch[]): Promise<boolean>;
  moveWbsActivity(id: string, targetId: string): Promise<boolean>;
  onScroll(x: number, y: number): void;
};
export function bindGanttGestures(options: GestureOptions) {
  const {
    pane,
    s,
    layout,
    activities,
    snap,
    showLabel,
    scrollX,
    scrollY,
    isBusy,
    say,
    onSelect,
    newActivity,
    activityPatch,
    moveWbsActivity,
    onScroll,
  } = options;
  const { all, origin, ppd, left, rowH, w, rows, x } = layout;
  const abort = new AbortController();
  const listen = <K extends keyof SVGElementEventMap>(
    type: K,
    handler: (event: SVGElementEventMap[K]) => void,
  ) => s.addEventListener(type, handler, { signal: abort.signal });
  // Single pointer gesture: preview only; server mutation occurs at pointerup.
  type Gesture = {
    id: number;
    mode: DragMode | 'create' | 'reorder';
    a?: Activity;
    g: string;
    wbsId?: string | null;
    wbsOrder?: boolean;
    rowY: number;
    sourceRowY: number;
    dropTargetId?: string;
    startX: number;
    startY: number;
    startScrollX: number;
    startScrollY: number;
    preview?: ReturnType<typeof dateRange>;
    node?: SVGElement;
    capture: Element;
    old?: SVGElement;
  };
  let gesture: Gesture | undefined;
  let lastPointer: PointerEvent | undefined;
  let frame: number | undefined;
  let lastFrame = 0;
  const px = (e: PointerEvent) => e.clientX - pane.getBoundingClientRect().left + pane.scrollLeft;
  const py = (e: PointerEvent) => e.clientY - pane.getBoundingClientRect().top + pane.scrollTop;
  function reorderTarget(t: Gesture) {
    const pointer = lastPointer;
    if (!pointer) return undefined;
    const bounds = pane.getBoundingClientRect();
    const viewportTop = bounds.top + pane.clientTop;
    const viewportLeft = bounds.left + pane.clientLeft;
    if (
      pointer.clientY < viewportTop + layout.header ||
      pointer.clientY >= viewportTop + pane.clientHeight ||
      pointer.clientX < viewportLeft ||
      pointer.clientX >= viewportLeft + pane.clientWidth
    )
      return undefined;
    // Layout rows are contiguous and share the same height, including group headers.
    const row = rows[Math.floor((t.rowY - layout.header) / rowH)];
    return row?.a && row.g === t.g && row.a.id !== t.a?.id ? row : undefined;
  }
  function drawPreview(t: Gesture) {
    if (t.mode === 'reorder') {
      const target = reorderTarget(t);
      const targetId = target?.a?.id;
      if (targetId === t.dropTargetId) return;
      t.dropTargetId = targetId;
      t.node?.remove();
      t.node = undefined;
      if (target) {
        const y = target.y > t.sourceRowY ? target.y + rowH : target.y;
        t.node = line(left, y, w, y, 'var(--chart-drop)');
      }
    } else if (t.preview) {
      t.node?.remove();
      t.node = undefined;
      if (t.a) {
        t.node = renderActivityShape({ ...t.a, ...t.preview }, t.rowY, x, showLabel, true);
        t.old?.setAttribute('opacity', '.2');
      } else
        t.node = rect(
          x(t.preview.start_day),
          t.rowY + 6,
          Math.max(2, x(t.preview.end_day) - x(t.preview.start_day)),
          18,
          'var(--chart-preview)',
          { 'pointer-events': 'none' },
        );
    }
    if (t.node) {
      t.node.setAttribute('pointer-events', 'none');
      t.node.setAttribute('aria-hidden', 'true');
      t.node.setAttribute('data-gesture-preview', '');
      // A preview is never an additional keyboard or selection target.
      for (const control of t.node.querySelectorAll('[tabindex]'))
        control.removeAttribute('tabindex');
      s.insertBefore(t.node, s.querySelector('[data-frozen-layer]'));
    }
  }
  listen('pointerdown', (e) => {
    if (e.button !== 0 || isBusy() || gesture) return;
    // Chromium may retarget touch to a nearby focusable element. Prefer the
    // exact hit region at the pointer coordinate when it belongs to this SVG.
    const exact =
      e.pointerType === 'touch' ? document.elementFromPoint(e.clientX, e.clientY) : null;
    const target = (
      exact && s.contains(exact) && exact.hasAttribute('data-mode') ? exact : e.target
    ) as SVGElement;
    const id =
      target.closest('[data-id]')?.getAttribute('data-id') ?? target.getAttribute('data-reorder');
    const a = all.find((a) => a.id === id);
    const g = target.getAttribute('data-group');
    const mode = target.getAttribute('data-mode') as DragMode | null;
    if (!g && !a) return;
    if (a && !mode && !target.hasAttribute('data-reorder')) return;
    const row = rows.find((r) => (a ? r.a?.id === a.id : r.group && r.g === g));
    if (!row) return;
    gesture = {
      id: e.pointerId,
      mode: g ? 'create' : target.hasAttribute('data-reorder') ? 'reorder' : mode!,
      a,
      g: row.g,
      wbsId: row.createWbsId,
      wbsOrder: row.wbsOrder,
      rowY: row.y,
      sourceRowY: row.y,
      startX: px(e),
      startY: py(e),
      startScrollX: pane.scrollLeft,
      startScrollY: pane.scrollTop,
      capture: s,
      old: a ? (target.closest('[data-id]') as SVGElement) : undefined,
    };
    s.setPointerCapture(e.pointerId);
    lastPointer = e;
    e.preventDefault();
  });
  function update(e: PointerEvent) {
    const t = gesture;
    if (!t || e.pointerId !== t.id) return;
    lastPointer = e;
    const delta = (px(e) - t.startX) / ppd;
    const previous = t.preview;
    if (t.mode === 'reorder') {
      t.rowY = py(e);
    } else if (t.mode === 'create') {
      const a = Math.round(xToDay(t.startX - left, origin, ppd)),
        b = a + snapDelta(delta, snap);
      t.preview = dateRange(a, b);
    } else if (t.a) t.preview = dragDates(t.a, t.mode, delta, snap);
    if (
      previous &&
      t.preview &&
      previous.start_day === t.preview.start_day &&
      previous.end_day === t.preview.end_day
    )
      return;
    drawPreview(t);
    if (t.preview)
      say(`미리보기 · ${fromDay(t.preview.start_day)} → ${fromDay(t.preview.end_day)}`);
  }
  // The frozen label/header never count as usable timeline viewport.
  // Scroll only the relevant axis after a real drag, with one RAF per capture.
  function edgeSpeed(value: number, min: number, max: number) {
    const zone = Math.min(48, (max - min) / 3);
    if (zone <= 0) return 0;
    if (value < min + zone) return -Math.min(1, (min + zone - value) / zone) * 720;
    if (value > max - zone) return Math.min(1, (value - max + zone) / zone) * 720;
    return 0;
  }
  function autoScroll(time: number) {
    frame = undefined;
    const t = gesture;
    const e = lastPointer;
    if (!t || !e || isBusy()) return;
    const elapsed = lastFrame ? Math.min(32, time - lastFrame) / 1000 : 0;
    lastFrame = time;
    const bounds = pane.getBoundingClientRect();
    const dx =
      t.mode === 'reorder'
        ? 0
        : edgeSpeed(e.clientX, bounds.left + left, bounds.left + pane.clientWidth);
    const dy =
      t.mode === 'reorder'
        ? edgeSpeed(e.clientY, bounds.top + layout.header, bounds.top + pane.clientHeight)
        : 0;
    const oldX = pane.scrollLeft;
    const oldY = pane.scrollTop;
    pane.scrollLeft += Math.round(dx * elapsed);
    pane.scrollTop += Math.round(dy * elapsed);
    if (oldX !== pane.scrollLeft || oldY !== pane.scrollTop) syncScroll();
    frame = requestAnimationFrame(autoScroll);
  }
  listen('pointermove', (e) => {
    update(e);
    if (
      gesture &&
      e.pointerId === gesture.id &&
      frame === undefined &&
      (Math.abs(px(e) - gesture.startX) > 3 || Math.abs(py(e) - gesture.startY) > 3)
    ) {
      lastFrame = 0;
      frame = requestAnimationFrame(autoScroll);
    }
  });
  function clear() {
    const t = gesture;
    if (!t) return;
    gesture = undefined;
    lastPointer = undefined;
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
    lastFrame = 0;
    t.node?.remove();
    t.old?.removeAttribute('opacity');
    if (s.hasPointerCapture(t.id)) s.releasePointerCapture(t.id);
    return t;
  }
  listen('pointerup', (e) => {
    if (!gesture || e.pointerId !== gesture.id) return;
    const moved = Math.abs(px(e) - gesture.startX) > 3 || Math.abs(py(e) - gesture.startY) > 3;
    if (moved) update(e);
    const drop = gesture.mode === 'reorder' && moved ? reorderTarget(gesture)?.a : undefined;
    const t = clear();
    if (!t) return;
    if (!moved) {
      if (t.a) {
        onSelect(t.a.id);
      }
      return;
    }
    if (t.mode === 'create' && t.preview)
      newActivity(t.g, t.preview.start_day, t.preview.end_day, t.wbsId);
    else if (t.mode === 'reorder' && t.a) {
      const target = drop;
      if (target && t.wbsOrder) {
        void moveWbsActivity(t.a.id, target.id);
      } else if (target) {
        const ordered = activities.filter((a) => a.group_name === t.g);
        const from = ordered.findIndex((a) => a.id === t.a!.id),
          to = ordered.findIndex((a) => a.id === target.id);
        const [item] = ordered.splice(from, 1);
        if (item) {
          ordered.splice(to, 0, item);
          void activityPatch(ordered.map((a, i) => ({ id: a.id, sort_order: i * 10 })));
        }
      }
    } else if (
      t.a &&
      t.preview &&
      (t.preview.start_day !== t.a.start_day || t.preview.end_day !== t.a.end_day)
    )
      void activityPatch([{ id: t.a.id, ...t.preview }]);
    else say('변경 없음');
  });
  listen('pointercancel', (e) => {
    if (gesture?.id === e.pointerId) {
      clear();
      say('일정 변경 취소');
    }
  });
  listen('lostpointercapture', (e) => {
    if (gesture?.id === e.pointerId) {
      clear();
      say('일정 변경 취소');
    }
  });
  listen('dblclick', (e) => {
    const id = (e.target as SVGElement).closest('[data-id]')?.getAttribute('data-id');
    if (id) {
      onSelect(id);
    }
  });
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && gesture) {
        e.preventDefault();
        clear();
        say('일정 변경 취소');
      }
    },
    { signal: abort.signal, capture: true },
  );
  listen('keydown', (e) => {
    if (e.key === 'Escape' || isBusy()) return;
    const id = (e.target as SVGElement).closest('[data-id]')?.getAttribute('data-id');
    const a = all.find((a) => a.id === id);
    if (!a || !['ArrowLeft', 'ArrowRight', 'Enter'].includes(e.key)) return;
    e.preventDefault();
    if (e.key === 'Enter') {
      onSelect(a.id);
      return;
    }
    const n =
      (e.key === 'ArrowLeft' ? -1 : 1) * (snap === 'week' ? 7 : snap === 'half-week' ? 3 : 1);
    const hit = (e.target as SVGElement).getAttribute('data-mode');
    const mode = e.shiftKey
      ? 'end'
      : e.altKey
        ? 'start'
        : hit === 'start' || hit === 'end'
          ? hit
          : 'move';
    void activityPatch([{ id: a.id, ...dragDates(a, mode, n, 'day') }]);
  });
  pane.scrollLeft = scrollX;
  pane.scrollTop = scrollY;
  function syncScroll() {
    syncFrozenLayers(s, pane.scrollLeft, pane.scrollTop);
    onScroll(pane.scrollLeft, pane.scrollTop);
    if (gesture && lastPointer) update(lastPointer);
  }
  syncScroll();
  pane.addEventListener('scroll', syncScroll, { signal: abort.signal });
  return () => {
    abort.abort();
    clear();
  };
}
