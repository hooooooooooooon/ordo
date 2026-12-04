import { fromDay, type Snapshot } from '../../core/model.ts';
import { buildScheduleReport } from '../../core/schedule-report.ts';
import { WorkspaceHeading } from '../../components/layout/workspace-heading.tsx';
import { Button } from '../../components/ui/button.tsx';

export function OutputWorkspace({
  snapshot,
  onExport,
}: {
  snapshot: Snapshot;
  onExport(): void;
}) {
  const report = buildScheduleReport(snapshot);
  return (
    <section className="react-workspace report-workspace">
      <WorkspaceHeading title="출력" description="프로젝트 자료 내보내기">
        <div className="row">
          <Button onClick={onExport}>프로젝트 JSON 내보내기</Button>
          <Button onClick={() => window.print()}>계획 일정표 인쇄</Button>
        </div>
      </WorkspaceHeading>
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
    </section>
  );
}
