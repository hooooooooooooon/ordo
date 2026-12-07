import { test, expect } from '@playwright/test';
import type { Snapshot } from '../app/core/model.ts';

test('React shell switches project and workspace without losing the shared SQLite state', async ({
  page,
  request,
}) => {
  const a = await request.post('/api', { data: { op: 'create', name: 'Shell A', demo: true } });
  const b = await request.post('/api', { data: { op: 'create', name: 'Shell B', demo: false } });
  expect(a.ok() && b.ok()).toBeTruthy();
  const first: Snapshot = await a.json();
  const second: Snapshot = await b.json();
  const activity = first.activities[0]!;
  await page.goto('/');
  const picker = page.getByRole('combobox', { name: '프로젝트 선택' });
  await picker.selectOption(first.project.id);
  await expect(page.locator('.gantt svg')).toBeVisible();
  const bar = page.locator('[data-id="' + activity.id + '"]');
  await expect(bar).toBeVisible();
  const navigation = page.getByRole('navigation', { name: '작업공간' });
  await navigation.getByRole('button', { name: 'CPM', exact: true }).click();
  await expect(navigation.getByRole('button', { name: 'CPM', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(page.getByRole('heading', { name: 'CPM', exact: true })).toBeVisible();
  await picker.selectOption(second.project.id);
  await expect(picker).toHaveValue(second.project.id);
  await navigation.getByRole('button', { name: 'Master Schedule', exact: true }).click();
  await expect(page.locator('.gantt svg')).toBeVisible();
  await expect(bar).toHaveCount(0);
  await picker.selectOption(first.project.id);
  await expect(bar).toBeVisible();
  await page.reload();
  await expect(picker).toHaveValue(first.project.id);
  await expect(bar).toBeVisible();
});
