import { useCallback, type HTMLAttributes, type MouseEvent } from 'react';
import { cn } from '@/lib/cn';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
  spotlight?: boolean;
  active?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const paddingMap = {
  none: '',
  sm: 'p-3.5',
  md: 'p-5',
  lg: 'p-6',
};

export function Card({
  className,
  interactive = false,
  spotlight = true,
  active = false,
  padding = 'md',
  onMouseMove,
  children,
  ...props
}: CardProps) {
  const handleMouseMove = useCallback(
    (e: MouseEvent<HTMLDivElement>) => {
      if (spotlight) {
        const rect = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty('--kx-mx', `${e.clientX - rect.left}px`);
        e.currentTarget.style.setProperty('--kx-my', `${e.clientY - rect.top}px`);
      }
      onMouseMove?.(e);
    },
    [spotlight, onMouseMove]
  );

  return (
    <div
      onMouseMove={handleMouseMove}
      className={cn(
        'kx-hardware-card rounded-kx border border-kx-border/90 transition-all duration-200 ease-kx',
        spotlight && 'kx-spotlight',
        interactive &&
          'hover:border-kx-accent/40 hover:-translate-y-[2px]',
        active && 'border-kx-accent/55 shadow-kx-accent-sm',
        paddingMap[padding],
        className
      )}
      {...props}
    >
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

export function CardHeader({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('flex items-start justify-between gap-3 mb-4', className)} {...props} />;
}

export function CardTitle({ className, ...props }: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cn('text-sm font-semibold tracking-tight text-kx-text', className)}
      {...props}
    />
  );
}

export function CardDescription({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn('text-xs text-kx-muted mt-0.5', className)} {...props} />;
}
