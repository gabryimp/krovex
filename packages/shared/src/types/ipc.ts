import type { AppSettings, PartialAppSettings } from '../schemas/settings.schema.js';
import type { LicenseActivationResult, LicenseInfo } from '../schemas/license.schema.js';
import type {
  BenchmarkPair,
  BenchmarkSnapshot,
  SystemSummary,
  TelemetrySample,
} from '../schemas/telemetry.schema.js';
import type {
  AuditLogEntry,
  FiveMPcCheckReport,
  HelperStatus,
  TweakActionResult,
  TweakWithState,
} from '../schemas/tweak.schema.js';
import type {
  BoostStartRequest,
  BoostStatus,
  RunningAppCandidate,
} from '../schemas/boost.schema.js';
import type {
  GameEntry,
  GameProfileSettings,
  WatcherStatus,
} from '../schemas/games.schema.js';
import type {
  CustomDnsRequest,
  DnsBenchmarkEntry,
  ProcessConnectionSummary,
  RegionPingResult,
  TracerouteHop,
} from '../schemas/network.schema.js';
import type {
  ActiveProcessEntry,
  CleanerRunRequest,
  CleanerRunResult,
  CleanerScanResult,
  GhostDevicesRemoveResult,
  GhostDevicesScanResult,
  RamCleanResult,
  StartupItem,
} from '../schemas/cleaner.schema.js';
import type {
  CpuTopologyInfo,
  FanCurveConfig,
  GpuTuningActionResult,
  GpuTuningApplyRequest,
  GpuTuningInfo,
  InterruptActionResult,
  PciInterruptApplyRequest,
  PciInterruptDevice,
} from '../schemas/tuning.schema.js';
import type { BiosSystemInfo } from '../schemas/bios.schema.js';

export interface AppInfo {
  name: string;
  version: string;
  platform: string;
  arch: string;
  isPackaged: boolean;
  showcaseMode?: boolean;
}

export interface WindowState {
  isMaximized: boolean;
}

export type DesktopAuthStatus =
  | 'AUTHORIZED'
  | 'UNAUTHENTICATED'
  | 'NO_ACTIVE_LICENSE'
  | 'REVOKED'
  | 'OFFLINE';

export interface DesktopAuthState {
  authorized: boolean;
  status: DesktopAuthStatus;
  user: { email: string; username: string } | null;
  licenseId: string | null;
  plan: string | null;
  keyMasked: string | null;
  expiresAt: string | null;
  lastHeartbeatAt: string | null;
  errorCode: string | null;
  errorMessage: string | null;
}

export interface UpdateCheckResult {
  currentVersion: string;
  latestVersion: string;
  updateAvailable: boolean;
  changelog: string;
  downloadUrl: string;
}

export interface KrovexBridge {
  window: {
    minimize: () => Promise<void>;
    toggleMaximize: () => Promise<boolean>;
    close: () => Promise<void>;
    quit: () => Promise<void>;
    getState: () => Promise<WindowState>;
    onStateChange: (callback: (state: WindowState) => void) => () => void;
    onNavigate: (callback: (page: string) => void) => () => void;
  };
  app: {
    getInfo: () => Promise<AppInfo>;
  };
  settings: {
    get: () => Promise<AppSettings>;
    update: (patch: PartialAppSettings) => Promise<AppSettings>;
  };
  license: {
    get: () => Promise<LicenseInfo>;
    activate: (key: string) => Promise<LicenseActivationResult>;
    validate: () => Promise<LicenseInfo>;
    deactivate: () => Promise<LicenseInfo>;
    openPortal: () => Promise<void>;
  };
  auth: {
    getState: () => Promise<DesktopAuthState>;
    login: (email: string, password: string) => Promise<DesktopAuthState>;
    exchangeCode: (code: string) => Promise<DesktopAuthState>;
    heartbeat: () => Promise<DesktopAuthState>;
    logout: () => Promise<DesktopAuthState>;
    openWebLogin: () => Promise<void>;
    onStateChange: (callback: (state: DesktopAuthState) => void) => () => void;
  };
  updater: {
    check: () => Promise<UpdateCheckResult>;
    openDownload: () => Promise<void>;
  };
  overlay: {
    getStatus: () => Promise<{ visible: boolean }>;
    toggle: () => Promise<{ visible: boolean }>;
  };
  telemetry: {
    getSummary: () => Promise<SystemSummary>;
    getLatest: () => Promise<TelemetrySample | null>;
    setPingHost: (host: string) => Promise<string>;
    onSample: (callback: (sample: TelemetrySample) => void) => () => void;
  };
  benchmark: {
    get: () => Promise<BenchmarkPair>;
    capture: (slot: 'before' | 'after') => Promise<BenchmarkSnapshot | null>;
    clear: () => Promise<BenchmarkPair>;
  };
  tweaks: {
    getStatus: () => Promise<HelperStatus>;
    list: () => Promise<TweakWithState[]>;
    apply: (tweakId: string) => Promise<TweakActionResult>;
    revert: (tweakId: string) => Promise<TweakActionResult>;
    applyRecommended: () => Promise<TweakActionResult[]>;
    revertLast: () => Promise<TweakActionResult>;
    restoreAll: () => Promise<TweakActionResult[]>;
    requestElevation: () => Promise<HelperStatus>;
    checkFiveMPcCheck: () => Promise<FiveMPcCheckReport>;
    repairFiveMPcCheck: () => Promise<FiveMPcCheckReport>;
  };
  logs: {
    list: () => Promise<AuditLogEntry[]>;
    exportTxt: () => Promise<{ ok: boolean; filePath?: string; error?: string }>;
    exportDiagnostics: () => Promise<{ ok: boolean; filePath?: string; error?: string }>;
  };
  presets: {
    exportCurrent: (presetName: string) => Promise<{ ok: boolean; filePath?: string; count?: number }>;
    pickImportFile: () => Promise<{
      ok: boolean;
      name?: string;
      author?: string;
      tweakIds?: string[];
      error?: string;
    }>;
    applyList: (tweakIds: string[]) => Promise<TweakActionResult[]>;
  };
  boost: {
    getStatus: () => Promise<BoostStatus>;
    listClosableApps: () => Promise<RunningAppCandidate[]>;
    start: (req: BoostStartRequest) => Promise<BoostStatus>;
    stop: () => Promise<BoostStatus>;
    onStatusChange: (callback: (status: BoostStatus) => void) => () => void;
  };
  games: {
    list: () => Promise<GameEntry[]>;
    scan: () => Promise<GameEntry[]>;
    addManual: () => Promise<GameEntry | null>;
    remove: (gameId: string) => Promise<GameEntry[]>;
    updateProfile: (gameId: string, profile: GameProfileSettings) => Promise<GameEntry | null>;
    launch: (gameId: string) => Promise<{ ok: boolean; error?: string }>;
    getWatcherStatus: () => Promise<WatcherStatus>;
  };
  network: {
    pingRegions: () => Promise<RegionPingResult[]>;
    traceroute: (host: string) => Promise<TracerouteHop[]>;
    benchmarkDns: () => Promise<DnsBenchmarkEntry[]>;
    applyDns: (req: CustomDnsRequest) => Promise<{ ok: boolean; error?: string }>;
    resetStack: () => Promise<{ ok: boolean; error?: string }>;
    listConnections: () => Promise<ProcessConnectionSummary[]>;
  };
  cleaner: {
    scan: () => Promise<CleanerScanResult>;
    clean: (req: CleanerRunRequest) => Promise<CleanerRunResult>;
    listStartup: () => Promise<StartupItem[]>;
    toggleStartup: (itemId: string, enabled: boolean) => Promise<StartupItem[]>;
    repairSystemFiles: () => Promise<{ ok: boolean; summary?: string; error?: string }>;
    scanGhostDevices: () => Promise<GhostDevicesScanResult>;
    removeGhostDevices: () => Promise<GhostDevicesRemoveResult>;
    cleanRamStandby: () => Promise<RamCleanResult>;
    listProcesses: () => Promise<ActiveProcessEntry[]>;
    killProcess: (pid: number) => Promise<{ ok: boolean; error?: string }>;
  };
  tuning: {
    getGpuInfo: () => Promise<GpuTuningInfo>;
    applyGpuTuning: (req: GpuTuningApplyRequest) => Promise<GpuTuningActionResult>;
    resetGpuTuning: () => Promise<GpuTuningActionResult>;
    getFanCurve: () => Promise<FanCurveConfig>;
    applyFanCurve: (cfg: FanCurveConfig) => Promise<{ ok: boolean; config: FanCurveConfig; error?: string }>;
    getCpuTopology: () => Promise<CpuTopologyInfo>;
    listInterruptDevices: () => Promise<PciInterruptDevice[]>;
    applyInterruptPolicy: (req: PciInterruptApplyRequest) => Promise<InterruptActionResult>;
    autoOptimizeInterrupts: () => Promise<InterruptActionResult>;
    resetInterruptDevice: (instanceId: string) => Promise<InterruptActionResult>;
  };
  bios: {
    getInfo: () => Promise<BiosSystemInfo>;
    rebootToUefi: () => Promise<{ ok: boolean; error?: string }>;
    createRestorePoint: () => Promise<{ ok: boolean; error?: string }>;
    openSystemTool: (
      tool:
        | 'device_manager'
        | 'windows_update'
        | 'bluetooth'
        | 'printers'
        | 'display'
        | 'sound'
        | 'network'
        | 'control_panel'
        | 'legacy_sound'
        | 'legacy_network'
        | 'legacy_mouse'
        | 'legacy_power'
        | 'legacy_programs'
        | 'legacy_system'
        | 'legacy_restore'
        | 'legacy_firewall'
        | 'legacy_compmgmt'
    ) => Promise<{ ok: boolean; error?: string }>;
    restartPrintSpooler: () => Promise<{ ok: boolean; error?: string }>;
    runDiagnostics: () => Promise<{
      wheaErrorCount7d: number | null;
      disks: Array<{
        name: string;
        health: string;
        mediaType: string;
        sizeGb: number;
        tempC: number | null;
      }>;
      netAdapters: Array<{
        name: string;
        linkSpeed: string;
        isSlowEthernet: boolean;
      }>;
      checkedAt: string;
      error?: string;
    }>;
  };
  debloat: {
    scan: () => Promise<{
      apps: Array<{
        id: string;
        name: string;
        recommendation: 'Rimuovi' | 'Facoltativo';
        installed: boolean;
      }>;
      services: Array<{
        id: string;
        name: string;
        advice: string;
        serviceNames: string[];
        state: 'disabled' | 'active' | 'missing';
        startType: string;
      }>;
      scannedAt: string;
      error?: string;
    }>;
    removeApp: (appId: string) => Promise<{ ok: boolean; error?: string }>;
    setService: (serviceGroupId: string, disable: boolean) => Promise<{ ok: boolean; error?: string }>;
    listInstallables: () => Promise<
      Array<{
        id: string;
        name: string;
        category: 'driver' | 'browser' | 'gaming' | 'utility';
        description: string;
        method: 'winget' | 'url';
        wingetId?: string;
        officialUrl?: string;
      }>
    >;
    installItem: (itemId: string) => Promise<{ ok: boolean; message?: string; error?: string }>;
    installKrovexStart: () => Promise<{ ok: boolean; message?: string; error?: string }>;
    uninstallKrovexStart: () => Promise<{ ok: boolean; message?: string; error?: string }>;
    getTaskbarSettings: () => Promise<{
      style: 'default' | 'transparent' | 'glass' | 'opaque_dark';
      alignment: 'center' | 'left';
      cleanBar: boolean;
      autoHide: boolean;
      openShellInstalled: boolean;
    }>;
    applyTaskbarSettings: (cfg: {
      style: 'default' | 'transparent' | 'glass' | 'opaque_dark';
      alignment: 'center' | 'left';
      cleanBar: boolean;
      autoHide: boolean;
    }) => Promise<{ ok: boolean; message?: string; error?: string }>;
  };
}
