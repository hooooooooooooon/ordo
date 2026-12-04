import type { ScheduleLayout, ScheduleRow } from './schedule-layout.ts';
import { svg, rect, line, text } from './svg-primitives.ts';

export function rowFill(row: ScheduleRow, selected: string): string {
  return row.group
    ? row.g === '인허가'
      ? 'var(--chart-permit)'
      : 'var(--chart-group)'
    : row.a?.id === selected
      ? 'var(--chart-selected)'
      : 'var(--surface)';
}
type Options = {
  selected: string;
  summary: boolean;
  collapsed: ReadonlySet<string>;
  onToggleGroup(group: string): void;
  onSelect(id: string): void;
};
export function renderRowLabels(layout: ScheduleLayout, options: Options): SVGGElement {
  const { left, height, header, rowH, rows } = layout;
  const { selected, summary, collapsed, onToggleGroup, onSelect } = options;
  const layer = svg('g', { 'data-frozen-layer': 'labels' });
  layer.append(rect(0, 0, left, height, 'var(--surface)'));
  for (const row of rows) {
    const y = row.y;
    layer.append(rect(0, y, left, rowH, rowFill(row, selected)), line(0, y + rowH, left, y + rowH));
    const label = rect(0, y, left, rowH, 'transparent', { class: 'row-label' });
    if (row.group) {
      label.onclick = () => onToggleGroup(row.g);
      const indent = Math.min(left - 72, 10 + (row.depth ?? 0) * 12),
        name = row.label ?? row.g;
      const max = Math.max(1, Math.floor((left - indent - 48) / 12));
      label.append(svg('title', {}, name));
      layer.append(
        label,
        text(
          indent,
          y + 19,
          (collapsed.has(row.g) || summary ? '▸ ' : '▾ ') +
            (name.length > max ? name.slice(0, max - 1) + '…' : name),
          { 'font-weight': 600 },
        ),
        text(left - 12, y + 19, String(row.items?.length ?? 0), { 'text-anchor': 'end' }),
      );
    } else if (row.a) {
      const a = row.a;
      label.onclick = () => onSelect(a.id);
      const indent = Math.min(left - 60, 20 + (row.depth ?? 0) * 12);
      const code = row.activityCode;
      const available = left - indent - 34;
      const codeWidth = code && available >= 120 ? Math.min(72, available - 84) : 0;
      const maxChars = Math.max(1, Math.floor((available - codeWidth) / 12));
      label.append(svg('title', {}, code ? code + ' / ' + a.name : a.name));
      if (code && codeWidth) {
        const max = Math.max(1, Math.floor((codeWidth - 6) / 8));
        layer.append(
          text(indent, y + 19, code.length > max ? code.slice(0, max - 1) + '…' : code, {
            fill: 'var(--muted-foreground)',
            'data-activity-code': a.id,
          }),
        );
      }
      layer.append(
        label,
        text(
          indent + codeWidth,
          y + 19,
          a.name.length > maxChars ? a.name.slice(0, maxChars - 1) + '…' : a.name,
        ),
      );
      if (row.editableGroup !== false || row.wbsOrder)
        layer.append(
          rect(left - 24, y + 3, 20, rowH - 6, 'transparent', {
            class: 'reorder',
            'data-reorder': a.id,
          }),
          text(left - 13, y + 19, '≡', { 'text-anchor': 'middle', fill: 'var(--chart-reorder)' }),
        );
    }
  }
  layer.append(line(left, header, left, height, 'var(--chart-divider)'));
  return layer;
}
