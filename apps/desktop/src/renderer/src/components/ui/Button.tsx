import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/cn';

export type ButtonVariant = 'primary' | 'ghost' | 'danger' | 'secondary';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'kx-btn-sheen bg-kx-accent text-white hover:bg-kx-accent-hover shadow-kx-accent-sm hover:shadow-kx-accent active:scale-[0.97] border border-white/15',
  secondary:
    'bg-gradient-to-b from-kx-surface-elevated to-kx-surface text-kx-text border border-kx-border-strong/80 hover:border-kx-accent/45 hover:bg-kx-surface-hover active:scale-[0.97] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]',
  ghost:
    'bg-transparent text-kx-muted hover:text-kx-text hover:bg-kx-surface-hover/80 active:scale-[0.97] border border-transparent',
  danger:
    'bg-kx-danger-muted text-kx-danger border border-kx-danger/35 hover:bg-kx-danger hover:text-white active:scale-[0.97]',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-9 px-4 text-sm gap-2',
  lg: 'h-11 px-5 text-sm gap-2',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant = 'primary', size = 'md', loading = false, disabled, children, ...props },
    ref
  ) => {
    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(
          'inline-flex items-center justify-center rounded-kx font-medium transition-all duration-150 ease-kx select-none',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-kx-accent/60 focus-visible:ring-offset-1 focus-visible:ring-offset-kx-bg',
          'disabled:opacity-45 disabled:pointer-events-none',
          variantClasses[variant],
          sizeClasses[size],
          className
        )}
        {...props}
      >
        {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
