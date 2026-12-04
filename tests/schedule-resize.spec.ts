import { test, expect } from '@playwright/test';
import type { Snapshot } from '../app/core/model.ts';

test('schedule label and detail widths change without writing schedule data', async ({
  page,
  request,
}) => {
  const created = await request.post('/api', {
    data: { op: 'create', name: 'Resize workspace', demo: true },
  });
  expect(created.ok()).toBeTruthy();
  const snapshot: Snapshot = await created.json();
  await page.goto('/');
  await page.getByRole('combobox', { name: '프로젝트 선택' }).selectOption(snapshot.project.id);
  const pane = page.locator('.gantt');
  await expect(pane.locator('svg')).toBeVisible();
  const width = page.getByRole('slider', { name: '업무명 영역 폭' });
  await width.focus();
  await width.press('End');
  await expect(pane.locator('[data-frozen-layer="corner"] rect').first()).toHaveAttribute(
    'width',
    '440',
  );
  await width.press('Home');
  await expect(pane.locator('[data-frozen-layer="corner"] rect').first()).toHaveAttribute(
    'width',
    '180',
  );
  const row = pane.locator('[data-mode="move"]').first();
  await row.focus();
  await row.press('Enter');
  const detail = page.getByRole('complementary', { name: 'Activity 상세' });
  await expect(detail).toBeVisible();
  const handle = page.getByRole('separator', { name: 'Activity 상세 패널 폭' });
  await handle.focus();
  await handle.press('ArrowLeft');
  await expect(handle).toHaveAttribute('aria-valuenow', '296');
  await expect(detail).toHaveCSS('width', '296px');
  const name = detail.getByLabel('업무명', { exact: true });
  await name.fill('Unsaved draft');
  const widthBefore = await pane.evaluate((el) => el.clientWidth);
  await page.getByRole('button', { name: '상세 접기' }).click();
  await expect(detail).toBeHidden();
  await expect.poll(() => pane.evaluate((el) => el.clientWidth)).toBeGreaterThan(widthBefore);
  await page.getByRole('button', { name: '상세 열기' }).click();
  await expect(detail).toBeVisible();
  await expect(name).toHaveValue('Unsaved draft');
  await expect(detail).toHaveCSS('width', '296px');
  await page.setViewportSize({ width: 768, height: 800 });
  const narrowWidth = await pane.evaluate((el) => el.clientWidth);
  await expect(handle).toBeHidden();
  await page.getByRole('button', { name: '상세 접기' }).click();
  await expect.poll(() => pane.evaluate((el) => el.clientWidth)).toBe(narrowWidth);
  await expect(detail).toBeHidden();
  expect(narrowWidth).toBeGreaterThan(300);
  await page.getByRole('button', { name: '상세 열기' }).click();
  await expect(name).toHaveValue('Unsaved draft');
  const current = await request.get('/api?project=' + encodeURIComponent(snapshot.project.id));
  expect(current.ok()).toBeTruthy();
  expect(((await current.json()) as Snapshot).project.revision).toBe(snapshot.project.revision);
});
