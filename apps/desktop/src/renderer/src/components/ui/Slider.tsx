import { cn } from '@/lib/cn';

export interface SliderProps {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (value: number) => void;
  unit?: string;
  label?: string;
  className?: string;
}

export function Slider({
  value,
  min = 0,
  max = 100,
  step = 1,
  onChange,
  unit = '',
  label,
  className,
}: SliderProps) {
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min || 1)) * 100));

  return (
    <div className={cn('w-full', className)}>
      {label && (
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="text-kx-muted">{label}</span>
          <span className="tabular-nums-mono font-medium text-kx-text">
            {value}
            {unit}
          </span>
        </div>
      )}
      <div className="relative flex h-5 items-center">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-kx-border">
          <div className="h-full bg-kx-accent" style={{ width: `${pct}%` }} />
        </div>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
        <span
          className="pointer-events-none absolute h-3.5 w-3.5 -translate-x-1/2 rounded-full border-2 border-kx-accent bg-kx-bg shadow-kx-accent-sm"
          style={{ left: `${pct}%` }}
        />
      </div>
    </div>
  );
}
