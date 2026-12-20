import { execFile } from 'child_process';
import { promisify } from 'util';
import type { BoostStatus, GameEntry, WatcherStatus } from '@krovex/shared';
import type { HelperClient } from './helperClient';

const execFileAsync = promisify(execFile);

export class GameWatcher {
  private timer: NodeJS.Timeout | null = null;
  private activeGame: GameEntry | null = null;
  private autoBoostTriggered = false;
  private checking = false;

  constructor(
    private readonly getGames: () => GameEntry[],
    private readonly helper: HelperClient,
    private readonly onBoostStatus: (status: BoostStatus) => void,
    private readonly isAuthorized: () => boolean = () => true
  ) {}

  start(): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      void this.poll();
    }, 10000);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  getStatus(): WatcherStatus {
    return {
      watching: this.timer !== null,
      activeGameId: this.activeGame?.id ?? null,
      activeGameName: this.activeGame?.name ?? null,
    };
  }

  private async poll(): Promise<void> {
    if (this.checking) return;
    if (!this.isAuthorized()) return;
    const enabledGames = this.getGames().filter((g) => g.profile.enabled && Boolean(g.exeName));
    if (enabledGames.length === 0 && !this.activeGame) return;

    this.checking = true;
    try {
      const runningNames = await this.getRunningExeNames();

      if (this.activeGame) {
        const activeExe = this.activeGame.exeName?.toLowerCase();
        if (!activeExe || !runningNames.has(activeExe)) {
          // Game exited -> auto-revert Boost if we started it
          this.activeGame = null;
          if (this.autoBoostTriggered) {
            this.autoBoostTriggered = false;
            const status = await this.helper.boostStop().catch(() => null);
            if (status) this.onBoostStatus(status);
          }
        }
        return;
      }

      const launched = enabledGames.find(
        (g) => g.exeName && runningNames.has(g.exeName.toLowerCase())
      );
      if (!launched) return;

      this.activeGame = launched;

      // Apply CPU priority (anti-cheat safe: High/AboveNormal/Normal only)
      if (launched.exeName && launched.profile.cpuPriority !== 'Normal') {
        await this.helper
          .setGamePriority(launched.exeName, launched.profile.cpuPriority)
          .catch(() => false);
      }

      // Auto-start Boost preset if configured
      if (launched.profile.autoBoostPreset !== 'none') {
        const status = await this.helper
          .boostStart({
            preset: launched.profile.autoBoostPreset,
            closeApps: [],
            activeGameName: launched.name,
          })
          .catch(() => null);
        if (status) {
          this.autoBoostTriggered = true;
          this.onBoostStatus(status);
        }
      }
    } finally {
      this.checking = false;
    }
  }

  private async getRunningExeNames(): Promise<Set<string>> {
    const names = new Set<string>();
    if (process.platform !== 'win32') return names;

    try {
      const { stdout } = await execFileAsync('tasklist.exe', ['/FO', 'CSV', '/NH'], {
        timeout: 2000,
        windowsHide: true,
        maxBuffer: 2 * 1024 * 1024,
      });

      for (const line of stdout.split(/\r?\n/)) {
        if (!line.startsWith('"')) continue;
        const endIdx = line.indexOf('"', 1);
        if (endIdx > 1) {
          names.add(line.slice(1, endIdx).toLowerCase());
        }
      }
    } catch {
      // ignore transient tasklist error
    }

    return names;
  }
}
