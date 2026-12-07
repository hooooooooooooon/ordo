import type { ConstraintRecord } from './constraints.ts';
import type { PlannedApplication } from './planned-apply.ts';
import type { PlannedReversal } from './planned-reversal.ts';
import type { ForecastApplication } from './forecast-apply.ts';
import type { ForecastReversal } from './forecast-reversal.ts';
import type { ForecastRevision } from './forecast-revision.ts';
import type { BaselineRecord, ProgressRecord } from './project-controls.ts';

export type Activity = {
  id: string;
  project_id: string;
  group_name: string;
  name: string;
  start_day: number;
  end_day: number;
  milestone: number;
  sort_order: number;
  applicable: number;
  printable: number;
  status: string;
  note: string;
};
export type LibraryDefinition = {
  template_key: string;
  version: number;
  source_kind: 'standard' | 'user';
  group_name: string;
  section: string;
  title: string;
  metadata_json: string;
};
export type Checklist = {
  id: string;
  project_id: string;
  template_key: string;
  source_kind: 'standard' | 'user' | 'project' | 'legacy';
  source_version: number | null;
  metadata_json: string;
  group_name: string;
  section: string;
  title: string;
  applicable: number;
  value: string;
  unit: string;
  owner: string;
  status: string;
  evidence: string;
  target_day: number | null;
};
export type Project = {
  id: string;
  name: string;
  revision: number;
  created_at: string;
};
export type Bod = {
  id: string;
  project_id: string;
  title: string;
  value: string;
  unit: string;
  owner: string;
  status: string;
  evidence: string;
  target_day: number | null;
};
export type BodBinding = {
  project_id: string;
  bod_id: string;
  definition_key: string;
  version: number;
};
export type BodLink = {
  id: string;
  project_id: string;
  bod_id: string;
  activity_id: string | null;
  checklist_id: string | null;
  decision_id: string | null;
  deliverable_id: string | null;
  bod_definition_key: string | null;
  bod_definition_version: number | null;
  checklist_template_key: string | null;
  checklist_version: number | null;
};
export type BodLinkKind = 'activity' | 'checklist' | 'decision' | 'deliverable';
export type BodLinkInput = {
  project: string;
  revision: number;
  bod_id: string;
  target_kind: BodLinkKind;
  target_id: string;
  on: boolean;
};
export type Decision = {
  id: string;
  project_id: string;
  title: string;
  value: string;
  owner: string;
  evidence: string;
  status: string;
  created_at: string;
};
export type Deliverable = {
  id: string;
  project_id: string;
  title: string;
  owner: string;
  status: string;
  evidence: string;
  target_day: number | null;
};
export type Dependency = {
  id: string;
  project_id: string;
  predecessor_id: string;
  successor_id: string;
  kind: string;
  lag_days: number;
};
export type Link = {
  activity_id: string;
  checklist_id: string;
};
export type History = {
  id: number;
  entity: string;
  entity_id: string;
  before_json: string | null;
  after_json: string | null;
  created_at: string;
};
export type WbsNode = {
  id: string;
  project_id: string;
  parent_id: string | null;
  code: string;
  name: string;
  sort_order: number;
};
export type ActivityControl = {
  project_id: string;
  activity_id: string;
  wbs_id: string | null;
  activity_code: string;
  // Missing only in legacy serialized snapshots and pure fixtures.
  wbs_sort_order?: number;
};
export type WbsPatch =
  | (Pick<WbsNode, 'parent_id' | 'code' | 'name' | 'sort_order'> & { id?: string })
  | { id: string; deleted: true };
export type ActivityControlPatch = Pick<
  ActivityControl,
  'activity_id' | 'wbs_id' | 'activity_code'
>;
export type ProjectCalendar = { id: string; project_id: string; name: string; week_mask: number };
export type CalendarExceptionRecord = {
  project_id: string;
  calendar_id: string;
  day: number;
  working: number;
};
export type ActivityCalendar = { project_id: string; activity_id: string; calendar_id: string };
export type CalendarPatch =
  | {
      id?: string;
      name: string;
      week_mask: number;
      exceptions: { day: number; working: boolean }[];
    }
  | { id: string; deleted: true };
export type Snapshot = {
  dataDate: number | null;
  // Independent contractual finish boundary; absent in legacy snapshots.
  targetFinishDay?: number | null;
  // Legacy serialized snapshots may predate the constraint migration.
  activityConstraints?: ConstraintRecord[];
  activityProgress: ProgressRecord[];
  baselines: BaselineRecord[];
  // Older exported snapshots may predate forecast revision storage.
  forecastRevisions?: ForecastRevision[];
  forecastApplications?: ForecastApplication[];
  plannedApplications?: PlannedApplication[];
  plannedReversals?: PlannedReversal[];
  forecastReversals?: ForecastReversal[];
  activeBaselineId: string | null;
  calendars: ProjectCalendar[];
  calendarExceptions: CalendarExceptionRecord[];
  defaultCalendarId: string | null;
  activityCalendars: ActivityCalendar[];
  wbs: WbsNode[];
  activityControls: ActivityControl[];
  project: Project;
  activities: Activity[];
  checklists: Checklist[];
  bod: Bod[];
  bodBindings?: BodBinding[];
  bodLinks?: BodLink[];
  decisions: Decision[];
  deliverables: Deliverable[];
  dependencies: Dependency[];
  links: Link[];
  history: History[];
};
export type ActivityPatch = Pick<Activity, 'id'> &
  Partial<Omit<Activity, 'id' | 'project_id'>> & {
    deleted?: boolean;
    create_wbs_id?: string | null;
  };
export const DAY_MS = 86400000;
export const toDay = (s: string): number => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw Error('날짜 형식 오류');
  const t = Date.parse(s + 'T00:00:00Z');
  if (!Number.isFinite(t) || new Date(t).toISOString().slice(0, 10) !== s)
    throw Error('유효하지 않은 날짜');
  return t / DAY_MS;
};
export const fromDay = (d: number) => new Date(d * DAY_MS).toISOString().slice(0, 10);
export const today = () => {
  const d = new Date();
  return toDay(
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
  );
};
export const groups = [
  '설계 총괄',
  'DC 기본계획',
  '건축',
  '구조',
  '토목',
  '조경',
  '전기',
  '통신',
  '기계',
  '소방',
  '인허가',
  '친환경',
  '인증',
  '전문 컨설팅',
  'BIM 및 종합조정',
  '공사비 및 발주',
  '성과품 납품',
] as const;
