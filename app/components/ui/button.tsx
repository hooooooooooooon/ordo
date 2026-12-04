import type { ComponentProps } from 'react';

export type ButtonProps = ComponentProps<'button'> & {
  variant?: 'default' | 'primary' | 'ghost' | 'danger';
};

export function Button({ variant = 'default', className = '', type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={['ui-button', variant === 'default' ? '' : variant, className].filter(Boolean).join(' ')} {...props} />;
}
