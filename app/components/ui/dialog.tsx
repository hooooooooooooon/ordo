import { useEffect, useId, useRef, type ReactNode } from 'react';

type Props = { title: string; description?: string; children: ReactNode; onClose(): void; busy?: boolean };
export function Dialog({ title, description, children, onClose, busy = false }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const previous = document.activeElement;
    node.showModal();
    return () => {
      node.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);
  return (
    <dialog ref={ref} className="ui-dialog" aria-labelledby={titleId} aria-describedby={description ? descriptionId : undefined} onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}>
      <h2 id={titleId}>{title}</h2>
      {description && <p id={descriptionId} className="muted">{description}</p>}
      {children}
    </dialog>
  );
}
