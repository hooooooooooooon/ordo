import type { Project, Snapshot, Dependency } from '../core/model.ts';

export type WorkspaceState = {
  snapshot: Snapshot | null;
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
};

export type DependencyPatch = (Pick<Dependency, 'predecessor_id' | 'successor_id' | 'kind' | 'lag_days'> & { id?: string }) | { id: string; deleted: true };

export const initialWorkspaceState: WorkspaceState = {
  snapshot: null,
  projects: [],
  projectId: '',
  revision: null,
  menu: 'Master Schedule',
  busy: false,
  message: '준비',
  error: false,
};
