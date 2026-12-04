import { summarizeWbs } from '../../core/wbs.ts';
import { groups, type Activity, type WbsNode, type ActivityControl } from '../../core/model.ts';
import { dayToX, monday, type Scale } from '../../core/timeline.ts';

export type ScheduleRow = {
  g: string;
  a?: Activity;
  y: number;
  group: boolean;
  items?: Activity[];
  label?: string;
  depth?: number;
  editableGroup?: boolean;
};
export type ScheduleLayout = {
  all: Activity[];
  origin: number;
  end: number;
  ppd: number;
  left: number;
  header: number;
  rowH: number;
  w: number;
  height: number;
  rows: ScheduleRow[];
  x(day: number): number;
};
export type LayoutOptions = {
  hideNA: boolean;
  printOnly: boolean;
  summary: boolean;
  collapsed: ReadonlySet<string>;
  scale: Scale;
  zoom: number;
  originOverride?: number;
  labelWidth?: number;
  today: number;
  groupBy?: 'discipline' | 'wbs';
  wbs?: readonly WbsNode[];
  activityControls?: readonly ActivityControl[];
};

export const LABEL_WIDTH = { min: 180, max: 440, initial: 274 } as const;
export function clampLabelWidth(width = LABEL_WIDTH.initial as number): number {
  return Number.isFinite(width)
    ? Math.round(Math.max(LABEL_WIDTH.min, Math.min(LABEL_WIDTH.max, width)))
    : LABEL_WIDTH.initial;
}

export function buildScheduleLayout(
  activities: readonly Activity[],
  options: LayoutOptions,
): ScheduleLayout {
  const { hideNA, printOnly, summary, collapsed, scale, zoom, originOverride, today } = options;
  const all = activities.filter((a) => (!hideNA || a.applicable) && (!printOnly || a.printable));
  const origin =
    originOverride ?? monday(all.reduce((n, a) => Math.min(n, a.start_day), today)) - 7;
  const end = all.reduce((n, a) => Math.max(n, a.end_day + 35), Math.max(origin + 140, today + 42));
  const ppd = { day: 30, week: 12, month: 4 }[scale] * zoom;
  const left = clampLabelWidth(options.labelWidth),
    header = 66,
    rowH = 30;
  const w = Math.max(950, left + (end - origin) * ppd);
  const rows: ScheduleRow[] = [];
  let y = header;
  const grouped = new Map<string, Activity[]>();
  for (const a of all) {
    const items = grouped.get(a.group_name) ?? [];
    items.push(a);
    grouped.set(a.group_name, items);
  }
  if (options.groupBy === 'wbs') {
    const nodes = options.wbs ?? [],
      controls = options.activityControls ?? [];
    const hierarchy = summarizeWbs(nodes, controls, activities);
    const assignments = new Map(controls.map((c) => [c.activity_id, c.wbs_id]));
    const direct = new Map<string | null, Activity[]>();
    for (const a of all) {
      const id = assignments.get(a.id) ?? null,
        items = direct.get(id) ?? [];
      items.push(a);
      direct.set(id, items);
    }
    const aggregate = new Map<string, Activity[]>();
    for (const { node } of hierarchy.slice().reverse()) {
      const items = aggregate.get(node.id) ?? [];
      for (const a of direct.get(node.id) ?? []) items.push(a);
      aggregate.set(node.id, items);
      if (node.parent_id !== null) {
        const parent = aggregate.get(node.parent_id) ?? [];
        for (const a of items) parent.push(a);
        aggregate.set(node.parent_id, parent);
      }
    }
    const hidden = new Set<string>();
    for (const { node, depth } of hierarchy) {
      const g = 'wbs:' + node.id;
      if (node.parent_id !== null && hidden.has(node.parent_id)) {
        hidden.add(node.id);
        continue;
      }
      rows.push({
        g,
        y,
        group: true,
        label: node.code + ' · ' + node.name,
        depth,
        items: aggregate.get(node.id) ?? [],
        editableGroup: false,
      });
      y += rowH;
      if (collapsed.has(g)) hidden.add(node.id);
      else if (!summary)
        for (const a of direct.get(node.id) ?? []) {
          rows.push({ g, a, y, group: false, depth: depth + 1, editableGroup: false });
          y += rowH;
        }
    }
    const unassigned = direct.get(null) ?? [],
      g = 'wbs:unassigned';
    if (unassigned.length) {
      rows.push({
        g,
        y,
        group: true,
        label: 'WBS 미지정',
        depth: 0,
        items: unassigned,
        editableGroup: false,
      });
      y += rowH;
      if (!summary && !collapsed.has(g))
        for (const a of unassigned) {
          rows.push({ g, a, y, group: false, depth: 1, editableGroup: false });
          y += rowH;
        }
    }
  } else
    for (const g of groups) {
      const items = grouped.get(g) ?? [];
      rows.push({ g, y, group: true, items });
      y += rowH;
      if (!summary && !collapsed.has(g)) {
        for (const a of items) {
          rows.push({ g, a, y, group: false });
          y += rowH;
        }
      }
    }
  return {
    all,
    origin,
    end,
    ppd,
    left,
    header,
    rowH,
    w,
    height: y + 2,
    rows,
    x: (day) => left + dayToX(day, origin, ppd),
  };
}
