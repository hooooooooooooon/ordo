import type {
  Project,
  BodLinkInput,
  Snapshot,
  Dependency,
  LibraryDefinition,
  Activity,
  ActivityPatch,
  WbsPatch,
  ActivityControlPatch,
  CalendarPatch,
} from '../core/model.ts';

import type { ChecklistProfileInput, ScheduleTemplateInput } from '../core/schedule-template.ts';
import type {
  BodDefinitionPreview,
  BodSelection,
  LocalBodDefinitionInput,
} from '../core/bod-definitions.ts';
import type { ConstraintInput } from '../core/constraints.ts';
import type { ProgressPatch } from '../core/project-controls.ts';

export type WorkspaceState = {
  snapshot: Snapshot | null;
  selectedActivityId: string;
  canUndo: boolean;
  canRedo: boolean;
  libraryItems: readonly LibraryDefinition[];
  libraryLoaded: boolean;
  projects: readonly Project[];
  projectId: string;
  revision: number | null;
  menu: string;
  busy: boolean;
  message: string;
  error: boolean;
};

export type WorkspaceActions = {
  openProject(id: string): void;
  createProject(name: string, demo?: boolean): Promise<boolean>;
  navigate(menu: string): void;
  createActivity(draft: ActivityDraft): Promise<boolean>;
  updateActivities(patches: ActivityPatch[]): Promise<boolean>;
  deleteActivity(id: string): Promise<boolean>;
  linkChecklist(activity: string, checklist: string, on: boolean): Promise<boolean>;
  undo(): void;
  redo(): void;
  closeActivity(): void;
  report(message: string, error?: boolean): void;
  editActivity(id: string): void;
  setDataDate(day: number | null): Promise<boolean>;
  setTargetFinish(day: number | null): Promise<boolean>;
  saveProgress(patch: ProgressPatch | { activity_id: string; deleted: true }): Promise<boolean>;
  saveConstraints(activity: string, constraints: ConstraintInput[]): Promise<boolean>;
  saveForecast(name: string): Promise<boolean>;
  applyForecast(id: string): Promise<boolean>;
  applyPlanned(): Promise<boolean>;
  reversePlanned(id: string): Promise<boolean>;
  reverseForecast(id: string): Promise<boolean>;
  createBaseline(name: string): Promise<boolean>;
  selectBaseline(id: string | null): Promise<boolean>;
  saveCalendar(patch: CalendarPatch): Promise<boolean>;
  setDefaultCalendar(id: string | null): Promise<boolean>;
  setActivityCalendar(activity: string, id: string | null): Promise<boolean>;
  generateSchedule(input: ScheduleTemplateInput): Promise<boolean>;
  saveWbs(patch: WbsPatch): Promise<boolean>;
  reorderWbs(id: string, direction: -1 | 1): Promise<boolean>;
  reorderWbsActivity(id: string, direction: -1 | 1): Promise<boolean>;
  moveWbsActivity(id: string, targetId: string): Promise<boolean>;
  saveActivityControl(patch: ActivityControlPatch): Promise<boolean>;
  saveDependency(patch: DependencyPatch): Promise<boolean>;
  saveRecord(table: RecordTable, patch: RecordPatch): Promise<boolean>;
  applyBodDefinitions(preview: BodDefinitionPreview, items: BodSelection[]): Promise<boolean>;
  saveBodDefinition(input: LocalBodDefinitionInput): Promise<boolean>;
  changeBodLink(input: BodLinkInput): Promise<boolean>;
  renameProject(name: string): Promise<boolean>;
  duplicateProject(name: string): Promise<boolean>;
  deleteProject(): Promise<boolean>;
  exportProject(): void;
  saveChecklist(patch: ChecklistPatch): Promise<boolean>;
  loadLibrary(): void;
  saveDefinition(
    fields: DefinitionInput & { template_key?: string; expected_version?: number },
  ): Promise<boolean>;
  importDefinition(item: LibraryDefinition): Promise<boolean>;
  importDefinitions(items: readonly LibraryDefinition[]): Promise<boolean>;
  applyChecklistProfile(input: ChecklistProfileInput): Promise<boolean>;
  upgradeDefinition(checklist: string, expectedVersion: number, version: number): Promise<boolean>;
};

export type ActivityDraft = Pick<
  Activity,
  | 'name'
  | 'group_name'
  | 'start_day'
  | 'end_day'
  | 'milestone'
  | 'applicable'
  | 'printable'
  | 'status'
  | 'note'
> & { create_wbs_id?: string | null };
export type DefinitionInput = {
  group_name: string;
  section: string;
  title: string;
  metadata?: Record<string, unknown>;
};
export type ChecklistPatch =
  | (Partial<DefinitionInput> & {
      id?: string;
      applicable?: number;
      value?: string;
      unit?: string;
      owner?: string;
      status?: string;
      evidence?: string;
      target_day?: number | null;
    })
  | { id: string; deleted: true };

export type RecordTable = 'bod' | 'decisions' | 'deliverables';
export type RecordPatch =
  | {
      id?: string;
      title?: string;
      value?: string;
      unit?: string;
      owner?: string;
      status?: string;
      evidence?: string;
      target_day?: number | null;
    }
  | { id: string; deleted: true };

export type DependencyPatch =
  | (Pick<Dependency, 'predecessor_id' | 'successor_id' | 'kind' | 'lag_days'> & { id?: string })
  | { id: string; deleted: true };

export const initialWorkspaceState: WorkspaceState = {
  snapshot: null,
  selectedActivityId: '',
  canUndo: false,
  canRedo: false,
  libraryItems: [],
  libraryLoaded: false,
  projects: [],
  projectId: '',
  revision: null,
  menu: 'Master Schedule',
  busy: true,
  message: '준비',
  error: false,
};
