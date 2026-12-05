import { test, expect } from '@playwright/test';
import { fromDay, type Snapshot } from '../app/core/model.ts';

test('project target is explicit, affects both CPM previews and never moves the plan', async ({
  page,
  request,
}) => {
  const response = await request.post('/api', {
    data: { op: 'create', name: 'Target finish UI', demo: true },
  });
  expect(response.ok()).toBeTruthy();
  const created: Snapshot = await response.json();
  const pid = created.project.id;
  const day = created.activities[0]!.start_day;
  async function read(): Promise<Snapshot> {
    const r = await request.get('/api?project=' + encodeURIComponent(pid));
    expect(r.ok()).toBeTruthy();
    return r.json();
  }
  await page.goto('/');
  await page.getByRole('combobox', { name: '프로젝트 선택' }).selectOption(pid);
  const nav = page.getByRole('navigation', { name: '작업공간' });
  await nav.getByRole('button', { name: 'Project Controls', exact: true }).click();
  await page.getByLabel('Data Date', { exact: true }).fill(fromDay(day));
  await page.getByRole('button', { name: 'Data Date 저장', exact: true }).click();
  await expect.poll(async () => (await read()).dataDate).toBe(day);
  await page.getByLabel('목표 종료 경계일', { exact: true }).fill(fromDay(day));
  await page.getByRole('button', { name: '목표 종료일 저장', exact: true }).click();
  await expect.poll(async () => (await read()).targetFinishDay).toBe(day);
  expect((await read()).activities).toEqual(created.activities);
  await nav.getByRole('button', { name: 'CPM', exact: true }).click();
  await expect(page.getByRole('columnheader', { name: '목표 Negative Float' })).toBeVisible();
  await expect(page.getByRole('button', { name: /계산 일정 적용/ })).toBeDisabled();
  await nav.getByRole('button', { name: 'Statused CPM', exact: true }).click();
  await expect(page.getByRole('columnheader', { name: '목표 Negative Float' })).toBeVisible();
  await page.getByRole('button', { name: 'Forecast 저장', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Forecast 명칭').fill('Deadline revision');
  await dialog.getByRole('button', { name: '확인', exact: true }).click();
  await expect.poll(async () => (await read()).forecastRevisions?.length).toBe(1);
  await nav.getByRole('button', { name: 'Project Controls', exact: true }).click();
  await page.getByRole('button', { name: '목표 종료일 해제', exact: true }).click();
  await expect.poll(async () => (await read()).targetFinishDay).toBeNull();
  await nav.getByRole('button', { name: 'Statused CPM', exact: true }).click();
  await expect(page.getByRole('columnheader', { name: '목표 Negative Float' })).toHaveCount(0);
  await page.getByRole('button', { name: '재개방', exact: true }).click();
  await expect(page.getByRole('columnheader', { name: '목표 Negative Float' })).toBeVisible();
  expect((await read()).activities).toEqual(created.activities);
});
