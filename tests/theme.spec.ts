import { test, expect } from '@playwright/test';
test('system theme, explicit preference, header controls and SVG remain readable', async ({
  page,
  request,
}) => {
  const created = await request.post('/api', {
    data: { op: 'create', name: 'Theme check', demo: true },
  });
  expect(created.ok()).toBeTruthy();
  const p = await created.json();
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  await page.locator('.top select').selectOption(p.project.id);
  await expect(page.locator('.gantt svg')).toBeVisible();
  const root = page.locator('html'),
    picker = page.locator('.top select');
  await expect(root).toHaveCSS('color-scheme', 'dark');
  await expect(picker).toHaveCSS('color', 'rgb(225, 231, 237)');
  await expect(picker).toHaveCSS('background-color', 'rgb(42, 52, 61)');
  await expect(page.locator('.gantt svg > rect').first()).toHaveCSS('fill', 'rgb(32, 39, 46)');
  await page.getByRole('button', { name: '화면 테마: 시스템' }).click();
  await expect(root).toHaveCSS('color-scheme', 'light');
  await expect(picker).toHaveCSS('color', 'rgb(37, 43, 50)');
  await expect(page.locator('.gantt svg > rect').first()).toHaveCSS('fill', 'rgb(255, 255, 255)');
  await page.reload();
  await expect(root).toHaveCSS('color-scheme', 'light');
  await page.getByRole('button', { name: '화면 테마: 라이트' }).click();
  await expect(root).toHaveCSS('color-scheme', 'dark');
  await page.emulateMedia({ media: 'print', colorScheme: 'dark' });
  await expect(root).toHaveCSS('color-scheme', 'light');
  await expect(page.locator('.gantt svg > rect').first()).toHaveCSS('fill', 'rgb(255, 255, 255)');
  await page.emulateMedia({ media: 'screen' });
  await expect(root).toHaveCSS('color-scheme', 'dark');
  await page.getByRole('button', { name: '화면 테마: 다크' }).click();
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(root).toHaveCSS('color-scheme', 'light');
  expect((await request.get('/favicon.ico')).ok()).toBeTruthy();
  expect((await request.get('/favicon.svg')).ok()).toBeTruthy();
});
