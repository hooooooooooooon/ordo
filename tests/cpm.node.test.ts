import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeCpm, type CpmActivity, type CpmEdge } from '../app/core/cpm.ts';
const a = (id: string, start: number, end: number, applicable = 1): CpmActivity => ({
  id,
  start_day: start,
  end_day: end,
  milestone: +(start === end),
  applicable,
});
const e = (id: string, from: string, to: string, kind = 'FS', lag = 0): CpmEdge => ({
  id,
  predecessor_id: from,
  successor_id: to,
  kind,
  lag_days: lag,
});
test('CPM critical chain, parallel float and saved dates stay unchanged', () => {
  const activities = [a('A', 100, 105), a('B', 100, 107), a('C', 100, 103), a('M', 100, 100)];
  const before = structuredClone(activities);
  const result = analyzeCpm(activities, [e('1', 'A', 'B'), e('2', 'B', 'M'), e('3', 'C', 'M')]);
  assert.equal(result.finish, 112);
  const rows = Object.fromEntries(result.rows.map((x) => [x.id, x]));
  assert.deepEqual(
    result.rows.filter((x) => x.critical).map((x) => x.id),
    ['A', 'B', 'M'],
  );
  assert.deepEqual([rows.C!.totalFloat, rows.C!.freeFloat], [9, 9]);
  assert.deepEqual(
    result.violations.map((v) => v.deficit),
    [5, 7, 3],
  );
  assert.deepEqual(activities, before);
});
test('FS SS FF SF, signed lag and exclusive finish boundaries', () => {
  for (const [kind, lag, start] of [
    ['FS', -2, 108],
    ['SS', 3, 103],
    ['FF', 2, 108],
    ['SF', 7, 103],
  ] as const) {
    const result = analyzeCpm([a('A', 100, 110), a('B', 100, 104)], [e('1', 'A', 'B', kind, lag)]);
    assert.equal(result.rows[1]!.earlyStart, start);
    assert.equal(result.rows[1]!.earlyFinish, start + 4);
  }
});
test('exclude nonapplicable edges; reject cycles and missing endpoints', () => {
  const activities = [a('A', 100, 105), a('B', 100, 102, 0)];
  const r = analyzeCpm(activities, [e('1', 'A', 'B')]);
  assert.deepEqual(r.excludedEdges, ['1']);
  assert.equal(r.rows.length, 1);
  assert.equal(analyzeCpm([], []).finish, null);
  assert.throws(() =>
    analyzeCpm([a('A', 100, 105), a('B', 100, 102)], [e('1', 'A', 'B'), e('2', 'B', 'A')]),
  );
  assert.throws(() => analyzeCpm(activities, [e('1', 'A', 'C')]));
});
