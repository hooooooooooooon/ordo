import test from 'node:test';
import assert from 'node:assert/strict';
import { getTableColumns, getTableName } from 'drizzle-orm';
import { openStore } from '../app/server/store.ts';
import { createRepository } from '../app/server/repository.ts';
import * as schema from '../app/server/schema.ts';
import type { Snapshot } from '../app/core/model.ts';

test('Drizzle declared columns match migrated SQLite tables', () => {
  const s = openStore(':memory:');
  try {
    for (const table of Object.values(schema)) {
      const name = getTableName(table);
      const actual = s.db
        .prepare('SELECT name FROM pragma_table_info(?)')
        .all(name)
        .map((r) => String(r.name))
        .sort();
      const declared = Object.values(getTableColumns(table))
        .map((c) => c.name)
        .sort();
      assert.deepEqual(declared, actual, name);
    }
  } finally {
    s.db.close();
  }
});
test('typed repository shares native transaction, revision and parameter binding', () => {
  const s = openStore(':memory:');
  try {
    const p = s.command({ op: 'create', name: "A 'quoted' project", demo: true }) as Snapshot;
    const repo = createRepository(s.db);
    assert.equal(repo.project(p.project.id)?.name, p.project.name);
    const a = p.activities[0]!;
    s.db.exec('BEGIN IMMEDIATE');
    try {
      repo.updateActivity(p.project.id, a.id, { name: "'; --" });
      assert.equal(repo.activities(p.project.id).find((x) => x.id === a.id)?.name, "'; --");
    } finally {
      s.db.exec('ROLLBACK');
    }
    assert.equal(s.snapshot(p.project.id).activities.find((x) => x.id === a.id)?.name, a.name);
    const updated = s.command({
      op: 'rename',
      project: p.project.id,
      revision: p.project.revision,
      name: 'Renamed',
    }) as Snapshot;
    assert.equal(updated.project.revision, p.project.revision + 1);
    assert.throws(() =>
      s.command({
        op: 'rename',
        project: p.project.id,
        revision: p.project.revision,
        name: 'Stale',
      }),
    );
  } finally {
    s.db.close();
  }
});
