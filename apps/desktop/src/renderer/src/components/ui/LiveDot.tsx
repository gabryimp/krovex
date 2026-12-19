import { cn } from '@/lib/cn';

export interface LiveDotProps {
  color?: 'accent' | 'success' | 'warning' | 'danger' | 'muted';
  pulse?: boolean;
  className?: string;
}

const dotColor = {
  accent: 'bg-kx-accent',
  success: 'bg-kx-success',
  warning: 'bg-kx-warning',
  danger: 'bg-kx-danger',
  muted: 'bg-kx-subtle',
};

export function LiveDot({ color = 'success', pulse = true, className }: LiveDotProps) {
  return (
    <span className={cn('relative inline-flex h-2 w-2 shrink-0 items-center justify-center', className)}>
      {pulse && (
        <span
          className={cn(
            'kx-live-ping absolute inline-flex h-full w-full rounded-full',
            dotColor[color]
          )}
        />
      )}
      <span className={cn('relative inline-flex h-1.5 w-1.5 rounded-full', dotColor[color])} />
    </span>
  );
}
