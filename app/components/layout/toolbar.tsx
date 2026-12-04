import type { ReactNode } from 'react';

export function Toolbar({
  children,
  label = '작업 도구',
}: {
  children: ReactNode;
  label?: string;
}) {
  return (
    <div className="toolbar ui-toolbar" role="group" aria-label={label}>
      {children}
    </div>
  );
}
