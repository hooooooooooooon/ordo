import type { Dependency } from '../../core/model.ts';
import type { ScheduleLayout, ScheduleRow } from './schedule-layout.ts';

export type DependencyRoute = { id: string; points: readonly { x: number; y: number }[] };
export function routeDependencies(
  layout: ScheduleLayout,
  dependencies: readonly Dependency[],
): DependencyRoute[] {
  const rows = new Map<string, ScheduleRow>();
  for (const row of layout.rows) if (row.a) rows.set(row.a.id, row);
  const out: DependencyRoute[] = [];
  for (const edge of dependencies) {
    const predecessor = rows.get(edge.predecessor_id),
      successor = rows.get(edge.successor_id);
    if (
      !predecessor?.a ||
      !successor?.a ||
      predecessor === successor ||
      !['FS', 'SS', 'FF', 'SF'].includes(edge.kind)
    )
      continue;
    const sourceFinish = edge.kind[0] === 'F',
      targetFinish = edge.kind[1] === 'F';
    const source = predecessor.a,
      target = successor.a;
    const x1 = layout.x(sourceFinish ? source.end_day : source.start_day);
    const x2 = layout.x(targetFinish ? target.end_day : target.start_day);
    const y1 = predecessor.y + layout.rowH / 2,
      y2 = successor.y + layout.rowH / 2;
    // Exit/enter away from the hit regions; route through the row gap.
    const sx = x1 + (sourceFinish ? 10 : -10),
      tx = x2 + (targetFinish ? 10 : -10),
      mid = (y1 + y2) / 2;
    out.push({
      id: edge.id,
      points: [
        { x: x1, y: y1 },
        { x: sx, y: y1 },
        { x: sx, y: mid },
        { x: tx, y: mid },
        { x: tx, y: y2 },
        { x: x2, y: y2 },
      ],
    });
  }
  return out;
}
