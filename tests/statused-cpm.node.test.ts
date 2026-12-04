import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../app/server/store.ts';
import { prepareForecastApply } from '../app/core/forecast-apply.ts';
import { readForecastApplication, readForecastReversal } from '../app/core/forecast-reversal.ts';
import type { Snapshot } from '../app/core/model.ts';
import { analyzeStatusedCpm } from '../app/core/statused-cpm.ts';
import { toDay, type Activity, type Dependency } from '../app/core/model.ts';
import { MIN_DAY, MAX_DAY } from '../app/core/calendar.ts';
import {
  captureForecast,
  forecastPayload,
  FORECAST_POLICY,
  TARGET_FORECAST_POLICY,
} from '../app/core/forecast-revision.ts';
import type { ProgressRecord } from '../app/core/project-controls.ts';

function activity(id: string, duration = 2): Activity {
  return {
    id,
    project_id: 'p',
    name: id,
    group_name: '건축',
    start_day: 100,
    end_day: 100 + duration,
    milestone: 0,
    sort_order: 0,
    applicable: 1,
    printable: 1,
    status: '완료',
    note: '',
  };
}
function edge(kind: string, lag_days: number, successor_id = 'b'): Dependency {
  return {
    id: kind + successor_id,
    project_id: 'p',
    predecessor_id: 'a',
    successor_id,
    kind,
    lag_days,
  };
}
function running(
  activity_id: string,
  actual_start: number,
  remaining_duration: number,
): ProgressRecord {
  return {
    project_id: 'p',
    activity_id,
    actual_start,
    actual_finish: null,
    original_duration: 20,
    remaining_duration,
    activity_status: 'in_progress',
    progress: 10,
  };
}
function input(dependencies: Dependency[]): Parameters<typeof analyzeStatusedCpm>[0] {
  return {
    activities: [activity('a'), activity('b')],
    dependencies,
    dataDate: 110,
    activityProgress: [running('a', 100, 4)],
    calendars: [],
    calendarExceptions: [],
    defaultCalendarId: null,
    activityCalendars: [],
  };
}

test('statused relationships consume actual or forecast endpoints and signed successor-calendar lag', () => {
  for (const [kind, lag, start] of [
    ['FS', -2, 112],
    ['SS', 12, 112],
    ['FF', 1, 113],
    ['SF', 13, 111],
  ] as const) {
    const snapshot = input([edge(kind, lag)]);
    const before = structuredClone(snapshot);
    const result = analyzeStatusedCpm(snapshot);
    assert.ok(result.calculationPossible, !result.calculationPossible ? result.reason : '');
    const a = result.rows.find((row) => row.id === 'a')!;
    const b = result.rows.find((row) => row.id === 'b')!;
    assert.equal(a.actualStart, 100);
    assert.equal(a.remainingStart, 110);
    assert.equal(a.calculatedFinish, 114);
    assert.equal(b.remainingStart, start);
    assert.equal(b.remainingFinish, start + 2);
    assert.equal(b.durationSource, 'unreported-plan');
    assert.equal(result.applyAllowed, false);
    assert.deepEqual(snapshot, before);
  }
});

test('retained logic delays residual work without moving actual start or completed activities', () => {
  const snapshot = input([edge('FS', 1), edge('FS', 0, 'c')]);
  snapshot.activities.push(activity('c'));
  snapshot.activityProgress.push(running('b', 105, 2), {
    project_id: 'p',
    activity_id: 'c',
    actual_start: 104,
    actual_finish: 106,
    original_duration: 2,
    remaining_duration: 0,
    activity_status: 'complete',
    progress: 100,
  });
  const result = analyzeStatusedCpm(snapshot);
  assert.ok(result.calculationPossible, !result.calculationPossible ? result.reason : '');
  const a = result.rows.find((row) => row.id === 'a')!;
  const b = result.rows.find((row) => row.id === 'b')!;
  const c = result.rows.find((row) => row.id === 'c')!;
  assert.equal(b.calculatedStart, 105);
  assert.equal(b.remainingStart, 115);
  assert.equal(b.calculatedFinish, 117);
  assert.equal(c.calculatedStart, 104);
  assert.equal(c.calculatedFinish, 106);
  assert.equal(c.remainingStart, null);
  assert.equal(c.totalFloat, null);
  assert.equal(a.totalFloat, 0);
  assert.equal(b.freeFloat, 0);
  assert.deepEqual(
    result.violations.map((v) => v.source),
    ['forecast', 'forecast'],
  );
  assert.equal(result.finish, 117);
});

test('statused CPM rejects missing data date and cycles and uses successor calendars', () => {
  const missing = input([]);
  missing.dataDate = null;
  assert.equal(analyzeStatusedCpm(missing).calculationPossible, false);
  const cyclic = input([edge('FS', 0)]);
  cyclic.dependencies.push({
    ...edge('FS', 0),
    id: 'back',
    predecessor_id: 'b',
    successor_id: 'a',
  });
  assert.equal(analyzeStatusedCpm(cyclic).calculationPossible, false);
  const mixed = input([edge('FS', 1)]);
  mixed.activities[1] = { ...activity('b'), start_day: 102, end_day: 104 };
  mixed.calendars.push({ id: 'week', project_id: 'p', name: 'Weekdays', week_mask: 31 });
  mixed.activityCalendars.push({ project_id: 'p', activity_id: 'b', calendar_id: 'week' });
  const result = analyzeStatusedCpm(mixed);
  assert.ok(result.calculationPossible, !result.calculationPossible ? result.reason : '');
  const b = result.rows.find((row) => row.id === 'b')!;
  assert.equal(b.remainingStart, 117);
  assert.equal(b.remainingFinish, 119);
});

test('constraints preserve actual endpoints and propagate a residual deadline deficit', () => {
  const snapshot = input([edge('FS', 0)]);
  snapshot.activityConstraints = [
    { project_id: 'p', activity_id: 'a', kind: 'MS', day: 101 },
    { project_id: 'p', activity_id: 'a', kind: 'FNET', day: 116 },
    { project_id: 'p', activity_id: 'b', kind: 'FNLT', day: 117 },
  ];
  const before = structuredClone(snapshot);
  const result = analyzeStatusedCpm(snapshot);
  assert.ok(result.calculationPossible, !result.calculationPossible ? result.reason : '');
  const a = result.rows.find((row) => row.id === 'a')!;
  const b = result.rows.find((row) => row.id === 'b')!;
  assert.equal(a.actualStart, 100);
  assert.equal(a.calculatedStart, 100);
  assert.equal(a.remainingStart, 112);
  assert.equal(a.remainingFinish, 116);
  assert.equal(b.remainingFinish, 118);
  assert.equal(a.negativeFloat, -1);
  assert.equal(b.negativeFloat, -1);
  assert.equal(result.constraintFeasible, false);
  assert.equal(result.applyAllowed, false);
  assert.deepEqual(
    result.constraintViolations?.map((item) => [item.kind, item.reason]),
    [
      ['MS', 'actual'],
      ['FNLT', 'boundary'],
    ],
  );
  assert.deepEqual(snapshot, before);
});

test('retained logic ALAP places only movable work and rechecks relations', () => {
  const snapshot = input([edge('FS', 0)]);
  snapshot.activities.push(activity('c', 15));
  snapshot.activityConstraints = [
    { project_id: 'p', activity_id: 'a', kind: 'ALAP', day: null },
    { project_id: 'p', activity_id: 'b', kind: 'SNET', day: 120 },
  ];
  const result = analyzeStatusedCpm(snapshot);
  assert.ok(result.calculationPossible, !result.calculationPossible ? result.reason : '');
  const a = result.rows.find((row) => row.id === 'a')!;
  const b = result.rows.find((row) => row.id === 'b')!;
  assert.equal(a.actualStart, 100);
  assert.equal(a.remainingStart, 116);
  assert.equal(a.remainingFinish, 120);
  assert.equal(b.remainingStart, 120);
  assert.equal(result.constraintFeasible, true);
  assert.deepEqual(result.violations, []);
});

function mixedInput() {
  const d = toDay('2026-12-04'); // Friday
  const snapshot = input([]);
  snapshot.dataDate = d;
  snapshot.activities = [
    { ...activity('a'), start_day: d - 7, end_day: d - 4 },
    { ...activity('b'), start_day: d - 7, end_day: d - 2 },
    { ...activity('c'), start_day: d - 4, end_day: d - 2 },
    { ...activity('d'), start_day: d - 3, end_day: d - 1 },
    { ...activity('m'), start_day: d + 8, end_day: d + 8, milestone: 1 },
    { ...activity('excluded'), applicable: 0 },
  ];
  snapshot.activityProgress = [
    {
      ...running('a', d - 7, 0),
      actual_finish: d - 4,
      activity_status: 'complete',
      progress: 100,
    },
    running('b', d - 6, 3),
    running('c', d - 2, 2),
  ];
  snapshot.calendars = [
    { id: 'week', project_id: 'p', name: 'Weekdays', week_mask: 31 },
    { id: 'all', project_id: 'p', name: 'All', week_mask: 127 },
  ];
  snapshot.defaultCalendarId = 'all';
  snapshot.activityCalendars = ['b', 'd'].map((activity_id) => ({
    project_id: 'p',
    activity_id,
    calendar_id: 'week',
  }));
  snapshot.calendarExceptions = [{ project_id: 'p', calendar_id: 'week', day: d + 3, working: 0 }];
  snapshot.dependencies = [
    { ...edge('FS', 2, 'b'), id: 'ab' },
    { ...edge('FS', -1, 'c'), id: 'bc', predecessor_id: 'b' },
    { ...edge('SS', 1, 'd'), id: 'cd-ss', predecessor_id: 'c' },
    { ...edge('FF', 1, 'd'), id: 'cd-ff', predecessor_id: 'c' },
    { ...edge('SF', -1, 'd'), id: 'bd-sf', predecessor_id: 'b' },
    { ...edge('FS', 0, 'm'), id: 'dm', predecessor_id: 'd' },
    { ...edge('FS', 0, 'm'), id: 'em', predecessor_id: 'excluded' },
  ];
  snapshot.activityConstraints = [
    { project_id: 'p', activity_id: 'm', kind: 'MS', day: d + 8 },
    { project_id: 'p', activity_id: 'm', kind: 'MF', day: d + 8 },
  ];
  return { d, snapshot };
}

test('mixed actual, retained logic, holidays, relationships and target policies remain independent', () => {
  const { d, snapshot } = mixedInput();
  const before = structuredClone(snapshot);
  const legacy = captureForecast(snapshot);
  assert.equal(legacy.policy, FORECAST_POLICY);
  assert.ok(legacy.result.calculationPossible);
  const natural = legacy.result;
  assert.equal(natural.finish, d + 8);
  assert.equal(natural.constraintFeasible, true);
  assert.deepEqual(natural.excludedEdges, ['em']);
  assert.deepEqual(
    natural.violations.map((v) => [v.relationshipId, v.source]),
    [
      ['ab', 'actual'],
      ['bc', 'forecast'],
    ],
  );
  assert.deepEqual(
    natural.rows.map((row) => [
      row.id,
      row.calculatedStart,
      row.calculatedFinish,
      row.remainingStart,
    ]),
    [
      ['a', d - 7, d - 4, null],
      ['b', d - 6, d + 6, d],
      ['c', d - 2, d + 7, d + 5],
      ['d', d + 6, d + 8, d + 6],
      ['m', d + 8, d + 8, d + 8],
    ],
  );
  const reopen = (payload: ReturnType<typeof captureForecast>) =>
    forecastPayload({
      id: 'revision',
      project_id: 'p',
      name: 'Frozen',
      source_revision: 3,
      created_at: '2026-12-04T00:00:00.000Z',
      payload_json: JSON.stringify(payload),
    });
  assert.deepEqual(reopen(legacy), legacy);
  for (const target of [d + 1, d + 8, d + 12]) {
    const current = captureForecast({ ...snapshot, targetFinishDay: target });
    assert.equal(current.policy, TARGET_FORECAST_POLICY);
    assert.ok(current.result.calculationPossible);
    assert.equal(current.result.finish, natural.finish);
    assert.equal(current.result.targetOverrunDays, Math.max(0, d + 8 - target));
    assert.deepEqual(
      current.result.rows.map((row) => [row.calculatedStart, row.calculatedFinish, row.totalFloat]),
      natural.rows.map((row) => [row.calculatedStart, row.calculatedFinish, row.totalFloat]),
    );
    if (target === d + 1) {
      const working = current.result.rows.find((row) => row.id === 'd')!;
      assert.equal(current.result.targetOverrunDays, 7);
      assert.equal(working.targetNegativeFloat, -4);
    }
    assert.deepEqual(reopen(current), current);
  }
  const conflicting = analyzeStatusedCpm({
    ...snapshot,
    activityConstraints: [
      ...(snapshot.activityConstraints ?? []),
      { project_id: 'p', activity_id: 'a', kind: 'MF', day: d - 3 },
      { project_id: 'p', activity_id: 'd', kind: 'FNLT', day: d + 7 },
    ],
  });
  assert.ok(conflicting.calculationPossible);
  assert.equal(conflicting.constraintFeasible, false);
  assert.equal(conflicting.rows.find((row) => row.id === 'a')?.calculatedFinish, d - 4);
  assert.deepEqual(
    conflicting.constraintViolations?.map((v) => [v.activityId, v.kind, v.reason]),
    [
      ['a', 'MF', 'actual'],
      ['d', 'FNLT', 'boundary'],
    ],
  );
  assert.deepEqual(snapshot, before);
});

test('statused CPM accepts representable Gregorian boundaries and rejects overflow', () => {
  for (const start of [MIN_DAY, MAX_DAY - 2]) {
    const snapshot = input([]);
    snapshot.activities = [{ ...activity('a'), start_day: start, end_day: start + 2 }];
    snapshot.activityProgress = [];
    snapshot.dataDate = start;
    snapshot.targetFinishDay = start + 2;
    const result = analyzeStatusedCpm(snapshot);
    assert.ok(result.calculationPossible);
    assert.equal(result.finish, start + 2);
    assert.equal(result.rows[0]?.totalFloat, 0);
    assert.equal(result.rows[0]?.targetTotalFloat, 0);
    if (start > MIN_DAY) {
      snapshot.dataDate = MAX_DAY;
      assert.equal(analyzeStatusedCpm(snapshot).calculationPossible, false);
    }
  }
});

test('mixed statused network persists both policies and protects actuals and baseline on disk', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ordo-mixed-'));
  const path = join(dir, 'project.sqlite');
  let store = openStore(path);
  try {
    const { d, snapshot } = mixedInput();
    let p = store.command({ op: 'create', name: 'Mixed network' }) as Snapshot;
    const command = (op: string, fields: object = {}) =>
      store.command({
        op,
        project: p.project.id,
        revision: p.project.revision,
        ...fields,
      }) as Snapshot;
    p = command('save', { table: 'activities', patches: snapshot.activities });
    p = command('save', { table: 'dependencies', patches: snapshot.dependencies });
    p = command('calendar_save', {
      patch: {
        name: 'Weekdays',
        week_mask: 31,
        exceptions: [{ day: d + 3, working: false }],
      },
    });
    const week = p.calendars.find((c) => c.name === 'Weekdays')!;
    p = command('calendar_save', { patch: { name: 'All', week_mask: 127, exceptions: [] } });
    p = command('calendar_default', { calendar_id: p.calendars.find((c) => c.name === 'All')!.id });
    for (const activity_id of ['b', 'd']) {
      p = command('activity_calendar', { patch: { activity_id, calendar_id: week.id } });
    }
    p = command('data_date', { data_date: d });
    for (const patch of snapshot.activityProgress) {
      p = command('progress_save', { patch });
    }
    p = command('constraints_save', {
      patch: { activity_id: 'm', constraints: snapshot.activityConstraints },
    });
    p = command('baseline_create', { name: 'Original plan' });
    p = command('forecast_save', { name: 'Legacy' });
    const legacy = p.forecastRevisions![0]!;
    const old = forecastPayload(legacy);
    assert.equal(old.policy, FORECAST_POLICY);
    assert.ok(old.result.calculationPossible);
    assert.equal(old.result.finish, d + 8);
    assert.equal(old.result.violations.length, 2);
    p = command('target_finish', { target_finish_day: d + 1 });
    p = command('forecast_save', { name: 'Target' });
    const target = p.forecastRevisions!.find((f) => f.name === 'Target')!;
    const frozen = forecastPayload(target);
    assert.equal(frozen.policy, TARGET_FORECAST_POLICY);
    assert.ok(frozen.result.calculationPossible);
    assert.equal(frozen.result.targetOverrunDays, 7);
    assert.equal(frozen.result.rows.find((row) => row.id === 'd')?.targetNegativeFloat, -4);
    assert.equal(prepareForecastApply(legacy, p).allowed, false);
    assert.equal(prepareForecastApply(target, p).allowed, false);
    const before = p;
    assert.throws(() => command('forecast_apply', { forecast_id: target.id, confirmed: true }));
    assert.deepEqual(store.snapshot(p.project.id), before);
    p = command('target_finish', { target_finish_day: d + 12 });
    store.db.close();
    store = openStore(path);
    p = store.snapshot(p.project.id);
    assert.deepEqual(p.activities, before.activities);
    assert.deepEqual(p.activityProgress, before.activityProgress);
    assert.deepEqual(p.baselines, before.baselines);
    assert.deepEqual(p.forecastRevisions, before.forecastRevisions);
    assert.deepEqual(forecastPayload(p.forecastRevisions!.find((f) => f.id === legacy.id)!), old);
    assert.deepEqual(
      forecastPayload(p.forecastRevisions!.find((f) => f.id === target.id)!),
      frozen,
    );
    assert.equal(prepareForecastApply(target, p).allowed, false);
  } finally {
    store.db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('feasible mixed v2 forecast applies and reverses only unstarted plan on a reopened DB', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ordo-feasible-mixed-'));
  const path = join(dir, 'project.sqlite');
  let store = openStore(path);
  try {
    const { d, snapshot } = mixedInput();
    snapshot.activities = [
      { ...activity('a'), start_day: d - 10, end_day: d - 7 },
      { ...activity('b'), start_day: d - 4, end_day: d + 6 },
      { ...activity('c'), start_day: d + 12, end_day: d + 15 },
      { ...activity('d'), start_day: d + 17, end_day: d + 19 },
      { ...activity('m'), start_day: d + 20, end_day: d + 20, milestone: 1 },
      { ...activity('excluded'), applicable: 0 },
    ];
    snapshot.activityProgress = [
      {
        ...running('a', d - 10, 0),
        actual_finish: d - 7,
        activity_status: 'complete',
        progress: 100,
      },
      running('b', d - 4, 3),
    ];
    snapshot.dependencies = snapshot.dependencies.map((edge) =>
      edge.id === 'ab' ? { ...edge, lag_days: 1 } : edge,
    );
    snapshot.activityConstraints = [
      { project_id: 'p', activity_id: 'm', kind: 'MS', day: d + 20 },
      { project_id: 'p', activity_id: 'm', kind: 'MF', day: d + 20 },
    ];
    let p = store.command({ op: 'create', name: 'Feasible mixed network' }) as Snapshot;
    const command = (op: string, fields: object = {}) =>
      store.command({
        op,
        project: p.project.id,
        revision: p.project.revision,
        ...fields,
      }) as Snapshot;
    p = command('save', { table: 'activities', patches: snapshot.activities });
    p = command('save', { table: 'dependencies', patches: snapshot.dependencies });
    p = command('calendar_save', {
      patch: {
        name: 'Weekdays',
        week_mask: 31,
        exceptions: [{ day: d + 3, working: false }],
      },
    });
    const week = p.calendars.find((c) => c.name === 'Weekdays')!;
    p = command('calendar_save', { patch: { name: 'All', week_mask: 127, exceptions: [] } });
    p = command('calendar_default', { calendar_id: p.calendars.find((c) => c.name === 'All')!.id });
    for (const activity_id of ['b', 'd']) {
      p = command('activity_calendar', { patch: { activity_id, calendar_id: week.id } });
    }
    p = command('data_date', { data_date: d });
    for (const patch of snapshot.activityProgress) {
      p = command('progress_save', { patch });
    }
    p = command('constraints_save', {
      patch: { activity_id: 'm', constraints: snapshot.activityConstraints },
    });
    p = command('baseline_create', { name: 'Original plan' });
    p = command('forecast_save', { name: 'Legacy' });
    const legacy = p.forecastRevisions![0]!;
    p = command('target_finish', { target_finish_day: d + 30 });
    p = command('forecast_save', { name: 'Feasible v2' });
    const record = p.forecastRevisions!.find((f) => f.name === 'Feasible v2')!;
    const frozen = forecastPayload(record);
    assert.equal(frozen.policy, TARGET_FORECAST_POLICY);
    assert.ok(frozen.result.calculationPossible);
    assert.deepEqual(frozen.result.violations, []);
    assert.equal(frozen.result.constraintFeasible, true);
    assert.equal(frozen.result.targetOverrunDays, 0);
    assert.equal(frozen.result.finish, d + 20);
    assert.equal(prepareForecastApply(legacy, p).allowed, false);
    p = command('save', { table: 'activities', patches: [{ id: 'c', name: 'At application' }] });
    const plan = prepareForecastApply(record, p);
    assert.ok(plan.allowed, !plan.allowed ? plan.reason : '');
    assert.deepEqual(
      plan.patches.map((patch) => [patch.id, patch.start_day, patch.end_day]).sort(),
      [
        ['c', d + 5, d + 8],
        ['d', d + 7, d + 11],
      ],
    );
    assert.deepEqual(plan.excluded.map((item) => [item.id, item.reason]).sort(), [
      ['a', 'complete'],
      ['b', 'in-progress'],
      ['excluded', 'not-applicable'],
    ]);
    const original = p;
    const apply = { forecast_id: record.id, confirmed: true };
    store.db.exec(
      "CREATE TRIGGER fail_mixed_application BEFORE INSERT ON forecast_applications BEGIN SELECT RAISE(ABORT,'mixed rollback'); END",
    );
    assert.throws(() => command('forecast_apply', apply), /mixed rollback/);
    assert.deepEqual(store.snapshot(p.project.id), original);
    store.db.exec('DROP TRIGGER fail_mixed_application');
    p = command('forecast_apply', apply);
    const applied = p;
    assert.equal(applied.project.revision, original.project.revision + 1);
    assert.deepEqual(applied.activityProgress, original.activityProgress);
    assert.deepEqual(applied.baselines, original.baselines);
    assert.deepEqual(applied.forecastRevisions, original.forecastRevisions);
    for (const a of applied.activities) {
      const old = original.activities.find((item) => item.id === a.id)!;
      const patch: { id: string; start_day: number; end_day: number } | undefined =
        plan.patches.find((item) => item.id === a.id);
      assert.deepEqual({ ...a }, { ...old, ...patch });
    }
    const application = applied.forecastApplications![0]!;
    assert.equal(readForecastApplication(application, record, p.project.id).ok, true);
    store.db.close();
    store = openStore(path);
    p = store.snapshot(p.project.id);
    assert.deepEqual(p, applied);
    store.db.exec(
      "CREATE TRIGGER fail_mixed_reversal BEFORE INSERT ON forecast_reversals BEGIN SELECT RAISE(ABORT,'mixed reverse rollback'); END",
    );
    const reverse = { application_id: application.id, confirmed: true };
    assert.throws(() => command('forecast_reverse', reverse), /mixed reverse rollback/);
    assert.deepEqual(store.snapshot(p.project.id), applied);
    store.db.exec('DROP TRIGGER fail_mixed_reversal');
    p = command('forecast_reverse', reverse);
    assert.deepEqual(p.activities, original.activities);
    assert.deepEqual(p.activityProgress, original.activityProgress);
    assert.deepEqual(p.baselines, original.baselines);
    assert.deepEqual(p.forecastRevisions, original.forecastRevisions);
    const reversal = p.forecastReversals![0]!;
    const restored = p;
    p = command('save', { table: 'activities', patches: [{ id: 'c', name: 'Renamed later' }] });
    assert.deepEqual(p.forecastApplications, applied.forecastApplications);
    assert.deepEqual(p.forecastReversals, restored.forecastReversals);
    const audit = readForecastApplication(application, record, p.project.id);
    assert.ok(audit.ok);
    assert.equal(audit.frozen.inputs.activities.find((activity) => activity.id === 'c')?.name, 'c');
    assert.equal(audit.nameSource, 'application');
    assert.equal(audit.names.find((item) => item.id === 'c')?.name, 'At application');
    const reversed = readForecastReversal(reversal, application, record, p.project.id);
    assert.ok(reversed.ok);
    assert.deepEqual(reversed.names, audit.names);
    assert.equal(reversed.nameSource, 'application');
    const { changes, excluded } = audit.payload;
    const legacyApplication = {
      ...application,
      payload_json: JSON.stringify({ changes, excluded }),
    };
    const legacyAudit = readForecastApplication(legacyApplication, record, p.project.id);
    assert.ok(legacyAudit.ok);
    assert.equal(legacyAudit.nameSource, 'forecast');
    assert.equal(legacyAudit.names.find((item) => item.id === 'c')?.name, 'c');
    for (const activity_names of [
      audit.names.slice(1),
      [...audit.names.slice(1), audit.names[1]!],
      audit.names.map((item) => ({ ...item, id: 'foreign' })),
      audit.names.map((item) => ({ ...item, name: '' })),
    ]) {
      const malformed: typeof application = {
        ...application,
        payload_json: JSON.stringify({ ...audit.payload, activity_names }),
      };
      assert.equal(readForecastApplication(malformed, record, p.project.id).ok, false);
      assert.equal(readForecastReversal(reversal, malformed, record, p.project.id).ok, false);
    }
    store.db.close();
    store = openStore(path);
    assert.deepEqual(store.snapshot(p.project.id), p);
  } finally {
    store.db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
