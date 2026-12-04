import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../app/server/store.ts';
import type { Snapshot } from '../app/core/model.ts';
import { buildScheduleReport } from '../app/core/schedule-report.ts';

test('saved schedule report preserves WBS rank, dates and print eligibility without mutation', () => {
  const store = openStore(':memory:');
  try {
    let p = store.command({ op: 'create', name: 'Report' }) as Snapshot;
    const command = (op: string, fields: object) =>
      store.command({
        op,
        project: p.project.id,
        revision: p.project.revision,
        ...fields,
      }) as Snapshot;
    p = command('save', {
      table: 'activities',
      patches: [
        { id: 'a', name: 'A', group_name: '건축', start_day: 4, end_day: 6 },
        { id: 'b', name: 'B', group_name: '기계', start_day: 6, end_day: 8 },
        { id: 'c', name: 'C', group_name: '전기', start_day: 8, end_day: 9, printable: 0 },
        { id: 'd', name: 'D', group_name: '전기', start_day: 9, end_day: 10, applicable: 0 },
      ],
    });
    p = command('wbs_activity_reorder', { activity_id: 'b', target_activity_id: 'a' });
    const before = structuredClone(p);
    const report = buildScheduleReport(p);
    assert.equal(report.projectId, p.project.id);
    assert.equal(report.revision, p.project.revision);
    assert.deepEqual(
      report.rows.map((row) => [row.id, row.discipline, row.start, row.end]),
      [
        ['b', '기계', 6, 8],
        ['a', '건축', 4, 6],
      ],
    );
    assert.deepEqual(structuredClone(p), before);
    assert.deepEqual(structuredClone(store.snapshot(p.project.id)), before);
  } finally {
    store.db.close();
  }
});
