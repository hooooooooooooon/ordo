import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../app/server/store.ts';
import { toDay, type Snapshot } from '../app/core/model.ts';
import {
  previewChecklistProfile,
  previewScheduleTemplate,
  reviewScheduleTemplate,
} from '../app/core/schedule-template.ts';
import { compileCalendar, WEEKDAYS } from '../app/core/calendar.ts';
import { analyzeProjectCpm } from '../app/core/project-cpm.ts';

test('DC template derives a parallel CPM network and atomically imports checklist links', () => {
  const store = openStore(':memory:');
  try {
    let p = store.command({ op: 'create', name: 'DC template' }) as Snapshot;
    const other = store.command({ op: 'create', name: 'Independent' }) as Snapshot;
    const input = {
      profile: 'DC-NEW',
      version: 1,
      anchor: toDay('2026-12-07'),
      includeReview: true,
    } as const;
    const preview = previewScheduleTemplate(p, input);
    const withoutReview = previewScheduleTemplate(p, { ...input, includeReview: false });
    assert.equal(withoutReview.activities.length, preview.activities.length - 1);
    assert.ok(preview.cpm.finish! > withoutReview.cpm.finish!);
    assert.ok(preview.cpm.rows.some((r) => r.critical));
    assert.ok(preview.cpm.rows.some((r) => !r.critical));
    assert.equal(p.checklists.length, 66);
    assert.equal(preview.cpm.violations.length, 0);
    assert.deepEqual(store.snapshot(p.project.id), p);
    const op = {
      op: 'schedule_template_apply',
      project: p.project.id,
      revision: p.project.revision,
      ...input,
    };
    assert.throws(() => store.command(op));
    assert.throws(() => store.command({ ...op, confirmed: true, revision: -1 }));
    assert.throws(() => store.command({ ...op, confirmed: true, version: 99 }));
    assert.deepEqual(store.snapshot(p.project.id), p);
    p = store.command({ ...op, confirmed: true }) as Snapshot;
    assert.equal(p.project.revision, 1);
    assert.equal(p.wbs.length, preview.wbs.length);
    assert.equal(p.activities.length, preview.activities.length);
    assert.equal(p.dependencies.length, preview.dependencies.length);
    assert.equal(p.links.length, preview.checklistCount);
    assert.equal(p.checklists.length, 66 + preview.checklistCount);
    assert.ok(p.activityControls.every((c) => c.wbs_id));
    assert.equal(p.baselines.length, 0);
    assert.equal(p.activityProgress.length, 0);
    assert.equal(analyzeProjectCpm(p).violations.length, 0);
    assert.equal(analyzeProjectCpm(p).finish, preview.cpm.finish);
    assert.ok(p.history.some((h) => h.entity === 'schedule_template'));
    assert.throws(() => store.command({ ...op, revision: p.project.revision, confirmed: true }));
    assert.deepEqual(store.snapshot(p.project.id), p);
    assert.deepEqual(store.snapshot(other.project.id), other);
  } finally {
    store.db.close();
  }
});

test('detailed v2 chooses modules, working calendar, overrides and preserves existing checklist values', () => {
  const store = openStore(':memory:');
  try {
    let p = store.command({ op: 'create', name: 'Detailed DC' }) as Snapshot;
    function command(fields: object) {
      p = store.command({
        project: p.project.id,
        revision: p.project.revision,
        ...fields,
      }) as Snapshot;
    }
    command({ op: 'library_import', template_key: 'DCN2-M22-01', version: 1 });
    const existing = p.checklists.find((c) => c.template_key === 'DCN2-M22-01')!;
    command({
      op: 'save',
      table: 'checklists',
      patches: [{ id: existing.id, value: 'user value', owner: 'PM', status: '완료' }],
    });
    const input = {
      profile: 'DC-NEW',
      version: 2,
      anchor: toDay('2026-12-05'),
      includeReview: true,
      cooling: 'liquid',
      includeCertification: true,
      createDefaultWeekdays: true,
      durationOverrides: { K10: 11 },
    } as const;
    const preview = previewScheduleTemplate(p, input);
    const air = previewScheduleTemplate(p, {
      ...input,
      cooling: 'air',
      includeCertification: false,
      includeReview: false,
      durationOverrides: {},
    });
    assert.equal(preview.cpm.start, toDay('2026-12-07'));
    assert.ok(preview.tasks.some((t) => t.code === 'M22'));
    assert.ok(preview.tasks.some((t) => t.code === 'M33'));
    assert.ok(preview.tasks.some((t) => t.code === 'Z41'));
    assert.ok(!preview.tasks.some((t) => t.code === 'M21'));
    assert.ok(air.tasks.some((t) => t.code === 'M21'));
    assert.ok(!air.tasks.some((t) => ['M22', 'M33', 'Z41', 'R10'].includes(t.code)));
    assert.ok(preview.dependencies.some((d) => d.kind === 'SS'));
    assert.ok(preview.dependencies.some((d) => d.kind === 'FF'));
    assert.ok(preview.cpm.rows.some((row) => row.critical));
    assert.ok(preview.cpm.rows.some((row) => !row.critical));
    assert.equal(preview.cpm.violations.length, 0);
    assert.throws(() => previewScheduleTemplate(p, { ...input, durationOverrides: { M21: 4 } }));
    assert.throws(() => previewScheduleTemplate(p, { ...input, durationOverrides: { K00: 4 } }));
    const before = p;
    store.db.exec(
      "CREATE TRIGGER fail_template_test BEFORE INSERT ON dependencies BEGIN SELECT RAISE(ABORT,'test rollback'); END",
    );
    assert.throws(() => command({ op: 'schedule_template_apply', ...input, confirmed: true }));
    assert.deepEqual(store.snapshot(p.project.id), before);
    store.db.exec('DROP TRIGGER fail_template_test');
    command({ op: 'schedule_template_apply', ...input, confirmed: true });
    assert.equal(p.project.revision, before.project.revision + 1);
    assert.equal(p.calendars.length, 1);
    assert.equal(p.defaultCalendarId, p.calendars[0]!.id);
    assert.equal(p.calendars[0]!.week_mask, 31);
    assert.equal(p.activities.length, preview.activities.length);
    assert.equal(p.links.length, preview.checklistCount);
    assert.equal(p.checklists.length, 66 + preview.checklistCount);
    assert.equal(p.checklists.find((c) => c.id === existing.id)?.value, 'user value');
    assert.equal(p.checklists.find((c) => c.id === existing.id)?.status, '완료');
    assert.ok(p.activities.every((a) => a.status === '미착수'));
    assert.equal(p.activityProgress.length, 0);
    const k10 = p.activities.find(
      (a) => p.activityControls.find((c) => c.activity_id === a.id)?.activity_code === 'K10',
    )!;
    assert.equal(compileCalendar(WEEKDAYS).count(k10.start_day, k10.end_day), 11);
    const cpm = analyzeProjectCpm(p);
    assert.equal(cpm.finish, preview.cpm.finish);
    assert.equal(cpm.violations.length, 0);
  } finally {
    store.db.close();
  }
});

test('checklist profile applies missing definitions only to existing and blank projects', () => {
  const store = openStore(':memory:');
  try {
    let p = store.command({ op: 'create', name: 'Existing DC', demo: true }) as Snapshot;
    const original = p;
    const air = {
      profile: 'DC-NEW',
      version: 2,
      cooling: 'air',
      includeReview: false,
      includeCertification: false,
    } as const;
    const liquid = {
      ...air,
      cooling: 'liquid',
      includeReview: true,
      includeCertification: true,
    } as const;
    const apply = (snapshot: Snapshot, input: typeof air | typeof liquid) =>
      store.command({
        op: 'library_profile_apply',
        project: snapshot.project.id,
        revision: snapshot.project.revision,
        confirmed: true,
        ...input,
      }) as Snapshot;
    const plan = previewChecklistProfile(p, air);
    assert.equal(plan.missing.length, 229);
    assert.throws(() =>
      store.command({
        op: 'library_profile_apply',
        project: p.project.id,
        revision: p.project.revision,
        confirmed: true,
        ...air,
        cooling: 'invalid',
      }),
    );
    p = apply(p, air);
    assert.equal(p.checklists.length, original.checklists.length + 229);
    assert.deepEqual(p.activities, original.activities);
    assert.deepEqual(p.dependencies, original.dependencies);
    assert.deepEqual(p.wbs, original.wbs);
    assert.deepEqual(p.links, original.links);
    assert.throws(() => apply(p, air));
    assert.deepEqual(store.snapshot(p.project.id), p);
    const before = p;
    const next = previewChecklistProfile(p, liquid);
    p = apply(p, liquid);
    assert.equal(p.checklists.length, before.checklists.length + next.missing.length);
    for (const item of before.checklists)
      assert.deepEqual(
        p.checklists.find((c) => c.id === item.id),
        item,
      );
    assert.deepEqual(p.activities, original.activities);
    assert.deepEqual(p.links, original.links);
    let blank = store.command({ op: 'create', name: 'Blank DC' }) as Snapshot;
    blank = apply(blank, liquid);
    const generated = store.command({
      op: 'schedule_template_apply',
      project: blank.project.id,
      revision: blank.project.revision,
      confirmed: true,
      ...liquid,
      anchor: toDay('2026-12-07'),
      createDefaultWeekdays: true,
      durationOverrides: {},
    }) as Snapshot;
    assert.deepEqual(generated.checklists, blank.checklists);
    assert.equal(generated.links.length, 245);
    assert.equal(generated.activities.length, 73);
    assert.equal(generated.checklists.length, 311);
  } finally {
    store.db.close();
  }
});

// Matching codes are a review aid, never permission to overwrite a saved schedule.
test('existing schedule reference comparison is read-only and detects explicit code differences', () => {
  const store = openStore(':memory:');
  try {
    let p = store.command({ op: 'create', name: 'Reference comparison' }) as Snapshot;
    const input = {
      profile: 'DC-NEW',
      version: 1,
      anchor: toDay('2026-12-07'),
      includeReview: true,
    } as const;
    p = store.command({
      op: 'schedule_template_apply',
      project: p.project.id,
      revision: p.project.revision,
      confirmed: true,
      ...input,
    }) as Snapshot;
    const equal = reviewScheduleTemplate(p, input);
    assert.equal(equal.missing, 0);
    assert.equal(equal.conflicts, 0);
    assert.equal(equal.matched, equal.rows.length);
    assert.equal(equal.extraActivities, 0);
    const changed = structuredClone(p);
    changed.activities[0]!.name = 'Changed name';
    changed.dependencies[0]!.lag_days += 1;
    const difference = reviewScheduleTemplate(changed, input);
    assert.equal(difference.conflicts, 2);
    assert.throws(() => previewScheduleTemplate(p, input));
    assert.deepEqual(store.snapshot(p.project.id), p);
  } finally {
    store.db.close();
  }
});
