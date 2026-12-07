import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../app/server/store.ts';
import type { Snapshot } from '../app/core/model.ts';
import {
  standardBodDefinitions,
  type BodDefinition,
  type BodDefinitionPreview,
} from '../app/core/bod-definitions.ts';

test('BoD exact-version preview and apply preserve independent records and reopen', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ordo-bod-'));
  const file = join(dir, 'store.sqlite');
  let s = openStore(file);
  try {
    const a = s.command({ op: 'create', name: 'A', demo: true }) as Snapshot;
    const b = s.command({ op: 'create', name: 'B' }) as Snapshot;
    const items = standardBodDefinitions.slice(0, 6).map(({ definition_key, version }) => ({
      definition_key,
      version,
    }));
    const request = {
      project: a.project.id,
      revision: a.project.revision,
      preview_project: a.project.id,
      preview_revision: a.project.revision,
      confirmed: true,
      items,
    };
    assert.deepEqual(
      s.command({ op: 'bod_definition_list' }),
      standardBodDefinitions.map((item) => ({ ...item, source_kind: 'standard' })),
    );
    const preview = s.command({
      ...request,
      op: 'bod_definition_preview',
    }) as BodDefinitionPreview;
    const input = { ...request, preview_token: preview.token };
    assert.ok(preview.rows.every((row) => row.status === 'add'));
    assert.deepEqual(s.snapshot(a.project.id), a);
    assert.throws(() => s.command({ ...input, op: 'bod_definition_apply', project: b.project.id }));
    assert.throws(() =>
      s.command({
        ...input,
        op: 'bod_definition_apply',
        items: [...items, { ...items[0]!, version: 99 }],
      }),
    );
    assert.throws(() => s.command({ ...input, op: 'bod_definition_apply', confirmed: false }));
    assert.throws(() => s.command({ ...input, op: 'bod_definition_apply', items: items.slice(1) }));
    assert.deepEqual(s.snapshot(a.project.id), a);
    const applied = s.command({ ...input, op: 'bod_definition_apply' }) as Snapshot;
    assert.equal(applied.project.revision, a.project.revision + 1);
    assert.equal(applied.bod.length, a.bod.length + items.length);
    assert.equal(applied.bodBindings?.length, items.length);
    assert.deepEqual(applied.activities, a.activities);
    assert.deepEqual(applied.checklists, a.checklists);
    assert.deepEqual(applied.dependencies, a.dependencies);
    assert.deepEqual(s.snapshot(b.project.id), b);
    const binding = applied.bodBindings![0]!;
    const instance = applied.bod.find((row) => row.id === binding.bod_id)!;
    assert.equal(instance.value, '');
    assert.equal(instance.status, '미확정');
    assert.throws(() => s.command({ ...input, op: 'bod_definition_apply' }));
    assert.throws(() =>
      s.command({
        ...input,
        op: 'bod_definition_apply',
        revision: applied.project.revision,
        preview_revision: applied.project.revision,
      }),
    );
    const copy = s.command({ op: 'duplicate', project: a.project.id, name: 'Copy' }) as Snapshot;
    assert.equal(copy.bodBindings?.length, items.length);
    assert.notEqual(copy.bodBindings![0]!.bod_id, binding.bod_id);
    assert.throws(() => s.db.exec('UPDATE bod_definition_versions SET version=99'));
    s.db.close();
    s = openStore(file);
    assert.deepEqual(s.snapshot(a.project.id).bodBindings, applied.bodBindings);
    assert.deepEqual(s.snapshot(a.project.id).bod, applied.bod);
  } finally {
    s.db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('BoD conflicts and mid-batch SQLite failure do not change the project', () => {
  const s = openStore(':memory:');
  try {
    let p = s.command({ op: 'create', name: 'Conflict test' }) as Snapshot;
    const items = standardBodDefinitions.slice(0, 2).map(({ definition_key, version }) => ({
      definition_key,
      version,
    }));
    p = s.command({
      op: 'save',
      project: p.project.id,
      revision: p.project.revision,
      table: 'bod',
      patches: [{ title: standardBodDefinitions[0]!.title, value: 'legacy value' }],
    }) as Snapshot;
    const input = {
      project: p.project.id,
      revision: p.project.revision,
      preview_project: p.project.id,
      preview_revision: p.project.revision,
      confirmed: true,
      items,
    };
    const conflict = s.command({ ...input, op: 'bod_definition_preview' }) as BodDefinitionPreview;
    assert.deepEqual(
      conflict.rows.map((row) => row.status),
      ['title_conflict', 'add'],
    );
    assert.throws(() =>
      s.command({ ...input, op: 'bod_definition_apply', preview_token: conflict.token }),
    );
    assert.deepEqual(s.snapshot(p.project.id), p);
    const clean = { ...input, items: items.slice(1) };
    const preview = s.command({ ...clean, op: 'bod_definition_preview' }) as BodDefinitionPreview;
    s.db.exec(
      "CREATE TEMP TRIGGER reject_bod_binding BEFORE INSERT ON bod_bindings BEGIN SELECT RAISE(ABORT,'test rollback'); END",
    );
    assert.throws(() =>
      s.command({ ...clean, op: 'bod_definition_apply', preview_token: preview.token }),
    );
    assert.deepEqual(s.snapshot(p.project.id), p);
    s.db.exec('DROP TRIGGER reject_bod_binding');
    const result = s.command({
      ...clean,
      op: 'bod_definition_apply',
      preview_token: preview.token,
    }) as Snapshot;
    assert.equal(result.bodBindings?.length, 1);
    assert.equal(
      result.bod.find((row) => row.title === standardBodDefinitions[0]!.title)?.value,
      'legacy value',
    );
  } finally {
    s.db.close();
  }
});

test('explicit legacy binding preserves the record and validates subsequent typed values', () => {
  const s = openStore(':memory:');
  try {
    let p = s.command({ op: 'create', name: 'Legacy binding' }) as Snapshot;
    const id = p.bod.find((row) => row.title === 'IT Load')!.id;
    const other = s.command({ op: 'create', name: 'Other project' }) as Snapshot;
    p = s.command({
      op: 'save',
      project: p.project.id,
      revision: p.project.revision,
      table: 'bod',
      patches: [{ id, value: '3.5', owner: 'Synthetic owner', evidence: 'Synthetic evidence' }],
    }) as Snapshot;
    const input = {
      project: p.project.id,
      revision: p.project.revision,
      preview_project: p.project.id,
      preview_revision: p.project.revision,
      confirmed: true,
      items: [{ definition_key: 'BOD-DC-007', version: 1, bod_id: id }],
    };
    const wrongProject = s.command({
      ...input,
      op: 'bod_definition_preview',
      items: [{ ...input.items[0]!, bod_id: other.bod[0]!.id }],
    }) as BodDefinitionPreview;
    assert.equal(wrongProject.rows[0]?.status, 'binding_conflict');
    const preview = s.command({ ...input, op: 'bod_definition_preview' }) as BodDefinitionPreview;
    assert.equal(preview.rows[0]?.status, 'bind');
    const result = s.command({
      ...input,
      op: 'bod_definition_apply',
      preview_token: preview.token,
    }) as Snapshot;
    assert.deepEqual(result.bod, p.bod);
    assert.equal(result.bodBindings?.[0]?.bod_id, id);
    const change = {
      op: 'save',
      project: p.project.id,
      revision: result.project.revision,
      table: 'bod',
    };
    assert.throws(() => s.command({ ...change, patches: [{ id, value: 'not numeric' }] }));
    assert.throws(() => s.command({ ...change, patches: [{ id, unit: 'kW' }] }));
    assert.deepEqual(s.snapshot(p.project.id), result);
    const edited = s.command({ ...change, patches: [{ id, value: '4.2' }] }) as Snapshot;
    assert.equal(edited.bod.find((row) => row.id === id)?.value, '4.2');
  } finally {
    s.db.close();
  }
});

test('local BoD definitions retain immutable exact versions and reject scope changes', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ordo-bod-local-'));
  const file = join(dir, 'store.sqlite');
  let s = openStore(file);
  try {
    const draft = {
      source_kind: 'organization',
      title: 'Synthetic local criterion',
      discipline: '기계',
      stage: '기본계획',
      value_kind: 'choice',
      unit: '',
      alternatives: ['A', 'B'],
      applicability: 'Synthetic applicability',
      evidence: 'Synthetic evidence',
      approval: 'Synthetic approval',
    };
    const first = s.command({ op: 'bod_definition_save', ...draft }) as BodDefinition;
    assert.equal(first.version, 1);
    assert.equal(first.source_kind, 'organization');
    const change = {
      op: 'bod_definition_save',
      ...draft,
      definition_key: first.definition_key,
      expected_version: first.version,
      title: 'Synthetic revised criterion',
    };
    const second = s.command(change) as BodDefinition;
    assert.equal(second.version, 2);
    assert.throws(() => s.command(change));
    assert.throws(() => s.command({ ...change, expected_version: 2, source_kind: 'user' }));
    assert.throws(() =>
      s.command({ ...change, definition_key: 'BOD-DC-003', expected_version: 1 }),
    );
    const p = s.command({ op: 'create', name: 'Local project' }) as Snapshot;
    const input = {
      project: p.project.id,
      revision: p.project.revision,
      preview_project: p.project.id,
      preview_revision: p.project.revision,
      confirmed: true,
      items: [{ definition_key: first.definition_key, version: 1 }],
    };
    const preview = s.command({ ...input, op: 'bod_definition_preview' }) as BodDefinitionPreview;
    const result = s.command({
      ...input,
      op: 'bod_definition_apply',
      preview_token: preview.token,
    }) as Snapshot;
    const id = result.bodBindings![0]!.bod_id;
    assert.equal(result.bod.find((item) => item.id === id)?.title, first.title);
    const update = {
      op: 'save',
      project: p.project.id,
      revision: result.project.revision,
      table: 'bod',
    };
    assert.throws(() => s.command({ ...update, patches: [{ id, value: 'C' }] }));
    const saved = s.command({ ...update, patches: [{ id, value: 'A' }] }) as Snapshot;
    assert.equal(saved.bod.find((item) => item.id === id)?.value, 'A');
    s.db.close();
    s = openStore(file);
    assert.deepEqual(s.snapshot(p.project.id), saved);
    const local = (s.command({ op: 'bod_definition_list' }) as BodDefinition[]).filter(
      (item) => item.definition_key === first.definition_key,
    );
    assert.deepEqual(local, [first, second]);
  } finally {
    s.db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
