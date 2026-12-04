import type { Snapshot } from './model.ts';
import { groupWbsActivities, summarizeWbs } from './wbs.ts';

export type ScheduleReportRow = {
  id: string;
  wbsCode: string | null;
  activityCode: string | null;
  discipline: string;
  name: string;
  start: number;
  end: number;
  milestone: boolean;
};

export type ScheduleReport = {
  projectId: string;
  projectName: string;
  revision: number;
  dataDate: number | null;
  rows: ScheduleReportRow[];
};

// The printable register is a read-only projection of a saved project Revision.
// It deliberately excludes view state, computed placement and unsaved edits.
export function buildScheduleReport(snapshot: Snapshot): ScheduleReport {
  const controls = new Map(snapshot.activityControls.map((c) => [c.activity_id, c]));
  const grouped = groupWbsActivities(snapshot.activities, snapshot.activityControls);
  const nodes = summarizeWbs(snapshot.wbs, snapshot.activityControls, snapshot.activities);
  const groups = [...nodes.map(({ node }) => ({ id: node.id, code: node.code }))];
  const rows: ScheduleReportRow[] = [];
  for (const group of [...groups, { id: null, code: null }]) {
    for (const activity of grouped.get(group.id) ?? []) {
      if (!activity.applicable || !activity.printable) continue;
      rows.push({
        id: activity.id,
        wbsCode: group.code,
        activityCode: controls.get(activity.id)?.activity_code ?? null,
        discipline: activity.group_name,
        name: activity.name,
        start: activity.start_day,
        end: activity.end_day,
        milestone: Boolean(activity.milestone),
      });
    }
  }
  return {
    projectId: snapshot.project.id,
    projectName: snapshot.project.name,
    revision: snapshot.project.revision,
    dataDate: snapshot.dataDate,
    rows,
  };
}
