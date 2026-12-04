import { test, expect } from '@playwright/test';
import { fromDay, type Snapshot } from '../app/core/model.ts';

test('progress and baseline UI persist independently of the plan and render comparison layers', async ({
  page,
  request,
}) => {
  const response = await request.post('/api', {
    data: { op: 'create', name: 'Controls UI', demo: true },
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
  await page.getByLabel('Data Date', { exact: true }).fill(fromDay(activity.start_day + 2));
  await page.getByRole('button', { name: 'Data Date 저장' }).click();
  await expect.poll(async () => (await read()).dataDate).toBe(activity.start_day + 2);
  await page.getByRole('button', { name: '+ Baseline', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Baseline 명칭').fill('Approved');
  await dialog.getByRole('button', { name: '확인', exact: true }).click();
  const baselineTable = page.getByRole('table', { name: 'Baseline 목록' });
  const baselineRow = baselineTable.getByRole('row', { name: /Approved/ });
  await baselineRow.getByRole('button', { name: '비교 선택' }).click();
  await expect.poll(async () => (await read()).activeBaselineId).not.toBeNull();
  const before = await read();
  await page
    .getByRole('table', { name: '진행 및 편차' })
    .getByRole('row', { name: new RegExp(activity.name) })
    .getByRole('button', { name: '상세' })
    .click();
  const editor = page.getByRole('region', { name: '실제 진행 관리' });
  await editor.getByLabel('실제 진행 상태').selectOption('in_progress');
  await editor.getByLabel('Actual Start').fill(fromDay(activity.start_day + 3));
  await editor.getByLabel('Original Duration').fill('21');
  await editor.getByLabel('Remaining Duration').fill('19');
  await editor.getByLabel('Progress (%)').fill('10');
  await editor.getByRole('button', { name: '실제 진행 저장' }).click();
  await expect(editor.getByRole('alert')).toBeVisible();
  expect((await read()).project.revision).toBe(before.project.revision);
  await editor.getByLabel('Actual Start').fill(fromDay(activity.start_day));
  await editor.getByRole('button', { name: '실제 진행 저장' }).click();
  await expect.poll(async () => (await read()).activityProgress.length).toBe(1);
  const saved = await read();
  expect(saved.activities).toEqual(before.activities);
  expect(saved.baselines).toEqual(before.baselines);
  expect(saved.activityProgress[0]?.actual_start).toBe(activity.start_day);
  expect(saved.activityProgress[0]?.progress).toBe(10);
  const actual = page.locator('[data-comparison="actual"][data-activity="' + activity.id + '"]');
  const baseline = page.locator(
    '[data-comparison="baseline"][data-activity="' + activity.id + '"]',
  );
  await expect(actual).toBeAttached();
  await expect(baseline).toBeAttached();
  await expect(page.locator('[data-comparison="data-date"]')).toBeAttached();
  await page.getByRole('checkbox', { name: '잔여 Forecast' }).check();
  await expect(
    page.locator('[data-comparison="forecast"][data-activity="' + activity.id + '"]'),
  ).toBeAttached();
  await nav.getByRole('button', { name: 'Statused CPM', exact: true }).click();
  const calculated = page.getByRole('table', { name: 'Statused CPM 계산 결과' });
  const calculatedRow = calculated.getByRole('row', { name: new RegExp(activity.name) });
  await expect(calculatedRow).toContainText(fromDay(activity.start_day));
  await expect(calculatedRow).toContainText(fromDay(activity.start_day + 2 + 19));
  expect((await read()).project.revision).toBe(saved.project.revision);
  await nav.getByRole('button', { name: 'Project Controls', exact: true }).click();
  await page
    .getByRole('table', { name: '진행 및 편차' })
    .getByRole('row', { name: new RegExp(activity.name) })
    .getByRole('button', { name: '상세' })
    .click();
  await editor.getByRole('button', { name: '실제 진행 기록 초기화' }).click();
  await dialog.getByRole('button', { name: '초기화', exact: true }).click();
  await expect.poll(async () => (await read()).activityProgress.length).toBe(0);
  await expect(actual).toHaveCount(0);
  expect((await read()).baselines).toEqual(before.baselines);
  await nav.getByRole('button', { name: 'Project Controls', exact: true }).click();
  await page.getByRole('button', { name: '비교 해제' }).click();
  await expect.poll(async () => (await read()).activeBaselineId).toBeNull();
  expect((await read()).baselines).toEqual(before.baselines);
});
