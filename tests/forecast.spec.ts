import { test, expect } from '@playwright/test';
import { fromDay, type Snapshot } from '../app/core/model.ts';

test('saved forecast reopens frozen calculation after Data Date changes', async ({
  page,
  request,
}) => {
  const response = await request.post('/api', {
    data: { op: 'create', name: 'Forecast UI', demo: true },
  });
  expect(response.ok()).toBeTruthy();
  const created: Snapshot = await response.json();
  const pid = created.project.id;
  const day = created.activities[1]!.start_day;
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
  await page.getByRole('button', { name: 'Data Date 저장' }).click();
  await expect.poll(async () => (await read()).dataDate).toBe(day);
  await nav.getByRole('button', { name: 'Statused CPM', exact: true }).click();
  await page.getByRole('button', { name: 'Forecast 저장', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Forecast 명칭').fill('Frozen forecast');
  await dialog.getByRole('button', { name: '확인', exact: true }).click();
  await expect.poll(async () => (await read()).forecastRevisions?.length).toBe(1);
  const saved = await read();
  expect(saved.activities).toEqual(created.activities);
  const row = page.getByRole('table', { name: '저장 Forecast 목록' }).getByRole('row', {
    name: /Frozen forecast/,
  });
  await expect(row).toContainText('일치');
  await nav.getByRole('button', { name: 'Project Controls', exact: true }).click();
  await page.getByLabel('Data Date', { exact: true }).fill(fromDay(day + 1));
  await page.getByRole('button', { name: 'Data Date 저장' }).click();
  await expect.poll(async () => (await read()).dataDate).toBe(day + 1);
  await nav.getByRole('button', { name: 'Statused CPM', exact: true }).click();
  await expect(row).toContainText('입력 변경');
  await row.getByRole('button', { name: '재개방' }).click();
  await expect(page.getByText('Data Date: ' + fromDay(day), { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Forecast 저장', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: '현재 계산', exact: true }).click();
  await expect(page.getByText('Data Date: ' + fromDay(day + 1), { exact: true })).toBeVisible();
  expect((await read()).forecastRevisions).toEqual(saved.forecastRevisions);
});

test('explicit forecast apply changes plan once and preserves frozen revision', async ({
  page,
  request,
}) => {
  const response = await request.post('/api', {
    data: { op: 'create', name: 'Apply UI', demo: true },
  });
  expect(response.ok()).toBeTruthy();
  let current: Snapshot = await response.json();
  const pid = current.project.id;
  const day = current.activities[1]!.start_day + 2;
  for (const command of [
    { op: 'data_date', data_date: day },
    { op: 'forecast_save', name: 'Apply candidate' },
  ]) {
    const r = await request.post('/api', {
      data: { ...command, project: pid, revision: current.project.revision },
    });
    expect(r.ok()).toBeTruthy();
    current = await r.json();
  }
  const before = current;
  async function read(): Promise<Snapshot> {
    const r = await request.get('/api?project=' + encodeURIComponent(pid));
    expect(r.ok()).toBeTruthy();
    return r.json();
  }
  await page.goto('/');
  await page.getByRole('combobox', { name: '프로젝트 선택' }).selectOption(pid);
  const nav = page.getByRole('navigation', { name: '작업공간' });
  await nav.getByRole('button', { name: 'Statused CPM', exact: true }).click();
  await page.getByRole('button', { name: '재개방', exact: true }).click();
  const apply = page.getByRole('button', { name: '계획 일정 적용', exact: true });
  await expect(apply).toBeEnabled();
  await apply.click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: '취소', exact: true }).click();
  expect((await read()).project.revision).toBe(before.project.revision);
  await apply.click();
  await dialog.getByRole('button', { name: '적용 확인', exact: true }).click();
  await expect.poll(async () => (await read()).forecastApplications?.length).toBe(1);
  const saved = await read();
  expect(saved.project.revision).toBe(before.project.revision + 1);
  expect(saved.activities).not.toEqual(before.activities);
  expect(saved.activityProgress).toEqual(before.activityProgress);
  expect(saved.baselines).toEqual(before.baselines);
  expect(saved.forecastRevisions).toEqual(before.forecastRevisions);
  await expect(apply).toBeDisabled();
});
