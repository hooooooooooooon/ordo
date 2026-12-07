import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { readWorkbookPackage } from './workbook-package.ts';
import { toDay, type Snapshot } from '../app/core/model.ts';

test('report uses saved printable rows and excludes editor chrome in multipage print', async ({
  page,
  request,
}) => {
  const created = await request.post('/api', { data: { op: 'create', name: 'Print register' } });
  expect(created.ok()).toBeTruthy();
  const p: Snapshot = await created.json();
  const saved = await request.post('/api', {
    data: {
      op: 'save',
      table: 'activities',
      project: p.project.id,
      revision: p.project.revision,
      patches: Array.from({ length: 120 }, (_, i) => ({
        id: p.project.id + '-' + i,
        name: 'Print activity ' + i,
        group_name: '건축',
        start_day: 100 + i,
        end_day: 102 + i,
        sort_order: i,
        printable: i === 1 ? 0 : 1,
        applicable: i === 2 ? 0 : 1,
      })),
    },
  });
  expect(saved.ok()).toBeTruthy();
  const persisted: Snapshot = await saved.json();
  await page.goto('/');
  await page.getByRole('combobox', { name: '프로젝트 선택' }).selectOption(p.project.id);
  const nav = page.getByRole('navigation', { name: '작업공간' });
  await nav.getByRole('button', { name: '출력', exact: true }).click();
  const report = page.getByRole('article', { name: '계획 일정표' });
  await expect(report.locator('[data-report-activity]')).toHaveCount(118);
  await expect(report.getByText('Print activity 1', { exact: true })).toHaveCount(0);
  await expect(report.getByText('Print activity 2', { exact: true })).toHaveCount(0);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Excel 일정표 내보내기' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe(
    'ORDO-schedule-r' + persisted.project.revision + '.xlsx',
  );
  const parts = readWorkbookPackage(await readFile(await download.path()));
  const register = parts.get('xl/worksheets/sheet2.xml')!;
  expect(register).toContain('<dimension ref="A1:H119"/>');
  expect(register).toContain('Print activity 0</t>');
  expect(register).not.toContain('Print activity 1</t>');
  expect(register).not.toContain('Print activity 2</t>');
  expect(register).toContain('Print activity 119</t>');
  expect(parts.get('xl/workbook.xml')).toContain("'Schedule Register'!$A$1:$H$119");
  await page.emulateMedia({ media: 'print' });
  await expect(nav).toBeHidden();
  await expect(report).toBeVisible();
  const pdf = await page.pdf({ preferCSSPageSize: true });
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  expect((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) ?? []).length).toBeGreaterThan(1);
  await page.emulateMedia({ media: 'screen' });
  await page.getByRole('button', { name: '그래픽 간트 보기' }).click();
  const graphic = page.getByRole('article', { name: '그래픽 간트' });
  await expect(graphic.locator('svg.graphic-report-page')).toHaveCount(5);
  await expect(graphic.locator('[data-graphic-activity]')).toHaveCount(118);
  await expect(graphic.locator('[data-graphic-bar="planned"]')).toHaveCount(118);
  await expect(graphic.locator('[data-graphic-activity="' + p.project.id + '-1"]')).toHaveCount(0);
  await page.emulateMedia({ media: 'print' });
  await expect(nav).toBeHidden();
  const graphicalPdf = await page.pdf({ preferCSSPageSize: true });
  expect(graphicalPdf.subarray(0, 5).toString()).toBe('%PDF-');
  expect((graphicalPdf.toString('latin1').match(/\/Type\s*\/Page\b/g) ?? []).length).toBe(5);
  await page.emulateMedia({ media: 'screen' });
  await page.getByRole('combobox', { name: '보고서 페이지 행 수' }).selectOption('12');
  await expect(graphic.locator('svg.graphic-report-page')).toHaveCount(10);
  await expect(graphic.locator('[data-graphic-activity]')).toHaveCount(118);
  await page.emulateMedia({ media: 'print' });
  const compactPdf = await page.pdf({ preferCSSPageSize: true });
  expect((compactPdf.toString('latin1').match(/\/Type\s*\/Page\b/g) ?? []).length).toBe(10);
  const current = await request.get('/api?project=' + encodeURIComponent(p.project.id));
  expect(await current.json()).toEqual(persisted);
});

test('graphical output selects saved comparison layers without writing the project', async ({
  page,
  request,
}) => {
  const created = await request.post('/api', { data: { op: 'create', name: 'Graphic layers' } });
  expect(created.ok()).toBeTruthy();
  let p: Snapshot = await created.json();
  const command = async (op: string, fields: object = {}) => {
    const r = await request.post('/api', {
      data: { op, project: p.project.id, revision: p.project.revision, ...fields },
    });
    expect(r.ok()).toBeTruthy();
    p = await r.json();
  };
  const day = toDay('2028-02-10');
  const a = p.project.id + '-a';
  const b = p.project.id + '-b';
  await command('save', {
    table: 'activities',
    patches: [
      { id: a, name: '완료 업무', group_name: '건축', start_day: day - 4, end_day: day - 2 },
      { id: b, name: '후속 업무', group_name: '건축', start_day: day + 4, end_day: day + 8 },
    ],
  });
  await command('data_date', { data_date: day });
  await command('progress_save', {
    patch: {
      activity_id: a,
      actual_start: day - 4,
      actual_finish: day - 2,
      original_duration: 2,
      remaining_duration: 0,
      progress: 100,
      activity_status: 'complete',
    },
  });
  await command('baseline_create', { name: 'Baseline evidence' });
  await command('forecast_save', { name: 'Forecast evidence' });
  await command('save', {
    table: 'activities',
    patches: [{ id: b, start_day: day + 10, end_day: day + 14 }],
  });
  await page.goto('/');
  await page.getByRole('combobox', { name: '프로젝트 선택' }).selectOption(p.project.id);
  await page
    .getByRole('navigation', { name: '작업공간' })
    .getByRole('button', { name: '출력', exact: true })
    .click();
  await page.getByRole('button', { name: '그래픽 간트 보기' }).click();
  const graphic = page.getByRole('article', { name: '그래픽 간트' });
  await expect(graphic.locator('[data-graphic-layer]')).toHaveCount(0);
  await page.getByRole('combobox', { name: '보고서 Baseline' }).selectOption(p.baselines[0]!.id);
  await page.getByRole('checkbox', { name: 'Actual', exact: true }).check();
  await page
    .getByRole('combobox', { name: '보고서 Forecast' })
    .selectOption(p.forecastRevisions![0]!.id);
  await expect(graphic.locator('[data-graphic-layer="baseline"]')).toHaveCount(2);
  await expect(graphic.locator('[data-graphic-layer="actual"]')).toHaveCount(1);
  await expect(graphic.locator('[data-graphic-layer="forecast"]')).toHaveCount(1);
  await expect(graphic.locator('[data-graphic-source-policy]')).toHaveText('retained-logic-v1');
  const row = graphic.locator('[data-graphic-activity="' + b + '"]');
  const planned = await row.locator('[data-graphic-bar="planned"] rect').first().getAttribute('x');
  const forecast = await row.locator('[data-graphic-layer="forecast"] rect').getAttribute('x');
  expect(Number(forecast)).toBeLessThan(Number(planned));
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('combobox', { name: '보고서 Baseline' })).toBeHidden();
  const pdf = await page.pdf({ preferCSSPageSize: true });
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  const current = await request.get('/api?project=' + encodeURIComponent(p.project.id));
  expect(await current.json()).toEqual(p);
});
