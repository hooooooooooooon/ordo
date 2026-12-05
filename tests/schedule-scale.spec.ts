import { test, expect } from '@playwright/test';
import { today, type Snapshot } from '../app/core/model.ts';

test('measure 500 real SVG rows and persist a keyboard move near the end', async ({
  page,
  request,
}) => {
  const created = await request.post('/api', { data: { op: 'create', name: 'Scale witness' } });
  expect(created.ok()).toBeTruthy();
  const initial: Snapshot = await created.json();
  const start = today();
  const patches = Array.from({ length: 500 }, (_, i) => ({
    id: 'scale-' + i,
    name: 'Activity ' + i,
    group_name: '건축',
    start_day: start + (i % 30),
    end_day: start + (i % 30) + 7,
    milestone: 0,
    applicable: 1,
    printable: 1,
    sort_order: i * 10,
  }));
  const saved = await request.post('/api', {
    data: {
      op: 'save',
      project: initial.project.id,
      revision: initial.project.revision,
      table: 'activities',
      patches,
    },
  });
  expect(saved.ok()).toBeTruthy();
  const snapshot: Snapshot = await saved.json();
  await page.goto('/');
  const started = performance.now();
  await page.getByRole('combobox', { name: '프로젝트 선택' }).selectOption(initial.project.id);
  const pane = page.locator('.gantt');
  await expect(pane.locator('[data-mode="move"]')).toHaveCount(500);
  const mountedMs = Math.round(performance.now() - started);
  const geometry = await pane.evaluate((el) => ({
    svgElements: el.querySelectorAll('svg *').length,
    scrollHeight: el.scrollHeight,
    clientHeight: el.clientHeight,
  }));
  expect(geometry.scrollHeight).toBeGreaterThan(geometry.clientHeight);
  const last = pane.locator('[data-id="scale-499"] [data-mode="move"]');
  await last.focus();
  const movedAt = performance.now();
  await last.press('ArrowRight');
  await expect
    .poll(async () => {
      const response = await request.get('/api?project=' + encodeURIComponent(initial.project.id));
      const current: Snapshot = await response.json();
      return {
        revision: current.project.revision,
        start: current.activities.find((a) => a.id === 'scale-499')?.start_day,
      };
    })
    .toEqual({
      revision: snapshot.project.revision + 1,
      start: patches[499]!.start_day + 3,
    });
  await expect(page.locator('.top .muted').filter({ hasText: /^SQLite · r\d+$/ })).toHaveText(
    'SQLite · r' + (snapshot.project.revision + 1),
  );
  console.log(
    'SCHEDULE_SCALE_WITNESS ' +
      JSON.stringify({
        rows: 500,
        mountedMs,
        moveMs: Math.round(performance.now() - movedAt),
        ...geometry,
      }),
  );
});

test('measure dense 1000 activity WBS schedule with all comparison layers', async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  const created = await request.post('/api', { data: { op: 'create', name: 'Dense WBS' } });
  expect(created.ok()).toBeTruthy();
  let snapshot: Snapshot = await created.json();
  const pid = snapshot.project.id;
  const start = today();
  const command = async (op: string, fields: object) => {
    const r = await request.post('/api', {
      data: { op, project: pid, revision: snapshot.project.revision, ...fields },
    });
    expect(r.ok(), await r.text()).toBeTruthy();
    snapshot = await r.json();
  };
  const read = async (): Promise<Snapshot> => {
    const r = await request.get('/api?project=' + encodeURIComponent(pid));
    expect(r.ok()).toBeTruthy();
    return r.json();
  };
  const root = pid + '-root';
  const packages = [pid + '-a', pid + '-b'];
  for (const [index, id] of [root, ...packages].entries()) {
    await command('wbs_save', {
      patch: {
        id,
        parent_id: index === 0 ? null : root,
        code: 'D' + index,
        name: 'Package ' + index,
        sort_order: index,
      },
    });
  }
  const ids = Array.from({ length: 1000 }, (_, i) => pid + '-dense-' + i);
  const patches = ids.map((id, i) => ({
    id,
    name: 'Dense activity ' + i,
    group_name: '건축',
    start_day: start + Math.floor(i / 20),
    end_day: start + Math.floor(i / 20) + 1,
    sort_order: i,
    create_wbs_id: packages[i % 2],
  }));
  await command('save', { table: 'activities', patches });
  const edges = ids.slice(20).flatMap((id, offset) => {
    const i = offset + 20;
    return [
      {
        id: pid + '-fs-' + i,
        predecessor_id: ids[i - 20],
        successor_id: id,
        kind: 'FS',
        lag_days: 0,
      },
      {
        id: pid + '-ss-' + i,
        predecessor_id: ids[i - 1],
        successor_id: id,
        kind: 'SS',
        lag_days: 0,
      },
    ];
  });
  await command('save', { table: 'dependencies', patches: edges.slice(0, 1000) });
  await command('save', { table: 'dependencies', patches: edges.slice(1000) });
  await command('baseline_create', { name: 'Dense baseline' });
  await command('baseline_select', { baseline_id: snapshot.baselines[0]!.id });
  await command('data_date', { data_date: start + 2 });
  await command('progress_save', {
    patch: {
      activity_id: ids[0],
      actual_start: start,
      actual_finish: null,
      original_duration: 1,
      remaining_duration: 1,
      progress: 50,
      activity_status: 'in_progress',
    },
  });
  await page.goto('/');
  const pane = page.locator('.gantt');
  const mountedAt = performance.now();
  await page.getByRole('combobox', { name: '프로젝트 선택' }).selectOption(pid);
  await expect(pane.locator('[data-mode="move"]')).toHaveCount(1000);
  const mountedMs = Math.round(performance.now() - mountedAt);
  const comparisonAt = performance.now();
  await page.getByRole('combobox', { name: '간트 그룹 기준' }).selectOption('wbs');
  await page.getByRole('checkbox', { name: '선후행 연결' }).check();
  await page.getByRole('checkbox', { name: '잔여 Forecast' }).check();
  await expect(pane.locator('[data-dependency-id]')).toHaveCount(edges.length);
  await expect(pane.locator('[data-comparison="baseline"]')).toHaveCount(1000);
  await expect(pane.locator('[data-comparison="actual"]')).toHaveCount(1);
  await expect(pane.locator('[data-comparison="forecast"]')).toHaveCount(1000);
  const comparisonMs = Math.round(performance.now() - comparisonAt);
  const geometry = await pane.evaluate((el) => ({
    svgElements: el.querySelectorAll('svg *').length,
    scrollWidth: el.scrollWidth,
    scrollHeight: el.scrollHeight,
    clientWidth: el.clientWidth,
    clientHeight: el.clientHeight,
  }));
  expect(geometry.scrollHeight).toBeGreaterThan(geometry.clientHeight);
  expect(geometry.scrollWidth).toBeGreaterThan(geometry.clientWidth);
  const collapseAt = performance.now();
  const header = pane.locator('[data-frozen-layer="labels"] .row-label').first();
  await header.click({ position: { x: 20, y: 15 } });
  await expect(pane.locator('[data-mode="move"]')).toHaveCount(0);
  await header.click({ position: { x: 20, y: 15 } });
  await expect(pane.locator('[data-mode="move"]')).toHaveCount(1000);
  const collapseExpandMs = Math.round(performance.now() - collapseAt);
  const scroll = await pane.evaluate((el) => {
    el.scrollLeft = 180;
    el.scrollTop = 12000;
    return { x: el.scrollLeft, y: el.scrollTop };
  });
  await expect(pane.locator('[data-frozen-layer="labels"]')).toHaveAttribute(
    'transform',
    'translate(' + scroll.x + ' 0)',
  );
  await expect(pane.locator('[data-frozen-layer="calendar"]')).toHaveAttribute(
    'transform',
    'translate(0 ' + scroll.y + ')',
  );
  const last = pane.locator('[data-id="' + ids[999] + '"] [data-mode="move"]');
  await last.focus();
  const movedAt = performance.now();
  await last.press('ArrowRight');
  await expect
    .poll(async () => (await read()).project.revision)
    .toBe(snapshot.project.revision + 1);
  const saveMs = Math.round(performance.now() - movedAt);
  await expect(last).toBeFocused();
  const saved = await read();
  expect(saved.activities.find((a) => a.id === ids[999])?.start_day).toBe(
    patches[999]!.start_day + 3,
  );
  expect(saved.baselines).toEqual(snapshot.baselines);
  expect(saved.activityProgress).toEqual(snapshot.activityProgress);
  await last.press('Enter');
  await expect(page.getByRole('complementary', { name: 'Activity 상세' })).toBeVisible();
  await expect(last).toBeFocused();
  console.log(
    'DENSE_SCHEDULE_WITNESS ' +
      JSON.stringify({
        rows: 1000,
        relations: edges.length,
        mountedMs,
        comparisonMs,
        collapseExpandMs,
        saveMs,
        ...geometry,
      }),
  );
});
