import type { Dependency } from '../../core/model.ts';
import type { ScheduleLayout } from './schedule-layout.ts';
import { routeDependencies } from './dependency-routes.ts';
import { svg } from './svg-primitives.ts';

export function renderDependencyLayer(
  layout: ScheduleLayout,
  dependencies: readonly Dependency[],
): SVGGElement {
  const layer = svg('g', {
    class: 'dependency-layer',
    'aria-hidden': 'true',
    'pointer-events': 'none',
  });
  const defs = svg('defs', {});
  const marker = svg('marker', {
    id: 'gantt-dependency-arrow',
    markerWidth: 6,
    markerHeight: 6,
    refX: 5,
    refY: 3,
    orient: 'auto',
  });
  marker.append(svg('path', { d: 'M0 0 L6 3 L0 6 Z', fill: 'var(--chart-dependency)' }));
  defs.append(marker);
  layer.append(defs);
  for (const route of routeDependencies(layout, dependencies)) {
    const d = route.points
      .map((point, index) => (index ? 'L' : 'M') + point.x + ' ' + point.y)
      .join(' ');
    layer.append(
      svg('path', {
        d,
        fill: 'none',
        stroke: 'var(--chart-dependency)',
        'stroke-width': 1.2,
        'marker-end': 'url(#gantt-dependency-arrow)',
        'data-dependency-id': route.id,
      }),
    );
  }
  return layer;
}
