import type { Project } from '../../core/model.ts';

type Props = {
  projects: readonly Project[];
  value: string;
  disabled: boolean;
  onChange(id: string): void;
};

export function ProjectPicker({ projects, value, disabled, onChange }: Props) {
  return (
    <select aria-label="프로젝트 선택" className="ui-select project-picker" value={value} disabled={disabled} onChange={event => onChange(event.target.value)}>
      <option value="" disabled>프로젝트 선택</option>
      {projects.map(project => <option key={project.id} value={project.id}>{project.name}</option>)}
    </select>
  );
}
