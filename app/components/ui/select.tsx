import type { ComponentProps } from 'react';

export type SelectOption = { value: string; label: string; disabled?: boolean };
type Props = Omit<ComponentProps<'select'>, 'children'> & { options: readonly SelectOption[] };

export function Select({ options, className = '', ...props }: Props) {
  return (
    <select className={('ui-select ' + className).trim()} {...props}>
      {options.map((option) => (
        <option key={option.value} value={option.value} disabled={option.disabled}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
