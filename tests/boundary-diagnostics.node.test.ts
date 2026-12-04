import test from 'node:test';
import assert from 'node:assert/strict';
import { boundaryDiagnostics } from '../app/core/boundary-diagnostics.ts';
import { analyzeProjectCpm } from '../app/core/project-cpm.ts';
import { analyzeStatusedCpm } from '../app/core/statused-cpm.ts';
import type { Activity, Snapshot } from '../app/core/model.ts';

const activity = (id: string, start_day: number, end_day: number): Activity => ({
  id,
  project_id: 'p',
  group_name: '',
  name: id,
  start_day,
  end_day,
  milestone: Number(start_day === end_day),
  applicable: 1,
  printable: 1,
  sort_order: 0,
  status: '',
  note: '',
});

test('relationship witnesses expose all endpoint types and successor-calendar lag', () => {
  const snapshot = {
    activities: [
      activity('a', 4, 8),
      activity('b', 4, 11),
      { ...activity('x', 4, 4), applicable: 0 },
    ],
    dependencies: [
      ...['FS', 'SS', 'FF', 'SF'].map((kind) => ({
        id: kind,
        project_id: 'p',
        predecessor_id: 'a',
        successor_id: 'b',
        kind,
        lag_days: -1,
      })),
      {
        id: 'excluded',
        project_id: 'p',
        predecessor_id: 'b',
        successor_id: 'x',
        kind: 'FS',
        lag_days: 0,
      },
    ],
    calendars: [{ id: 'c', project_id: 'p', name: 'Weekdays', week_mask: 31 }],
    calendarExceptions: [{ project_id: 'p', calendar_id: 'c', day: 7, working: 0 }],
    defaultCalendarId: null,
    activityCalendars: [{ project_id: 'p', activity_id: 'b', calendar_id: 'c' }],
    activityConstraints: [{ project_id: 'p', activity_id: 'x', kind: 'MS', day: 5 }],
  } satisfies Parameters<typeof analyzeProjectCpm>[0];
  const result = analyzeProjectCpm(snapshot);
  const witnesses = boundaryDiagnostics(snapshot, result);
  const byId = new Map(witnesses.relationships.map((edge) => [edge.id, edge]));
  assert.equal(byId.get('FS')?.stored?.source.day, 8);
  assert.equal(byId.get('FS')?.stored?.required, 6);
  assert.equal(byId.get('FS')?.stored?.deficit, 2);
  assert.equal(byId.get('SS')?.stored?.source.day, 4);
  assert.equal(byId.get('FF')?.stored?.target.day, 11);
  assert.equal(byId.get('SF')?.stored?.target.day, 11);
  assert.ok(witnesses.relationships.slice(0, 4).every((edge) => edge.calculated?.deficit === 0));
  assert.equal(byId.get('excluded')?.calculated, null);
  assert.equal(witnesses.constraints[0]?.state, 'excluded');
});

test('statused witness separates historical violation from retained restart', () => {
  const snapshot = {
    activities: [activity('a', 4, 8), activity('b', 4, 10)],
    dependencies: [
      {
        id: 'ab',
        project_id: 'p',
        predecessor_id: 'a',
        successor_id: 'b',
        kind: 'FS',
        lag_days: 0,
      },
    ],
    calendars: [],
    calendarExceptions: [],
    defaultCalendarId: null,
    activityCalendars: [],
    dataDate: 6,
    activityProgress: [
      {
        project_id: 'p',
        activity_id: 'b',
        actual_start: 4,
        actual_finish: null,
        original_duration: 6,
        remaining_duration: 3,
        progress: 25,
        activity_status: 'in_progress',
      },
    ],
    activityConstraints: [{ project_id: 'p', activity_id: 'b', kind: 'SNET', day: 5 }],
  } satisfies Pick<
    Snapshot,
    | 'activities'
    | 'dependencies'
    | 'calendars'
    | 'calendarExceptions'
    | 'defaultCalendarId'
    | 'activityCalendars'
    | 'dataDate'
    | 'activityProgress'
    | 'activityConstraints'
  >;
  const result = analyzeStatusedCpm(snapshot);
  assert.ok(result.calculationPossible);
  const witnesses = boundaryDiagnostics(snapshot, result);
  const relation = witnesses.relationships[0]!.calculated!;
  assert.equal(relation.source.authority, 'forecast');
  assert.equal(relation.target.authority, 'actual');
  assert.equal(relation.target.day, 4);
  assert.equal(relation.required, 10);
  assert.equal(relation.deficit, 6);
  assert.equal(relation.retainedRestart, 10);
  assert.equal(relation.retainedDeficit, 0);
  assert.equal(witnesses.constraints[0]?.state, 'historical');
  assert.equal(witnesses.constraints[0]?.violation?.reason, 'actual');
});
