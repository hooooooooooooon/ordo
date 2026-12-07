import { test, expect } from '@playwright/test';
import type { Snapshot } from '../app/core/model.ts';

test('select a DC library condition and batch import into an existing project', async ({
  page,
  request,
}) => {
  const response = await request.post('/api', {
    data: { op: 'create', name: 'Library batch browser', demo: true },
  });
  expect(response.ok()).toBeTruthy();
  const initial: Snapshot = await response.json();
  await page.goto('/');
  await page.getByRole('combobox', { name: '프로젝트 선택' }).selectOption(initial.project.id);
  await page
    .getByRole('navigation', { name: '작업공간' })
    .getByRole('button', { name: 'Library', exact: true })
    .click();
  await page.getByRole('combobox', { name: '프로필 필터' }).selectOption('DC-NEW');
  await page.getByRole('combobox', { name: '조건 필터' }).selectOption('liquid');
  await page.getByRole('searchbox', { name: '라이브러리 검색' }).fill('DCN2-M22-');
  const select = page.getByRole('button', { name: '현재 필터 미적용 전체 선택 (5)' });
  await expect(select).toBeEnabled();
  await select.click();
  await page.getByRole('button', { name: '선택 항목 적용 (5)' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: '일괄 적용' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('button', { name: '현재 필터 미적용 전체 선택 (0)' })).toBeDisabled();
  const res = await request.get('/api?project=' + encodeURIComponent(initial.project.id));
  const saved: Snapshot = await res.json();
  expect(saved.project.revision).toBe(initial.project.revision + 1);
  expect(saved.checklists).toHaveLength(initial.checklists.length + 5);
  expect(saved.activities).toEqual(initial.activities);
  expect(saved.dependencies).toEqual(initial.dependencies);
  expect(saved.links).toEqual(initial.links);
});
