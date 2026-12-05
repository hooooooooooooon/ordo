import type { ComponentProps } from 'react';

type Props = Omit<ComponentProps<'input'>, 'type' | 'children'> & { label: string };
export function Checkbox({ label, ...props }: Props) {
  return (
    <label className="ui-checkbox">
      <input type="checkbox" {...props} />
      <span>{label}</span>
    </label>
  );
}
