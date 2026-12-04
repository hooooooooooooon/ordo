import { yearHeaders, monthHeaders, weekHeaders, type Scale } from '../../core/timeline.ts';
import type { ScheduleLayout } from './schedule-layout.ts';
import { svg, rect, line, text } from './svg-primitives.ts';

export function renderCalendarHeader(layout: ScheduleLayout, scale: Scale): SVGGElement {
  const { origin, end, left, header, w, x } = layout;
  const group = svg('g', { 'data-frozen-layer': 'calendar' });
  group.append(rect(left, 0, w - left, header, 'var(--chart-header)'));
  for (const [i, heads] of [
    yearHeaders(origin, end),
    monthHeaders(origin, end),
    weekHeaders(origin, end, scale),
  ].entries()) {
    const y = i * 22;
    for (const item of heads) {
      group.append(
        line(x(item.start), y, x(item.start), y + 22),
        text((x(item.start) + x(item.end)) / 2, y + 15, item.label, {
          'text-anchor': 'middle',
          'font-size': 11,
        }),
      );
    }
    group.append(line(left, y + 22, w, y + 22));
  }
  return group;
}
export function renderTimelineGrid(
  layout: ScheduleLayout,
  scale: Scale,
  currentDay: number,
): SVGGElement {
  const { origin, end, header, height, x } = layout;
  const group = svg('g', { 'aria-hidden': 'true', 'pointer-events': 'none' });
  for (const item of weekHeaders(origin, end, scale))
    group.append(line(x(item.start), header, x(item.start), height));
  const now = x(currentDay);
  group.append(
    svg('line', {
      x1: now,
      y1: header,
      x2: now,
      y2: height,
      stroke: 'var(--chart-today)',
      'stroke-dasharray': '4 3',
    }),
  );
  return group;
}
export function renderCorner(layout: ScheduleLayout): SVGGElement {
  const { left, header } = layout;
  const g = svg('g', { 'data-frozen-layer': 'corner' });
  g.append(
    rect(0, 0, left, header, 'var(--chart-label-bg)'),
    text(12, 18, '공종 / Activity'),
    text(12, 44, '주요일정 · 설계일정'),
    line(left, 0, left, header, 'var(--chart-divider)'),
    line(0, header, left, header),
  );
  return g;
}
export function syncFrozenLayers(root: SVGSVGElement, scrollX: number, scrollY: number) {
  root
    .querySelector('[data-frozen-layer="labels"]')
    ?.setAttribute('transform', 'translate(' + scrollX + ' 0)');
  root
    .querySelector('[data-frozen-layer="calendar"]')
    ?.setAttribute('transform', 'translate(0 ' + scrollY + ')');
  root
    .querySelector('[data-frozen-layer="corner"]')
    ?.setAttribute('transform', 'translate(' + scrollX + ' ' + scrollY + ')');
}
