import type { ReactNode } from 'react';

export function WorkspaceHeading({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <header className="heading ui-workspace-heading">
      <div>
        <h1>{title}</h1>
        {description && <div className="muted">{description}</div>}
      </div>
      {children}
    </header>
  );
}
