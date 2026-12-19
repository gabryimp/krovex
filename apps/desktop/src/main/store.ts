import { app } from 'electron';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { hostname } from 'os';
import { dirname, join } from 'path';
import {
  AppSettings,
  AppSettingsSchema,
  BenchmarkPair,
  BenchmarkPairSchema,
  BenchmarkSnapshot,
  BenchmarkSnapshotSchema,
  DEFAULT_APP_SETTINGS,
  GameEntry,
  GameEntrySchema,
  GameProfileSettings,
  GameProfileSettingsSchema,
  LicenseInfo,
  LicenseInfoSchema,
  PartialAppSettings,
  PartialAppSettingsSchema,
} from '@krovex/shared';
import { z } from 'zod';

interface PersistedState {
  settings: AppSettings;
  license: LicenseInfo;
  benchmarks: BenchmarkPair;
  games: GameEntry[];
}

function defaultLicense(): LicenseInfo {
  return {
    status: 'INACTIVE',
    plan: null,
    maskedKey: null,
    expiresAt: null,
    deviceLabel: hostname(),
    activatedAt: null,
  };
}

function defaultBenchmarks(): BenchmarkPair {
  return { before: null, after: null };
}

export class LocalStore {
  private readonly filePath: string;
  private state: PersistedState;

  constructor() {
    this.filePath = join(app.getPath('userData'), 'krovex-state.json');
    this.state = this.load();
  }

  private load(): PersistedState {
    try {
      if (!existsSync(this.filePath)) {
        return {
          settings: { ...DEFAULT_APP_SETTINGS },
          license: defaultLicense(),
          benchmarks: defaultBenchmarks(),
          games: [],
        };
      }
      const raw = JSON.parse(readFileSync(this.filePath, 'utf-8')) as Record<string, unknown>;
      const settingsParsed = AppSettingsSchema.safeParse(raw.settings);
      const licenseParsed = LicenseInfoSchema.safeParse(raw.license);
      const benchmarksParsed = BenchmarkPairSchema.safeParse(raw.benchmarks);
      const gamesParsed = z.array(GameEntrySchema).safeParse(raw.games);

      return {
        settings: settingsParsed.success ? settingsParsed.data : { ...DEFAULT_APP_SETTINGS },
        license: licenseParsed.success ? licenseParsed.data : defaultLicense(),
        benchmarks: benchmarksParsed.success ? benchmarksParsed.data : defaultBenchmarks(),
        games: gamesParsed.success ? gamesParsed.data : [],
      };
    } catch {
      return {
        settings: { ...DEFAULT_APP_SETTINGS },
        license: defaultLicense(),
        benchmarks: defaultBenchmarks(),
        games: [],
      };
    }
  }

  private save(): void {
    const dir = dirname(this.filePath);
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }
    writeFileSync(this.filePath, JSON.stringify(this.state, null, 2), 'utf-8');
  }

  getSettings(): AppSettings {
    return { ...this.state.settings };
  }

  updateSettings(patch: PartialAppSettings): AppSettings {
    const validated = PartialAppSettingsSchema.parse(patch);
    this.state.settings = {
      ...this.state.settings,
      ...validated,
    };
    this.save();
    return this.getSettings();
  }

  getLicense(): LicenseInfo {
    return { ...this.state.license };
  }

  setLicense(license: LicenseInfo): LicenseInfo {
    this.state.license = LicenseInfoSchema.parse(license);
    this.save();
    return this.getLicense();
  }

  clearLicense(): LicenseInfo {
    this.state.license = defaultLicense();
    this.save();
    return this.getLicense();
  }

  getBenchmarks(): BenchmarkPair {
    return {
      before: this.state.benchmarks.before ? { ...this.state.benchmarks.before } : null,
      after: this.state.benchmarks.after ? { ...this.state.benchmarks.after } : null,
    };
  }

  saveBenchmark(slot: 'before' | 'after', snapshot: BenchmarkSnapshot): BenchmarkSnapshot {
    const validated = BenchmarkSnapshotSchema.parse(snapshot);
    this.state.benchmarks[slot] = validated;
    this.save();
    return { ...validated };
  }

  clearBenchmarks(): BenchmarkPair {
    this.state.benchmarks = defaultBenchmarks();
    this.save();
    return this.getBenchmarks();
  }

  getGames(): GameEntry[] {
    return this.state.games.map((g) => ({ ...g, profile: { ...g.profile } }));
  }

  setGames(games: GameEntry[]): GameEntry[] {
    this.state.games = z.array(GameEntrySchema).parse(games);
    this.save();
    return this.getGames();
  }

  upsertGame(game: GameEntry): GameEntry {
    const validated = GameEntrySchema.parse(game);
    const idx = this.state.games.findIndex((g) => g.id === validated.id);
    if (idx >= 0) {
      this.state.games[idx] = validated;
    } else {
      this.state.games.push(validated);
    }
    this.save();
    return validated;
  }

  removeGame(gameId: string): GameEntry[] {
    this.state.games = this.state.games.filter((g) => g.id !== gameId);
    this.save();
    return this.getGames();
  }

  updateGameProfile(gameId: string, profile: GameProfileSettings): GameEntry | null {
    const validated = GameProfileSettingsSchema.parse(profile);
    const target = this.state.games.find((g) => g.id === gameId);
    if (!target) return null;
    target.profile = validated;
    this.save();
    return { ...target, profile: { ...target.profile } };
  }
}
