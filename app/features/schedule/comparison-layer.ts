import type { ScheduleLayout } from './schedule-layout.ts';
import type { ComparisonSpan, ScheduleComparison } from './schedule-comparison.ts';
import { rect, svg } from './svg-primitives.ts';

export function renderComparisonLayer(layout: ScheduleLayout, comparison: ScheduleComparison) {
  const { x, rows, header, height, origin, end } = layout;
  const layer = svg('g', { 'pointer-events': 'none', 'aria-hidden': 'true' });
  function span(
    id: string,
    y: number,
    item: ComparisonSpan,
    kind: 'baseline' | 'actual' | 'forecast',
  ) {
    if (item.end < origin || item.start > end) return;
    const start = x(Math.max(origin, item.start));
    const finish = x(Math.min(end, item.end));
    const shape = rect(start, y, Math.max(4, finish - start), 4, 'var(--chart-' + kind + ')', {
      'data-comparison': kind,
      'data-activity': id,
    });
    if (item.ongoing) shape.setAttribute('opacity', '0.65');
    layer.append(shape);
  }
  for (const row of rows) {
    if (!row.a) continue;
    const id = row.a.id;
    const baseline = comparison.baseline.get(id);
    const actual = comparison.actual.get(id);
    const forecast = comparison.forecast?.get(id);
    if (baseline) span(id, row.y + 25, baseline, 'baseline');
    if (actual) span(id, row.y + 1, actual, 'actual');
    if (forecast) span(id, row.y + 1, forecast, 'forecast');
  }
  if (comparison.dataDate !== null && comparison.dataDate >= origin && comparison.dataDate <= end) {
    const dateX = x(comparison.dataDate);
    layer.append(
      svg('line', {
        x1: dateX,
        y1: header,
        x2: dateX,
        y2: height,
        stroke: 'var(--chart-data-date)',
        'stroke-width': 2,
        'stroke-dasharray': '2 2',
        'data-comparison': 'data-date',
      }),
    );
  }
  if (
    comparison.forecastDate !== undefined &&
    comparison.forecastDate !== comparison.dataDate &&
    comparison.forecastDate >= origin &&
    comparison.forecastDate <= end
  ) {
    const dateX = x(comparison.forecastDate);
    layer.append(
      svg('line', {
        x1: dateX,
        y1: header,
        x2: dateX,
        y2: height,
        stroke: 'var(--chart-forecast)',
        'stroke-width': 2,
        'stroke-dasharray': '5 3',
        'data-comparison': 'forecast-date',
      }),
    );
  }
  return layer;
}
