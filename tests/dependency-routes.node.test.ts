import test from 'node:test';
import assert from 'node:assert/strict';
import { routeDependencies } from '../app/features/schedule/dependency-routes.ts';
import { buildScheduleLayout } from '../app/features/schedule/schedule-layout.ts';
import type { Activity, Dependency } from '../app/core/model.ts';
const a = (id: string, start: number, end: number): Activity => ({
  id,
  project_id: 'p',
  name: id,
  group_name: '건축',
  start_day: start,
  end_day: end,
  milestone: 0,
  sort_order: 0,
  applicable: 1,
  printable: 1,
  status: '미착수',
  note: '',
});
const e = (kind: string): Dependency => ({
  id: kind,
  project_id: 'p',
  predecessor_id: 'a',
  successor_id: 'b',
  kind,
  lag_days: 0,
});
const data = [a('a', 100, 110), a('b', 115, 125)];
const opts = {
  hideNA: true,
  printOnly: false,
  summary: false,
  collapsed: new Set<string>(),
  scale: 'week' as const,
  zoom: 1,
  today: 100,
};
test('dependency routes attach actual start/finish points for all relationship types', () => {
  const layout = buildScheduleLayout(data, opts);
  const routes = routeDependencies(layout, ['FS', 'SS', 'FF', 'SF'].map(e));
  assert.deepEqual(
    routes.map((r) => [r.points[0]!.x, r.points.at(-1)!.x]),
    [
      [layout.x(110), layout.x(115)],
      [layout.x(100), layout.x(115)],
      [layout.x(110), layout.x(125)],
      [layout.x(100), layout.x(125)],
    ],
  );
  assert.deepEqual(
    routeDependencies(buildScheduleLayout(data, { ...opts, summary: true }), [e('FS')]),
    [],
  );
});
