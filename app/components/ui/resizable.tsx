import { useCallback, useEffect, useRef, useState } from 'react';

type Props = {
  label: string;
  value: number;
  min: number;
  max: number;
  direction?: 1 | -1;
  onChange(value: number): void;
};

export function ResizableHandle({ label, value, min, max, direction = 1, onChange }: Props) {
  const drag = useRef<{ id: number; x: number; initial: number } | null>(null);
  const [active, setActive] = useState(false);
  const bounded = useCallback(
    (n: number) => Math.round(Math.max(min, Math.min(max, n))),
    [min, max],
  );
  useEffect(() => {
    if (!active) return;
    const cancel = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && drag.current) {
        event.preventDefault();
        onChange(bounded(drag.current.initial));
        drag.current = null;
        setActive(false);
      }
    };
    window.addEventListener('keydown', cancel);
    return () => window.removeEventListener('keydown', cancel);
  }, [active, bounded, onChange]);
  return (
    <div
      role="separator"
      aria-label={label}
      aria-orientation="vertical"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      tabIndex={0}
      className="ui-resizable-handle"
      data-active={active}
      onPointerDown={(event) => {
        if (event.button !== 0 || drag.current) return;
        event.currentTarget.focus();
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { id: event.pointerId, x: event.clientX, initial: value };
        setActive(true);
        event.preventDefault();
      }}
      onPointerMove={(event) => {
        const start = drag.current;
        if (start?.id === event.pointerId)
          onChange(bounded(start.initial + direction * (event.clientX - start.x)));
      }}
      onPointerUp={(event) => {
        if (drag.current?.id !== event.pointerId) return;
        drag.current = null;
        setActive(false);
      }}
      onPointerCancel={(event) => {
        if (drag.current?.id !== event.pointerId) return;
        onChange(bounded(drag.current.initial));
        drag.current = null;
        setActive(false);
      }}
      onLostPointerCapture={() => {
        if (!drag.current) return;
        onChange(bounded(drag.current.initial));
        drag.current = null;
        setActive(false);
      }}
      onKeyDown={(event) => {
        const step = event.shiftKey ? 32 : 8;
        const next =
          event.key === 'Home'
            ? min
            : event.key === 'End'
              ? max
              : event.key === 'ArrowLeft'
                ? value - direction * step
                : event.key === 'ArrowRight'
                  ? value + direction * step
                  : null;
        if (next === null) return;
        event.preventDefault();
        onChange(bounded(next));
      }}
    />
  );
}
