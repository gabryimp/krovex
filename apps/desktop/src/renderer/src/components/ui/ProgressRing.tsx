import { useId } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/cn';
import { AnimatedNumber } from './AnimatedNumber';

export interface ProgressRingProps {
  value: number; // 0-100
  size?: number;
  strokeWidth?: number;
  color?: string;
  label?: string;
  sublabel?: string;
  glow?: boolean;
  className?: string;
}

export function ProgressRing({
  value,
  size = 112,
  strokeWidth = 8,
  color = '#FF4B2B',
  label,
  sublabel,
  glow = true,
  className,
}: ProgressRingProps) {
  const glowId = useId();
  const clamped = Math.max(0, Math.min(100, value));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className={cn('relative inline-flex items-center justify-center', className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90 overflow-visible">
        {glow && (
          <defs>
            <filter id={glowId} x="-30%" y="-30%" width="160%" height="160%">
              <feDropShadow dx="0" dy="0" stdDeviation="3.5" floodColor={color} floodOpacity="0.45" />
            </filter>
          </defs>
        )}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#23262E"
          strokeWidth={strokeWidth}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          filter={glow && clamped > 0 ? `url(#${glowId})` : undefined}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="tabular-nums-mono text-2xl font-semibold text-kx-text">
          {label !== undefined ? label : <AnimatedNumber value={clamped} />}
        </span>
        {sublabel && (
          <span className="mt-0.5 text-[10px] uppercase tracking-wider text-kx-muted">
            {sublabel}
          </span>
        )}
      </div>
    </div>
  );
}
