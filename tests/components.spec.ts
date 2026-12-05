import { test, expect } from '@playwright/test';
import type { Snapshot } from '../app/core/model.ts';

test('React Activities filters and CPM saves relationships without moving dates', async ({
  page,
  request,
}) => {
  const response = await request.post('/api', {
    data: { op: 'create', name: 'Component test', demo: true },
  });
  expect(response.ok()).toBeTruthy();
  const original: Snapshot = await response.json();
  const first = original.activities[1]!,
    second = original.activities[2]!;
  await page.goto('/');
  await page.getByRole('combobox', { name: '프로젝트 선택' }).selectOption(original.project.id);
  await page
    .getByRole('navigation')
    .getByRole('button', { name: 'Activities', exact: true })
    .click();
  const list = page.getByRole('table', { name: 'Activity 목록' });
  await expect(list.getByRole('row')).toHaveCount(original.activities.length + 1);
  await page.getByRole('searchbox', { name: 'Activity 검색' }).fill(first.name);
  await expect(list.getByRole('row')).toHaveCount(2);
  await list.getByRole('button', { name: '일정 편집' }).click();
  await expect(page.locator('.detail')).toBeVisible();
  await page.getByRole('navigation').getByRole('button', { name: 'CPM', exact: true }).click();
  const relation = page.getByRole('table', { name: '선후행 관계' });
  const row = relation.locator('tbody tr').last();
  await row.getByRole('combobox', { name: '선행 Activity' }).selectOption(first.id);
  await row.getByRole('combobox', { name: '후행 Activity' }).selectOption(second.id);
  await row.getByRole('spinbutton', { name: 'Lag (일)' }).fill('2');
  await row.getByRole('button', { name: '추가' }).click();
  await expect(relation.locator('tbody tr')).toHaveCount(2);
  const saved = await request.get('/api?project=' + encodeURIComponent(original.project.id));
  const snapshot: Snapshot = await saved.json();
  expect(snapshot.dependencies[0]).toMatchObject({
    predecessor_id: first.id,
    successor_id: second.id,
    kind: 'FS',
    lag_days: 2,
  });
  expect(snapshot.activities).toEqual(original.activities);
  await expect(page.getByRole('table', { name: 'CPM 계산 결과' })).toBeVisible();
  await relation.getByRole('button', { name: '삭제' }).click();
  await expect(relation.locator('tbody tr')).toHaveCount(1);
});
