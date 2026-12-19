import { useRef, useState } from 'react';
import { MousePointer2, RotateCcw } from 'lucide-react';
import { Card } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';

export function MousePollingTester() {
  const lang = useAppStore((s) => s.settings.language);
  const isIt = lang === 'it';

  const [liveHz, setLiveHz] = useState(0);
  const [peakHz, setPeakHz] = useState(0);
  const [avgMs, setAvgMs] = useState(0);
  const timestampsRef = useRef<number[]>([]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const native = e.nativeEvent;
    const coalesced =
      typeof native.getCoalescedEvents === 'function' ? native.getCoalescedEvents() : [native];
    const now = performance.now();
    const arr = timestampsRef.current;

    for (let i = 0; i < Math.max(1, coalesced.length); i++) {
      arr.push(coalesced[i]?.timeStamp || now);
    }

    // Keep last 500ms window
    const cutoff = (arr[arr.length - 1] ?? now) - 500;
    while (arr.length > 0 && (arr[0] ?? 0) < cutoff) {
      arr.shift();
    }

    if (arr.length >= 2) {
      const spanMs = (arr[arr.length - 1]! - arr[0]!) || 1;
      const hz = Math.round(((arr.length - 1) / spanMs) * 1000);
      if (hz > 0 && hz <= 10000) {
        setLiveHz(hz);
        setPeakHz((prev) => Math.max(prev, hz));
        setAvgMs(Number((1000 / hz).toFixed(2)));
      }
    }
  };

  const reset = () => {
    timestampsRef.current = [];
    setLiveHz(0);
    setPeakHz(0);
    setAvgMs(0);
  };

  return (
    <Card className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MousePointer2 className="h-4 w-4 text-kx-accent" />
          <div>
            <h3 className="text-sm font-semibold text-kx-text">
              {isIt ? 'Mouse Polling Rate Lab (125–8000 Hz)' : 'Mouse Polling Rate Lab (125–8000 Hz)'}
            </h3>
            <p className="text-[11px] text-kx-muted">
              {isIt
                ? 'Muovi il mouse velocemente in cerchio nel riquadro per misurare il polling rate USB reale.'
                : 'Move your mouse quickly in circles inside the pad to measure real USB polling rate.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-1 rounded-kx border border-kx-border bg-kx-bg px-2.5 py-1 text-[11px] text-kx-muted hover:text-kx-text"
        >
          <RotateCcw className="h-3 w-3" />
          Reset
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2.5 text-center">
        <div className="rounded-kx border border-kx-border bg-kx-bg p-2.5">
          <p className="text-[10px] uppercase text-kx-muted">Live</p>
          <p className="mt-0.5 tabular-nums-mono text-lg font-bold text-kx-accent">{liveHz} Hz</p>
        </div>
        <div className="rounded-kx border border-kx-border bg-kx-bg p-2.5">
          <p className="text-[10px] uppercase text-kx-muted">Peak</p>
          <p className="mt-0.5 tabular-nums-mono text-lg font-bold text-kx-success">{peakHz} Hz</p>
        </div>
        <div className="rounded-kx border border-kx-border bg-kx-bg p-2.5">
          <p className="text-[10px] uppercase text-kx-muted">{isIt ? 'Intervallo' : 'Interval'}</p>
          <p className="mt-0.5 tabular-nums-mono text-lg font-bold text-kx-text">
            {avgMs > 0 ? `${avgMs} ms` : '—'}
          </p>
        </div>
      </div>

      <div
        onPointerMove={handlePointerMove}
        className="flex h-24 cursor-crosshair select-none items-center justify-center rounded-kx border border-dashed border-kx-border-strong bg-kx-bg/70 text-xs text-kx-muted transition-colors hover:border-kx-accent"
      >
        {isIt ? 'Muovi il mouse qui dentro per testare gli Hz...' : 'Move mouse inside this pad to measure Hz...'}
      </div>
    </Card>
  );
}
