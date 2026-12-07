import { test, expect } from '@playwright/test';
import type { Snapshot } from '../app/core/model.ts';

test('calendar selection and explicit CPM application preserve preview boundary and support undo', async ({
  page,
  request,
}) => {
  const response = await request.post('/api', {
    data: { op: 'create', name: 'Calendar CPM', demo: true },
  });
  expect(response.ok()).toBeTruthy();
  const created: Snapshot = await response.json();
  const pid = created.project.id;
  async function read(): Promise<Snapshot> {
    const r = await request.get('/api?project=' + encodeURIComponent(pid));
    expect(r.ok()).toBeTruthy();
    return r.json();
  }
  await page.goto('/');
  await page.getByRole('combobox', { name: '프로젝트 선택' }).selectOption(pid);
  const nav = page.getByRole('navigation', { name: '작업공간' });
  await nav.getByRole('button', { name: 'Calendars', exact: true }).click();
  await page.getByRole('button', { name: '+ Calendar', exact: true }).click();
  await page.getByLabel('Calendar 명칭').fill('Work week');
  await page.getByRole('button', { name: 'Calendar 저장' }).click();
  await expect(
    page.getByRole('table', { name: 'Calendar 목록' }).getByText('Work week'),
  ).toBeVisible();
  await page.getByLabel('프로젝트 기본 Calendar').selectOption({ label: 'Work week' });
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: '확인', exact: true }).click();
  await expect.poll(async () => (await read()).defaultCalendarId).not.toBeNull();
  const before = await read();
  expect(before.activities).toEqual(created.activities);
  await nav.getByRole('button', { name: 'CPM', exact: true }).click();
  const apply = page.getByRole('button', { name: /계산 일정 적용/ });
  await expect(apply).toBeEnabled();
  expect((await read()).project.revision).toBe(before.project.revision);
  await apply.click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: '확인', exact: true }).click();
  await expect.poll(async () => (await read()).project.revision).toBe(before.project.revision + 1);
  await expect(nav.getByRole('button', { name: 'Master Schedule', exact: true })).toBeEnabled();
  const applied = await read();
  expect(applied.activities).not.toEqual(before.activities);
  await nav.getByRole('button', { name: 'Master Schedule', exact: true }).click();
  await page.getByRole('button', { name: '↶ 실행 취소' }).click();
  await expect.poll(async () => (await read()).activities).toEqual(before.activities);
});
