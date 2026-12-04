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
