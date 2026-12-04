import type { WorkspaceActions, WorkspaceState } from '../../client/workspace-contract.ts';
import { Button } from '../ui/button.tsx';
import { ProjectPicker } from './project-picker.tsx';
import { ThemeToggle } from './theme-toggle.tsx';

type Props = { state: WorkspaceState; actions: WorkspaceActions; onCreate(): void };

export function ProjectHeader({ state, actions, onCreate }: Props) {
  return (
    <header className="top">
      <span className="brand">ORDO</span>
      <ProjectPicker
        projects={state.projects}
        value={state.projectId}
        disabled={state.busy}
        onChange={(id) => {
          if (id) actions.openProject(id);
        }}
      />
      <Button disabled={state.busy} onClick={onCreate}>
        + 프로젝트
      </Button>
      <span className="spacer" />
      <ThemeToggle />
      <span className="muted revision-label" aria-live="polite">
        {state.revision === null ? '로컬 작업공간' : 'SQLite · r' + state.revision}
      </span>
    </header>
  );
}
