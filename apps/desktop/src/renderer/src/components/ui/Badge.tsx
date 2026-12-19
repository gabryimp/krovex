import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/cn';
import { LiveDot } from './LiveDot';

export type BadgeVariant = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  dot?: boolean;
  pulse?: boolean;
}

const variantStyles: Record<BadgeVariant, string> = {
  neutral: 'bg-kx-surface-elevated text-kx-muted border-kx-border',
  accent: 'bg-kx-accent-muted text-kx-accent border-kx-accent/25',
  success: 'bg-kx-success-muted text-kx-success border-kx-success/25',
  warning: 'bg-kx-warning-muted text-kx-warning border-kx-warning/25',
  danger: 'bg-kx-danger-muted text-kx-danger border-kx-danger/25',
};

const dotColorMap: Record<BadgeVariant, 'muted' | 'accent' | 'success' | 'warning' | 'danger'> = {
  neutral: 'muted',
  accent: 'accent',
  success: 'success',
  warning: 'warning',
  danger: 'danger',
};

export function Badge({
  variant = 'neutral',
  dot = false,
  pulse = false,
  className,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em]',
        variantStyles[variant],
        className
      )}
      {...props}
    >
      {dot && <LiveDot color={dotColorMap[variant]} pulse={pulse} />}
      {children}
    </span>
  );
}
