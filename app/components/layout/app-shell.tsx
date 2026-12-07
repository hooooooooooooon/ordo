import { useEffect, useRef, useState } from 'react';
import { createWorkspaceController } from '../../client/workspace.ts';
import { initialWorkspaceState, type WorkspaceActions } from '../../client/workspace-contract.ts';
import { ControlsWorkspace } from '../../features/project-controls/controls-workspace.tsx';
import { CalendarWorkspace } from '../../features/calendars/calendar-workspace.tsx';
import { WbsWorkspace } from '../../features/wbs/wbs-workspace.tsx';
import { ActivitiesWorkspace } from '../../features/activities/activities-workspace.tsx';
import { StatusedCpmWorkspace } from '../../features/cpm/statused-cpm-workspace.tsx';
import { CpmWorkspace } from '../../features/cpm/cpm-workspace.tsx';
import { ProjectOverview } from '../../features/projects/project-overview.tsx';
import { RecordsWorkspace } from '../../features/design-management/records-workspace.tsx';
import { ChecklistWorkspace } from '../../features/checklists/checklist-workspace.tsx';
import { LibraryWorkspace } from '../../features/library/library-workspace.tsx';
import { OutputWorkspace } from '../../features/reports/output-workspace.tsx';
import {
  ScheduleWorkspace,
  type ScheduleViewCache,
} from '../../features/schedule/schedule-workspace.tsx';
import {
  ActivityCreateDialog,
  type ActivitySeed,
} from '../../features/schedule/activity-create-dialog.tsx';
import { NameDialog } from '../shared/name-dialog.tsx';
import { WorkspaceHeading } from './workspace-heading.tsx';
import { Button } from '../ui/button.tsx';
import { ProjectHeader } from './project-header.tsx';
import { Sidebar } from './sidebar.tsx';
import { StatusBar } from './status-bar.tsx';

export function AppShell() {
  const scheduleCache = useRef(new Map<string, ScheduleViewCache>());
  const controller = useRef<ReturnType<typeof createWorkspaceController> | null>(null);
  const [state, setState] = useState(initialWorkspaceState);
  const [projectDialog, setProjectDialog] = useState<'new' | 'demo' | null>(null);
  const [activityDialog, setActivityDialog] = useState<ActivitySeed | null>(null);
  useEffect(() => {
    const mounted = createWorkspaceController(setState);
    controller.current = mounted;
    return () => {
      controller.current = null;
      mounted.dispose();
    };
  }, []);
  const actions: WorkspaceActions = {
    openProject: (id) => controller.current?.openProject(id),
    createProject: (name, demo) =>
      controller.current?.createProject(name, demo) ?? Promise.resolve(false),
    navigate: (menu) => controller.current?.navigate(menu),
    createActivity: (draft) => controller.current?.createActivity(draft) ?? Promise.resolve(false),
    updateActivities: (patches) =>
      controller.current?.updateActivities(patches) ?? Promise.resolve(false),
    deleteActivity: (id) => controller.current?.deleteActivity(id) ?? Promise.resolve(false),
    linkChecklist: (a, c, on) =>
      controller.current?.linkChecklist(a, c, on) ?? Promise.resolve(false),
    undo: () => controller.current?.undo(),
    redo: () => controller.current?.redo(),
    closeActivity: () => controller.current?.closeActivity(),
    report: (message, error) => controller.current?.report(message, error),
    editActivity: (id) => controller.current?.editActivity(id),
    setDataDate: (day) => controller.current?.setDataDate(day) ?? Promise.resolve(false),
    setTargetFinish: (day) => controller.current?.setTargetFinish(day) ?? Promise.resolve(false),
    saveProgress: (patch) => controller.current?.saveProgress(patch) ?? Promise.resolve(false),
    saveConstraints: (activity, constraints) =>
      controller.current?.saveConstraints(activity, constraints) ?? Promise.resolve(false),
    saveForecast: (name) => controller.current?.saveForecast(name) ?? Promise.resolve(false),
    applyForecast: (id) => controller.current?.applyForecast(id) ?? Promise.resolve(false),
    applyPlanned: () => controller.current?.applyPlanned() ?? Promise.resolve(false),
    reversePlanned: (id) => controller.current?.reversePlanned(id) ?? Promise.resolve(false),
    reverseForecast: (id) => controller.current?.reverseForecast(id) ?? Promise.resolve(false),
    createBaseline: (name) => controller.current?.createBaseline(name) ?? Promise.resolve(false),
    selectBaseline: (id) => controller.current?.selectBaseline(id) ?? Promise.resolve(false),
    saveCalendar: (patch) => controller.current?.saveCalendar(patch) ?? Promise.resolve(false),
    setDefaultCalendar: (id) =>
      controller.current?.setDefaultCalendar(id) ?? Promise.resolve(false),
    setActivityCalendar: (activity, id) =>
      controller.current?.setActivityCalendar(activity, id) ?? Promise.resolve(false),
    generateSchedule: (input) =>
      controller.current?.generateSchedule(input) ?? Promise.resolve(false),
    saveWbs: (patch) => controller.current?.saveWbs(patch) ?? Promise.resolve(false),
    reorderWbs: (id, direction) =>
      controller.current?.reorderWbs(id, direction) ?? Promise.resolve(false),
    reorderWbsActivity: (id, direction) =>
      controller.current?.reorderWbsActivity(id, direction) ?? Promise.resolve(false),
    moveWbsActivity: (id, targetId) =>
      controller.current?.moveWbsActivity(id, targetId) ?? Promise.resolve(false),
    saveActivityControl: (patch) =>
      controller.current?.saveActivityControl(patch) ?? Promise.resolve(false),
    saveDependency: (patch) => controller.current?.saveDependency(patch) ?? Promise.resolve(false),
    saveRecord: (table, patch) =>
      controller.current?.saveRecord(table, patch) ?? Promise.resolve(false),
    changeBodLink: (input) =>
      controller.current?.changeBodLink(input) ?? Promise.resolve(false),
    saveBodDefinition: (input) =>
      controller.current?.saveBodDefinition(input) ?? Promise.resolve(false),
    applyBodDefinitions: (preview, items) =>
      controller.current?.applyBodDefinitions(preview, items) ?? Promise.resolve(false),
    renameProject: (name) => controller.current?.renameProject(name) ?? Promise.resolve(false),
    duplicateProject: (name) =>
      controller.current?.duplicateProject(name) ?? Promise.resolve(false),
    deleteProject: () => controller.current?.deleteProject() ?? Promise.resolve(false),
    exportProject: () => controller.current?.exportProject(),
    saveChecklist: (patch) => controller.current?.saveChecklist(patch) ?? Promise.resolve(false),
    loadLibrary: () => controller.current?.loadLibrary(),
    saveDefinition: (fields) =>
      controller.current?.saveDefinition(fields) ?? Promise.resolve(false),
    importDefinition: (item) =>
      controller.current?.importDefinition(item) ?? Promise.resolve(false),
    applyChecklistProfile: (input) =>
      controller.current?.applyChecklistProfile(input) ?? Promise.resolve(false),
    importDefinitions: (items) =>
      controller.current?.importDefinitions(items) ?? Promise.resolve(false),
    upgradeDefinition: (id, expected, version) =>
      controller.current?.upgradeDefinition(id, expected, version) ?? Promise.resolve(false),
  };
  const activities = state.snapshot && state.menu === 'Activities';
  const cpm = state.snapshot && state.menu === 'CPM';
  const overview = state.snapshot && ['프로젝트 개요', '설정'].includes(state.menu);
  const recordTable =
    state.menu === 'BoD'
      ? 'bod'
      : state.menu === '성과품'
        ? 'deliverables'
        : state.menu === '의사결정 및 변경이력'
          ? 'decisions'
          : null;
  const records = state.snapshot && recordTable;
  const checklist = state.snapshot && ['공종별 체크리스트', '인허가'].includes(state.menu);
  const library = state.menu === 'Library';
  const output = state.snapshot && state.menu === '출력';
  return (
    <div className="app-root">
      <ProjectHeader state={state} actions={actions} onCreate={() => setProjectDialog('new')} />
      <div className="shell">
        <Sidebar current={state.menu} busy={state.busy} onNavigate={actions.navigate} />
        <main className="workspace-main">
          {!state.snapshot && !library && (
            <section className="react-workspace">
              <WorkspaceHeading title="프로젝트 시작" description="데이터센터 설계관리" />
              <div className="body row">
                <Button
                  variant="primary"
                  disabled={state.busy}
                  onClick={() => setProjectDialog('new')}
                >
                  새 프로젝트
                </Button>
                <Button disabled={state.busy} onClick={() => setProjectDialog('demo')}>
                  샘플 프로젝트 생성
                </Button>
              </div>
            </section>
          )}
          {state.snapshot && state.menu === 'Master Schedule' && (
            <ScheduleWorkspace
              key={state.projectId}
              state={state}
              snapshot={state.snapshot}
              actions={actions}
              onCreate={setActivityDialog}
              cache={scheduleCache}
            />
          )}
          {state.snapshot && state.menu === 'Project Controls' && (
            <ControlsWorkspace
              key={state.projectId}
              snapshot={state.snapshot}
              busy={state.busy}
              actions={actions}
            />
          )}
          {state.snapshot && state.menu === 'Calendars' && (
            <CalendarWorkspace
              key={state.projectId}
              snapshot={state.snapshot}
              busy={state.busy}
              actions={actions}
            />
          )}
          {state.snapshot && state.menu === 'WBS' && (
            <WbsWorkspace
              key={state.projectId}
              snapshot={state.snapshot}
              busy={state.busy}
              actions={actions}
              onCreate={setActivityDialog}
            />
          )}
          {activities && state.snapshot && (
            <ActivitiesWorkspace
              key={state.projectId}
              snapshot={state.snapshot}
              busy={state.busy}
              onCreate={() => setActivityDialog({ group: '설계 총괄' })}
              onEdit={actions.editActivity}
            />
          )}
          {state.snapshot && state.menu === 'Statused CPM' && (
            <StatusedCpmWorkspace
              key={state.projectId}
              snapshot={state.snapshot}
              busy={state.busy}
              onSave={actions.saveForecast}
              onApply={actions.applyForecast}
              onReverse={actions.reverseForecast}
            />
          )}
          {cpm && state.snapshot && (
            <CpmWorkspace
              key={state.projectId}
              snapshot={state.snapshot}
              busy={state.busy}
              onSave={actions.saveDependency}
              onApply={actions.updateActivities}
              onApplyConstrained={actions.applyPlanned}
              onReversePlanned={actions.reversePlanned}
            />
          )}
          {overview && state.snapshot && (
            <ProjectOverview
              key={state.projectId}
              title={state.menu}
              snapshot={state.snapshot}
              busy={state.busy}
              actions={actions}
            />
          )}
          {records && state.snapshot && recordTable && (
            <RecordsWorkspace
              key={state.projectId + ':' + recordTable}
              table={recordTable}
              title={state.menu}
              snapshot={state.snapshot}
              busy={state.busy}
              onSave={actions.saveRecord}
              onApplyBod={actions.applyBodDefinitions}
              onSaveBodDefinition={actions.saveBodDefinition}
              onChangeBodLink={actions.changeBodLink}
            />
          )}
          {checklist && state.snapshot && (
            <ChecklistWorkspace
              key={state.projectId + ':' + state.menu}
              snapshot={state.snapshot}
              permit={state.menu === '인허가'}
              busy={state.busy}
              actions={actions}
            />
          )}
          {library && (
            <LibraryWorkspace
              key={state.projectId || 'library'}
              items={state.libraryItems}
              loaded={state.libraryLoaded}
              snapshot={state.snapshot}
              busy={state.busy}
              actions={actions}
            />
          )}
          {output && state.snapshot && (
            <OutputWorkspace snapshot={state.snapshot} onExport={actions.exportProject} />
          )}
          {projectDialog && (
            <NameDialog
              title={projectDialog === 'demo' ? '샘플 프로젝트 생성' : '새 프로젝트'}
              label="프로젝트 이름"
              initialValue={projectDialog === 'demo' ? 'DC 설계 샘플' : ''}
              onClose={() => setProjectDialog(null)}
              onSubmit={(name) => actions.createProject(name, projectDialog === 'demo')}
            />
          )}
          {activityDialog && state.snapshot && (
            <ActivityCreateDialog
              seed={activityDialog}
              wbs={state.snapshot.wbs}
              onClose={() => setActivityDialog(null)}
              onSave={actions.createActivity}
            />
          )}
          <StatusBar message={state.message} error={state.error} busy={state.busy} />
        </main>
      </div>
    </div>
  );
}
