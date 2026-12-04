import { useEffect, useRef, useState } from 'react';
import { mountWorkspace } from '../../client/workspace.ts';
import { initialWorkspaceState, type WorkspaceActions } from '../../client/workspace-contract.ts';
import { ProjectHeader } from './project-header.tsx';
import { Sidebar } from './sidebar.tsx';
import { StatusBar } from './status-bar.tsx';

export function AppShell() {
  const host = useRef<HTMLDivElement>(null);
  const controller = useRef<ReturnType<typeof mountWorkspace> | null>(null);
  const [state, setState] = useState(initialWorkspaceState);
  useEffect(() => {
    if (!host.current) return;
    const mounted = mountWorkspace(host.current, setState);
    controller.current = mounted;
    return () => {
      controller.current = null;
      mounted.dispose();
    };
  }, []);
  const actions: WorkspaceActions = {
    openProject: id => controller.current?.openProject(id),
    createProject: () => controller.current?.createProject(),
    navigate: menu => controller.current?.navigate(menu),
  };
  return (
    <div className="app-root">
      <ProjectHeader state={state} actions={actions} />
      <div className="shell">
        <Sidebar current={state.menu} busy={state.busy} onNavigate={actions.navigate} />
        <main className="workspace-main">
          {/* Only the legacy controller owns descendants of this host. */}
          <div className="legacy-workspace" ref={host} />
          <StatusBar message={state.message} error={state.error} busy={state.busy} />
        </main>
      </div>
    </div>
  );
}
