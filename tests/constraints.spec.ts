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
  expect((await read()).activities).toEqual(saved.activities);
  expect((await read()).plannedApplications).toEqual([]);
  await nav.getByRole('button', { name: 'Project Controls', exact: true }).click();
  await page.getByLabel('Activity', { exact: true }).selectOption(activity.id);
  await expect(page.getByLabel('Start No Earlier Than', { exact: true })).toHaveValue(
    fromDay(activity.start_day + 2),
  );
  await page.getByLabel('Start No Earlier Than', { exact: true }).fill('');
  await page.getByRole('button', { name: '제약조건 저장', exact: true }).click();
  await expect.poll(async () => (await read()).activityConstraints?.length).toBe(0);
});

test('constrained Planned Apply confirms a separate server audit and rejects an infeasible target', async ({
  page,
  request,
}) => {
  const response = await request.post('/api', {
    data: { op: 'create', name: 'Planned Apply UI' },
  });
  expect(response.ok()).toBeTruthy();
  let snapshot: Snapshot = await response.json();
  const pid = snapshot.project.id;
  const command = async (op: string, fields: object) => {
    const r = await request.post('/api', {
      data: { op, project: pid, revision: snapshot.project.revision, ...fields },
    });
    expect(r.ok()).toBeTruthy();
    snapshot = await r.json();
  };
  const read = async (): Promise<Snapshot> => {
    const r = await request.get('/api?project=' + encodeURIComponent(pid));
    expect(r.ok()).toBeTruthy();
    return r.json();
  };
  const activity = (id: string, start_day: number, end_day: number) => ({
    id,
    name: id,
    group_name: '건축',
    start_day,
    end_day,
  });
  const a = pid + '-a';
  const b = pid + '-b';
  await command('save', {
    table: 'activities',
    patches: [activity(a, 20000, 20002), activity(b, 20002, 20004)],
  });
  await command('save', {
    table: 'dependencies',
    patches: [{ id: pid + '-ab', predecessor_id: a, successor_id: b, kind: 'FS', lag_days: 0 }],
  });
  await command('constraints_save', {
    patch: { activity_id: a, constraints: [{ kind: 'SNET', day: 20003 }] },
  });
  await command('baseline_create', { name: 'Original' });
  const original = snapshot;
  await page.goto('/');
  await page.getByRole('combobox', { name: '프로젝트 선택' }).selectOption(pid);
  await page.getByRole('button', { name: 'CPM', exact: true }).click();
  const apply = page.getByRole('button', { name: /계산 일정 적용/ });
  await expect(apply).toBeEnabled();
  await apply.click();
  await page.getByRole('dialog').getByRole('button', { name: '취소' }).click();
  expect(await read()).toEqual(original);
  await apply.click();
  await page.getByRole('dialog').getByRole('button', { name: '확인' }).click();
  await expect.poll(async () => (await read()).plannedApplications?.length).toBe(1);
  snapshot = await read();
  expect(snapshot.project.revision).toBe(original.project.revision + 1);
  expect(snapshot.activities.find((row) => row.id === a)?.start_day).toBe(20003);
  expect(snapshot.activities.find((row) => row.id === b)?.start_day).toBe(20005);
  expect(snapshot.baselines).toEqual(original.baselines);
  expect(snapshot.forecastApplications).toEqual(original.forecastApplications);
  await expect(apply).toBeDisabled();
  const applicationTable = page.getByRole('table', { name: 'Planned 적용 이력' });
  const reverse = applicationTable.getByRole('button', { name: '역적용', exact: true });
  await expect(reverse).toBeEnabled();
  await reverse.click();
  await page.getByRole('dialog').getByRole('button', { name: '취소' }).click();
  expect(await read()).toEqual(snapshot);
  await reverse.click();
  await page.getByRole('dialog').getByRole('button', { name: '역적용 확인' }).click();
  await expect.poll(async () => (await read()).plannedReversals?.length).toBe(1);
  const restored = await read();
  expect(restored.activities).toEqual(original.activities);
  expect(restored.baselines).toEqual(original.baselines);
  expect(restored.plannedApplications).toEqual(snapshot.plannedApplications);
  expect(restored.project.revision).toBe(snapshot.project.revision + 1);
  await expect(reverse).toBeDisabled();
  await expect(apply).toBeEnabled();
  await apply.click();
  await page.getByRole('dialog').getByRole('button', { name: '확인' }).click();
  await expect.poll(async () => (await read()).plannedApplications?.length).toBe(2);
  snapshot = await read();
  await command('target_finish', { target_finish_day: 20004 });
  await page.reload();
  await page.getByRole('combobox', { name: '프로젝트 선택' }).selectOption(pid);
  await page.getByRole('button', { name: 'CPM', exact: true }).click();
  await expect(apply).toBeDisabled();
  expect((await read()).plannedApplications?.length).toBe(2);
  await expect(reverse).toHaveCount(2);
  for (const button of await reverse.all()) await expect(button).toBeDisabled();
  await page
    .getByRole('table', { name: 'Planned 적용 이력' })
    .getByRole('button', { name: '변경 조회' })
    .first()
    .click();
  const history = page.getByRole('table', { name: 'Planned 적용 변경' });
  await expect(history.getByRole('row')).toHaveCount(3);
  await expect(history.getByRole('cell', { name: fromDay(20000), exact: true })).toBeVisible();
  await expect(
    history
      .getByRole('row')
      .filter({ hasText: b })
      .getByRole('cell', {
        name: fromDay(20005),
        exact: true,
      }),
  ).toBeVisible();
  const reversals = page.getByRole('table', { name: 'Planned 역적용 이력' });
  await reversals.getByRole('button', { name: '복원 조회' }).click();
  const restoration = page.getByRole('table', { name: 'Planned 복원 변경' });
  await expect(restoration.getByRole('row')).toHaveCount(3);
  const restoredRow = restoration.getByRole('row').filter({ hasText: a });
  await expect(restoredRow.getByRole('cell', { name: fromDay(20003), exact: true })).toBeVisible();
  await expect(restoredRow.getByRole('cell', { name: fromDay(20000), exact: true })).toBeVisible();
  expect((await read()).project.revision).toBe(snapshot.project.revision);
});
