import {
  sqliteTable,
  text,
  integer,
  primaryKey,
  unique,
  uniqueIndex,
  foreignKey,
  index,
  check,
} from 'drizzle-orm/sqlite-core';
import { sql } from 'drizzle-orm';
export const projects = sqliteTable('projects', {
  id: text().notNull().primaryKey(),
  name: text().notNull(),
  revision: integer().notNull().default(0),
  created_at: text().notNull(),
});
const pid = () =>
  text('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' });
const id = () => text('id').notNull().primaryKey();
const str = (name: string, d = '') => text(name).notNull().default(d);
export const templateItems = sqliteTable('template_items', {
  template_key: text().primaryKey(),
  version: integer().notNull(),
  group_name: text().notNull(),
  section: text().notNull(),
  title: text().notNull(),
});
export const libraryVersions = sqliteTable(
  'library_versions',
  {
    template_key: text().notNull(),
    version: integer().notNull(),
    source_kind: text({ enum: ['standard', 'user'] }).notNull(),
    group_name: text().notNull(),
    section: text().notNull(),
    title: text().notNull(),
    metadata_json: str('metadata_json', '{}'),
  },
  (t) => [
    primaryKey({ columns: [t.template_key, t.version] }),
    check('library_version', sql`${t.version} >= 1`),
    check('library_source', sql`${t.source_kind} in ('standard','user')`),
    check('library_metadata', sql`json_valid(${t.metadata_json})`),
  ],
);
export const activities = sqliteTable(
  'activities',
  {
    id: id(),
    project_id: pid(),
    group_name: text().notNull(),
    name: text().notNull(),
    start_day: integer().notNull(),
    end_day: integer().notNull(),
    milestone: integer().notNull().default(0),
    sort_order: integer().notNull().default(0),
    applicable: integer().notNull().default(1),
    printable: integer().notNull().default(1),
    status: str('status', '미착수'),
    note: str('note'),
  },
  (t) => [
    unique().on(t.project_id, t.id),
    index('activities_project').on(t.project_id, t.sort_order),
    check(
      'period',
      sql`(${t.milestone}=1 AND ${t.start_day}=${t.end_day}) OR (${t.milestone}=0 AND ${t.end_day}>${t.start_day})`,
    ),
    check(
      'activity_flags',
      sql`${t.milestone} in (0,1) AND ${t.applicable} in (0,1) AND ${t.printable} in (0,1)`,
    ),
  ],
);
const common = () => ({
  value: str('value'),
  unit: str('unit'),
  owner: str('owner'),
  evidence: str('evidence'),
  target_day: integer(),
});
export const checklists = sqliteTable(
  'checklists',
  {
    id: id(),
    project_id: pid(),
    template_key: text().notNull(),
    source_kind: text('source_kind', { enum: ['standard', 'user', 'project', 'legacy'] })
      .notNull()
      .default('legacy'),
    source_version: integer(),
    metadata_json: str('metadata_json', '{}'),
    group_name: text().notNull(),
    section: text().notNull(),
    title: text().notNull(),
    applicable: integer().notNull().default(1),
    ...common(),
    status: str('status', '미검토'),
  },
  (t) => [
    unique().on(t.project_id, t.id),
    index('checklist_project').on(t.project_id, t.group_name),
    index('checklist_source').on(t.project_id, t.template_key),
    check('checklist_origin', sql`${t.source_kind} in ('standard','user','project','legacy')`),
    check('checklist_version', sql`${t.source_version} is null or ${t.source_version} >= 1`),
    check('checklist_metadata', sql`json_valid(${t.metadata_json})`),
    check('checklist_flag', sql`${t.applicable} in (0,1)`),
  ],
);
export const bod = sqliteTable(
  'bod',
  {
    id: id(),
    project_id: pid(),
    title: text().notNull(),
    ...common(),
    status: str('status', '미확정'),
  },
  (t) => [uniqueIndex('bod_project_identity').on(t.project_id, t.id)],
);
export const bodDefinitionVersions = sqliteTable(
  'bod_definition_versions',
  {
    definition_key: text().notNull(),
    version: integer().notNull(),
    definition_json: text().notNull(),
    source_kind: text({ enum: ['standard', 'user', 'organization'] })
      .notNull()
      .default('standard'),
  },
  (t) => [
    primaryKey({ columns: [t.definition_key, t.version] }),
    check('bod_definition_version', sql`${t.version}>=1`),
    check('bod_definition_json', sql`json_valid(${t.definition_json})`),
    check('bod_definition_scope', sql`${t.source_kind} in ('standard','user','organization')`),
  ],
);
export const bodBindings = sqliteTable(
  'bod_bindings',
  {
    project_id: text().notNull(),
    bod_id: text().notNull(),
    definition_key: text().notNull(),
    version: integer().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.project_id, t.bod_id] }),
    unique().on(t.project_id, t.definition_key),
    check('bod_binding_version', sql`${t.version}>=1`),
    foreignKey({
      columns: [t.project_id, t.bod_id],
      foreignColumns: [bod.project_id, bod.id],
    }).onDelete('cascade'),
    foreignKey({
      columns: [t.definition_key, t.version],
      foreignColumns: [bodDefinitionVersions.definition_key, bodDefinitionVersions.version],
    }),
  ],
);
export const decisions = sqliteTable(
  'decisions',
  {
    id: id(),
    project_id: pid(),
    title: text().notNull(),
    value: str('value'),
    owner: str('owner'),
    evidence: str('evidence'),
    status: str('status', '검토중'),
    created_at: text().notNull(),
  },
  (t) => [uniqueIndex('decisions_project_identity').on(t.project_id, t.id)],
);
export const deliverables = sqliteTable(
  'deliverables',
  {
    id: id(),
    project_id: pid(),
    title: text().notNull(),
    owner: str('owner'),
    evidence: str('evidence'),
    status: str('status', '미착수'),
    target_day: integer(),
  },
  (t) => [uniqueIndex('deliverables_project_identity').on(t.project_id, t.id)],
);
export const bodLinks = sqliteTable(
  'bod_links',
  {
    id: id(),
    project_id: text().notNull(),
    bod_id: text().notNull(),
    activity_id: text(),
    checklist_id: text(),
    decision_id: text(),
    deliverable_id: text(),
    bod_definition_key: text(),
    bod_definition_version: integer(),
    checklist_template_key: text(),
    checklist_version: integer(),
  },
  (t) => [
    check(
      'bod_link_one_target',
      sql`(${t.activity_id} IS NOT NULL)+(${t.checklist_id} IS NOT NULL)+(${t.decision_id} IS NOT NULL)+(${t.deliverable_id} IS NOT NULL)=1`,
    ),
    check(
      'bod_link_definition_pair',
      sql`(${t.bod_definition_key} IS NULL)=(${t.bod_definition_version} IS NULL)`,
    ),
    check(
      'bod_link_checklist_pair',
      sql`(${t.checklist_template_key} IS NULL)=(${t.checklist_version} IS NULL)`,
    ),
    check(
      'bod_link_checklist_target',
      sql`${t.checklist_id} IS NOT NULL OR ${t.checklist_template_key} IS NULL`,
    ),
    foreignKey({
      columns: [t.project_id, t.bod_id],
      foreignColumns: [bod.project_id, bod.id],
    }).onDelete('cascade'),
    foreignKey({
      columns: [t.project_id, t.activity_id],
      foreignColumns: [activities.project_id, activities.id],
    }).onDelete('cascade'),
    foreignKey({
      columns: [t.project_id, t.checklist_id],
      foreignColumns: [checklists.project_id, checklists.id],
    }).onDelete('cascade'),
    foreignKey({
      columns: [t.project_id, t.decision_id],
      foreignColumns: [decisions.project_id, decisions.id],
    }).onDelete('cascade'),
    foreignKey({
      columns: [t.project_id, t.deliverable_id],
      foreignColumns: [deliverables.project_id, deliverables.id],
    }).onDelete('cascade'),
    foreignKey({
      columns: [t.bod_definition_key, t.bod_definition_version],
      foreignColumns: [bodDefinitionVersions.definition_key, bodDefinitionVersions.version],
    }),
    foreignKey({
      columns: [t.checklist_template_key, t.checklist_version],
      foreignColumns: [libraryVersions.template_key, libraryVersions.version],
    }),
    unique().on(t.project_id, t.bod_id, t.activity_id),
    unique().on(t.project_id, t.bod_id, t.checklist_id),
    unique().on(t.project_id, t.bod_id, t.decision_id),
    unique().on(t.project_id, t.bod_id, t.deliverable_id),
  ],
);
export const dependencies = sqliteTable(
  'dependencies',
  {
    id: id(),
    project_id: pid(),
    predecessor_id: text().notNull(),
    successor_id: text().notNull(),
    kind: text({ enum: ['FS', 'SS', 'FF', 'SF'] }).notNull(),
    lag_days: integer().notNull().default(0),
  },
  (t) => [
    foreignKey({
      columns: [t.project_id, t.predecessor_id],
      foreignColumns: [activities.project_id, activities.id],
    }).onDelete('cascade'),
    foreignKey({
      columns: [t.project_id, t.successor_id],
      foreignColumns: [activities.project_id, activities.id],
    }).onDelete('cascade'),
    unique().on(t.predecessor_id, t.successor_id, t.kind),
    check(
      'dependency_kind',
      sql`${t.kind} in ('FS','SS','FF','SF') AND ${t.predecessor_id}<>${t.successor_id}`,
    ),
  ],
);
export const activityChecklists = sqliteTable(
  'activity_checklists',
  { project_id: pid(), activity_id: text().notNull(), checklist_id: text().notNull() },
  (t) => [
    primaryKey({ columns: [t.activity_id, t.checklist_id] }),
    foreignKey({
      columns: [t.project_id, t.activity_id],
      foreignColumns: [activities.project_id, activities.id],
    }).onDelete('cascade'),
    foreignKey({
      columns: [t.project_id, t.checklist_id],
      foreignColumns: [checklists.project_id, checklists.id],
    }).onDelete('cascade'),
  ],
);
export const history = sqliteTable('history', {
  id: integer().primaryKey({ autoIncrement: true }),
  project_id: pid(),
  entity: text().notNull(),
  entity_id: text().notNull(),
  before_json: text(),
  after_json: text(),
  created_at: text().notNull(),
});

export const wbsNodes = sqliteTable(
  'wbs_nodes',
  {
    id: id(),
    project_id: pid(),
    parent_id: text(),
    code: text().notNull(),
    name: text().notNull(),
    sort_order: integer().notNull().default(0),
  },
  (t) => [
    unique().on(t.project_id, t.id),
    unique().on(t.project_id, t.code),
    foreignKey({ columns: [t.project_id, t.parent_id], foreignColumns: [t.project_id, t.id] }),
    index('wbs_parent').on(t.project_id, t.parent_id, t.sort_order),
    check('wbs_code', sql`length(trim(${t.code})) between 1 and 64`),
    check('wbs_name', sql`length(trim(${t.name})) between 1 and 300`),
    check('wbs_parent_self', sql`${t.parent_id} is null or ${t.parent_id} <> ${t.id}`),
  ],
);
export const activityControls = sqliteTable(
  'activity_controls',
  {
    project_id: pid(),
    activity_id: text().notNull().primaryKey(),
    wbs_id: text(),
    activity_code: text().notNull(),
    wbs_sort_order: integer().notNull().default(0),
  },
  (t) => [
    unique().on(t.project_id, t.activity_code),
    foreignKey({
      columns: [t.project_id, t.activity_id],
      foreignColumns: [activities.project_id, activities.id],
    }).onDelete('cascade'),
    foreignKey({
      columns: [t.project_id, t.wbs_id],
      foreignColumns: [wbsNodes.project_id, wbsNodes.id],
    }),
    index('activity_wbs').on(t.project_id, t.wbs_id),
    uniqueIndex('activity_wbs_order_assigned')
      .on(t.project_id, t.wbs_id, t.wbs_sort_order)
      .where(sql`${t.wbs_id} is not null`),
    uniqueIndex('activity_wbs_order_unassigned')
      .on(t.project_id, t.wbs_sort_order)
      .where(sql`${t.wbs_id} is null`),
    check(
      'activity_wbs_order',
      sql`typeof(${t.wbs_sort_order})='integer' and ${t.wbs_sort_order}>=0`,
    ),
    check('activity_code', sql`length(trim(${t.activity_code})) between 1 and 80`),
  ],
);

export const projectCalendars = sqliteTable(
  'project_calendars',
  {
    id: id(),
    project_id: pid(),
    name: text().notNull(),
    week_mask: integer().notNull(),
  },
  (t) => [
    unique().on(t.project_id, t.id),
    unique().on(t.project_id, t.name),
    check('calendar_name', sql`length(trim(${t.name})) between 1 and 300`),
    check('calendar_mask', sql`${t.week_mask} between 1 and 127`),
  ],
);
export const calendarExceptions = sqliteTable(
  'calendar_exceptions',
  {
    project_id: pid(),
    calendar_id: text().notNull(),
    day: integer().notNull(),
    working: integer().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.project_id, t.calendar_id, t.day] }),
    foreignKey({
      columns: [t.project_id, t.calendar_id],
      foreignColumns: [projectCalendars.project_id, projectCalendars.id],
    }).onDelete('cascade'),
    check('calendar_day', sql`${t.day} between -719162 and 2932896`),
    check('calendar_working', sql`${t.working} in (0,1)`),
  ],
);
export const projectCalendarDefaults = sqliteTable(
  'project_calendar_defaults',
  {
    project_id: pid().primaryKey(),
    calendar_id: text().notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.project_id, t.calendar_id],
      foreignColumns: [projectCalendars.project_id, projectCalendars.id],
    }),
  ],
);
export const activityCalendars = sqliteTable(
  'activity_calendars',
  {
    project_id: pid(),
    activity_id: text().notNull().primaryKey(),
    calendar_id: text().notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.project_id, t.activity_id],
      foreignColumns: [activities.project_id, activities.id],
    }).onDelete('cascade'),
    foreignKey({
      columns: [t.project_id, t.calendar_id],
      foreignColumns: [projectCalendars.project_id, projectCalendars.id],
    }),
  ],
);
export const projectDataDates = sqliteTable(
  'project_data_dates',
  {
    project_id: pid().primaryKey(),
    data_date: integer().notNull(),
  },
  (t) => [check('data_date_range', sql`${t.data_date} between -719162 and 2932896`)],
);
export const projectTargetFinishes = sqliteTable(
  'project_target_finishes',
  {
    project_id: pid().primaryKey(),
    target_finish_day: integer().notNull(),
  },
  (t) => [check('target_finish_range', sql`${t.target_finish_day} between -719162 and 2932896`)],
);
export const activityProgress = sqliteTable(
  'activity_progress',
  {
    project_id: pid(),
    activity_id: text().notNull().primaryKey(),
    actual_start: integer(),
    actual_finish: integer(),
    original_duration: integer().notNull(),
    remaining_duration: integer().notNull(),
    progress: integer().notNull(),
    activity_status: text({ enum: ['not_started', 'in_progress', 'complete'] }).notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.project_id, t.activity_id],
      foreignColumns: [activities.project_id, activities.id],
    }).onDelete('cascade'),
    check('actual_start_range', sql`${t.actual_start} between -719162 and 2932896`),
    check('actual_finish_range', sql`${t.actual_finish} between -719162 and 2932896`),
    check('original_duration', sql`${t.original_duration} >= 0`),
    check('remaining_duration', sql`${t.remaining_duration} >= 0`),
    check('progress_range', sql`${t.progress} between 0 and 100`),
    check('progress_status', sql`${t.activity_status} in ('not_started','in_progress','complete')`),
    check(
      'progress_state',
      sql`(${t.activity_status}='not_started' AND ${t.actual_start} IS NULL AND ${t.actual_finish} IS NULL AND ${t.progress}=0)
        OR (${t.activity_status}='in_progress' AND ${t.actual_start} IS NOT NULL AND ${t.actual_finish} IS NULL AND ${t.progress}<100 AND ${t.remaining_duration}>0)
        OR (${t.activity_status}='complete' AND ${t.actual_start} IS NOT NULL AND ${t.actual_finish} IS NOT NULL AND ${t.actual_finish}>=${t.actual_start} AND ${t.progress}=100 AND ${t.remaining_duration}=0)`,
    ),
  ],
);
export const scheduleBaselines = sqliteTable(
  'schedule_baselines',
  {
    id: id(),
    project_id: pid(),
    name: text().notNull(),
    created_at: text().notNull(),
    source_revision: integer().notNull(),
    payload_json: text().notNull(),
  },
  (t) => [
    unique().on(t.project_id, t.id),
    check('baseline_name', sql`length(trim(${t.name})) between 1 and 300`),
    check('baseline_revision', sql`${t.source_revision} >= 0`),
    check('baseline_payload', sql`json_valid(${t.payload_json})`),
  ],
);
export const activeBaselines = sqliteTable(
  'active_baselines',
  {
    project_id: pid().primaryKey(),
    baseline_id: text().notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.project_id, t.baseline_id],
      foreignColumns: [scheduleBaselines.project_id, scheduleBaselines.id],
    }).onDelete('cascade'),
  ],
);

export const activityConstraints = sqliteTable(
  'activity_constraints',
  {
    project_id: pid(),
    activity_id: text().notNull(),
    kind: text({ enum: ['ASAP', 'ALAP', 'SNET', 'SNLT', 'FNET', 'FNLT', 'MS', 'MF'] }).notNull(),
    day: integer(),
  },
  (t) => [
    primaryKey({ columns: [t.project_id, t.activity_id, t.kind] }),
    foreignKey({
      columns: [t.project_id, t.activity_id],
      foreignColumns: [activities.project_id, activities.id],
    }).onDelete('cascade'),
    check(
      'constraint_kind',
      sql`${t.kind} IN ('ASAP','ALAP','SNET','SNLT','FNET','FNLT','MS','MF')`,
    ),
    check(
      'constraint_date',
      sql`(${t.kind} IN ('ASAP','ALAP') AND ${t.day} IS NULL)
        OR (${t.kind} NOT IN ('ASAP','ALAP') AND ${t.day} IS NOT NULL AND typeof(${t.day})='integer' AND ${t.day} BETWEEN -719162 AND 2932896)`,
    ),
    uniqueIndex('activity_constraints_placement')
      .on(t.project_id, t.activity_id)
      .where(sql`${t.kind} IN ('ASAP','ALAP')`),
  ],
);

export const forecastRevisions = sqliteTable(
  'forecast_revisions',
  {
    id: id(),
    project_id: pid(),
    name: text().notNull(),
    source_revision: integer().notNull(),
    created_at: text().notNull(),
    payload_json: text().notNull(),
  },
  (t) => [
    unique().on(t.project_id, t.id),
    check('forecast_name', sql`length(trim(${t.name})) between 1 and 300`),
    check('forecast_revision', sql`${t.source_revision} >= 0`),
    check('forecast_payload', sql`json_valid(${t.payload_json})`),
    index('forecast_revisions_project').on(t.project_id, t.created_at, t.id),
  ],
);

export const plannedApplications = sqliteTable(
  'planned_applications',
  {
    id: id(),
    project_id: pid(),
    source_revision: integer().notNull(),
    applied_revision: integer().notNull(),
    created_at: text().notNull(),
    payload_json: text().notNull(),
  },
  (t) => [
    check('planned_source_revision', sql`${t.source_revision} >= 0`),
    check('planned_applied_revision', sql`${t.applied_revision} = ${t.source_revision} + 1`),
    check('planned_application_payload', sql`json_valid(${t.payload_json})`),
    unique().on(t.project_id, t.applied_revision),
  ],
);

export const forecastApplications = sqliteTable(
  'forecast_applications',
  {
    id: id(),
    project_id: pid(),
    forecast_id: text().notNull(),
    source_revision: integer().notNull(),
    applied_revision: integer().notNull(),
    created_at: text().notNull(),
    payload_json: text().notNull(),
  },
  (t) => [
    foreignKey({
      columns: [t.project_id, t.forecast_id],
      foreignColumns: [forecastRevisions.project_id, forecastRevisions.id],
    }).onDelete('cascade'),
    check('application_source_revision', sql`${t.source_revision} >= 0`),
    check('application_revision', sql`${t.applied_revision} = ${t.source_revision} + 1`),
    check('application_payload', sql`json_valid(${t.payload_json})`),
    index('forecast_applications_project').on(t.project_id, t.applied_revision, t.id),
  ],
);

export const forecastReversals = sqliteTable(
  'forecast_reversals',
  {
    id: id(),
    project_id: pid(),
    application_id: text()
      .notNull()
      .unique()
      .references(() => forecastApplications.id, { onDelete: 'cascade' }),
    source_revision: integer().notNull(),
    reversed_revision: integer().notNull(),
    created_at: text().notNull(),
    payload_json: text().notNull(),
  },
  (t) => [
    check('reversal_source_revision', sql`${t.source_revision} >= 0`),
    check('reversal_revision', sql`${t.reversed_revision} = ${t.source_revision} + 1`),
    check('reversal_payload', sql`json_valid(${t.payload_json})`),
    index('forecast_reversals_project').on(t.project_id, t.reversed_revision, t.id),
  ],
);

export const plannedReversals = sqliteTable(
  'planned_reversals',
  {
    id: id(),
    project_id: pid(),
    application_id: text()
      .notNull()
      .unique()
      .references(() => plannedApplications.id, { onDelete: 'cascade' }),
    source_revision: integer().notNull(),
    reversed_revision: integer().notNull(),
    created_at: text().notNull(),
    payload_json: text().notNull(),
  },
  (t) => [
    check('planned_reversal_source_revision', sql`${t.source_revision} >= 0`),
    check('planned_reversal_revision', sql`${t.reversed_revision} = ${t.source_revision} + 1`),
    check('planned_reversal_payload', sql`json_valid(${t.payload_json})`),
    index('planned_reversals_project').on(t.project_id, t.reversed_revision, t.id),
  ],
);
