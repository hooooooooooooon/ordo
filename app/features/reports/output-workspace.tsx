import { WorkspaceHeading } from '../../components/layout/workspace-heading.tsx';
import { Button } from '../../components/ui/button.tsx';
export function OutputWorkspace({ onExport }: { onExport(): void }) {
  return (
    <section className="react-workspace">
      <WorkspaceHeading title="출력" description="프로젝트 자료 내보내기" />
      <div className="body guide">
        <p>
          현재는 원본 JSON 내보내기 및 브라우저 인쇄를 제공합니다. Excel Bake와 PDF 전용 출력은 후속
          개발 범위입니다.
        </p>
        <div className="row">
          <Button onClick={onExport}>프로젝트 JSON 내보내기</Button>
          <Button onClick={() => window.print()}>브라우저 인쇄</Button>
        </div>
      </div>
    </section>
  );
}
