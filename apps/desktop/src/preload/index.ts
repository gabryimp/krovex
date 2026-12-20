import { contextBridge, ipcRenderer } from 'electron';
import type {
  ActiveProcessEntry,
  AppInfo,
  AppSettings,
  AuditLogEntry,
  BiosSystemInfo,
  BenchmarkPair,
  BenchmarkSnapshot,
  BoostStartRequest,
  BoostStatus,
  CleanerRunRequest,
  CleanerRunResult,
  CleanerScanResult,
  CpuTopologyInfo,
  CustomDnsRequest,
  DesktopAuthState,
  DnsBenchmarkEntry,
  FanCurveConfig,
  FiveMPcCheckReport,
  GameEntry,
  GameProfileSettings,
  GhostDevicesRemoveResult,
  GhostDevicesScanResult,
  GpuTuningActionResult,
  GpuTuningApplyRequest,
  GpuTuningInfo,
  HelperStatus,
  InterruptActionResult,
  KrovexBridge,
  LicenseActivationResult,
  LicenseInfo,
  PartialAppSettings,
  PciInterruptApplyRequest,
  PciInterruptDevice,
  ProcessConnectionSummary,
  RamCleanResult,
  RegionPingResult,
  RunningAppCandidate,
  StartupItem,
  SystemSummary,
  TelemetrySample,
  TracerouteHop,
  TweakActionResult,
  TweakWithState,
  UpdateCheckResult,
  WatcherStatus,
  WindowState,
} from '@krovex/shared';

const bridge: KrovexBridge = {
  window: {
    minimize: () => ipcRenderer.invoke('window:minimize'),
    toggleMaximize: () => ipcRenderer.invoke('window:toggle-maximize'),
    close: () => ipcRenderer.invoke('window:close'),
    quit: () => ipcRenderer.invoke('window:quit'),
    getState: () => ipcRenderer.invoke('window:get-state'),
    onStateChange: (callback: (state: WindowState) => void) => {
      const listener = (_event: Electron.IpcRendererEvent, state: WindowState) => {
        callback(state);
      };
      ipcRenderer.on('window:state-changed', listener);
      return () => {
        ipcRenderer.removeListener('window:state-changed', listener);
      };
    },
    onNavigate: (callback: (page: string) => void) => {
      const listener = (_event: Electron.IpcRendererEvent, page: string) => {
        callback(page);
      };
      ipcRenderer.on('window:navigate', listener);
      return () => {
        ipcRenderer.removeListener('window:navigate', listener);
      };
    },
  },
  app: {
    getInfo: (): Promise<AppInfo> => ipcRenderer.invoke('app:get-info'),
  },
  settings: {
    get: (): Promise<AppSettings> => ipcRenderer.invoke('settings:get'),
    update: (patch: PartialAppSettings): Promise<AppSettings> =>
      ipcRenderer.invoke('settings:update', patch),
  },
  license: {
    get: (): Promise<LicenseInfo> => ipcRenderer.invoke('license:get'),
    activate: (key: string): Promise<LicenseActivationResult> =>
      ipcRenderer.invoke('license:activate', key),
    validate: (): Promise<LicenseInfo> => ipcRenderer.invoke('license:validate'),
    deactivate: (): Promise<LicenseInfo> => ipcRenderer.invoke('license:deactivate'),
    openPortal: (): Promise<void> => ipcRenderer.invoke('license:open-portal'),
  },
  auth: {
    getState: (): Promise<DesktopAuthState> => ipcRenderer.invoke('auth:get-state'),
    login: (email: string, password: string): Promise<DesktopAuthState> =>
      ipcRenderer.invoke('auth:login', email, password),
    exchangeCode: (code: string): Promise<DesktopAuthState> =>
      ipcRenderer.invoke('auth:exchange-code', code),
    heartbeat: (): Promise<DesktopAuthState> => ipcRenderer.invoke('auth:heartbeat'),
    logout: (): Promise<DesktopAuthState> => ipcRenderer.invoke('auth:logout'),
    openWebLogin: (): Promise<void> => ipcRenderer.invoke('auth:open-web-login'),
    onStateChange: (callback: (state: DesktopAuthState) => void) => {
      const listener = (_event: Electron.IpcRendererEvent, state: DesktopAuthState) => {
        callback(state);
      };
      ipcRenderer.on('auth:state-changed', listener);
      return () => {
        ipcRenderer.removeListener('auth:state-changed', listener);
      };
    },
  },
  updater: {
    check: (): Promise<UpdateCheckResult> => ipcRenderer.invoke('updater:check'),
    openDownload: (): Promise<void> => ipcRenderer.invoke('updater:open-download'),
  },
  overlay: {
    getStatus: (): Promise<{ visible: boolean }> => ipcRenderer.invoke('overlay:get-status'),
    toggle: (): Promise<{ visible: boolean }> => ipcRenderer.invoke('overlay:toggle'),
  },
  telemetry: {
    getSummary: (): Promise<SystemSummary> => ipcRenderer.invoke('telemetry:get-summary'),
    getLatest: (): Promise<TelemetrySample | null> => ipcRenderer.invoke('telemetry:get-latest'),
    setPingHost: (host: string): Promise<string> =>
      ipcRenderer.invoke('telemetry:set-ping-host', host),
    onSample: (callback: (sample: TelemetrySample) => void) => {
      const listener = (_event: Electron.IpcRendererEvent, sample: TelemetrySample) => {
        callback(sample);
      };
      ipcRenderer.on('telemetry:sample', listener);
      return () => {
        ipcRenderer.removeListener('telemetry:sample', listener);
      };
    },
  },
  benchmark: {
    get: (): Promise<BenchmarkPair> => ipcRenderer.invoke('benchmark:get'),
    capture: (slot: 'before' | 'after'): Promise<BenchmarkSnapshot | null> =>
      ipcRenderer.invoke('benchmark:capture', slot),
    clear: (): Promise<BenchmarkPair> => ipcRenderer.invoke('benchmark:clear'),
  },
  tweaks: {
    getStatus: (): Promise<HelperStatus> => ipcRenderer.invoke('tweaks:status'),
    list: (): Promise<TweakWithState[]> => ipcRenderer.invoke('tweaks:list'),
    apply: (tweakId: string): Promise<TweakActionResult> =>
      ipcRenderer.invoke('tweaks:apply', tweakId),
    revert: (tweakId: string): Promise<TweakActionResult> =>
      ipcRenderer.invoke('tweaks:revert', tweakId),
    applyRecommended: (): Promise<TweakActionResult[]> =>
      ipcRenderer.invoke('tweaks:apply-recommended'),
    revertLast: (): Promise<TweakActionResult> => ipcRenderer.invoke('tweaks:revert-last'),
    restoreAll: (): Promise<TweakActionResult[]> => ipcRenderer.invoke('tweaks:restore-all'),
    requestElevation: (): Promise<HelperStatus> => ipcRenderer.invoke('tweaks:request-elevation'),
    checkFiveMPcCheck: (): Promise<FiveMPcCheckReport> =>
      ipcRenderer.invoke('tweaks:fivem-pc-check'),
    repairFiveMPcCheck: (): Promise<FiveMPcCheckReport> =>
      ipcRenderer.invoke('tweaks:fivem-pc-repair'),
  },
  logs: {
    list: (): Promise<AuditLogEntry[]> => ipcRenderer.invoke('logs:list'),
    exportTxt: (): Promise<{ ok: boolean; filePath?: string; error?: string }> =>
      ipcRenderer.invoke('logs:export-txt'),
    exportDiagnostics: (): Promise<{ ok: boolean; filePath?: string; error?: string }> =>
      ipcRenderer.invoke('logs:export-diagnostics'),
  },
  presets: {
    exportCurrent: (presetName: string) => ipcRenderer.invoke('presets:export-current', presetName),
    pickImportFile: () => ipcRenderer.invoke('presets:pick-import'),
    applyList: (tweakIds: string[]): Promise<TweakActionResult[]> =>
      ipcRenderer.invoke('presets:apply-list', tweakIds),
  },
  boost: {
    getStatus: (): Promise<BoostStatus> => ipcRenderer.invoke('boost:status'),
    listClosableApps: (): Promise<RunningAppCandidate[]> => ipcRenderer.invoke('boost:apps'),
    start: (req: BoostStartRequest): Promise<BoostStatus> => ipcRenderer.invoke('boost:start', req),
    stop: (): Promise<BoostStatus> => ipcRenderer.invoke('boost:stop'),
    onStatusChange: (callback: (status: BoostStatus) => void) => {
      const listener = (_event: Electron.IpcRendererEvent, status: BoostStatus) => {
        callback(status);
      };
      ipcRenderer.on('boost:status-changed', listener);
      return () => {
        ipcRenderer.removeListener('boost:status-changed', listener);
      };
    },
  },
  games: {
    list: (): Promise<GameEntry[]> => ipcRenderer.invoke('games:list'),
    scan: (): Promise<GameEntry[]> => ipcRenderer.invoke('games:scan'),
    addManual: (): Promise<GameEntry | null> => ipcRenderer.invoke('games:add-manual'),
    remove: (gameId: string): Promise<GameEntry[]> => ipcRenderer.invoke('games:remove', gameId),
    updateProfile: (gameId: string, profile: GameProfileSettings): Promise<GameEntry | null> =>
      ipcRenderer.invoke('games:update-profile', gameId, profile),
    launch: (gameId: string): Promise<{ ok: boolean; error?: string }> =>
      ipcRenderer.invoke('games:launch', gameId),
    getWatcherStatus: (): Promise<WatcherStatus> => ipcRenderer.invoke('games:watcher-status'),
  },
  network: {
    pingRegions: (): Promise<RegionPingResult[]> => ipcRenderer.invoke('network:ping-regions'),
    traceroute: (host: string): Promise<TracerouteHop[]> =>
      ipcRenderer.invoke('network:traceroute', host),
    benchmarkDns: (): Promise<DnsBenchmarkEntry[]> => ipcRenderer.invoke('network:benchmark-dns'),
    applyDns: (req: CustomDnsRequest): Promise<{ ok: boolean; error?: string }> =>
      ipcRenderer.invoke('network:apply-dns', req),
    resetStack: (): Promise<{ ok: boolean; error?: string }> =>
      ipcRenderer.invoke('network:reset-stack'),
    listConnections: (): Promise<ProcessConnectionSummary[]> =>
      ipcRenderer.invoke('network:connections'),
  },
  cleaner: {
    scan: (): Promise<CleanerScanResult> => ipcRenderer.invoke('cleaner:scan'),
    clean: (req: CleanerRunRequest): Promise<CleanerRunResult> =>
      ipcRenderer.invoke('cleaner:clean', req),
    listStartup: (): Promise<StartupItem[]> => ipcRenderer.invoke('cleaner:startup-list'),
    toggleStartup: (itemId: string, enabled: boolean): Promise<StartupItem[]> =>
      ipcRenderer.invoke('cleaner:startup-toggle', itemId, enabled),
    repairSystemFiles: (): Promise<{ ok: boolean; summary?: string; error?: string }> =>
      ipcRenderer.invoke('cleaner:repair-system'),
    scanGhostDevices: (): Promise<GhostDevicesScanResult> =>
      ipcRenderer.invoke('cleaner:ghosts-scan'),
    removeGhostDevices: (): Promise<GhostDevicesRemoveResult> =>
      ipcRenderer.invoke('cleaner:ghosts-remove'),
    cleanRamStandby: (): Promise<RamCleanResult> =>
      ipcRenderer.invoke('cleaner:clean-ram'),
    listProcesses: (): Promise<ActiveProcessEntry[]> =>
      ipcRenderer.invoke('cleaner:list-processes'),
    killProcess: (pid: number): Promise<{ ok: boolean; error?: string }> =>
      ipcRenderer.invoke('cleaner:kill-process', pid),
  },
  tuning: {
    getGpuInfo: (): Promise<GpuTuningInfo> => ipcRenderer.invoke('tuning:gpu-info'),
    applyGpuTuning: (req: GpuTuningApplyRequest): Promise<GpuTuningActionResult> =>
      ipcRenderer.invoke('tuning:gpu-apply', req),
    resetGpuTuning: (): Promise<GpuTuningActionResult> => ipcRenderer.invoke('tuning:gpu-reset'),
    getFanCurve: (): Promise<FanCurveConfig> => ipcRenderer.invoke('tuning:fan-get'),
    applyFanCurve: (
      cfg: FanCurveConfig
    ): Promise<{ ok: boolean; config: FanCurveConfig; error?: string }> =>
      ipcRenderer.invoke('tuning:fan-apply', cfg),
    getCpuTopology: (): Promise<CpuTopologyInfo> => ipcRenderer.invoke('tuning:cpu-topology'),
    listInterruptDevices: (): Promise<PciInterruptDevice[]> =>
      ipcRenderer.invoke('tuning:interrupts-list'),
    applyInterruptPolicy: (req: PciInterruptApplyRequest): Promise<InterruptActionResult> =>
      ipcRenderer.invoke('tuning:interrupts-apply', req),
    autoOptimizeInterrupts: (): Promise<InterruptActionResult> =>
      ipcRenderer.invoke('tuning:interrupts-auto'),
    resetInterruptDevice: (instanceId: string): Promise<InterruptActionResult> =>
      ipcRenderer.invoke('tuning:interrupts-reset', instanceId),
  },
  bios: {
    getInfo: (): Promise<BiosSystemInfo> => ipcRenderer.invoke('bios:get-info'),
    rebootToUefi: (): Promise<{ ok: boolean; error?: string }> =>
      ipcRenderer.invoke('bios:reboot-uefi'),
    createRestorePoint: (): Promise<{ ok: boolean; error?: string }> =>
      ipcRenderer.invoke('bios:create-restore-point'),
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
    ): Promise<{ ok: boolean; error?: string }> =>
      ipcRenderer.invoke('bios:open-system-tool', tool),
    restartPrintSpooler: (): Promise<{ ok: boolean; error?: string }> =>
      ipcRenderer.invoke('bios:restart-spooler'),
    runDiagnostics: () => ipcRenderer.invoke('bios:run-diagnostics'),
  },
  debloat: {
    scan: () => ipcRenderer.invoke('debloat:scan'),
    removeApp: (appId: string): Promise<{ ok: boolean; error?: string }> =>
      ipcRenderer.invoke('debloat:remove-app', appId),
    setService: (serviceGroupId: string, disable: boolean): Promise<{ ok: boolean; error?: string }> =>
      ipcRenderer.invoke('debloat:set-service', serviceGroupId, disable),
    listInstallables: () => ipcRenderer.invoke('debloat:list-installables'),
    installItem: (itemId: string): Promise<{ ok: boolean; message?: string; error?: string }> =>
      ipcRenderer.invoke('debloat:install-item', itemId),
    installKrovexStart: (): Promise<{ ok: boolean; message?: string; error?: string }> =>
      ipcRenderer.invoke('debloat:install-krovex-start'),
    uninstallKrovexStart: (): Promise<{ ok: boolean; message?: string; error?: string }> =>
      ipcRenderer.invoke('debloat:uninstall-krovex-start'),
    getTaskbarSettings: () => ipcRenderer.invoke('debloat:get-taskbar'),
    applyTaskbarSettings: (cfg: {
      style: 'default' | 'transparent' | 'glass' | 'opaque_dark';
      alignment: 'center' | 'left';
      cleanBar: boolean;
      autoHide: boolean;
    }): Promise<{ ok: boolean; message?: string; error?: string }> =>
      ipcRenderer.invoke('debloat:apply-taskbar', cfg),
  },
};

contextBridge.exposeInMainWorld('krovex', bridge);
