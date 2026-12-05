import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildScheduleLayout,
  type LayoutOptions,
} from '../app/features/schedule/schedule-layout.ts';
import { groups, type Activity } from '../app/core/model.ts';

const activity = (
  id: string,
  group: string,
  start: number,
  end: number,
  applicable = 1,
  printable = 1,
): Activity => ({
  id,
  project_id: 'p',
  group_name: group,
  name: id,
  start_day: start,
  end_day: end,
  milestone: 0,
  sort_order: 0,
  applicable,
  printable,
  status: '미착수',
  note: '',
});
const defaults: LayoutOptions = {
  hideNA: true,
  printOnly: false,
  summary: false,
  collapsed: new Set(),
  scale: 'week',
  zoom: 1,
  today: 100,
};
test('schedule row and coordinate model preserves group order, filters and summary', () => {
  const data = [
    activity('a', '건축', 90, 120),
    activity('b', '구조', 100, 130, 0),
    activity('c', '전기', 95, 105, 1, 0),
  ];
  const layout = buildScheduleLayout(data, defaults);
  assert.deepEqual(
    layout.rows.filter((r) => r.group).map((r) => r.g),
    [...groups],
  );
  assert.deepEqual(
    layout.rows.flatMap((r) => (r.a ? [r.a.id] : [])),
    ['a', 'c'],
  );
  assert.equal(layout.x(layout.origin), 274);
  assert.equal(layout.x(layout.origin + 7) - layout.x(layout.origin), 84);
  assert.equal(layout.height, 66 + (groups.length + 2) * 30 + 2);
  const collapsed = buildScheduleLayout(data, {
    ...defaults,
    collapsed: new Set(['건축']),
    printOnly: true,
  });
  assert.equal(collapsed.rows.filter((r) => r.a).length, 0);
  assert.equal(collapsed.rows.find((r) => r.g === '건축')?.items?.[0]?.id, 'a');
  assert.equal(
    buildScheduleLayout(data, { ...defaults, summary: true }).rows.length,
    groups.length,
  );
});

test('adjustable frozen label width preserves the day scale and clamps bounds', () => {
  const data = [activity('a', '건축', 90, 120)];
  for (const [requested, expected] of [
    [100, 180],
    [320, 320],
    [900, 440],
    [NaN, 274],
  ]) {
    const layout = buildScheduleLayout(data, { ...defaults, labelWidth: requested });
    assert.equal(layout.left, expected);
    assert.equal(layout.x(layout.origin), expected);
    assert.equal(layout.x(layout.origin + 7) - layout.x(layout.origin), 84);
  }
});

test('WBS grouping preserves discipline, shows unassigned activities and hides collapsed descendants', () => {
  const a = activity('a', '건축', 90, 120),
    b = activity('b', '전기', 95, 110);
  const wbs = [
    { id: 'root', project_id: 'p', parent_id: null, code: '01', name: 'Design', sort_order: 0 },
    {
      id: 'child',
      project_id: 'p',
      parent_id: 'root',
      code: '01.1',
      name: 'Package',
      sort_order: 0,
    },
  ];
  const activityControls = [
    { project_id: 'p', activity_id: 'a', wbs_id: 'child', activity_code: 'A1' },
    { project_id: 'p', activity_id: 'b', wbs_id: null, activity_code: 'A2' },
  ];
  const options: LayoutOptions = { ...defaults, groupBy: 'wbs', wbs, activityControls };
  const layout = buildScheduleLayout([a, b], options);
  assert.deepEqual(
    layout.rows.filter((r) => r.group).map((r) => r.g),
    ['wbs:root', 'wbs:child', 'wbs:unassigned'],
  );
  assert.deepEqual(
    layout.rows.filter((r) => !r.group).map((r) => r.a?.id),
    ['a', 'b'],
  );
  assert.equal(layout.rows[0]?.items?.[0]?.group_name, '건축');
  assert.equal(layout.rows.find((r) => r.a?.id === 'a')?.activityCode, 'A1');
  assert.equal(layout.rows.find((r) => r.a?.id === 'b')?.activityCode, 'A2');
  assert.equal(
    layout.rows.every((r) => r.editableGroup === false),
    true,
  );
  const collapsed = buildScheduleLayout([a, b], { ...options, collapsed: new Set(['wbs:root']) });
  assert.deepEqual(
    collapsed.rows.filter((r) => !r.group).map((r) => r.a?.id),
    ['b'],
  );
  assert.equal(collapsed.rows[0]?.items?.length, 1);
});

test('comparison dates expand fit bounds without replacing editable plan rows', () => {
  const a = activity('a', '건축', 90, 120);
  const layout = buildScheduleLayout([a], {
    ...defaults,
    comparison: {
      baseline: new Map([['a', { start: -30, end: 200 }]]),
      actual: new Map([['a', { start: 85, end: 110, ongoing: true }]]),
      dataDate: 110,
    },
  });
  assert.ok(layout.origin <= -30);
  assert.ok(layout.end >= 200);
  assert.equal(layout.rowH, 30);
  assert.equal(layout.rows.find((row) => row.a?.id === 'a')?.a, a);
  assert.equal(a.start_day, 90);
  assert.equal(a.end_day, 120);
});
