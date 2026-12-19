import { create } from 'zustand';
import type { BenchmarkPair, SystemSummary, TelemetrySample } from '@krovex/shared';

interface TelemetryState {
  summary: SystemSummary | null;
  latest: TelemetrySample | null;
  pingHistory: number[];
  benchmarks: BenchmarkPair;
  loadingSummary: boolean;

  init: () => Promise<() => void>;
  setPingHost: (host: string) => Promise<void>;
  captureBenchmark: (slot: 'before' | 'after') => Promise<boolean>;
  clearBenchmarks: () => Promise<void>;
}

export const useTelemetryStore = create<TelemetryState>((set) => ({
  summary: null,
  latest: null,
  pingHistory: [],
  benchmarks: { before: null, after: null },
  loadingSummary: true,

  init: async () => {
    if (!window.krovex) {
      set({ loadingSummary: false });
      return () => {};
    }

    const unsubscribe = window.krovex.telemetry.onSample((sample) => {
      set((state) => {
        const nextHistory =
          sample.pingMs !== null
            ? [...state.pingHistory.slice(-59), sample.pingMs]
            : state.pingHistory;
        return {
          latest: sample,
          pingHistory: nextHistory,
        };
      });
    });

    const [summary, latest, benchmarks] = await Promise.all([
      window.krovex.telemetry.getSummary().catch(() => null),
      window.krovex.telemetry.getLatest().catch(() => null),
      window.krovex.benchmark.get().catch(() => ({ before: null, after: null })),
    ]);

    set((state) => ({
      summary,
      latest: latest ?? state.latest,
      pingHistory:
        latest && latest.pingMs !== null && state.pingHistory.length === 0
          ? [latest.pingMs]
          : state.pingHistory,
      benchmarks,
      loadingSummary: false,
    }));

    return unsubscribe;
  },

  setPingHost: async (host) => {
    if (!window.krovex) return;
    await window.krovex.telemetry.setPingHost(host);
    set({ pingHistory: [] });
  },

  captureBenchmark: async (slot) => {
    if (!window.krovex) return false;
    const snap = await window.krovex.benchmark.capture(slot);
    if (!snap) return false;
    set((state) => ({
      benchmarks: {
        ...state.benchmarks,
        [slot]: snap,
      },
    }));
    return true;
  },

  clearBenchmarks: async () => {
    if (!window.krovex) return;
    const cleared = await window.krovex.benchmark.clear();
    set({ benchmarks: cleared });
  },
}));
