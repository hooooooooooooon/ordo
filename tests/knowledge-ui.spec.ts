import { test, expect } from '@playwright/test';
import type { Snapshot, LibraryDefinition } from '../app/core/model.ts';

test('Library import, project checklist decisions and explicit upgrade preserve execution data', async ({
  page,
  request,
}) => {
  const response = await request.post('/api', {
    data: { op: 'create', name: 'Knowledge UI test', demo: true },
  });
  expect(response.ok()).toBeTruthy();
  const p: Snapshot = await response.json();
  const created = await request.post('/api', {
    data: {
      op: 'library_save',
      group_name: '건축',
      section: 'UI 시험',
      title: 'ORDO 검증 정의',
      metadata: { guidance: '원본 가이드' },
    },
  });
  expect(created.ok()).toBeTruthy();
  const definition: LibraryDefinition = await created.json();
  await page.goto('/');
  await page.getByRole('combobox', { name: '프로젝트 선택' }).selectOption(p.project.id);
  const nav = page.getByRole('navigation', { name: '작업공간' });
  await nav.getByRole('button', { name: 'Library', exact: true }).click();
  await page.getByRole('searchbox', { name: '라이브러리 검색' }).fill(definition.template_key);
  const lib = page.getByRole('table', { name: '지식 라이브러리' });
  await lib.getByRole('button', { name: '적용', exact: true }).click();
  await expect(lib.getByText('사용자 v1', { exact: true })).toHaveCount(2);
  await nav.getByRole('button', { name: '공종별 체크리스트', exact: true }).click();
  await page.getByRole('searchbox', { name: '체크리스트 검색' }).fill(definition.title);
  const row = page.getByRole('table', { name: '프로젝트 체크리스트' }).locator('tbody tr').first();
  await row.getByRole('textbox', { name: '결정값' }).fill('확정 값');
  await row.getByRole('button', { name: '저장', exact: true }).click();
  await expect(page.locator('.revision-label')).toHaveText('SQLite · r' + (p.project.revision + 2));
  const updated = await request.post('/api', {
    data: {
      op: 'library_save',
      template_key: definition.template_key,
      expected_version: 1,
      group_name: '건축',
      section: 'UI 시험',
      title: 'ORDO 검증 정의 v2',
      metadata: { guidance: '갱신 가이드' },
    },
  });
  expect(updated.ok()).toBeTruthy();
  await nav.getByRole('button', { name: 'Library', exact: true }).click();
  await page.getByRole('searchbox', { name: '라이브러리 검색' }).fill(definition.template_key);
  await lib.getByRole('button', { name: '버전 비교 / 적용' }).click();
  await page
    .getByRole('dialog', { name: '버전 비교 / 적용' })
    .getByRole('button', { name: '적용', exact: true })
    .click();
  await expect(page.getByRole('dialog', { name: '버전 비교 / 적용' })).toHaveCount(0);
  const snapshot: Snapshot = await (
    await request.get('/api?project=' + encodeURIComponent(p.project.id))
  ).json();
  expect(snapshot.checklists.find((c) => c.template_key === definition.template_key)).toMatchObject(
    { source_version: 2, title: 'ORDO 검증 정의 v2', value: '확정 값' },
  );
});
