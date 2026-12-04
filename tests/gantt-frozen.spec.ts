import { test, expect } from '@playwright/test';
import type { Snapshot } from '../app/core/model.ts';

test('Gantt headers and activity labels stay frozen without replacing the SVG', async ({
  page,
  request,
}) => {
  const r = await request.post('/api', {
    data: { op: 'create', name: 'Frozen pane check', demo: true },
  });
  expect(r.ok()).toBeTruthy();
  const p: Snapshot = await r.json();
  await page.goto('/');
  await page.getByRole('combobox', { name: '프로젝트 선택' }).selectOption(p.project.id);
  const pane = page.locator('.gantt');
  await expect(pane.locator('svg')).toBeVisible();
  const scroll = await pane.evaluate((e) => {
    e.scrollLeft = 180;
    e.scrollTop = 70;
    return { x: e.scrollLeft, y: e.scrollTop };
  });
  expect(scroll.x).toBeGreaterThan(0);
  await expect(pane.locator('[data-frozen-layer="labels"]')).toHaveAttribute(
    'transform',
    'translate(' + scroll.x + ' 0)',
  );
  await expect(pane.locator('[data-frozen-layer="calendar"]')).toHaveAttribute(
    'transform',
    'translate(0 ' + scroll.y + ')',
  );
  await expect(pane.locator('[data-frozen-layer="corner"]')).toHaveAttribute(
    'transform',
    'translate(' + scroll.x + ' ' + scroll.y + ')',
  );
});
