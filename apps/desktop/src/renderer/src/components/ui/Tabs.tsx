import { useId } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/cn';

export interface TabOption<T extends string> {
  value: T;
  label: string;
}

export interface TabsProps<T extends string> {
  options: TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

export function Tabs<T extends string>({ options, value, onChange, className }: TabsProps<T>) {
  const groupId = useId();

  return (
    <div
      role="tablist"
      className={cn(
        'inline-flex items-center gap-1 rounded-kx border border-kx-border bg-kx-bg p-1',
        className
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              'relative rounded-[7px] px-3 py-1.5 text-xs font-medium transition-colors duration-150',
              active ? 'text-kx-text' : 'text-kx-muted hover:text-kx-text'
            )}
          >
            {active && (
              <motion.span
                layoutId={`kx-tab-${groupId}`}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-0 rounded-[7px] border border-kx-accent/35 bg-gradient-to-b from-kx-surface-elevated to-kx-surface shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
              />
            )}
            <span className="relative z-10">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
