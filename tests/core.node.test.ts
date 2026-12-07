import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../app/server/store.ts';
import { toDay, fromDay, type Snapshot } from '../app/core/model.ts';
import {
  dragDates,
  monthHeaders,
  snapDelta,
  dayToX,
  xToDay,
  dateRange,
} from '../app/core/timeline.ts';
test('calendar and pixel conversion across leap day, month boundary', () => {
  const d = toDay('2028-02-29');
  assert.equal(fromDay(d + 1), '2028-03-01');
  assert.equal(xToDay(dayToX(d, d - 6, 12), d - 6, 12), d);
  assert.deepEqual(
    monthHeaders(toDay('2028-02-01'), toDay('2028-04-01')).map((m) => m.end - m.start),
    [29, 31],
  );
  assert.throws(() => toDay('2026-02-30'));
});
test('snap, move, resize, milestone and reversed creation', () => {
  const a = { start_day: 100, end_day: 110, milestone: 0 };
  assert.deepEqual(dragDates(a, 'move', 6.2, 'week'), { start_day: 107, end_day: 117 });
  assert.deepEqual(dragDates(a, 'start', 40, 'day'), { start_day: 109, end_day: 110 });
  assert.deepEqual(dragDates(a, 'end', -40, 'day'), { start_day: 100, end_day: 101 });
  assert.deepEqual(dragDates({ ...a, end_day: 100, milestone: 1 }, 'end', 3, 'day'), {
    start_day: 103,
    end_day: 103,
  });
  assert.equal(snapDelta(-3, 'half-week'), -3);
  assert.deepEqual(dragDates(a, 'move', 7, 'week'), { start_day: 107, end_day: 117 });
  assert.equal(dragDates(a, 'start', 99, 'day').start_day, 109);
  assert.deepEqual(dateRange(8, 4), { start_day: 4, end_day: 8 });
  assert.deepEqual(dateRange(105, 100), { start_day: 100, end_day: 105 });
});
test('actual SQLite transaction, links, duplicate, conflict', () => {
  const s = openStore(':memory:');
  let p = s.command({ op: 'create', name: 'Test', demo: true }) as Snapshot;
  const id = p.project.id,
    a = p.activities[1]!,
    c = p.checklists[0]!;
  assert.ok(p.checklists.length >= 60);
  const op = (o: object) =>
    s.command({ project: id, revision: p.project.revision, ...o }) as Snapshot;
  p = op({
    op: 'save',
    table: 'activities',
    patches: [{ id: a.id, start_day: a.start_day + 7, end_day: a.end_day + 7 }],
  });
  assert.equal(p.activities.find((x) => x.id === a.id)?.start_day, a.start_day + 7);
  assert.throws(() =>
    op({
      op: 'save',
      table: 'activities',
      patches: [
        { id: a.id, name: 'rollback' },
        { id: a.id, end_day: 0 },
      ],
    }),
  );
  assert.equal(s.snapshot(id).activities.find((x) => x.id === a.id)?.name, a.name);
  assert.throws(() =>
    s.command({
      op: 'save',
      project: id,
      revision: 0,
      table: 'activities',
      patches: [{ id: a.id, name: 'stale' }],
    }),
  );
  p = op({ op: 'link', activity: a.id, checklist: c.id, on: true });
  p = op({ op: 'save', table: 'checklists', patches: [{ id: c.id, status: '완료' }] });
  assert.notEqual(p.activities.find((x) => x.id === a.id)?.status, '완료');
  const dup = s.command({ op: 'duplicate', project: id, name: 'Copy' }) as Snapshot;
  assert.equal(dup.links.length, 1);
  assert.notEqual(dup.links[0]?.activity_id, a.id);
  assert.throws(() =>
    op({ op: 'link', activity: dup.activities[0]!.id, checklist: c.id, on: true }),
  );
  const b = p.activities[2]!;
  p = op({
    op: 'save',
    table: 'dependencies',
    patches: [{ predecessor_id: a.id, successor_id: b.id, kind: 'FS', lag_days: 0 }],
  });
  assert.throws(() =>
    op({
      op: 'save',
      table: 'dependencies',
      patches: [{ predecessor_id: b.id, successor_id: a.id, kind: 'FS', lag_days: 0 }],
    }),
  );
  assert.equal(s.snapshot(id).dependencies.length, 1);
  s.db.close();
});
