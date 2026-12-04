import type { Project } from '../core/model.ts';

export type WorkspaceState = {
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
};

export const initialWorkspaceState: WorkspaceState = {
  projects: [],
  projectId: '',
  revision: null,
  menu: 'Master Schedule',
  busy: false,
  message: '준비',
  error: false,
};
