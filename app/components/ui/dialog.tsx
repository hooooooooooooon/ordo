import { useRef, type ReactNode } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { cn } from '../../lib/utils.ts';

type Props = {
  title: string;
  description?: string;
  children: ReactNode;
  onClose(): void;
  busy?: boolean;
};

// Controlled ORDO composition of the shadcn/Radix Dialog pattern.
export function Dialog({ title, description, children, onClose, busy = false }: Props) {
  const previous = useRef<HTMLElement | null>(null);
  return (
    <DialogPrimitive.Root
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          data-slot="dialog-overlay"
          className="fixed inset-0 z-50 bg-black/35"
        />
        <DialogPrimitive.Content
          data-slot="dialog-content"
          className={cn(
            'fixed top-1/2 left-1/2 z-50 w-[calc(100%-32px)] max-w-[440px] max-h-[calc(100dvh-32px)] -translate-x-1/2 -translate-y-1/2 overflow-auto rounded-lg border border-border bg-popover p-4 text-popover-foreground shadow-sm outline-none',
          )}
          {...(!description ? { 'aria-describedby': undefined } : {})}
          onEscapeKeyDown={(event) => {
            if (busy) event.preventDefault();
          }}
          onPointerDownOutside={(event) => event.preventDefault()}
          onOpenAutoFocus={() => {
            previous.current =
              document.activeElement instanceof HTMLElement ? document.activeElement : null;
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (previous.current?.isConnected) previous.current.focus();
          }}
        >
          <DialogPrimitive.Title className="mb-3 text-[14px] font-semibold">
            {title}
          </DialogPrimitive.Title>
          {description && (
            <DialogPrimitive.Description className="mb-3 text-xs text-muted-foreground">
              {description}
            </DialogPrimitive.Description>
          )}
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
