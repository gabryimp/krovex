import { motion } from 'framer-motion';
import { cn } from '@/lib/cn';

export interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  label?: string;
  id?: string;
  className?: string;
}

export function Toggle({ checked, onChange, disabled = false, label, id, className }: ToggleProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors duration-200 ease-kx',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-kx-accent/60 focus-visible:ring-offset-1 focus-visible:ring-offset-kx-bg',
        'disabled:opacity-45 disabled:cursor-not-allowed',
        checked
          ? 'bg-kx-accent border-kx-accent shadow-kx-accent-sm'
          : 'bg-kx-bg border-kx-border-strong hover:border-kx-muted',
        className
      )}
    >
      <motion.span
        layout
        transition={{ type: 'spring', stiffness: 520, damping: 34 }}
        className={cn(
          'pointer-events-none block h-4 w-4 rounded-full bg-white shadow-sm',
          checked ? 'translate-x-[22px]' : 'translate-x-[3px]'
        )}
      />
    </button>
  );
}
