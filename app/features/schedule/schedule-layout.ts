import { groupWbsActivities, summarizeWbs } from '../../core/wbs.ts';
import { groups, type Activity, type WbsNode, type ActivityControl } from '../../core/model.ts';
import { dayToX, monday, type Scale } from '../../core/timeline.ts';

import type { ScheduleComparison } from './schedule-comparison.ts';

export type ScheduleRow = {
  g: string;
  a?: Activity;
  y: number;
  group: boolean;
  items?: Activity[];
  label?: string;
  activityCode?: string;
  depth?: number;
  editableGroup?: boolean;
  wbsOrder?: boolean;
  createWbsId?: string | null;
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
  comparison?: ScheduleComparison;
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
  let earliest = today;
  let latest = today;
  for (const a of all) {
    earliest = Math.min(earliest, a.start_day);
    latest = Math.max(latest, a.end_day);
    const baseline = options.comparison?.baseline.get(a.id);
    const actual = options.comparison?.actual.get(a.id);
    const forecast = options.comparison?.forecast?.get(a.id);
    for (const span of [baseline, actual, forecast]) {
      if (!span) continue;
      earliest = Math.min(earliest, span.start);
      latest = Math.max(latest, span.end);
    }
  }
  const dataDate = options.comparison?.dataDate;
  if (dataDate != null) {
    earliest = Math.min(earliest, dataDate);
    latest = Math.max(latest, dataDate);
  }
  const forecastDate = options.comparison?.forecastDate;
  if (forecastDate !== undefined) {
    earliest = Math.min(earliest, forecastDate);
    latest = Math.max(latest, forecastDate);
  }
  const origin = originOverride ?? monday(earliest) - 7;
  const end = Math.max(latest + 35, origin + 140, today + 42);
  const ppd = { day: 30, week: 12, month: 4 }[scale] * zoom;
  const left = clampLabelWidth(options.labelWidth),
    header = 66,
    rowH = 30;
  const w = Math.max(950, left + (end - origin) * ppd);
  const rows: ScheduleRow[] = [];
  let y = header;
  const codes = new Map(options.activityControls?.map((c) => [c.activity_id, c.activity_code]));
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
    const direct = groupWbsActivities(all, controls);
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
        createWbsId: node.id,
      });
      y += rowH;
      if (collapsed.has(g)) hidden.add(node.id);
      else if (!summary)
        for (const a of direct.get(node.id) ?? []) {
          rows.push({
            g,
            a,
            y,
            group: false,
            depth: depth + 1,
            editableGroup: false,
            wbsOrder: true,
            activityCode: codes.get(a.id),
          });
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
        createWbsId: null,
      });
      y += rowH;
      if (!summary && !collapsed.has(g))
        for (const a of unassigned) {
          rows.push({
            g,
            a,
            y,
            group: false,
            depth: 1,
            editableGroup: false,
            wbsOrder: true,
            activityCode: codes.get(a.id),
          });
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
          rows.push({ g, a, y, group: false, activityCode: codes.get(a.id) });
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
