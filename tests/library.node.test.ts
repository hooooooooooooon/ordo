import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { openStore } from '../app/server/store.ts';
import { loadStandardLibrary } from '../app/server/template.ts';
import type { Snapshot, LibraryDefinition } from '../app/core/model.ts';

test('standard library preserves every D01 ID and project instances are independent', () => {
  const s = openStore(':memory:');
  try {
    const standard = loadStandardLibrary();
    assert.equal(standard.filter((d) => d.template_key.startsWith('D01-')).length, 66);
    assert.equal(new Set(standard.map((d) => d.template_key)).size, standard.length);
    let a = s.command({ op: 'create', name: 'A', demo: true }) as Snapshot;
    const b = s.command({ op: 'create', name: 'B' }) as Snapshot;
    const first = a.checklists.find((c) => c.template_key === 'D01-1-1')!;
    assert.equal(first.source_version, 1);
    a = s.command({
      op: 'save',
      project: a.project.id,
      revision: a.project.revision,
      table: 'checklists',
      patches: [{ id: first.id, title: 'A only', value: 'private value' }],
    }) as Snapshot;
    assert.equal(a.checklists.find((c) => c.id === first.id)?.title, 'A only');
    assert.notEqual(
      s.snapshot(b.project.id).checklists.find((c) => c.template_key === first.template_key)?.title,
      'A only',
    );
    assert.notEqual(
      (s.command({ op: 'library_list' }) as LibraryDefinition[]).find(
        (c) => c.template_key === first.template_key,
      )?.title,
      'A only',
    );
  } finally {
    s.db.close();
  }
});
test('user versions, import, explicit upgrade, conflict, project-only and file reopen', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ordo-library-')),
    file = join(dir, 'store.sqlite');
  let s = openStore(file);
  try {
    let p = s.command({ op: 'create', name: 'project', demo: true }) as Snapshot;
    const op = (o: Record<string, unknown>) =>
      s.command({ project: p.project.id, revision: p.project.revision, ...o }) as Snapshot;
    const user = s.command({
      op: 'library_save',
      group_name: '기계',
      section: '냉각',
      title: 'Local original',
      metadata: { guidance: 'local' },
    }) as LibraryDefinition;
    assert.equal(user.version, 1);
    p = op({ op: 'library_import', template_key: user.template_key, version: 1 });
    const c = p.checklists.find((x) => x.template_key === user.template_key)!;
    assert.equal(c.source_kind, 'user');
    p = op({
      op: 'save',
      table: 'checklists',
      patches: [{ id: c.id, value: '123', owner: 'A', status: '완료' }],
    });
    p = op({ op: 'link', activity: p.activities[0]!.id, checklist: c.id, on: true });
    const v2 = s.command({
      op: 'library_save',
      template_key: user.template_key,
      expected_version: 1,
      group_name: '기계',
      section: '냉각',
      title: 'Local revised',
    }) as LibraryDefinition;
    assert.equal(v2.version, 2);
    assert.equal(
      s.snapshot(p.project.id).checklists.find((x) => x.id === c.id)?.title,
      'Local original',
    );
    assert.throws(() => op({ op: 'library_import', template_key: user.template_key, version: 2 }));
    p = op({ op: 'library_upgrade', checklist: c.id, expected_version: 1, version: 2 });
    const updated = p.checklists.find((x) => x.id === c.id)!;
    assert.deepEqual(
      [updated.title, updated.value, updated.owner, updated.status, updated.source_version],
      ['Local revised', '123', 'A', '완료', 2],
    );
    assert.ok(p.links.some((l) => l.checklist_id === c.id));
    p = op({ op: 'save', table: 'checklists', patches: [{ id: c.id, title: 'Project override' }] });
    s.command({
      op: 'library_save',
      template_key: user.template_key,
      expected_version: 2,
      group_name: '기계',
      section: '냉각',
      title: 'v3',
    });
    assert.throws(() =>
      op({ op: 'library_upgrade', checklist: c.id, expected_version: 2, version: 3 }),
    );
    assert.throws(() =>
      s.command({
        op: 'library_save',
        template_key: user.template_key,
        expected_version: 1,
        group_name: '기계',
        section: '냉각',
        title: 'stale',
      }),
    );
    p = op({
      op: 'save',
      table: 'checklists',
      patches: [{ group_name: '건축', section: '계획', title: 'Project only' }],
    });
    const custom = p.checklists.find((x) => x.title === 'Project only')!;
    assert.equal(custom.source_kind, 'project');
    assert.equal(custom.source_version, null);
    const id = p.project.id;
    s.db.close();
    s = openStore(file);
    assert.equal(s.snapshot(id).checklists.find((x) => x.id === c.id)?.title, 'Project override');
    assert.equal(s.snapshot(id).checklists.find((x) => x.id === custom.id)?.source_kind, 'project');
    assert.equal(
      (s.command({ op: 'library_list' }) as LibraryDefinition[]).find(
        (x) => x.template_key === user.template_key,
      )?.version,
      3,
    );
  } finally {
    s.db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
test('migration from D01 preserves old project, checklist and source version', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ordo-migration-')),
    file = join(dir, 'old.sqlite');
  try {
    const db = new DatabaseSync(file);
    db.exec('CREATE TABLE schema_migrations(name TEXT PRIMARY KEY,applied_at TEXT NOT NULL)');
    db.exec(readFileSync('migrations/0000_initial.sql', 'utf8'));
    db.exec("INSERT INTO schema_migrations VALUES('0000_initial.sql','old')");
    const d = loadStandardLibrary().find((x) => x.template_key === 'D01-1-1')!;
    db.prepare('INSERT INTO template_items VALUES(?,?,?,?,?)').run(
      d.template_key,
      d.version,
      d.group_name,
      d.section,
      d.title,
    );
    db.exec("INSERT INTO projects VALUES('p','Existing',7,'old')");
    db.prepare(
      "INSERT INTO checklists(id,project_id,template_key,group_name,section,title,value,status) VALUES('c','p',?,?,?,?,?,'완료')",
    ).run(d.template_key, d.group_name, d.section, d.title, 'preserved');
    db.close();
    const s = openStore(file);
    try {
      const p = s.snapshot('p');
      assert.equal(p.project.revision, 7);
      assert.equal(p.checklists.length, 1);
      assert.equal(p.checklists[0]?.value, 'preserved');
      assert.equal(p.checklists[0]?.source_version, 1);
      assert.equal(p.checklists[0]?.source_kind, 'standard');
    } finally {
      s.db.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
