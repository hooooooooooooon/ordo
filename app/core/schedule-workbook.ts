import { fromDay, toDay } from './model.ts';
import type { ScheduleReport } from './schedule-report.ts';
import { buildReportTimeline, reportOccupiedSlots } from './schedule-report-timeline.ts';
import { createStoredZip } from './stored-zip.ts';

const declaration = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const pkg = 'http://schemas.openxmlformats.org/package/2006/relationships';

function xml(value: string) {
  let valid = '';
  for (const char of value) {
    const code = char.codePointAt(0)!;
    valid +=
      code === 9 ||
      code === 10 ||
      code === 13 ||
      (code >= 0x20 && code <= 0xd7ff) ||
      (code >= 0xe000 && code <= 0xfffd) ||
      code >= 0x10000
        ? char
        : '\ufffd';
  }
  return valid.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function col(index: number) {
  let result = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26))
    result = String.fromCharCode(65 + ((n - 1) % 26)) + result;
  return result;
}

function textCell(ref: string, text: string, style = 0) {
  // Inline strings are never executable formulas. Escape Excel's own literal
  // escape marker as well as XML characters in user-authored text.
  const value = xml(text.replace(/_x[0-9a-fA-F]{4}_/g, (match) => '_x005F_' + match.slice(1)));
  return (
    '<c r="' +
    ref +
    '" s="' +
    style +
    '" t="inlineStr"><is><t xml:space="preserve">' +
    value +
    '</t></is></c>'
  );
}

function numericCell(ref: string, value: number, style = 0) {
  return '<c r="' + ref + '" s="' + style + '"><v>' + value + '</v></c>';
}

function dateCell(ref: string, day: number) {
  if (day < toDay('1900-01-01')) return textCell(ref, fromDay(day));
  const serial = day + (day < toDay('1900-03-01') ? 25568 : 25569);
  return numericCell(ref, serial, 6);
}

function row(index: number, cells: string[]) {
  return '<row r="' + index + '">' + cells.join('') + '</row>';
}

function columns(widths: number[], slots = 0) {
  return (
    '<cols>' +
    widths
      .map(
        (width, i) =>
          '<col min="' +
          (i + 1) +
          '" max="' +
          (i + 1) +
          '" width="' +
          width +
          '" customWidth="1"/>',
      )
      .join('') +
    (slots
      ? '<col min="' +
        (widths.length + 1) +
        '" max="' +
        (widths.length + slots) +
        '" width="5.5" customWidth="1"/>'
      : '') +
    '</cols>'
  );
}

function worksheet(options: {
  rows: string[];
  lastColumn: string;
  lastRow: number;
  merges: string[];
  columns: string;
  freezeColumns: number;
  freezeRows: number;
}) {
  const { rows, lastColumn, lastRow, merges, freezeColumns, freezeRows } = options;
  const topLeft = col(freezeColumns) + (freezeRows + 1);
  const pane = freezeColumns ? 'bottomRight' : 'bottomLeft';
  return (
    declaration +
    '<worksheet xmlns="' +
    ns +
    '">' +
    '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' +
    '<dimension ref="A1:' +
    lastColumn +
    lastRow +
    '"/>' +
    '<sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane xSplit="' +
    freezeColumns +
    '" ySplit="' +
    freezeRows +
    '" topLeftCell="' +
    topLeft +
    '" activePane="' +
    pane +
    '" state="frozen"/><selection pane="' +
    pane +
    '" activeCell="' +
    topLeft +
    '" sqref="' +
    topLeft +
    '"/></sheetView></sheetViews>' +
    '<sheetFormatPr defaultRowHeight="18"/>' +
    options.columns +
    '<sheetData>' +
    rows.join('') +
    '</sheetData>' +
    (merges.length
      ? '<mergeCells count="' +
        merges.length +
        '">' +
        merges.map((ref) => '<mergeCell ref="' + ref + '"/>').join('') +
        '</mergeCells>'
      : '') +
    '<printOptions horizontalCentered="1"/>' +
    '<pageMargins left="0.25" right="0.25" top="0.35" bottom="0.35" header="0.15" footer="0.15"/>' +
    '<pageSetup paperSize="8" orientation="landscape" fitToWidth="1" fitToHeight="0"/>' +
    '</worksheet>'
  );
}

const styles =
  declaration +
  '<styleSheet xmlns="' +
  ns +
  '">' +
  '<numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy-mm-dd"/></numFmts>' +
  '<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font>' +
  '<font><b/><sz val="11"/><name val="Calibri"/></font>' +
  '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>' +
  '<fills count="4"><fill><patternFill patternType="none"/></fill>' +
  '<fill><patternFill patternType="gray125"/></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FFE7E9ED"/><bgColor indexed="64"/></patternFill></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FF315F85"/><bgColor indexed="64"/></patternFill></fill></fills>' +
  '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>' +
  '<border><left style="thin"><color rgb="FFB8BCC4"/></left><right style="thin"><color rgb="FFB8BCC4"/></right>' +
  '<top style="thin"><color rgb="FFB8BCC4"/></top><bottom style="thin"><color rgb="FFB8BCC4"/></bottom><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="7">' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
  '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
  '<xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
  '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
  '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center"/></xf>' +
  '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>' +
  '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

export const SCHEDULE_WORKBOOK_MIME =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

// Export only saved report rows. The cell grid is a documented approximation;
// the register carries exact dates independently, including exclusive ends.
export function buildScheduleWorkbook(report: ScheduleReport) {
  if (report.rows.length > 1_048_570) throw Error('Excel row limit exceeded');
  const timeline = buildReportTimeline(report);
  const lastColumn = col(3 + timeline.slots.length);
  const lastRow = report.rows.length + 6;
  const merges = ['A1:' + lastColumn + '1', 'A2:' + lastColumn + '2', 'A3:' + lastColumn + '3'];
  const labels = ['WBS', 'Code', '공종', '업무명'];
  const monthCells = labels.map((label, i) => {
    merges.push(col(i) + '4:' + col(i) + '6');
    return textCell(col(i) + '4', label, 1);
  });
  const weekCells: string[] = [];
  const slotCells: string[] = [];
  for (const month of timeline.months) {
    const first = 4 + month.firstSlot;
    monthCells.push(textCell(col(first) + '4', month.label, 1));
    merges.push(col(first) + '4:' + col(first + 7) + '4');
    for (let i = 0; i < 4; i++) {
      const column = first + i * 2;
      weekCells.push(textCell(col(column) + '5', String(i + 1), 1));
      merges.push(col(column) + '5:' + col(column + 1) + '5');
    }
    for (let i = 0; i < 8; i++) {
      const slot = timeline.slots[month.firstSlot + i]!;
      const label =
        Number(fromDay(slot.start).slice(-2)) + '–' + Number(fromDay(slot.end - 1).slice(-2));
      slotCells.push(textCell(col(first + i) + '6', label, 1));
    }
  }
  const rows = [
    row(1, [textCell('A1', report.projectName + ' — Master Schedule', 4)]),
    row(2, [
      textCell(
        'A2',
        'Revision ' +
          report.revision +
          ' / Data Date ' +
          (report.dataDate === null ? '미지정' : fromDay(report.dataDate)),
        5,
      ),
    ]),
    row(3, [
      textCell('A3', '월 8칸 압축 / 겹치는 칸 표시 / 정확한 날짜는 Schedule Register 참조', 5),
    ]),
    row(4, monthCells),
    row(5, weekCells),
    row(6, slotCells),
  ];
  const register = [
    row(
      1,
      [...labels, '계획 착수', '계획 종료 경계', '달력일 기간', '구분'].map((label, i) =>
        textCell(col(i) + '1', label, 1),
      ),
    ),
  ];
  let occupiedCells = 0;
  for (const [i, activity] of report.rows.entries()) {
    const n = i + 7;
    const values = [
      activity.wbsCode ?? '',
      activity.activityCode ?? '',
      activity.discipline,
      activity.name,
    ];
    const cells = values.map((value, j) => textCell(col(j) + n, value));
    const occupied = reportOccupiedSlots(timeline, activity);
    occupiedCells += occupied.end - occupied.first + 12;
    // Avoid pathological browser memory allocation; reject rather than clip.
    if (occupiedCells > 2_000_000) throw Error('Workbook cell capacity exceeded');
    const first = 4 + occupied.first;
    const last = 4 + occupied.end - 1;
    for (let j = first; j <= last; j++) {
      const ref = col(j) + n;
      cells.push(
        j === first
          ? textCell(ref, activity.milestone ? '◆' : activity.name, activity.milestone ? 3 : 2)
          : '<c r="' + ref + '" s="2"/>',
      );
    }
    if (!activity.milestone && last > first) merges.push(col(first) + n + ':' + col(last) + n);
    rows.push(row(n, cells));
    const rn = i + 2;
    register.push(
      row(rn, [
        ...values.map((value, j) => textCell(col(j) + rn, value)),
        dateCell('E' + rn, activity.start),
        dateCell('F' + rn, activity.end),
        numericCell('G' + rn, activity.end - activity.start),
        textCell('H' + rn, activity.milestone ? 'Milestone' : 'Activity'),
      ]),
    );
  }
  const registerLast = report.rows.length + 1;
  const workbook =
    declaration +
    '<workbook xmlns="' +
    ns +
    '" xmlns:r="' +
    rel +
    '">' +
    '<bookViews><workbookView activeTab="0"/></bookViews><sheets>' +
    '<sheet name="Master Schedule" sheetId="1" r:id="rId1"/>' +
    '<sheet name="Schedule Register" sheetId="2" r:id="rId2"/></sheets><definedNames>' +
    '<definedName name="_xlnm.Print_Area" localSheetId="0">\'Master Schedule\'!$A$1:$' +
    lastColumn +
    '$' +
    lastRow +
    '</definedName>' +
    '<definedName name="_xlnm.Print_Titles" localSheetId="0">\'Master Schedule\'!$1:$6</definedName>' +
    '<definedName name="_xlnm.Print_Area" localSheetId="1">\'Schedule Register\'!$A$1:$H$' +
    registerLast +
    '</definedName>' +
    '<definedName name="_xlnm.Print_Titles" localSheetId="1">\'Schedule Register\'!$1:$1</definedName>' +
    '</definedNames></workbook>';
  return createStoredZip({
    '[Content_Types].xml':
      declaration +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
      '<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    '_rels/.rels':
      declaration +
      '<Relationships xmlns="' +
      pkg +
      '">' +
      '<Relationship Id="rId1" Type="' +
      rel +
      '/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml': workbook,
    'xl/_rels/workbook.xml.rels':
      declaration +
      '<Relationships xmlns="' +
      pkg +
      '">' +
      '<Relationship Id="rId1" Type="' +
      rel +
      '/worksheet" Target="worksheets/sheet1.xml"/>' +
      '<Relationship Id="rId2" Type="' +
      rel +
      '/worksheet" Target="worksheets/sheet2.xml"/>' +
      '<Relationship Id="rId3" Type="' +
      rel +
      '/styles" Target="styles.xml"/></Relationships>',
    'xl/styles.xml': styles,
    'xl/worksheets/sheet1.xml': worksheet({
      rows,
      lastColumn,
      lastRow,
      merges,
      columns: columns([14, 14, 14, 44], timeline.slots.length),
      freezeColumns: timeline.slots.length ? 4 : 0,
      freezeRows: 6,
    }),
    'xl/worksheets/sheet2.xml': worksheet({
      rows: register,
      lastColumn: 'H',
      lastRow: registerLast,
      merges: [],
      columns: columns([14, 14, 14, 44, 16, 16, 14, 14]),
      freezeColumns: 0,
      freezeRows: 1,
    }),
  });
}
