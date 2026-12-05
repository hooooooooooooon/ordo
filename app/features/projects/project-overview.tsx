import { useState } from 'react';
import type { Snapshot } from '../../core/model.ts';
import type { WorkspaceActions } from '../../client/workspace-contract.ts';
import { WorkspaceHeading } from '../../components/layout/workspace-heading.tsx';
import { Button } from '../../components/ui/button.tsx';
import { NameDialog } from '../../components/shared/name-dialog.tsx';
import { ConfirmDialog } from '../../components/shared/confirm-dialog.tsx';

type Props = {
  title: string;
  snapshot: Snapshot;
  busy: boolean;
  actions: Pick<
    WorkspaceActions,
    'renameProject' | 'duplicateProject' | 'deleteProject' | 'exportProject'
  >;
};
export function ProjectOverview({ title, snapshot, busy, actions }: Props) {
  const [dialog, setDialog] = useState<'rename' | 'duplicate' | 'delete' | null>(null);
  const close = () => setDialog(null);
  const counts = [
    ['체크리스트', snapshot.checklists.length],
    ['Activities', snapshot.activities.length],
    ['의사결정', snapshot.decisions.length],
    ['성과품', snapshot.deliverables.length],
  ] as const;
  return (
    <section className="react-workspace">
      <WorkspaceHeading title={title} description={snapshot.project.name} />
      <div className="body">
        <div className="summary">
          {counts.map(([label, count]) => (
            <div key={label}>
              <strong>{count}</strong>
              <span className="muted">{label}</span>
            </div>
          ))}
        </div>
        <div className="row project-actions">
          <Button disabled={busy} onClick={() => setDialog('rename')}>
            프로젝트 이름 변경
          </Button>
          <Button disabled={busy} onClick={() => setDialog('duplicate')}>
            복제
          </Button>
          <Button disabled={busy} onClick={actions.exportProject}>
            JSON 내보내기
          </Button>
          <Button variant="danger" disabled={busy} onClick={() => setDialog('delete')}>
            프로젝트 삭제
          </Button>
        </div>
        <p className="muted">
          표준 체크리스트는 생성 시 프로젝트로 복사됩니다. JSON은 열람·내보내기용이며 복원 기능은
          후속 단계입니다.
        </p>
      </div>
      {dialog === 'rename' && (
        <NameDialog
          title="프로젝트 이름 변경"
          label="프로젝트 이름"
          initialValue={snapshot.project.name}
          onClose={close}
          onSubmit={actions.renameProject}
        />
      )}
      {dialog === 'duplicate' && (
        <NameDialog
          title="프로젝트 복제"
          label="복제 이름"
          initialValue={snapshot.project.name + ' 복제'}
          onClose={close}
          onSubmit={actions.duplicateProject}
        />
      )}
      {dialog === 'delete' && (
        <ConfirmDialog
          title="프로젝트 삭제"
          description={snapshot.project.name + ' 프로젝트와 모든 데이터를 삭제합니까?'}
          onClose={close}
          onConfirm={actions.deleteProject}
        />
      )}
    </section>
  );
}
