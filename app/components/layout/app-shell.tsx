import { useEffect, useRef, useState } from 'react';
import { mountWorkspace } from '../../client/workspace.ts';
import { initialWorkspaceState, type WorkspaceActions } from '../../client/workspace-contract.ts';
import { ActivitiesWorkspace } from '../../features/activities/activities-workspace.tsx';
import { CpmWorkspace } from '../../features/cpm/cpm-workspace.tsx';
import { ProjectOverview } from '../../features/projects/project-overview.tsx';
import { RecordsWorkspace } from '../../features/design-management/records-workspace.tsx';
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
    createActivity: () => controller.current?.createActivity(),
    editActivity: id => controller.current?.editActivity(id),
    saveDependency: patch => controller.current?.saveDependency(patch) ?? Promise.resolve(false),
    saveRecord: (table, patch) => controller.current?.saveRecord(table, patch) ?? Promise.resolve(false),
    renameProject: name => controller.current?.renameProject(name) ?? Promise.resolve(false),
    duplicateProject: name => controller.current?.duplicateProject(name) ?? Promise.resolve(false),
    deleteProject: () => controller.current?.deleteProject() ?? Promise.resolve(false),
    exportProject: () => controller.current?.exportProject(),
  };
  const activities = state.snapshot && state.menu === 'Activities';
  const cpm = state.snapshot && state.menu === 'CPM';
  const overview = state.snapshot && ['프로젝트 개요', '설정'].includes(state.menu);
  const recordTable = state.menu === 'BoD' ? 'bod' : state.menu === '성과품' ? 'deliverables' : state.menu === '의사결정 및 변경이력' ? 'decisions' : null;
  const records = state.snapshot && recordTable;
  return (
    <div className="app-root">
      <ProjectHeader state={state} actions={actions} />
      <div className="shell">
        <Sidebar current={state.menu} busy={state.busy} onNavigate={actions.navigate} />
        <main className="workspace-main">
          {/* Only the legacy controller owns descendants of this host. */}
          <div className="legacy-workspace" ref={host} hidden={Boolean(activities || cpm || overview || records)} />
          {activities && state.snapshot && <ActivitiesWorkspace key={state.projectId} snapshot={state.snapshot} busy={state.busy} onCreate={actions.createActivity} onEdit={actions.editActivity} />}
          {cpm && state.snapshot && <CpmWorkspace key={state.projectId} snapshot={state.snapshot} busy={state.busy} onSave={actions.saveDependency} />}
          {overview && state.snapshot && <ProjectOverview key={state.projectId} title={state.menu} snapshot={state.snapshot} busy={state.busy} actions={actions} />}
          {records && state.snapshot && recordTable && <RecordsWorkspace key={state.projectId + ':' + recordTable} table={recordTable} title={state.menu} snapshot={state.snapshot} busy={state.busy} onSave={actions.saveRecord} />}
          <StatusBar message={state.message} error={state.error} busy={state.busy} />
        </main>
      </div>
    </div>
  );
}
