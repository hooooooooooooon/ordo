import { test, expect } from '@playwright/test';
import { fromDay, type Snapshot } from '../app/core/model.ts';

test('constraint editor persists a date and exposes a read-only constrained CPM preview', async ({
  page,
  request,
}) => {
  const response = await request.post('/api', {
    data: { op: 'create', name: 'Constraint UI', demo: true },
  });
  expect(response.ok()).toBeTruthy();
  const created: Snapshot = await response.json();
  const activity = created.activities.find((a) => !a.milestone)!;
  const pid = created.project.id;
  async function read(): Promise<Snapshot> {
    const r = await request.get('/api?project=' + encodeURIComponent(pid));
    expect(r.ok()).toBeTruthy();
    return r.json();
  }
  await page.goto('/');
  await page.getByRole('combobox', { name: '프로젝트 선택' }).selectOption(pid);
  const nav = page.getByRole('navigation', { name: '작업공간' });
  await nav.getByRole('button', { name: 'Project Controls', exact: true }).click();
  await page.getByLabel('Activity', { exact: true }).selectOption(activity.id);
  await page
    .getByLabel('Start No Earlier Than', { exact: true })
    .fill(fromDay(activity.start_day + 2));
  await page.getByRole('button', { name: '제약조건 저장', exact: true }).click();
  await expect.poll(async () => (await read()).activityConstraints?.length).toBe(1);
  const saved = await read();
  expect(saved.activities).toEqual(created.activities);
  expect(saved.activityConstraints?.[0]?.day).toBe(activity.start_day + 2);
  await nav.getByRole('button', { name: 'CPM', exact: true }).click();
  await expect(page.getByRole('table', { name: '제약조건 위반' })).toBeVisible();
  await expect(page.getByRole('button', { name: /계산 일정 적용/ })).toBeDisabled();
  await nav.getByRole('button', { name: 'Project Controls', exact: true }).click();
  await page.getByLabel('Activity', { exact: true }).selectOption(activity.id);
  await expect(page.getByLabel('Start No Earlier Than', { exact: true })).toHaveValue(
    fromDay(activity.start_day + 2),
  );
  await page.getByLabel('Start No Earlier Than', { exact: true }).fill('');
  await page.getByRole('button', { name: '제약조건 저장', exact: true }).click();
  await expect.poll(async () => (await read()).activityConstraints?.length).toBe(0);
});
