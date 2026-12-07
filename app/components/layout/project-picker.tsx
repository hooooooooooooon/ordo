import type { Project } from '../../core/model.ts';
import { Select } from '../ui/select.tsx';

type Props = {
  projects: readonly Project[];
  value: string;
  disabled: boolean;
  onChange(id: string): void;
};

export function ProjectPicker({ projects, value, disabled, onChange }: Props) {
  return (
    <Select
      aria-label="프로젝트 선택"
      className="project-picker"
      value={value}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
      options={[
        { value: '', label: '프로젝트 선택', disabled: true },
        ...projects.map((project) => ({ value: project.id, label: project.name })),
      ]}
    />
  );
}
