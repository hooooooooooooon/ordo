import { useState } from 'react';
import { fromDay, type Snapshot } from '../../core/model.ts';
import { GraphicSchedule } from './graphic-schedule.tsx';
import {
  buildGraphicComparison,
  type GraphicSelection,
} from '../../core/schedule-graphic-comparison.ts';
import {
  buildGraphicReport,
  GRAPHIC_MONTHS_PER_PAGE,
  GRAPHIC_ROWS_PER_PAGE,
} from '../../core/schedule-graphic-report.ts';
import { buildScheduleReport, type ScheduleReport } from '../../core/schedule-report.ts';
import { buildScheduleWorkbook, SCHEDULE_WORKBOOK_MIME } from '../../core/schedule-workbook.ts';
import { WorkspaceHeading } from '../../components/layout/workspace-heading.tsx';
import { Button } from '../../components/ui/button.tsx';

function readGraphicReport(
  snapshot: Snapshot,
  report: ScheduleReport,
  selection: GraphicSelection,
  monthsPerPage: number,
  rowsPerPage: number,
) {
  try {
    const comparison = buildGraphicComparison(snapshot, report, selection);
    return {
      ok: true as const,
      report: buildGraphicReport(report, monthsPerPage, rowsPerPage, comparison),
    };
  } catch (error) {
    return {
      ok: false as const,
      error: error instanceof Error ? error.message : '그래픽 간트 생성 실패',
    };
  }
}

export function OutputWorkspace({ snapshot, onExport }: { snapshot: Snapshot; onExport(): void }) {
  const report = buildScheduleReport(snapshot);
  const [graphic, setGraphic] = useState(false);
  const [monthsPerPage, setMonthsPerPage] = useState(GRAPHIC_MONTHS_PER_PAGE);
  const [rowsPerPage, setRowsPerPage] = useState(GRAPHIC_ROWS_PER_PAGE);
  const [selection, setSelection] = useState<GraphicSelection>({
    baselineId: '',
    forecastId: '',
    actual: false,
  });
  const [exportError, setExportError] = useState<string | null>(null);
  const selected = {
    baselineId: snapshot.baselines.some((b) => b.id === selection.baselineId)
      ? selection.baselineId
      : '',
    forecastId: snapshot.forecastRevisions?.some((f) => f.id === selection.forecastId)
      ? selection.forecastId
      : '',
    actual: selection.actual,
  };
  const graphics = graphic
    ? readGraphicReport(snapshot, report, selected, monthsPerPage, rowsPerPage)
    : null;
  function exportWorkbook() {
    setExportError(null);
    try {
      const bytes = buildScheduleWorkbook(report);
      const url = URL.createObjectURL(new Blob([bytes], { type: SCHEDULE_WORKBOOK_MIME }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'ORDO-schedule-r' + report.revision + '.xlsx';
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'Excel 내보내기 실패');
    }
  }
  return (
    <section className="react-workspace report-workspace">
      <WorkspaceHeading title="출력" description="프로젝트 자료 내보내기">
        <div className="row">
          <Button onClick={onExport}>프로젝트 JSON 내보내기</Button>
          <Button onClick={exportWorkbook}>Excel 일정표 내보내기</Button>
          <Button onClick={() => setGraphic(!graphic)}>
            {graphic ? '계획 일정표 보기' : '그래픽 간트 보기'}
          </Button>
          <Button onClick={() => window.print()} disabled={graphics?.ok === false}>
            {graphic ? '그래픽 간트 인쇄' : '계획 일정표 인쇄'}
          </Button>
        </div>
      </WorkspaceHeading>
      {graphic && (
        <div className="row graphic-report-options">
          <label>
            페이지 기간{' '}
            <select
              aria-label="보고서 페이지 기간"
              value={monthsPerPage}
              onChange={(event) => setMonthsPerPage(Number(event.target.value))}
            >
              <option value={3}>3개월</option>
              <option value={6}>6개월</option>
            </select>
          </label>
          <label>
            페이지 행 수{' '}
            <select
              aria-label="보고서 페이지 행 수"
              value={rowsPerPage}
              onChange={(event) => setRowsPerPage(Number(event.target.value))}
            >
              <option value={12}>12행</option>
              <option value={24}>24행</option>
            </select>
          </label>
          <label>
            Baseline{' '}
            <select
              aria-label="보고서 Baseline"
              value={selected.baselineId}
              onChange={(event) => setSelection({ ...selected, baselineId: event.target.value })}
            >
              <option value="">표시 안 함</option>
              {snapshot.baselines.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} · r{item.source_revision}
                </option>
              ))}
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={selected.actual}
              onChange={(event) => setSelection({ ...selected, actual: event.target.checked })}
            />{' '}
            Actual
          </label>
          <label>
            Forecast{' '}
            <select
              aria-label="보고서 Forecast"
              value={selected.forecastId}
              onChange={(event) => setSelection({ ...selected, forecastId: event.target.value })}
            >
              <option value="">표시 안 함</option>
              {(snapshot.forecastRevisions ?? []).map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} · r{item.source_revision}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      {exportError && <p role="alert">{exportError}</p>}
      {graphics ? (
        graphics.ok ? (
          <GraphicSchedule report={graphics.report} />
        ) : (
          <p role="alert">{graphics.error}</p>
        )
      ) : (
        <article className="body report-sheet" aria-label="계획 일정표">
          <h2>{report.projectName} — 계획 일정표</h2>
          <p>
            Revision {report.revision} / Data Date{' '}
            {report.dataDate === null ? '미지정' : fromDay(report.dataDate)}
          </p>
          <p>저장된 계획 일정 기준. 종료일은 배타적 경계일입니다.</p>
          <table aria-label="출력 대상 Activity">
            <thead>
              <tr>
                <th scope="col">WBS</th>
                <th scope="col">Code</th>
                <th scope="col">공종</th>
                <th scope="col">업무명</th>
                <th scope="col">계획 착수</th>
                <th scope="col">계획 종료 경계</th>
                <th scope="col">달력일 기간</th>
              </tr>
            </thead>
            <tbody>
              {report.rows.map((row) => (
                <tr key={row.id} data-report-activity={row.id}>
                  <td>{row.wbsCode ?? '미지정'}</td>
                  <td>{row.activityCode ?? '—'}</td>
                  <td>{row.discipline}</td>
                  <td>{row.name}</td>
                  <td>{fromDay(row.start)}</td>
                  <td>{fromDay(row.end)}</td>
                  <td>{row.milestone ? 'Milestone' : row.end - row.start}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!report.rows.length && <p>출력 대상 일정이 없습니다.</p>}
        </article>
      )}
    </section>
  );
}
