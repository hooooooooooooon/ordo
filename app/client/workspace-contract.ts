import type { Project, Snapshot, Dependency, LibraryDefinition } from '../core/model.ts';

export type WorkspaceState = {
  snapshot: Snapshot | null;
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
  createProject(): void;
  navigate(menu: string): void;
  createActivity(): void;
  editActivity(id: string): void;
  saveDependency(patch: DependencyPatch): Promise<boolean>;
  saveRecord(table: RecordTable, patch: RecordPatch): Promise<boolean>;
  renameProject(name: string): Promise<boolean>;
  duplicateProject(name: string): Promise<boolean>;
  deleteProject(): Promise<boolean>;
  exportProject(): void;
  saveChecklist(patch: ChecklistPatch): Promise<boolean>;
  loadLibrary(): void;
  saveDefinition(fields: DefinitionInput & {template_key?:string;expected_version?:number}): Promise<boolean>;
  importDefinition(item: LibraryDefinition): Promise<boolean>;
  upgradeDefinition(checklist:string,expectedVersion:number,version:number): Promise<boolean>;
};

export type DefinitionInput = { group_name:string; section:string; title:string; metadata?:Record<string,unknown> };
export type ChecklistPatch = (Partial<DefinitionInput> & {id?:string;applicable?:number;value?:string;unit?:string;owner?:string;status?:string;evidence?:string;target_day?:number|null}) | {id:string;deleted:true};

export type RecordTable = 'bod' | 'decisions' | 'deliverables';
export type RecordPatch = { id?: string; title?: string; value?: string; unit?: string; owner?: string; status?: string; evidence?: string; target_day?: number | null } | { id: string; deleted: true };

export type DependencyPatch = (Pick<Dependency, 'predecessor_id' | 'successor_id' | 'kind' | 'lag_days'> & { id?: string }) | { id: string; deleted: true };

export const initialWorkspaceState: WorkspaceState = {
  snapshot: null,
  libraryItems: [],
  libraryLoaded: false,
  projects: [],
  projectId: '',
  revision: null,
  menu: 'Master Schedule',
  busy: false,
  message: '준비',
  error: false,
};
