import {
  type Snapshot,
  type Project,
  type Activity,
  type ActivityPatch,
  type LibraryDefinition,
} from '../core/model.ts';
import type { WorkspaceActions, WorkspaceState, ActivityDraft } from './workspace-contract.ts';

import { api } from './api-client.ts';

type Undo = {
  before: ActivityPatch[];
  after: ActivityPatch[];
};
export function createWorkspaceController(
  publish: (state: WorkspaceState) => void,
): WorkspaceActions & { dispose(): void } {
  let projects: Project[] = [],
    data: Snapshot | undefined,
    menu = 'Master Schedule',
    selected = '',
    busy = true,
    disposed = false,
    undo: Undo[] = [],
    redo: Undo[] = [],
    msg = '준비',
    err = false;
  let libraryItems: LibraryDefinition[] = [],
    libraryLoaded = false;
  function emit() {
    if (disposed) return;
    publish({
      selectedActivityId: selected,
      canUndo: undo.length > 0,
      canRedo: redo.length > 0,
      libraryItems,
      libraryLoaded,
      snapshot: data ?? null,
      projects: [...projects],
      projectId: data?.project.id ?? '',
      revision: data?.project.revision ?? null,
      menu,
      busy,
      message: msg,
      error: err,
    });
  }
  function say(s: string, error = false) {
    msg = s;
    err = error;
    emit();
  }
  function setData(s: Snapshot) {
    if (disposed) return;
    data = s;
    projects = projects.map((p) => (p.id === s.project.id ? s.project : p));
    if (!projects.some((p) => p.id === s.project.id)) projects.unshift(s.project);
    try {
      localStorage.setItem('design-pm-project', s.project.id);
    } catch {
      /* optional preference */
    }
  }
  async function open(id: string) {
    if (busy || disposed) return;
    busy = true;
    emit();
    try {
      setData(await api<Snapshot>(undefined, id));
      selected = '';
      undo = [];
      redo = [];
      say('프로젝트 열기 완료');
    } catch (e) {
      say(String(e), true);
    } finally {
      busy = false;
      emit();
    }
  }
  async function command(op: Record<string, unknown>, record?: Undo) {
    if (busy || !data || disposed) return false;
    busy = true;
    emit();
    try {
      const s = await api<Snapshot>({
        project: data.project.id,
        revision: data.project.revision,
        ...op,
      });
      setData(s);
      if (record) {
        undo.push(record);
        redo = [];
      } else if (
        [
          'link',
          'data_date',
          'target_finish',
          'progress_save',
          'constraints_save',
          'forecast_apply',
          'planned_apply',
          'planned_reverse',
          'forecast_reverse',
          'schedule_template_apply',
          'wbs_save',
          'wbs_reorder',
          'wbs_activity_reorder',
          'activity_control_save',
          'calendar_save',
          'calendar_default',
          'activity_calendar',
        ].includes(String(op.op)) ||
        (op.op === 'save' && ['dependencies', 'checklists'].includes(String(op.table)))
      ) {
        undo = [];
        redo = [];
      }
      say('저장 완료 · revision ' + s.project.revision);
      return true;
    } catch (e) {
      say(String(e) + ' · 기존 저장 일정 유지', true);
      return false;
    } finally {
      busy = false;
      emit();
    }
  }
  const save = (table: string, patches: unknown[]) => command({ op: 'save', table, patches });
  function activityPatch(patches: ActivityPatch[]) {
    if (!data) return Promise.resolve(false);
    const before = patches.map((p) => {
      const old = data!.activities.find((a) => a.id === p.id);
      if (!old) throw Error('Activity 없음');
      return {
        id: p.id,
        ...Object.fromEntries(
          Object.keys(p)
            .filter((k) => k !== 'id')
            .map((k) => [k, old[k as keyof Activity]]),
        ),
      } as ActivityPatch;
    });
    return command({ op: 'save', table: 'activities', patches }, { before, after: patches });
  }
  async function historyGo(back: boolean) {
    const source = back ? undo : redo,
      target = back ? redo : undo;
    const item = source.at(-1);
    if (!item || busy) return;
    if (
      await command({ op: 'save', table: 'activities', patches: back ? item.before : item.after })
    ) {
      source.pop();
      target.push(item);
      emit();
    }
  }
  async function createProject(name: string, demo = false) {
    if (!name.trim() || busy || disposed) return false;
    busy = true;
    emit();
    try {
      setData(await api<Snapshot>({ op: 'create', name, demo }));
      selected = '';
      undo = [];
      redo = [];
      say('프로젝트 생성 완료');
      return true;
    } catch (e) {
      say(String(e), true);
      return false;
    } finally {
      busy = false;
      emit();
    }
  }
  function navigate(m: string) {
    if (busy || disposed) return;
    menu = m;
    selected = '';
    emit();
    if (m === 'Library') void loadLibrary();
  }
  function download() {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob),
      a = document.createElement('a');
    a.href = url;
    a.download = 'design-pm-' + data.project.id + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function loadLibrary() {
    if (busy || disposed) return;
    busy = true;
    emit();
    try {
      libraryItems = await api<LibraryDefinition[]>({ op: 'library_list' });
      libraryLoaded = true;
      say('라이브러리 조회 완료 · ' + libraryItems.length + '개');
    } catch (e) {
      say(String(e), true);
    } finally {
      busy = false;
      emit();
    }
  }
  async function saveDefinition(fields: Parameters<WorkspaceActions['saveDefinition']>[0]) {
    if (busy || disposed) return false;
    busy = true;
    emit();
    try {
      const item = await api<LibraryDefinition>({ op: 'library_save', ...fields });
      libraryItems = [
        ...libraryItems.filter(
          (x) => x.template_key !== item.template_key || x.version !== item.version,
        ),
        item,
      ];
      say('사용자 라이브러리 저장 완료');
      try {
        libraryItems = await api<LibraryDefinition[]>({ op: 'library_list' });
        libraryLoaded = true;
      } catch (e) {
        say('정의 저장 완료 · 목록 새로고침 실패: ' + String(e), true);
      }
      return true;
    } catch (e) {
      say(String(e), true);
      return false;
    } finally {
      busy = false;
      emit();
    }
  }
  async function createActivity(draft: ActivityDraft) {
    if (!data || busy || disposed) return false;
    const patch: ActivityPatch = {
      id: crypto.randomUUID(),
      ...draft,
      sort_order: Math.max(0, ...data.activities.map((a) => a.sort_order)) + 10,
    };
    return command(
      { op: 'save', table: 'activities', patches: [patch] },
      { before: [{ id: patch.id, deleted: true }], after: [patch] },
    );
  }
  async function deleteActivity(id: string) {
    if (!data || busy || disposed) return false;
    if (!(await save('activities', [{ id, deleted: true }]))) return false;
    selected = '';
    undo = [];
    redo = [];
    emit();
    return true;
  }
  void (async () => {
    try {
      projects = await api<Project[]>();
      if (disposed) return;
      let previous: string | null = null;
      try {
        previous = localStorage.getItem('design-pm-project');
      } catch {
        /* optional preference */
      }
      busy = false;
      const p = projects.find((p) => p.id === previous) ?? projects[0];
      if (p) await open(p.id);
      else emit();
    } catch (e) {
      busy = false;
      say(String(e), true);
      emit();
    }
  })();
  emit();
  return {
    openProject: (id) => {
      void open(id);
    },
    createProject,
    navigate,
    createActivity,
    updateActivities: activityPatch,
    deleteActivity,
    linkChecklist: (activity, checklist, on) => command({ op: 'link', activity, checklist, on }),
    undo: () => {
      void historyGo(true);
    },
    redo: () => {
      void historyGo(false);
    },
    closeActivity: () => {
      if (!busy) {
        selected = '';
        emit();
      }
    },
    report: say,
    editActivity: (id) => {
      if (!busy && data?.activities.some((a) => a.id === id) && !disposed) {
        selected = id;
        menu = 'Master Schedule';
        emit();
      }
    },
    setDataDate: (data_date) => command({ op: 'data_date', data_date }),
    setTargetFinish: (target_finish_day) => command({ op: 'target_finish', target_finish_day }),
    saveProgress: (patch) => command({ op: 'progress_save', patch }),
    saveConstraints: (activity_id, constraints) =>
      command({ op: 'constraints_save', patch: { activity_id, constraints } }),
    saveForecast: (name) => command({ op: 'forecast_save', name }),
    applyForecast: (forecast_id) => command({ op: 'forecast_apply', forecast_id, confirmed: true }),
    applyPlanned: () => command({ op: 'planned_apply', confirmed: true }),
    reversePlanned: (application_id) =>
      command({ op: 'planned_reverse', application_id, confirmed: true }),
    reverseForecast: (application_id) =>
      command({ op: 'forecast_reverse', application_id, confirmed: true }),
    createBaseline: (name) => command({ op: 'baseline_create', name }),
    selectBaseline: (baseline_id) => command({ op: 'baseline_select', baseline_id }),
    saveCalendar: (patch) => command({ op: 'calendar_save', patch }),
    setDefaultCalendar: (calendar_id) => command({ op: 'calendar_default', calendar_id }),
    setActivityCalendar: (activity_id, calendar_id) =>
      command({ op: 'activity_calendar', patch: { activity_id, calendar_id } }),
    generateSchedule: (input) =>
      command({ op: 'schedule_template_apply', ...input, confirmed: true }),
    saveWbs: (patch) => command({ op: 'wbs_save', patch }),
    reorderWbs: (wbs_id, direction) => command({ op: 'wbs_reorder', wbs_id, direction }),
    reorderWbsActivity: (activity_id, direction) =>
      command({ op: 'wbs_activity_reorder', activity_id, direction }),
    moveWbsActivity: (activity_id, target_activity_id) =>
      command({ op: 'wbs_activity_reorder', activity_id, target_activity_id }),
    saveActivityControl: (patch) => command({ op: 'activity_control_save', patch }),
    saveDependency: (patch) => save('dependencies', [patch]),
    saveRecord: (table, patch) => save(table, [patch]),
    changeBodLink: (input) => {
      if (data?.project.id !== input.project || data.project.revision !== input.revision)
        return Promise.resolve(false);
      return command({ op: 'bod_link', ...input, confirmed: true });
    },
    saveBodDefinition: async (input) => {
      if (busy || disposed) return false;
      busy = true;
      emit();
      try {
        await api({ op: 'bod_definition_save', ...input });
        say('로컬 BoD 정의 저장 완료');
        return true;
      } catch (error) {
        say(String(error), true);
        return false;
      } finally {
        busy = false;
        emit();
      }
    },
    applyBodDefinitions: (preview, items) => {
      if (data?.project.id !== preview.project || data.project.revision !== preview.revision)
        return Promise.resolve(false);
      return command({
        op: 'bod_definition_apply',
        preview_project: preview.project,
        preview_revision: preview.revision,
        preview_token: preview.token,
        items,
        confirmed: true,
      });
    },
    renameProject: (name) => command({ op: 'rename', name }),
    duplicateProject: async (name) => {
      if (busy || !data || disposed) return false;
      busy = true;
      emit();
      try {
        setData(await api<Snapshot>({ op: 'duplicate', project: data.project.id, name }));
        undo = [];
        redo = [];
        selected = '';
        say('프로젝트 복제 완료');
        return true;
      } catch (e) {
        say(String(e), true);
        return false;
      } finally {
        busy = false;
        emit();
      }
    },
    deleteProject: async () => {
      if (busy || !data || disposed) return false;
      const id = data.project.id;
      busy = true;
      emit();
      try {
        await api({ op: 'delete', project: id, revision: data.project.revision });
        if (disposed) return false;
        projects = projects.filter((p) => p.id !== id);
        data = undefined;
        undo = [];
        redo = [];
        selected = '';
        try {
          localStorage.removeItem('design-pm-project');
        } catch {
          /* optional preference */
        }
        say('프로젝트 삭제 완료');
        return true;
      } catch (e) {
        say(String(e), true);
        return false;
      } finally {
        busy = false;
        emit();
      }
    },
    exportProject: download,
    saveChecklist: (patch) => save('checklists', [patch]),
    loadLibrary: () => {
      void loadLibrary();
    },
    saveDefinition,
    importDefinition: (item) =>
      command({ op: 'library_import', template_key: item.template_key, version: item.version }),
    applyChecklistProfile: (input) =>
      command({ op: 'library_profile_apply', ...input, confirmed: true }),
    importDefinitions: (items) =>
      command({
        op: 'library_import_many',
        confirmed: true,
        items: items.map(({ template_key, version }) => ({ template_key, version })),
      }),
    upgradeDefinition: (checklist, expectedVersion, version) =>
      command({ op: 'library_upgrade', checklist, expected_version: expectedVersion, version }),
    dispose: () => {
      disposed = true;
    },
  };
}
