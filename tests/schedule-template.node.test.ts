import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../app/server/store.ts';
import { toDay, type Snapshot } from '../app/core/model.ts';
import { previewScheduleTemplate } from '../app/core/schedule-template.ts';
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
