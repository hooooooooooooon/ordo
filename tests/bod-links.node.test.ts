import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../app/server/store.ts';
import type { BodLinkKind, Snapshot } from '../app/core/model.ts';
import type { BodDefinitionPreview } from '../app/core/bod-definitions.ts';

test('BoD links are scoped, versioned, reversible and independent of schedule and status', () => {
  const s = openStore(':memory:');
  try {
    let p = s.command({ op: 'create', name: 'Link test', demo: true }) as Snapshot;
    const other = s.command({ op: 'create', name: 'Other', demo: true }) as Snapshot;
    const op = (raw: Record<string, unknown>) =>
      s.command({ project: p.project.id, revision: p.project.revision, ...raw }) as Snapshot;
    p = op({ op: 'save', table: 'decisions', patches: [{ title: 'Review decision' }] });
    p = op({ op: 'save', table: 'deliverables', patches: [{ title: 'Review report' }] });
    const items = [{ definition_key: 'BOD-DC-003', version: 1 }];
    const preview = s.command({
      op: 'bod_definition_preview',
      project: p.project.id,
      revision: p.project.revision,
      items,
    }) as BodDefinitionPreview;
    p = op({
      op: 'bod_definition_apply',
      preview_project: preview.project,
      preview_revision: preview.revision,
      preview_token: preview.token,
      confirmed: true,
      items,
    });
    const bod_id = p.bodBindings![0]!.bod_id;
    const original = p;
    const targetPairs: [BodLinkKind, string][] = [
      ['activity', p.activities[0]!.id],
      ['checklist', p.checklists[0]!.id],
      ['decision', p.decisions[0]!.id],
      ['deliverable', p.deliverables[0]!.id],
    ];
    const command = (target_kind: BodLinkKind, target_id: string, on = true) => ({
      op: 'bod_link',
      confirmed: true,
      bod_id,
      target_kind,
      target_id,
      on,
    });
    assert.throws(() => op(command('activity', other.activities[0]!.id)));
    assert.deepEqual(s.snapshot(p.project.id), p);
    for (const [kind, id] of targetPairs) p = op(command(kind, id));
    assert.equal(p.bodLinks?.length, 4);
    assert.ok(p.bodLinks?.every((link) => link.bod_definition_key === 'BOD-DC-003'));
    const checklist = p.bodLinks?.find((link) => link.checklist_id !== null);
    assert.equal(checklist?.checklist_template_key, p.checklists[0]?.template_key);
    assert.equal(checklist?.checklist_version, p.checklists[0]?.source_version);
    assert.deepEqual(p.activities, original.activities);
    assert.deepEqual(p.checklists, original.checklists);
    assert.deepEqual(p.decisions, original.decisions);
    assert.deepEqual(p.deliverables, original.deliverables);
    assert.deepEqual(p.bod, original.bod);
    assert.throws(() => op(command('activity', p.activities[0]!.id)));
    assert.throws(() => op({ op: 'save', table: 'bod', patches: [{ id: bod_id, deleted: true }] }));
    assert.throws(() =>
      op({
        op: 'save',
        table: 'activities',
        patches: [{ id: p.activities[0]!.id, deleted: true }],
      }),
    );
    assert.deepEqual(s.snapshot(p.project.id), p);
    const copy = s.command({ op: 'duplicate', project: p.project.id, name: 'Copy' }) as Snapshot;
    assert.equal(copy.bodLinks?.length, 4);
    assert.ok(copy.bodLinks?.every((link) => link.bod_id === copy.bodBindings![0]!.bod_id));
    assert.ok(copy.bodLinks?.every((link) => link.project_id === copy.project.id));
    assert.notEqual(copy.bodBindings![0]!.bod_id, bod_id);
    for (const [kind, id] of targetPairs) p = op(command(kind, id, false));
    assert.equal(p.bodLinks?.length, 0);
    assert.deepEqual(p.activities, original.activities);
    assert.deepEqual(s.snapshot(other.project.id), other);
  } finally {
    s.db.close();
  }
});
