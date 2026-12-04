import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/sqlite-proxy';
import * as schema from './schema.ts';

// Stable Drizzle 0.45 does not expose the v1 node-sqlite driver.
// Compile typed Drizzle queries, then execute on the existing synchronous
// DatabaseSync connection. Do not await the proxy or open a second connection.
// All mapped columns are plain SQLite TEXT/INTEGER (no custom codecs).
type Compiled = { toSQL(): { sql: string; params: unknown[] } };
function bindings(values: unknown[]): SQLInputValue[] {
  return values.map((v) => {
    if (
      v === null ||
      typeof v === 'string' ||
      typeof v === 'number' ||
      typeof v === 'bigint' ||
      v instanceof Uint8Array
    )
      return v;
    throw Error('Unsupported SQLite binding');
  });
}
export function createRepository(db: DatabaseSync) {
  const orm = drizzle(
    async () => {
      throw Error('Use the synchronous repository executor');
    },
    { schema },
  );
  const all = <T>(q: Compiled): T[] => {
    const c = q.toSQL();
    return db.prepare(c.sql).all(...bindings(c.params)) as T[];
  };
  const one = <T>(q: Compiled): T | undefined => all<T>(q)[0];
  const run = (q: Compiled) => {
    const c = q.toSQL();
    return db.prepare(c.sql).run(...bindings(c.params));
  };
  type Project = typeof schema.projects.$inferSelect;
  type Activity = typeof schema.activities.$inferSelect;
  type Dependency = typeof schema.dependencies.$inferSelect;
  type ActivityInsert = typeof schema.activities.$inferInsert;
  type DependencyInsert = typeof schema.dependencies.$inferInsert;
  return {
    listProjects: () =>
      all<Project>(orm.select().from(schema.projects).orderBy(desc(schema.projects.created_at))),
    project: (id: string) =>
      one<Project>(orm.select().from(schema.projects).where(eq(schema.projects.id, id))),
    insertProject: (value: typeof schema.projects.$inferInsert) =>
      run(orm.insert(schema.projects).values(value)),
    renameProject: (id: string, name: string) =>
      run(orm.update(schema.projects).set({ name }).where(eq(schema.projects.id, id))),
    incrementRevision: (id: string) =>
      run(
        orm
          .update(schema.projects)
          .set({ revision: sql`${schema.projects.revision} + 1` })
          .where(eq(schema.projects.id, id)),
      ),
    deleteProject: (id: string, revision: number) =>
      run(
        orm
          .delete(schema.projects)
          .where(and(eq(schema.projects.id, id), eq(schema.projects.revision, revision))),
      ),
    activities: (id: string) =>
      all<Activity>(
        orm
          .select()
          .from(schema.activities)
          .where(eq(schema.activities.project_id, id))
          .orderBy(asc(schema.activities.sort_order), asc(schema.activities.id)),
      ),
    dataDate: (id: string) =>
      one<typeof schema.projectDataDates.$inferSelect>(
        orm
          .select()
          .from(schema.projectDataDates)
          .where(eq(schema.projectDataDates.project_id, id)),
      ),
    targetFinish: (id: string) =>
      one<typeof schema.projectTargetFinishes.$inferSelect>(
        orm
          .select()
          .from(schema.projectTargetFinishes)
          .where(eq(schema.projectTargetFinishes.project_id, id)),
      ),
    activityProgress: (id: string) =>
      all<typeof schema.activityProgress.$inferSelect>(
        orm
          .select()
          .from(schema.activityProgress)
          .where(eq(schema.activityProgress.project_id, id)),
      ),
    activityConstraints: (id: string) =>
      all<typeof schema.activityConstraints.$inferSelect>(
        orm
          .select()
          .from(schema.activityConstraints)
          .where(eq(schema.activityConstraints.project_id, id))
          .orderBy(
            asc(schema.activityConstraints.activity_id),
            asc(schema.activityConstraints.kind),
          ),
      ),
    plannedApplications: (id: string) =>
      all<typeof schema.plannedApplications.$inferSelect>(
        orm
          .select()
          .from(schema.plannedApplications)
          .where(eq(schema.plannedApplications.project_id, id))
          .orderBy(desc(schema.plannedApplications.applied_revision)),
      ),
    forecastApplications: (id: string) =>
      all<typeof schema.forecastApplications.$inferSelect>(
        orm
          .select()
          .from(schema.forecastApplications)
          .where(eq(schema.forecastApplications.project_id, id))
          .orderBy(
            desc(schema.forecastApplications.applied_revision),
            asc(schema.forecastApplications.id),
          ),
      ),
    plannedReversals: (id: string) =>
      all<typeof schema.plannedReversals.$inferSelect>(
        orm
          .select()
          .from(schema.plannedReversals)
          .where(eq(schema.plannedReversals.project_id, id))
          .orderBy(
            desc(schema.plannedReversals.reversed_revision),
            asc(schema.plannedReversals.id),
          ),
      ),
    forecastReversals: (id: string) =>
      all<typeof schema.forecastReversals.$inferSelect>(
        orm
          .select()
          .from(schema.forecastReversals)
          .where(eq(schema.forecastReversals.project_id, id))
          .orderBy(
            desc(schema.forecastReversals.reversed_revision),
            asc(schema.forecastReversals.id),
          ),
      ),
    forecastRevisions: (id: string) =>
      all<typeof schema.forecastRevisions.$inferSelect>(
        orm
          .select()
          .from(schema.forecastRevisions)
          .where(eq(schema.forecastRevisions.project_id, id))
          .orderBy(desc(schema.forecastRevisions.created_at), asc(schema.forecastRevisions.id)),
      ),
    baselines: (id: string) =>
      all<typeof schema.scheduleBaselines.$inferSelect>(
        orm
          .select()
          .from(schema.scheduleBaselines)
          .where(eq(schema.scheduleBaselines.project_id, id))
          .orderBy(desc(schema.scheduleBaselines.created_at), asc(schema.scheduleBaselines.id)),
      ),
    activeBaseline: (id: string) =>
      one<typeof schema.activeBaselines.$inferSelect>(
        orm.select().from(schema.activeBaselines).where(eq(schema.activeBaselines.project_id, id)),
      ),
    calendars: (id: string) =>
      all<typeof schema.projectCalendars.$inferSelect>(
        orm
          .select()
          .from(schema.projectCalendars)
          .where(eq(schema.projectCalendars.project_id, id)),
      ),
    calendarExceptions: (id: string) =>
      all<typeof schema.calendarExceptions.$inferSelect>(
        orm
          .select()
          .from(schema.calendarExceptions)
          .where(eq(schema.calendarExceptions.project_id, id))
          .orderBy(asc(schema.calendarExceptions.day)),
      ),
    defaultCalendar: (id: string) =>
      one<typeof schema.projectCalendarDefaults.$inferSelect>(
        orm
          .select()
          .from(schema.projectCalendarDefaults)
          .where(eq(schema.projectCalendarDefaults.project_id, id)),
      ),
    activityCalendars: (id: string) =>
      all<typeof schema.activityCalendars.$inferSelect>(
        orm
          .select()
          .from(schema.activityCalendars)
          .where(eq(schema.activityCalendars.project_id, id)),
      ),
    wbs: (id: string) =>
      all<typeof schema.wbsNodes.$inferSelect>(
        orm.select().from(schema.wbsNodes).where(eq(schema.wbsNodes.project_id, id)),
      ),
    activityControls: (id: string) =>
      all<typeof schema.activityControls.$inferSelect>(
        orm
          .select()
          .from(schema.activityControls)
          .where(eq(schema.activityControls.project_id, id)),
      ),
    dependencies: (id: string) =>
      all<Dependency>(
        orm.select().from(schema.dependencies).where(eq(schema.dependencies.project_id, id)),
      ),
    checklists: (id: string) =>
      all<typeof schema.checklists.$inferSelect>(
        orm.select().from(schema.checklists).where(eq(schema.checklists.project_id, id)),
      ),
    bod: (id: string) =>
      all<typeof schema.bod.$inferSelect>(
        orm.select().from(schema.bod).where(eq(schema.bod.project_id, id)),
      ),
    decisions: (id: string) =>
      all<typeof schema.decisions.$inferSelect>(
        orm.select().from(schema.decisions).where(eq(schema.decisions.project_id, id)),
      ),
    deliverables: (id: string) =>
      all<typeof schema.deliverables.$inferSelect>(
        orm.select().from(schema.deliverables).where(eq(schema.deliverables.project_id, id)),
      ),
    insertActivity: (value: ActivityInsert) => run(orm.insert(schema.activities).values(value)),
    insertDependency: (value: DependencyInsert) =>
      run(orm.insert(schema.dependencies).values(value)),
    updateActivity: (
      p: string,
      id: string,
      value: Partial<Omit<ActivityInsert, 'id' | 'project_id'>>,
    ) =>
      run(
        orm
          .update(schema.activities)
          .set(value)
          .where(and(eq(schema.activities.id, id), eq(schema.activities.project_id, p))),
      ),
    updateDependency: (
      p: string,
      id: string,
      value: Partial<Omit<DependencyInsert, 'id' | 'project_id'>>,
    ) =>
      run(
        orm
          .update(schema.dependencies)
          .set(value)
          .where(and(eq(schema.dependencies.id, id), eq(schema.dependencies.project_id, p))),
      ),
    deleteActivity: (p: string, id: string) =>
      run(
        orm
          .delete(schema.activities)
          .where(and(eq(schema.activities.id, id), eq(schema.activities.project_id, p))),
      ),
    deleteDependency: (p: string, id: string) =>
      run(
        orm
          .delete(schema.dependencies)
          .where(and(eq(schema.dependencies.id, id), eq(schema.dependencies.project_id, p))),
      ),
  };
}
