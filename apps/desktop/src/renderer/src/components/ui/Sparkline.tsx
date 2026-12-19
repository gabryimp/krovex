import { useId, useState } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/cn';

export interface SparklineProps {
  data: number[];
  width?: number;
  height?: number;
  color?: string;
  unit?: string;
  showArea?: boolean;
  interactive?: boolean;
  className?: string;
}

export function Sparkline({
  data,
  width = 320,
  height = 80,
  color = '#FF4B2B',
  unit = 'ms',
  showArea = true,
  interactive = true,
  className,
}: SparklineProps) {
  const gradientId = useId();
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (data.length < 2) {
    return (
      <div
        className={cn('flex items-center justify-center text-xs text-kx-muted', className)}
        style={{ height }}
      >
        --
      </div>
    );
  }

  const min = Math.min(...data) - 1;
  const max = Math.max(...data) + 1;
  const range = max - min || 1;
  const padY = 8;
  const usableHeight = height - padY * 2;

  const points = data.map((value, idx) => {
    const x = (idx / (data.length - 1)) * width;
    const y = padY + usableHeight - ((value - min) / range) * usableHeight;
    return { x, y, value };
  });

  const linePath = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ');

  const areaPath = `${linePath} L${width},${height} L0,${height} Z`;
  const lastPoint = points[points.length - 1]!;
  const hoveredPoint = hoverIdx !== null ? points[hoverIdx] : null;

  return (
    <div
      className={cn('relative w-full select-none', className)}
      style={{ height }}
      onMouseLeave={() => setHoverIdx(null)}
      onMouseMove={(e) => {
        if (!interactive) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const idx = Math.round(relX * (data.length - 1));
        setHoverIdx(idx);
      }}
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="h-full w-full overflow-visible"
      >
        {showArea && (
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.28" />
              <stop offset="100%" stopColor={color} stopOpacity="0" />
            </linearGradient>
          </defs>
        )}

        {/* Horizontal reference guidelines */}
        <line
          x1={0}
          y1={height * 0.5}
          x2={width}
          y2={height * 0.5}
          stroke="#23262E"
          strokeDasharray="3 3"
          vectorEffect="non-scaling-stroke"
        />

        {showArea && (
          <motion.path
            d={areaPath}
            fill={`url(#${gradientId})`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.45 }}
          />
        )}

        <motion.path
          d={linePath}
          fill="none"
          stroke={color}
          strokeWidth={1.85}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        />

        {hoveredPoint && (
          <line
            x1={hoveredPoint.x}
            y1={0}
            x2={hoveredPoint.x}
            y2={height}
            stroke="#303440"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
        )}
      </svg>

      {/* Live pulsing endpoint dot */}
      <span
        className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
        style={{
          left: `${(lastPoint.x / width) * 100}%`,
          top: `${(lastPoint.y / height) * 100}%`,
        }}
      >
        <span
          className="kx-live-ping absolute inset-0 rounded-full"
          style={{ backgroundColor: color, width: 10, height: 10, margin: -2 }}
        />
        <span
          className="relative block h-1.5 w-1.5 rounded-full"
          style={{ backgroundColor: color, boxShadow: `0 0 8px ${color}` }}
        />
      </span>

      {/* Interactive hover marker & readout */}
      {hoveredPoint && (
        <>
          <span
            className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 bg-kx-bg"
            style={{
              left: `${(hoveredPoint.x / width) * 100}%`,
              top: `${(hoveredPoint.y / height) * 100}%`,
              borderColor: color,
            }}
          />
          <div
            className="pointer-events-none absolute -top-1 -translate-x-1/2 rounded border border-kx-border-strong bg-kx-surface-elevated px-2 py-0.5 text-[11px] tabular-nums-mono text-kx-text shadow-kx-modal"
            style={{
              left: `${Math.min(92, Math.max(8, (hoveredPoint.x / width) * 100))}%`,
            }}
          >
            {hoveredPoint.value.toFixed(1)} {unit}
          </div>
        </>
      )}
    </div>
  );
}
