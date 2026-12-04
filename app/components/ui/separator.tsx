import { cn } from '../../lib/utils.ts';

export function Separator({
  vertical = false,
  className,
}: {
  vertical?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'shrink-0 bg-border',
        vertical ? 'h-5 w-px mx-1' : 'h-px w-full my-3',
        className,
      )}
    />
  );
}
