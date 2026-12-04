import type { Activity, ActivityControl, WbsNode } from './model.ts';

export type WbsRow = {
  node: WbsNode;
  depth: number;
  activityCount: number;
  start: number | null;
  end: number | null;
};

export function wbsSiblingOrder(nodes: readonly WbsNode[], id: string, direction: -1 | 1) {
  const node = nodes.find((item) => item.id === id);
  if (!node || (direction !== -1 && direction !== 1)) throw Error('Invalid WBS move');
  const siblings = summarizeWbs(nodes, [], [])
    .map((row) => row.node)
    .filter((item) => item.parent_id === node.parent_id && item.project_id === node.project_id);
  const index = siblings.findIndex((item) => item.id === id);
  const target = index + direction;
  if (target < 0 || target >= siblings.length) throw Error('WBS move outside sibling range');
  [siblings[index], siblings[target]] = [siblings[target]!, siblings[index]!];
  return siblings.flatMap((item, i) =>
    item.sort_order === i ? [] : [{ id: item.id, sort_order: i }],
  );
}

// Read-only aggregation: applicable activities only. Never derives or writes new dates.
export function summarizeWbs(
  nodes: readonly WbsNode[],
  controls: readonly ActivityControl[],
  activities: readonly Activity[],
): WbsRow[] {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  if (byId.size !== nodes.length) throw Error('Duplicate WBS id');
  const children = new Map<string | null, WbsNode[]>();
  for (const node of nodes) {
    const parent = node.parent_id === null ? undefined : byId.get(node.parent_id);
    if (node.parent_id !== null && (!parent || parent.project_id !== node.project_id))
      throw Error('Invalid WBS parent');
    const siblings = children.get(node.parent_id) ?? [];
    siblings.push(node);
    children.set(node.parent_id, siblings);
  }
  for (const siblings of children.values())
    siblings.sort(
      (a, b) =>
        a.sort_order - b.sort_order || a.code.localeCompare(b.code) || a.id.localeCompare(b.id),
    );
  const rows: WbsRow[] = [];
  const index = new Map<string, WbsRow>();
  const stack = (children.get(null) ?? [])
    .slice()
    .reverse()
    .map((node) => ({ node, depth: 0 }));
  while (stack.length) {
    const { node, depth } = stack.pop()!;
    if (index.has(node.id)) throw Error('WBS cycle');
    const row = { node, depth, activityCount: 0, start: null, end: null };
    index.set(node.id, row);
    rows.push(row);
    for (const child of (children.get(node.id) ?? []).slice().reverse())
      stack.push({ node: child, depth: depth + 1 });
  }
  if (rows.length !== nodes.length) throw Error('WBS cycle');
  const byActivity = new Map(activities.map((a) => [a.id, a]));
  for (const control of controls) {
    if (!control.wbs_id) continue;
    const activity = byActivity.get(control.activity_id);
    const row = index.get(control.wbs_id);
    if (
      !activity ||
      !row ||
      activity.project_id !== control.project_id ||
      row.node.project_id !== control.project_id
    )
      throw Error('Invalid WBS assignment');
    if (!activity.applicable) continue;
    row.activityCount++;
    row.start = Math.min(row.start ?? activity.start_day, activity.start_day);
    row.end = Math.max(row.end ?? activity.end_day, activity.end_day);
  }
  // Reverse preorder ensures descendants are aggregated before their parents.
  for (const row of rows.slice().reverse()) {
    const parent = row.node.parent_id === null ? undefined : index.get(row.node.parent_id);
    if (!parent) continue;
    parent.activityCount += row.activityCount;
    if (row.start !== null) parent.start = Math.min(parent.start ?? row.start, row.start);
    if (row.end !== null) parent.end = Math.max(parent.end ?? row.end, row.end);
  }
  return rows;
}

// A single ordering view for the WBS workspace and the Master Schedule.
// Legacy snapshots without rank retain their original discipline sequence.
export function groupWbsActivities(
  activities: readonly Activity[],
  controls: readonly ActivityControl[],
): Map<string | null, Activity[]> {
  const byActivity = new Map(controls.map((control) => [control.activity_id, control]));
  const direct = new Map<string | null, Activity[]>();
  for (const activity of activities) {
    const id = byActivity.get(activity.id)?.wbs_id ?? null;
    const items = direct.get(id) ?? [];
    items.push(activity);
    direct.set(id, items);
  }
  for (const items of direct.values()) {
    items.sort((a, b) => {
      const left = byActivity.get(a.id)?.wbs_sort_order;
      const right = byActivity.get(b.id)?.wbs_sort_order;
      if (left !== undefined && right !== undefined) return left - right;
      if (left !== undefined) return -1;
      if (right !== undefined) return 1;
      return a.sort_order - b.sort_order || a.id.localeCompare(b.id);
    });
  }
  return direct;
}
