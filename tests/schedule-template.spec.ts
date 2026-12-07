import { test, expect } from '@playwright/test';
import type { Snapshot } from '../app/core/model.ts';

test('generate a DC schedule from the WBS workspace without manual activity entry', async ({
  page,
  request,
}) => {
  const response = await request.post('/api', {
    data: { op: 'create', name: 'DC template browser' },
  });
  expect(response.ok()).toBeTruthy();
  const initial: Snapshot = await response.json();
  const pid = initial.project.id;
  async function read(): Promise<Snapshot> {
    const result = await request.get('/api?project=' + encodeURIComponent(pid));
    expect(result.ok()).toBeTruthy();
    return result.json();
  }
  await page.goto('/');
  await page.getByRole('combobox', { name: '프로젝트 선택' }).selectOption(pid);
  const nav = page.getByRole('navigation', { name: '작업공간' });
  await nav.getByRole('button', { name: 'WBS', exact: true }).click();
  const generate = page.getByRole('button', { name: '표준 공정 생성' });
  await generate.click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('표준 공정 버전').selectOption('1');
  await dialog.getByLabel('착수 기준일').fill('2026-12-07');
  await dialog.getByLabel('건축심의 업무 포함').check();
  await expect(dialog.getByText('WBS 16 · Activity 41 · 관계 64')).toBeVisible();
  await dialog.getByRole('button', { name: '취소', exact: true }).click();
  expect(await read()).toEqual(initial);
  await generate.click();
  await dialog.getByLabel('표준 공정 버전').selectOption('1');
  await dialog.getByLabel('착수 기준일').fill('2026-12-07');
  await dialog.getByLabel('건축심의 업무 포함').check();
  await dialog.getByRole('button', { name: '표준 공정 적용' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(generate).toBeDisabled();
  const saved = await read();
  expect(saved.project.revision).toBe(initial.project.revision + 1);
  expect(saved.activities).toHaveLength(41);
  expect(saved.dependencies).toHaveLength(64);
  expect(saved.checklists).toHaveLength(181);
  expect(saved.links).toHaveLength(115);
  await page.getByRole('button', { name: '기존 일정 표준 비교' }).click();
  await dialog.getByLabel('표준 공정 버전').selectOption('1');
  await dialog.getByLabel('건축심의 업무 포함').check();
  await expect(dialog.getByLabel('표준 비교 결과')).toContainText('누락 0 · 검토 0');
  await expect(dialog.getByRole('button', { name: '표준 공정 적용' })).toBeDisabled();
  await dialog.getByRole('button', { name: '취소', exact: true }).click();
  expect(await read()).toEqual(saved);
  await nav.getByRole('button', { name: 'Master Schedule', exact: true }).click();
  await page.getByRole('combobox', { name: '간트 그룹 기준' }).selectOption('wbs');
  const activity = saved.activities.find((a) => a.name === '전기 기본설계·용량·계통')!;
  await expect(page.locator('.gantt [data-id="' + activity.id + '"]')).toBeVisible();
});

test('detailed profile selects cooling, certification and working durations before applying', async ({
  page,
  request,
}) => {
  const response = await request.post('/api', {
    data: { op: 'create', name: 'Detailed DC browser' },
  });
  expect(response.ok()).toBeTruthy();
  const initial: Snapshot = await response.json();
  await page.goto('/');
  await page.getByRole('combobox', { name: '프로젝트 선택' }).selectOption(initial.project.id);
  await page
    .getByRole('navigation', { name: '작업공간' })
    .getByRole('button', { name: 'Master Schedule', exact: true })
    .click();
  await page.getByRole('button', { name: '표준 공정 생성' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('착수 기준일').fill('2026-12-05');
  await dialog.getByLabel('냉각 방식').selectOption('liquid');
  await dialog.getByLabel('선택 인증 업무 포함').check();
  await expect(dialog.getByLabel('주5일 기본 Calendar 생성')).toBeChecked();
  await dialog.getByText('업무 기간 조정 (근무일)', { exact: true }).click();
  await dialog.getByLabel('K10 기간').fill('11');
  await expect(dialog.getByLabel('K10 기간')).toHaveValue('11');
  await dialog.getByRole('button', { name: '표준 공정 적용' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('combobox', { name: '간트 그룹 기준' })).toHaveValue('wbs');
  await expect(page.getByRole('checkbox', { name: 'CPM 주공정' })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: '선후행 연결' })).toBeChecked();
  await expect(page.locator('.gantt [stroke="var(--chart-critical)"]').first()).toBeVisible();
  const res = await request.get('/api?project=' + encodeURIComponent(initial.project.id));
  const saved: Snapshot = await res.json();
  expect(saved.activities.length).toBeGreaterThan(60);
  expect(saved.checklists.length).toBeGreaterThan(290);
  expect(saved.activities.some((a) => a.name.includes('CDU 인터페이스'))).toBeTruthy();
  expect(saved.activities.some((a) => a.name.includes('선택 인증'))).toBeTruthy();
  expect(saved.dependencies.some((d) => d.kind === 'SS')).toBeTruthy();
  expect(saved.dependencies.some((d) => d.kind === 'FF')).toBeTruthy();
  expect(saved.calendars[0]?.week_mask).toBe(31);
  expect(saved.project.revision).toBe(initial.project.revision + 1);
});
