import { test, expect } from '@playwright/test';
import type { Snapshot } from '../app/core/model.ts';

test('React records dialog persists new BoD and project rename; cancel preserves project', async ({
  page,
  request,
}) => {
  const r = await request.post('/api', { data: { op: 'create', name: 'Record test', demo: true } });
  expect(r.ok()).toBeTruthy();
  const p: Snapshot = await r.json();
  await page.goto('/');
  await page.getByRole('combobox', { name: '프로젝트 선택' }).selectOption(p.project.id);
  const nav = page.getByRole('navigation');
  await nav.getByRole('button', { name: 'BoD', exact: true }).click();
  await page.getByRole('button', { name: '+ 항목', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '항목 추가' });
  await dialog.getByRole('textbox', { name: '항목명' }).fill('검증 항목');
  await dialog.getByRole('button', { name: '확인' }).click();
  await expect(dialog).toHaveCount(0);
  const table = page.getByRole('table', { name: 'BoD 목록' });
  await expect(table.getByRole('textbox', { name: '항목명' })).toHaveCount(p.bod.length + 1);
  const saved: Snapshot = await (
    await request.get('/api?project=' + encodeURIComponent(p.project.id))
  ).json();
  expect(saved.bod.some((x) => x.title === '검증 항목')).toBeTruthy();
  await nav.getByRole('button', { name: '프로젝트 개요', exact: true }).click();
  await page.getByRole('button', { name: '프로젝트 이름 변경' }).click();
  const rename = page.getByRole('dialog', { name: '프로젝트 이름 변경' });
  await rename.getByRole('textbox', { name: '프로젝트 이름' }).fill('Renamed project');
  await rename.getByRole('button', { name: '확인' }).click();
  await expect(rename).toHaveCount(0);
  await expect(page.locator('.top select option:checked')).toHaveText('Renamed project');
  await page.getByRole('button', { name: '프로젝트 삭제' }).click();
  await page
    .getByRole('dialog', { name: '프로젝트 삭제' })
    .getByRole('button', { name: '취소' })
    .click();
  expect((await request.get('/api?project=' + encodeURIComponent(p.project.id))).ok()).toBeTruthy();
});

test('standard BoD preview and confirmed apply persist exact version', async ({
  page,
  request,
}) => {
  const response = await request.post('/api', { data: { op: 'create', name: 'BoD version test' } });
  const project: Snapshot = await response.json();
  await page.goto('/');
  await page.getByRole('combobox', { name: '프로젝트 선택' }).selectOption(project.project.id);
  await page.getByRole('navigation').getByRole('button', { name: 'BoD', exact: true }).click();
  await page.getByRole('button', { name: 'BoD 정의 선택' }).click();
  const dialog = page.getByRole('dialog', { name: 'BoD 정의 선택' });
  await dialog.getByRole('checkbox', { name: /전산실 설계 바닥하중/ }).check();
  await expect(dialog.getByRole('button', { name: '선택 BoD 적용' })).toBeDisabled();
  await dialog.getByRole('button', { name: '미리보기' }).click();
  await expect(dialog.locator('[aria-label="BoD 적용 미리보기"]').getByText('신규')).toBeVisible();
  await dialog.getByRole('button', { name: '선택 BoD 적용' }).click();
  await expect(dialog).toHaveCount(0);
  const table = page.getByRole('table', { name: 'BoD 목록' });
  await expect(table.getByText('BOD-DC-003 · v1')).toBeVisible();
  const saved: Snapshot = await (
    await request.get('/api?project=' + encodeURIComponent(project.project.id))
  ).json();
  expect(saved.bodBindings?.[0]?.definition_key).toBe('BOD-DC-003');
  expect(saved.bod.find((item) => item.id === saved.bodBindings?.[0]?.bod_id)?.value).toBe('');
});

test('explicit existing BoD mapping keeps selected project value and identity', async ({
  page,
  request,
}) => {
  const response = await request.post('/api', { data: { op: 'create', name: 'Legacy BoD test' } });
  const project: Snapshot = await response.json();
  const legacy = project.bod.find((row) => row.title === 'IT Load')!;
  const edited = await request.post('/api', {
    data: {
      op: 'save',
      project: project.project.id,
      revision: project.project.revision,
      table: 'bod',
      patches: [{ id: legacy.id, value: '3.5' }],
    },
  });
  expect(edited.ok()).toBeTruthy();
  await page.goto('/');
  await page.getByRole('combobox', { name: '프로젝트 선택' }).selectOption(project.project.id);
  await page.getByRole('navigation').getByRole('button', { name: 'BoD', exact: true }).click();
  await page.getByRole('button', { name: 'BoD 정의 선택' }).click();
  const dialog = page.getByRole('dialog', { name: 'BoD 정의 선택' });
  await dialog.getByRole('checkbox', { name: /IT Load/ }).check();
  await dialog.getByRole('button', { name: '미리보기' }).click();
  await expect(dialog.getByText('제목 충돌')).toBeVisible();
  await expect(dialog.getByRole('button', { name: '선택 BoD 적용' })).toBeDisabled();
  await dialog.getByRole('combobox', { name: 'IT Load 연결 대상' }).selectOption(legacy.id);
  await dialog.getByRole('button', { name: '미리보기' }).click();
  await expect(dialog.getByText('기존 항목 연결', { exact: false })).toBeVisible();
  await dialog.getByRole('button', { name: '선택 BoD 적용' }).click();
  await expect(dialog).toHaveCount(0);
  const saved: Snapshot = await (
    await request.get('/api?project=' + encodeURIComponent(project.project.id))
  ).json();
  expect(saved.bod.length).toBe(project.bod.length);
  expect(saved.bodBindings?.[0]?.bod_id).toBe(legacy.id);
  expect(saved.bod.find((row) => row.id === legacy.id)?.value).toBe('3.5');
});

test('local BoD definition creation and version selection are independent of project records', async ({
  page,
  request,
}) => {
  const response = await request.post('/api', { data: { op: 'create', name: 'Local BoD UI' } });
  const project: Snapshot = await response.json();
  await page.goto('/');
  await page.getByRole('combobox', { name: '프로젝트 선택' }).selectOption(project.project.id);
  await page.getByRole('navigation').getByRole('button', { name: 'BoD', exact: true }).click();
  await page.getByRole('button', { name: '로컬 BoD 정의 관리' }).click();
  const editor = page.getByRole('dialog', { name: '로컬 BoD 정의 관리' });
  await editor.getByRole('combobox', { name: '저장 범위' }).selectOption('organization');
  await editor.getByRole('textbox', { name: '정의명' }).fill('Synthetic local UI');
  await editor.getByRole('textbox', { name: '공종' }).fill('기계');
  await editor.getByRole('textbox', { name: '설계단계' }).fill('기본계획');
  await editor.getByRole('textbox', { name: '적용 조건' }).fill('Synthetic applicability');
  await editor.getByRole('textbox', { name: '증빙 요구' }).fill('Synthetic evidence');
  await editor.getByRole('textbox', { name: '승인 요구' }).fill('Synthetic approval');
  await editor.getByRole('button', { name: '정의 저장' }).click();
  await expect(editor).toHaveCount(0);
  const unchanged: Snapshot = await (
    await request.get('/api?project=' + encodeURIComponent(project.project.id))
  ).json();
  expect(unchanged).toEqual(project);
  await page.getByRole('button', { name: 'BoD 정의 선택' }).click();
  const picker = page.getByRole('dialog', { name: 'BoD 정의 선택' });
  await picker.getByRole('checkbox', { name: /Synthetic local UI/ }).check();
  await picker.getByRole('button', { name: '미리보기' }).click();
  await expect(picker.getByRole('button', { name: '선택 BoD 적용' })).toBeEnabled();
  await picker.getByRole('button', { name: '선택 BoD 적용' }).click();
  await expect(picker).toHaveCount(0);
  const saved: Snapshot = await (
    await request.get('/api?project=' + encodeURIComponent(project.project.id))
  ).json();
  expect(saved.bodBindings?.[0]?.definition_key).toMatch(/^BOD-ORGANIZATION-/);
  expect(saved.bod.length).toBe(project.bod.length + 1);
});

test('BoD links to an Activity without changing its schedule or progress', async ({
  page,
  request,
}) => {
  const response = await request.post('/api', {
    data: { op: 'create', name: 'BoD link UI', demo: true },
  });
  const project: Snapshot = await response.json();
  const bod = project.bod.find((row) => row.title === 'IT Load')!;
  const activity = project.activities[0]!;
  await page.goto('/');
  await page.getByRole('combobox', { name: '프로젝트 선택' }).selectOption(project.project.id);
  await page.getByRole('navigation').getByRole('button', { name: 'BoD', exact: true }).click();
  await page.getByRole('button', { name: 'IT Load 연결 관리' }).click();
  const dialog = page.getByRole('dialog', { name: 'BoD 연결 관리' });
  await dialog.getByRole('combobox', { name: '연결 대상' }).selectOption(activity.id);
  await dialog.getByRole('button', { name: '선택 연결' }).click();
  await expect(dialog.getByText('연결 및 영향 검토 (1)')).toBeVisible();
  const saved: Snapshot = await (
    await request.get('/api?project=' + encodeURIComponent(project.project.id))
  ).json();
  expect(saved.bodLinks?.[0]?.bod_id).toBe(bod.id);
  expect(saved.bodLinks?.[0]?.activity_id).toBe(activity.id);
  expect(saved.activities).toEqual(project.activities);
  expect(saved.activityProgress).toEqual(project.activityProgress);
  await dialog.getByRole('button', { name: '연결 해제' }).click();
  await expect(dialog.getByText('연결 및 영향 검토 (0)')).toBeVisible();
});
