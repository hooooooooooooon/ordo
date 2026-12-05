import type { Activity, Dependency } from '../../core/model.ts';
import type { Scale } from '../../core/timeline.ts';
import type { ScheduleLayout } from './schedule-layout.ts';

import { svg, rect, line, text } from './svg-primitives.ts';
import type { ScheduleComparison } from './schedule-comparison.ts';
import { renderComparisonLayer } from './comparison-layer.ts';
import { renderDependencyLayer } from './dependency-layer.ts';
import { renderCalendarHeader, renderCorner, renderTimelineGrid } from './calendar-header.ts';
import { renderRowLabels, rowFill } from './gantt-row-labels.ts';
export { svg, rect, line, text } from './svg-primitives.ts';
export function renderActivityShape(
  a: Activity,
  y: number,
  x: (day: number) => number,
  showLabel: boolean,
  preview = false,
  critical = false,
) {
  const start = x(a.start_day),
    finish = x(a.end_day),
    mid = y + 15;
  const g = svg('g', { 'data-id': a.id });
  const color = preview
    ? 'var(--chart-preview)'
    : a.group_name === '인허가'
      ? 'var(--chart-permit-bar)'
      : a.status === '완료'
        ? 'var(--chart-done)'
        : 'var(--chart-bar)';
  if (a.milestone) {
    const p = svg('polygon', {
      points: `${start},${mid - 8} ${start + 8},${mid} ${start},${mid + 8} ${start - 8},${mid}`,
      fill: color,
      ...(critical ? { stroke: 'var(--chart-critical)', 'stroke-width': 2 } : {}),
      'pointer-events': 'none',
    });
    g.append(
      p,
      rect(start - 12, mid - 12, 24, 24, 'transparent', {
        class: 'milestone',
        tabindex: 0,
        'aria-label': a.name,
        'data-mode': 'move',
      }),
    );
    if (showLabel) g.append(text(start + 12, mid + 4, a.name));
  } else {
    const ww = Math.max(2, finish - start),
      tip = Math.min(7, ww / 4);
    const p = svg('polygon', {
      points: `${start},${mid} ${start + tip},${mid - 9} ${finish - tip},${mid - 9} ${finish},${mid} ${finish - tip},${mid + 9} ${start + tip},${mid + 9}`,
      fill: color,
      ...(critical ? { stroke: 'var(--chart-critical)', 'stroke-width': 2 } : {}),
      'pointer-events': 'none',
    });
    // Keep three disjoint hit regions even when a one-day bar is only a few pixels.
    // The rendered geometry and saved dates remain unchanged.
    const moveWidth = Math.max(12, ww - 12);
    const moveLeft = start + (ww - moveWidth) / 2;
    g.append(
      p,
      rect(moveLeft, mid - 12, moveWidth, 24, 'transparent', {
        class: 'bar',
        tabindex: 0,
        'aria-label': a.name,
        'data-mode': 'move',
      }),
      rect(moveLeft - 12, mid - 12, 12, 24, 'transparent', {
        class: 'handle',
        tabindex: -1,
        role: 'button',
        'aria-label': `${a.name} 시작일 조정`,
        'data-mode': 'start',
      }),
      rect(moveLeft + moveWidth, mid - 12, 12, 24, 'transparent', {
        class: 'handle',
        tabindex: -1,
        role: 'button',
        'aria-label': `${a.name} 종료일 조정`,
        'data-mode': 'end',
      }),
    );
    if (showLabel && ww > 25) {
      const max = Math.floor((ww - 12) / 12);
      const label = a.name.length > max ? a.name.slice(0, Math.max(1, max - 1)) + '…' : a.name;
      g.append(
        text(start + ww / 2, mid + 4, label, {
          'text-anchor': 'middle',
          fill: 'var(--chart-bar-text)',
        }),
      );
    }
  }
  return g;
}

type RenderOptions = {
  selected: string;
  summary: boolean;
  collapsed: ReadonlySet<string>;
  showLabel: boolean;
  scale: Scale;
  currentDay: number;
  dependencies?: readonly Dependency[];
  criticalIds?: ReadonlySet<string>;
  comparison?: ScheduleComparison;
  onToggleGroup(group: string): void;
  onSelect(id: string): void;
};
export function renderGanttSvg(layout: ScheduleLayout, options: RenderOptions): SVGSVGElement {
  const { left, header, rowH, w, height, rows, x } = layout;
  const { selected, summary, collapsed, showLabel, scale, currentDay, dependencies, criticalIds } =
    options;
  const root = svg('svg', {
    width: w,
    height,
    viewBox: `0 0 ${w} ${height}`,
    'aria-label': '인터랙티브 간트차트',
  });
  root.append(
    rect(0, 0, w, height, 'var(--surface)'),
    rect(0, 0, w, header, 'var(--chart-header)'),
  );
  for (const row of rows)
    root.append(
      rect(0, row.y, w, rowH, rowFill(row, selected)),
      line(0, row.y + rowH, w, row.y + rowH),
    );
  root.append(renderTimelineGrid(layout, scale, currentDay));
  if (dependencies?.length) root.append(renderDependencyLayer(layout, dependencies));
  for (const row of rows) {
    const y = row.y;
    if (row.group) {
      if (row.editableGroup !== false || row.createWbsId !== undefined)
        root.append(
          rect(left, y, w - left, rowH, 'transparent', { class: 'empty-row', 'data-group': row.g }),
        );
      if ((summary || collapsed.has(row.g)) && row.items?.length) {
        const lo = row.items.reduce((n, a) => Math.min(n, a.start_day), Infinity),
          hi = row.items.reduce((n, a) => Math.max(n, a.end_day), -Infinity);
        root.append(
          rect(x(lo), y + 11, Math.max(4, x(hi) - x(lo)), 8, 'var(--chart-summary)', {
            'pointer-events': 'none',
          }),
        );
      }
    } else if (row.a) {
      root.append(
        renderActivityShape(row.a, y, x, showLabel, false, criticalIds?.has(row.a.id) ?? false),
      );
    }
  }
  if (options.comparison) root.append(renderComparisonLayer(layout, options.comparison));
  root.append(
    renderRowLabels(layout, options),
    renderCalendarHeader(layout, scale),
    renderCorner(layout),
  );
  return root;
}
