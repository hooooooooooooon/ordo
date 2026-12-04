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
