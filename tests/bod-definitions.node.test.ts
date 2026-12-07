import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../app/server/store.ts';
import type { Snapshot } from '../app/core/model.ts';
import { standardBodDefinitions, type BodDefinitionPreview } from '../app/core/bod-definitions.ts';

test('BoD exact-version preview and apply preserve independent records and reopen', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ordo-bod-'));
  const file = join(dir, 'store.sqlite');
  let s = openStore(file);
  try {
    const a = s.command({ op: 'create', name: 'A', demo: true }) as Snapshot;
    const b = s.command({ op: 'create', name: 'B' }) as Snapshot;
    const items = standardBodDefinitions.map(({ definition_key, version }) => ({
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
    assert.deepEqual(s.command({ op: 'bod_definition_list' }), standardBodDefinitions);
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
    assert.throws(() =>
      s.command({ ...input, op: 'bod_definition_apply', items: items.slice(1) }),
    );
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
