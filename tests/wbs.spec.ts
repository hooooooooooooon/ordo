import { test, expect } from '@playwright/test';
import type { Snapshot } from '../app/core/model.ts';

test('WBS workspace creates a node, assigns an activity and navigates grouped schedule', async ({
  page,
  request,
}) => {
  const created = await request.post('/api', {
    data: { op: 'create', name: 'WBS browser', demo: true },
  });
  expect(created.ok()).toBeTruthy();
  const snapshot: Snapshot = await created.json();
  const activity = snapshot.activities[1]!;
  await page.goto('/');
  await page.getByRole('combobox', { name: '프로젝트 선택' }).selectOption(snapshot.project.id);
  await page
    .getByRole('navigation', { name: '작업공간' })
    .getByRole('button', { name: 'WBS', exact: true })
    .click();
  await page.getByRole('button', { name: '+ WBS', exact: true }).click();
  await page.getByLabel('WBS Code', { exact: true }).fill('01');
  await page.getByLabel('명칭', { exact: true }).fill('Design package');
  await page.getByRole('button', { name: 'WBS 저장' }).click();
  await expect(
    page.getByRole('table', { name: 'WBS 계층' }).getByText('Design package'),
  ).toBeVisible();
  const table = page.getByRole('table', { name: 'Activity WBS 분류' });
  const row = table.getByRole('row').filter({ hasText: activity.name });
  await row.getByRole('textbox', { name: activity.name + ' Activity Code' }).fill('A100');
  await row
    .getByRole('combobox', { name: activity.name + ' WBS' })
    .selectOption({ label: '01 · Design package' });
  await row.getByRole('button', { name: '저장', exact: true }).click();
  await expect(row.getByRole('button', { name: '저장', exact: true })).toBeDisabled();
  const current = await request.get('/api?project=' + encodeURIComponent(snapshot.project.id));
  const persisted: Snapshot = await current.json();
  expect(persisted.activityControls.find((c) => c.activity_id === activity.id)).toMatchObject({
    activity_code: 'A100',
    wbs_id: persisted.wbs[0]!.id,
  });
  await page
    .getByRole('navigation', { name: '작업공간' })
    .getByRole('button', { name: 'Master Schedule', exact: true })
    .click();
  await page.getByRole('combobox', { name: '간트 그룹 기준' }).selectOption('wbs');
  await expect(
    page
      .locator('.gantt [data-frozen-layer="labels"]')
      .getByText('01 · Design package', { exact: false }),
  ).toHaveCount(1);
  await expect(page.locator('.gantt [data-id="' + activity.id + '"]')).toBeVisible();
});

test('create directly inside a WBS and retain assignment through schedule undo and redo', async ({
  page,
  request,
}) => {
  const response = await request.post('/api', {
    data: { op: 'create', name: 'WBS direct creation', demo: true },
  });
  expect(response.ok()).toBeTruthy();
  const created: Snapshot = await response.json();
  const pid = created.project.id;
  const saved = await request.post('/api', {
    data: {
      op: 'wbs_save',
      project: pid,
      revision: created.project.revision,
      patch: {
        id: 'direct-wbs',
        parent_id: null,
        code: '01',
        name: 'Direct package',
        sort_order: 0,
      },
    },
  });
  expect(saved.ok()).toBeTruthy();
  async function read(): Promise<Snapshot> {
    const r = await request.get('/api?project=' + encodeURIComponent(pid));
    expect(r.ok()).toBeTruthy();
    return r.json();
  }
  await page.goto('/');
  await page.getByRole('combobox', { name: '프로젝트 선택' }).selectOption(pid);
  const nav = page.getByRole('navigation', { name: '작업공간' });
  await nav.getByRole('button', { name: 'WBS', exact: true }).click();
  await page.getByRole('button', { name: 'Direct package Activity 추가' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('WBS', { exact: true })).toHaveValue('direct-wbs');
  await dialog.getByLabel('업무명').fill('Direct activity');
  await dialog.getByLabel('공종').selectOption('기계');
  await dialog.getByRole('button', { name: '저장', exact: true }).click();
  await expect(dialog).toHaveCount(0);
  const after = await read();
  const activity = after.activities.find((a) => a.name === 'Direct activity')!;
  expect(activity.group_name).toBe('기계');
  expect(after.activityControls.find((c) => c.activity_id === activity.id)?.wbs_id).toBe(
    'direct-wbs',
  );
  await nav.getByRole('button', { name: 'Master Schedule', exact: true }).click();
  await page.getByRole('combobox', { name: '간트 그룹 기준' }).selectOption('wbs');
  const bar = page.locator('[data-id="' + activity.id + '"]');
  await expect(bar).toBeVisible();
  await page.getByRole('button', { name: '↶ 실행 취소' }).click();
  await expect(bar).toHaveCount(0);
  await page.getByRole('button', { name: '↷ 다시 실행' }).click();
  await expect(bar).toBeVisible();
  expect((await read()).activityControls.find((c) => c.activity_id === activity.id)?.wbs_id).toBe(
    'direct-wbs',
  );
});
