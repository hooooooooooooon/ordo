import test from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { toDay } from '../app/core/model.ts';
import type { ScheduleReport } from '../app/core/schedule-report.ts';
import { buildScheduleWorkbook } from '../app/core/schedule-workbook.ts';
import { readWorkbookPackage } from './workbook-package.ts';

test('native workbook contains real merged schedule cells, exact dates and print definitions', () => {
  const report: ScheduleReport = {
    projectId: 'fixture',
    projectName: '설계 & <Report>',
    revision: 12,
    dataDate: toDay('2028-02-01'),
    rows: [
      {
        id: 'a',
        wbsCode: '01',
        activityCode: 'A100',
        discipline: '건축',
        name: '=1+1 & <설계>',
        start: toDay('2028-01-31'),
        end: toDay('2028-02-04'),
        milestone: false,
      },
      {
        id: 'b',
        wbsCode: '02',
        activityCode: 'M200',
        discipline: '기계',
        name: 'Milestone',
        start: toDay('2028-03-01'),
        end: toDay('2028-03-01'),
        milestone: true,
      },
    ],
  };
  const before = structuredClone(report);
  const bytes = buildScheduleWorkbook(report);
  const parts = readWorkbookPackage(bytes);
  assert.equal(parts.size, 7);
  assert.ok(parts.has('[Content_Types].xml'));
  assert.ok(parts.has('_rels/.rels'));
  assert.ok(parts.has('xl/_rels/workbook.xml.rels'));
  const schedule = parts.get('xl/worksheets/sheet1.xml')!;
  const register = parts.get('xl/worksheets/sheet2.xml')!;
  const workbook = parts.get('xl/workbook.xml')!;
  for (const range of ['E4:L4', 'M4:T4', 'U4:AB4', 'E5:F5', 'L7:M7'])
    assert.ok(schedule.includes('<mergeCell ref="' + range + '"/>'));
  assert.ok(schedule.includes('<c r="U8" s="3" t="inlineStr">'));
  assert.ok(schedule.includes('◆'));
  assert.ok(schedule.includes('paperSize="8" orientation="landscape"'));
  assert.ok(schedule.includes('topLeftCell="E7"'));
  assert.ok(workbook.includes("'Master Schedule'!$A$1:$AB$8"));
  assert.ok(workbook.includes("'Master Schedule'!$1:$6"));
  assert.ok(register.includes('=1+1 &amp; &lt;설계&gt;'));
  assert.ok(!schedule.includes('<f>') && !register.includes('<f>'));
  assert.ok(register.includes('<c r="E2" s="6"><v>' + (report.rows[0]!.start + 25569) + '</v>'));
  assert.ok(register.includes('<c r="F2" s="6"><v>' + (report.rows[0]!.end + 25569) + '</v>'));
  assert.ok(register.includes('<c r="G2" s="0"><v>4</v>'));
  assert.ok(register.includes('<c r="G3" s="0"><v>0</v>'));
  assert.deepEqual(report, before);
  assert.deepEqual(buildScheduleWorkbook(report), bytes);
  // Synthetic fixture only, for independent external-reader verification.
  if (process.env.CI) console.log('XLSX_FIXTURE_GZIP_BASE64 ' + gzipSync(bytes).toString('base64'));
});

test('empty report exports two valid package parts without fabricated rows', () => {
  const report: ScheduleReport = {
    projectId: 'empty',
    projectName: 'Empty',
    revision: 1,
    dataDate: null,
    rows: [],
  };
  const parts = readWorkbookPackage(buildScheduleWorkbook(report));
  assert.ok(parts.get('xl/worksheets/sheet1.xml')!.includes('<dimension ref="A1:D6"/>'));
  assert.ok(parts.get('xl/worksheets/sheet2.xml')!.includes('<dimension ref="A1:H1"/>'));
});
