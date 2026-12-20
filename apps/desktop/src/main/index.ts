import {
  app,
  BrowserWindow,
  dialog,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  session,
  shell,
  Tray,
} from 'electron';
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'fs';
import { basename, dirname, join } from 'path';
import {
  BoostStartRequestSchema,
  CleanerRunRequestSchema,
  CustomDnsRequestSchema,
  FanCurveConfigSchema,
  GameProfileSettingsSchema,
  GpuTuningApplyRequestSchema,
  PartialAppSettingsSchema,
  PciInterruptApplyRequestSchema,
  PingHostSchema,
  type AppInfo,
  type AuditLogEntry,
  type BenchmarkSnapshot,
  type BoostStatus,
  type FanCurveConfig,
  type GameEntry,
  type TweakActionResult,
} from '@krovex/shared';
import { LocalStore } from './store';
import { TelemetryService } from './telemetry';
import { HelperClient } from './helperClient';
import { LicenseClient } from './licenseClient';
import { CloudRemoteWorker } from './cloudRemoteWorker';
import { scanInstalledGames } from './gameScanner';
import { GameWatcher } from './gameWatcher';
import {
  benchmarkDnsProviders,
  listActiveConnections,
  pingAllRegions,
  runTraceroute,
} from './networkService';
import {
  cleanRamStandby,
  killActiveProcess,
  listActiveProcesses,
  listStartupItems,
  removeGhostDevices,
  runCleaner,
  scanCleanerCategories,
  scanGhostDevices,
  toggleStartupItem,
} from './cleanerService';
import { OverlayWindowManager } from './services/overlayWindow';
import { TrayPopoverManager, type TrayActionId } from './services/trayPopover';
import {
  createWindowsRestorePoint,
  getBiosSystemInfo,
  openWindowsSystemTool,
  rebootToBios,
  restartPrintSpooler,
  type SystemToolId,
} from './biosService';
import { runHardwareDiagnostics } from './diagnosticsService';
import {
  applyTaskbarSettings,
  getTaskbarSettings,
  installKrovexStartMenu,
  installSoftwareItem,
  listInstallableSoftware,
  removeBloatApp,
  scanDebloatStatus,
  setDebloatServiceState,
  uninstallKrovexStartMenu,
  type TaskbarSettingsState,
} from './debloatService';

const isShowcaseMode =
  process.env['KROVEX_SHOWCASE'] === '1' || process.argv.includes('--showcase');

const showcaseAppliedTweaks = new Set<string>();
const showcaseLogs: AuditLogEntry[] = [];
const showcaseStartupOverrides = new Map<string, boolean>();
const showcaseRemovedBloat = new Set<string>();
const showcaseDisabledServices = new Map<string, boolean>();
const showcaseInstalledApps = new Set<string>();
let showcaseTaskbarState: TaskbarSettingsState | null = null;
let showcaseFanCurve: FanCurveConfig | null = null;
let showcaseBoostStatus: BoostStatus = {
  active: false,
  preset: null,
  startedAt: null,
  activeGameName: null,
  timerResolutionActive: false,
  previousPowerPlan: null,
  closedProcesses: [],
  stepsLog: [],
};

function pushShowcaseLog(
  action: AuditLogEntry['action'],
  tweakId: string,
  target: string,
  oldValue: string,
  newValue: string,
  message?: string
): void {
  showcaseLogs.unshift({
    id: `showcase-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    action,
    tweakId,
    target,
    oldValue,
    newValue,
    result: 'ok',
    message: message ? `[SHOWCASE] ${message}` : '[SHOWCASE] Simulato (nessuna modifica a Windows)',
  });
  if (showcaseLogs.length > 200) showcaseLogs.length = 200;
}

function showcaseDelay(ms = 220): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function writeCrashLog(kind: string, err: unknown): void {
  try {
    const logPath = join(app.getPath('userData'), 'crash.log');
    const detail = err instanceof Error ? err.stack ?? err.message : String(err);
    appendFileSync(logPath, `[${new Date().toISOString()}] [${kind}] ${detail}\n`, 'utf8');
  } catch {
    // ignore crash log write failure
  }
}

process.on('uncaughtException', (err) => writeCrashLog('uncaughtException', err));
process.on('unhandledRejection', (err) => writeCrashLog('unhandledRejection', err));

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;
let store: LocalStore;
let telemetry: TelemetryService;
let helperClient: HelperClient;
let licenseClient: LicenseClient;
let cloudRemoteWorker: CloudRemoteWorker;
let gameWatcher: GameWatcher;
const overlayManager = new OverlayWindowManager();

function assertAuthorized(): void {
  if (!licenseClient?.isAuthorized()) {
    throw new Error('KROVEX_AUTH_REQUIRED: Active verified account and license required.');
  }
}

function handleDeepLinkUrl(rawUrl: string): void {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'krovex:') return;
    const code = parsed.searchParams.get('code');
    if (code) {
      void licenseClient.desktopExchangeCode(code);
      showAndNavigate();
    }
  } catch {
    // ignore malformed deep link
  }
}

function resolveAppIconPath(): string | null {
  const candidates = app.isPackaged
    ? [join(process.resourcesPath, 'icon.png'), join(process.resourcesPath, 'icon.ico')]
    : [
        join(app.getAppPath(), 'build', 'icon.png'),
        join(process.cwd(), 'build', 'icon.png'),
      ];
  return candidates.find((p) => existsSync(p)) ?? null;
}

function createTrayIcon(): Electron.NativeImage {
  const iconPath = resolveAppIconPath();
  if (iconPath) {
    const img = nativeImage.createFromPath(iconPath);
    if (!img.isEmpty()) return img.resize({ width: 16, height: 16 });
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">
    <rect width="16" height="16" rx="3" fill="#0C0D10"/>
    <path d="M4 3.5h2.2v3.7L9.8 3.5h2.7L8.5 7.9l4.2 4.6H9.9L6.2 8.4v4.1H4V3.5z" fill="#FF4B2B"/>
  </svg>`;
  return nativeImage.createFromDataURL(
    `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
  );
}

let trayBoostActive = false;
let trayPopover: TrayPopoverManager | null = null;

function showAndNavigate(page?: string): void {
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
  if (page) {
    mainWindow.webContents.send('window:navigate', page);
  }
}

function refreshTrayMenu(): void {
  if (!tray) return;
  trayPopover?.pushState(trayBoostActive, telemetry?.getLatest() ?? null);
}

function handleTrayAction(action: TrayActionId): void {
  const requireAuthForTray = (): boolean => {
    if (!licenseClient?.isAuthorized()) {
      showAndNavigate();
      return false;
    }
    return true;
  };

  const startBoostPreset = async (preset: 'competitive' | 'balanced' | 'streaming' | 'laptop') => {
    if (!requireAuthForTray()) return;
    try {
      const status = await helperClient.boostStart({ preset, closeApps: [] });
      trayBoostActive = status.active;
      overlayManager.setBoostActive(status.active);
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('boost:status-changed', status);
      }
      refreshTrayMenu();
    } catch {
      // ignore if helper not connected
    }
  };

  const stopBoostNow = async () => {
    try {
      const status = await helperClient.boostStop();
      trayBoostActive = status.active;
      overlayManager.setBoostActive(status.active);
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('boost:status-changed', status);
      }
      refreshTrayMenu();
    } catch {
      // ignore
    }
  };

  switch (action) {
    case 'open':
      showAndNavigate();
      break;
    case 'toggle-overlay': {
      if (!requireAuthForTray()) return;
      const visible = overlayManager.toggle();
      if (visible) overlayManager.pushState(telemetry.getLatest());
      break;
    }
    case 'boost-toggle':
      void (trayBoostActive ? stopBoostNow() : startBoostPreset('competitive'));
      break;
    case 'preset-competitive':
      void startBoostPreset('competitive');
      break;
    case 'preset-balanced':
      void startBoostPreset('balanced');
      break;
    case 'preset-streaming':
      void startBoostPreset('streaming');
      break;
    case 'preset-laptop':
      void startBoostPreset('laptop');
      break;
    case 'fivem-repair':
      if (!requireAuthForTray()) return;
      void helperClient.repairFiveMPcCheck().catch(() => {});
      showAndNavigate('tweaks');
      break;
    case 'clean-ram':
      if (!requireAuthForTray()) return;
      void cleanRamStandby().catch(() => {});
      break;
    case 'quick-clean':
      if (!requireAuthForTray()) return;
      try {
        runCleaner({
          categoryIds: ['user_temp', 'gpu_shader_cache', 'fivem_cache'],
          dryRun: false,
        });
      } catch {
        // ignore
      }
      showAndNavigate('cleaner');
      break;
    case 'ghost-clean':
      if (!requireAuthForTray()) return;
      void removeGhostDevices().catch(() => {});
      showAndNavigate('cleaner');
      break;
    case 'restore-all':
      void helperClient.restoreAll().catch(() => {});
      showAndNavigate('tweaks');
      break;
    case 'jump-dashboard':
      showAndNavigate('dashboard');
      break;
    case 'jump-tweaks':
      showAndNavigate('tweaks');
      break;
    case 'jump-tuning':
      showAndNavigate('tuning');
      break;
    case 'jump-bios':
      showAndNavigate('bios');
      break;
    case 'jump-cleaner':
      showAndNavigate('cleaner');
      break;
    case 'jump-network':
      showAndNavigate('network');
      break;
    case 'quit':
      isQuitting = true;
      tray?.destroy();
      tray = null;
      app.quit();
      break;
  }
}

function ensureTray(): void {
  if (tray) {
    refreshTrayMenu();
    return;
  }
  trayPopover = new TrayPopoverManager(handleTrayAction);
  tray = new Tray(createTrayIcon());
  tray.setToolTip('Krovex — Less latency. More control.');

  const togglePopover = () => {
    if (!tray || !trayPopover) return;
    trayPopover.toggle(tray, trayBoostActive, telemetry?.getLatest() ?? null);
  };

  tray.on('click', togglePopover);
  tray.on('right-click', togglePopover);
  tray.on('double-click', () => showAndNavigate());
}

function applyStartWithWindows(enabled: boolean): void {
  try {
    app.setLoginItemSettings({
      openAtLogin: enabled,
      path: process.execPath,
    });
  } catch {
    // Non-fatal in dev mode
  }
}

function configureSecurityHeaders(): void {
  const isDev = !app.isPackaged && Boolean(process.env['ELECTRON_RENDERER_URL']);
  if (isDev) return;

  const apiOrigin = (() => {
    try {
      return new URL(licenseClient?.getApiBaseUrl() ?? 'https://krovex-api.onrender.com').origin;
    } catch {
      return 'https://krovex-api.onrender.com';
    }
  })();

  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [
          `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self' ${apiOrigin}; object-src 'none'; base-uri 'self'; frame-ancestors 'none';`,
        ],
      },
    });
  });
}

function createWindow(): void {
  const iconPath = resolveAppIconPath();
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 760,
    minWidth: 1000,
    minHeight: 680,
    frame: false,
    show: false,
    backgroundColor: '#0C0D10',
    title: 'Krovex',
    ...(iconPath ? { icon: iconPath } : {}),
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      devTools: !app.isPackaged,
    },
  });

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show();
    telemetry.start();
  });

  // Block DevTools / Inspect shortcuts in packaged production builds
  if (app.isPackaged) {
    mainWindow.webContents.on('before-input-event', (event, input) => {
      const key = input.key.toLowerCase();
      if (
        key === 'f12' ||
        ((input.control || input.meta) && input.shift && (key === 'i' || key === 'j' || key === 'c')) ||
        ((input.control || input.meta) && key === 'u')
      ) {
        event.preventDefault();
      }
    });
  }

  // Stop polling completely when window is hidden or minimized to keep CPU at 0%
  mainWindow.on('hide', () => telemetry.stop());
  mainWindow.on('minimize', () => telemetry.stop());
  mainWindow.on('show', () => telemetry.start());
  mainWindow.on('restore', () => telemetry.start());
  mainWindow.on('closed', () => {
    telemetry.stop();
    mainWindow = null;
  });

  const emitWindowState = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    mainWindow.webContents.send('window:state-changed', {
      isMaximized: mainWindow.isMaximized(),
    });
  };

  mainWindow.on('maximize', emitWindowState);
  mainWindow.on('unmaximize', emitWindowState);

  mainWindow.on('close', (event) => {
    const settings = store.getSettings();
    if (!isQuitting && settings.minimizeToTray) {
      event.preventDefault();
      ensureTray();
      mainWindow?.hide();
    }
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const devUrl = process.env['ELECTRON_RENDERER_URL'];
    if (devUrl && url.startsWith(devUrl)) return;
    event.preventDefault();
  });

  const rendererUrl = process.env['ELECTRON_RENDERER_URL'];
  if (!app.isPackaged && rendererUrl) {
    void mainWindow.loadURL(rendererUrl);
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'));
  }
}

function registerIpcHandlers(): void {
  ipcMain.handle('window:minimize', () => {
    mainWindow?.minimize();
  });

  ipcMain.handle('window:toggle-maximize', () => {
    if (!mainWindow) return false;
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
      return false;
    }
    mainWindow.maximize();
    return true;
  });

  ipcMain.handle('window:close', () => {
    mainWindow?.close();
  });

  ipcMain.handle('window:quit', () => {
    isQuitting = true;
    tray?.destroy();
    tray = null;
    app.quit();
  });

  ipcMain.handle('window:get-state', () => ({
    isMaximized: mainWindow?.isMaximized() ?? false,
  }));

  ipcMain.handle('app:get-info', (): AppInfo => ({
    name: 'Krovex',
    version: app.getVersion(),
    platform: process.platform,
    arch: process.arch,
    isPackaged: app.isPackaged,
    showcaseMode: isShowcaseMode,
  }));

  ipcMain.handle('settings:get', () => store.getSettings());

  ipcMain.handle('settings:update', (_event, rawPatch: unknown) => {
    const patch = PartialAppSettingsSchema.parse(rawPatch);
    const updated = store.updateSettings(patch);
    if (typeof patch.startWithWindows === 'boolean') {
      applyStartWithWindows(patch.startWithWindows);
    }
    if (patch.minimizeToTray) {
      ensureTray();
    }
    if (typeof patch.pingHost === 'string') {
      telemetry.setPingHost(patch.pingHost);
    }
    return updated;
  });

  ipcMain.handle('license:get', () => licenseClient.getLicenseInfo());
  ipcMain.handle('license:activate', (_event, rawKey: unknown) => {
    if (typeof rawKey !== 'string') {
      return { ok: false, error: 'Invalid license key.' };
    }
    return licenseClient.activate(rawKey);
  });
  ipcMain.handle('license:validate', () => licenseClient.validate());
  ipcMain.handle('license:deactivate', () => licenseClient.deactivate());
  ipcMain.handle('license:open-portal', async () => {
    const portalUrl = process.env['KROVEX_PORTAL_URL'] ?? 'https://krovex-tau.vercel.app/account';
    await shell.openExternal(portalUrl);
  });

  // Always-Online Auth & Hard Gate IPC
  ipcMain.handle('auth:get-state', () => licenseClient.getAuthState());
  ipcMain.handle('auth:login', (_event, email: unknown, password: unknown) => {
    if (typeof email !== 'string' || typeof password !== 'string') {
      throw new Error('Invalid credentials payload');
    }
    return licenseClient.desktopLogin(email, password);
  });
  ipcMain.handle('auth:exchange-code', (_event, code: unknown) => {
    if (typeof code !== 'string' || !code.trim()) {
      throw new Error('Invalid auth code');
    }
    return licenseClient.desktopExchangeCode(code);
  });
  ipcMain.handle('auth:heartbeat', () => licenseClient.desktopHeartbeat());
  ipcMain.handle('auth:logout', () => licenseClient.logoutAccount());
  ipcMain.handle('auth:open-web-login', async () => {
    const portalUrl = process.env['KROVEX_PORTAL_URL'] ?? 'https://krovex-tau.vercel.app/account';
    await shell.openExternal(portalUrl);
  });

  // Auto-Updater IPC
  ipcMain.handle('updater:check', () => cloudRemoteWorker.checkForUpdates());
  ipcMain.handle('updater:open-download', async () => {
    const webUrl = (process.env['KROVEX_WEB_URL'] ?? 'https://krovex-tau.vercel.app').replace(/\/$/, '');
    await shell.openExternal(`${webUrl}/download`);
  });

  // External Click-Through HUD Overlay IPC (100% Anti-Cheat Safe, zero DLL injection)
  ipcMain.handle('overlay:get-status', () => ({ visible: overlayManager.isVisible() }));
  ipcMain.handle('overlay:toggle', () => {
    assertAuthorized();
    const visible = overlayManager.toggle();
    if (visible) {
      overlayManager.pushState(telemetry.getLatest());
    }
    return { visible };
  });

  // Module 2: Live Telemetry & Benchmarks
  ipcMain.handle('telemetry:get-summary', () => telemetry.getSummary());
  ipcMain.handle('telemetry:get-latest', () => telemetry.getLatest());
  ipcMain.handle('telemetry:set-ping-host', (_event, rawHost: unknown) => {
    const validated = PingHostSchema.parse(rawHost);
    const host = telemetry.setPingHost(validated);
    store.updateSettings({ pingHost: host });
    return host;
  });

  ipcMain.handle('benchmark:get', () => store.getBenchmarks());
  ipcMain.handle('benchmark:capture', (_event, slot: unknown): BenchmarkSnapshot | null => {
    if (slot !== 'before' && slot !== 'after') {
      throw new Error('Invalid benchmark slot');
    }
    const latest = telemetry.getLatest();
    if (!latest) return null;

    return store.saveBenchmark(slot, {
      id: slot,
      capturedAt: new Date().toISOString(),
      pingHost: latest.pingHost,
      pingMs: latest.pingMs,
      jitterMs: latest.jitterMs,
      cpuIdlePercent: latest.cpuTotal,
      ramUsedGb: latest.ramUsedGb,
      processCount: latest.processCount,
      healthScore: latest.healthScore,
    });
  });
  ipcMain.handle('benchmark:clear', () => store.clearBenchmarks());

  // Module 3: Tweak Engine & Audit Logs via Named Pipe Helper
  ipcMain.handle('tweaks:status', async () => {
    if (isShowcaseMode) {
      return {
        connected: true,
        elevated: true,
        version: app.getVersion(),
        restorePointCreatedThisSession: true,
        rebootRequired: false,
      };
    }
    return helperClient.getStatus();
  });
  ipcMain.handle('tweaks:list', async () => {
    const list = await helperClient.listTweaks();
    if (!isShowcaseMode) return list;
    return list.map((t) => ({
      ...t,
      applied: showcaseAppliedTweaks.has(t.id),
      hasBackup: showcaseAppliedTweaks.has(t.id),
      supported: true,
    }));
  });
  ipcMain.handle('tweaks:apply', async (_event, tweakId: unknown): Promise<TweakActionResult> => {
    assertAuthorized();
    if (typeof tweakId !== 'string' || !tweakId.trim()) {
      throw new Error('Invalid tweakId');
    }
    const id = tweakId.trim();
    if (isShowcaseMode) {
      await showcaseDelay(180);
      showcaseAppliedTweaks.add(id);
      pushShowcaseLog('apply', id, 'Registry / Policy (Dry-Run)', 'default', 'optimized');
      return { ok: true, tweakId: id, applied: true, requiresReboot: false };
    }
    return helperClient.applyTweak(id);
  });
  ipcMain.handle('tweaks:revert', async (_event, tweakId: unknown): Promise<TweakActionResult> => {
    assertAuthorized();
    if (typeof tweakId !== 'string' || !tweakId.trim()) {
      throw new Error('Invalid tweakId');
    }
    const id = tweakId.trim();
    if (isShowcaseMode) {
      await showcaseDelay(160);
      showcaseAppliedTweaks.delete(id);
      pushShowcaseLog('revert', id, 'Registry / Policy (Dry-Run)', 'optimized', 'default');
      return { ok: true, tweakId: id, applied: false, requiresReboot: false };
    }
    return helperClient.revertTweak(id);
  });
  ipcMain.handle('tweaks:apply-recommended', async () => {
    assertAuthorized();
    if (isShowcaseMode) {
      await showcaseDelay(450);
      const list = await helperClient.listTweaks();
      const rec = list.filter((t) => t.recommended);
      const results: TweakActionResult[] = [];
      for (const t of rec) {
        showcaseAppliedTweaks.add(t.id);
        results.push({ ok: true, tweakId: t.id, applied: true, requiresReboot: false });
      }
      pushShowcaseLog('apply', 'recommended_pack', 'Recommended Pack', 'default', `${rec.length} tweaks`);
      return results;
    }
    return helperClient.applyRecommended();
  });
  ipcMain.handle('tweaks:revert-last', async () => {
    if (isShowcaseMode) {
      await showcaseDelay(180);
      const last = Array.from(showcaseAppliedTweaks).pop();
      if (last) {
        showcaseAppliedTweaks.delete(last);
        pushShowcaseLog('revert', last, 'Last Tweak', 'optimized', 'default');
        return { ok: true, tweakId: last, applied: false };
      }
      return { ok: true, tweakId: 'none', applied: false };
    }
    return helperClient.revertLast();
  });
  ipcMain.handle('tweaks:restore-all', async () => {
    if (isShowcaseMode) {
      await showcaseDelay(320);
      const count = showcaseAppliedTweaks.size;
      showcaseAppliedTweaks.clear();
      pushShowcaseLog('restore_all', 'all', 'Windows Defaults', `${count} active`, '0 active');
      return [{ ok: true, tweakId: 'restore_all', applied: false }];
    }
    return helperClient.restoreAll();
  });
  ipcMain.handle('tweaks:request-elevation', () => {
    if (isShowcaseMode) return true;
    return helperClient.requestElevation();
  });
  ipcMain.handle('tweaks:fivem-pc-check', () => helperClient.checkFiveMPcCheck());
  ipcMain.handle('tweaks:fivem-pc-repair', async () => {
    assertAuthorized();
    if (isShowcaseMode) {
      await showcaseDelay(300);
      pushShowcaseLog('verify', 'fivem.pc_check', 'FiveM PC-Check Guard', 'checked', 'verified');
      return helperClient.checkFiveMPcCheck();
    }
    return helperClient.repairFiveMPcCheck();
  });

  ipcMain.handle('logs:list', async () => {
    if (isShowcaseMode) {
      const realLogs = await helperClient.listLogs().catch(() => []);
      return [...showcaseLogs, ...realLogs];
    }
    return helperClient.listLogs();
  });
  ipcMain.handle('logs:export-txt', async () => {
    const entries = await helperClient.listLogs();
    const { canceled, filePath } = await dialog.showSaveDialog({
      title: 'Export Krovex Audit Log',
      defaultPath: `krovex-audit-${new Date().toISOString().slice(0, 10)}.txt`,
      filters: [{ name: 'Text Files', extensions: ['txt'] }],
    });
    if (canceled || !filePath) {
      return { ok: false };
    }
    const lines = [
      'Krovex Audit Log',
      `Exported: ${new Date().toISOString()}`,
      `Entries: ${entries.length}`,
      '--------------------------------------------------------------------------------',
      ...entries.map(
        (e) =>
          `[${e.timestamp}] [${e.result.toUpperCase()}] ${e.action} | ${e.tweakId} | ${e.target} | ${e.oldValue} -> ${e.newValue}${e.message ? ` (${e.message})` : ''}`
      ),
    ];
    writeFileSync(filePath, lines.join('\r\n'), 'utf-8');
    return { ok: true, filePath };
  });

  ipcMain.handle('logs:export-diagnostics', async () => {
    const [summary, latest, helperStatus, tweaks, logs] = await Promise.all([
      telemetry.getSummary().catch(() => null),
      Promise.resolve(telemetry.getLatest()),
      helperClient.getStatus().catch(() => null),
      helperClient.listTweaks().catch(() => []),
      helperClient.listLogs().catch(() => []),
    ]);

    const { canceled, filePath } = await dialog.showSaveDialog({
      title: 'Export Krovex Diagnostic Support Report',
      defaultPath: `krovex-diagnostics-${new Date().toISOString().slice(0, 10)}.txt`,
      filters: [{ name: 'Text Files', extensions: ['txt'] }],
    });
    if (canceled || !filePath) return { ok: false };

    const activeTweaks = tweaks.filter((t) => t.applied).map((t) => `  - ${t.id} (${t.risk})`);
    const report = [
      '========================================================================',
      'KROVEX DIAGNOSTIC SUPPORT REPORT (Privacy-Safe: No personal keys/files)',
      '========================================================================',
      `Generated: ${new Date().toISOString()}`,
      `App Version: ${app.getVersion()} (${process.platform}/${process.arch})`,
      '',
      '[SYSTEM SUMMARY]',
      `OS: ${summary?.osDistro ?? 'Unknown'} (Build ${summary?.osBuild ?? 'Unknown'})`,
      `CPU: ${summary?.cpuBrand ?? 'Unknown'} (${summary?.cpuPhysicalCores ?? '?'}C/${summary?.cpuCores ?? '?'}T)`,
      `GPU: ${summary?.gpuModel ?? 'Unknown'}`,
      `RAM: ${summary?.ramTotalGb ?? '?'} GB`,
      `Storage: ${summary?.diskType ?? 'Unknown'} (${summary?.diskSizeGb ?? '?'} GB)`,
      `Power Plan: ${summary?.powerPlan ?? 'Unknown'}`,
      '',
      '[HELPER & TELEMETRY]',
      `Helper Connected: ${helperStatus?.connected ?? false}`,
      `Helper Elevated: ${helperStatus?.elevated ?? false}`,
      `Restore Point This Session: ${helperStatus?.restorePointCreatedThisSession ?? false}`,
      `Reboot Required: ${helperStatus?.rebootRequired ?? false}`,
      `Live CPU: ${latest?.cpuTotal ?? '--'}% | RAM: ${latest?.ramPercent ?? '--'}% | Ping: ${latest?.pingMs ?? '--'} ms`,
      '',
      `[APPLIED TWEAKS (${activeTweaks.length})]`,
      ...(activeTweaks.length > 0 ? activeTweaks : ['  (none)']),
      '',
      `[RECENT AUDIT LOGS (last ${Math.min(40, logs.length)})]`,
      ...logs
        .slice(0, 40)
        .map((e) => `  [${e.timestamp}] [${e.result.toUpperCase()}] ${e.action} ${e.tweakId} | ${e.target}: ${e.oldValue} -> ${e.newValue}`),
    ];

    writeFileSync(filePath, report.join('\r\n'), 'utf-8');
    return { ok: true, filePath };
  });

  // Community Presets (Export / Import .krovex.json)
  ipcMain.handle('presets:export-current', async (_event, rawName: unknown) => {
    const presetName =
      typeof rawName === 'string' && rawName.trim().length > 0
        ? rawName.trim().slice(0, 60)
        : 'My Krovex Preset';
    const tweaks = await helperClient.listTweaks();
    const appliedIds = tweaks.filter((t) => t.applied).map((t) => t.id);

    const slug = presetName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const { canceled, filePath } = await dialog.showSaveDialog({
      title: 'Export Krovex Community Preset',
      defaultPath: `${slug || 'krovex-preset'}.krovex.json`,
      filters: [{ name: 'Krovex Preset', extensions: ['json'] }],
    });
    if (canceled || !filePath) return { ok: false };

    const payload = {
      schemaVersion: 1,
      name: presetName,
      author: 'Krovex User',
      exportedAt: new Date().toISOString(),
      tweakIds: appliedIds,
    };
    writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf-8');
    return { ok: true, filePath, count: appliedIds.length };
  });

  ipcMain.handle('presets:pick-import', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      title: 'Import Krovex Community Preset',
      filters: [{ name: 'Krovex Preset', extensions: ['json'] }],
      properties: ['openFile'],
    });
    if (canceled || !filePaths[0]) return { ok: false };

    try {
      const parsed = JSON.parse(readFileSync(filePaths[0], 'utf-8')) as {
        schemaVersion?: number;
        name?: string;
        author?: string;
        tweakIds?: unknown;
      };
      if (parsed.schemaVersion !== 1 || !Array.isArray(parsed.tweakIds)) {
        return { ok: false, error: 'Invalid Krovex preset file format.' };
      }
      const tweakIds = parsed.tweakIds.filter((id): id is string => typeof id === 'string');
      return {
        ok: true,
        name: typeof parsed.name === 'string' ? parsed.name : 'Imported Preset',
        author: typeof parsed.author === 'string' ? parsed.author : 'Community',
        tweakIds,
      };
    } catch {
      return { ok: false, error: 'Could not read preset JSON file.' };
    }
  });

  ipcMain.handle('presets:apply-list', async (_event, rawIds: unknown) => {
    assertAuthorized();
    if (!Array.isArray(rawIds)) return [];
    const ids = rawIds.filter((id): id is string => typeof id === 'string');
    if (isShowcaseMode) {
      await showcaseDelay(300);
      for (const id of ids) showcaseAppliedTweaks.add(id);
      pushShowcaseLog('apply', 'community_preset', 'Preset Import', 'default', `${ids.length} tweaks`);
      return ids.map((id) => ({ ok: true, tweakId: id, applied: true }));
    }
    const results = [];
    for (const id of ids) {
      results.push(await helperClient.applyTweak(id));
    }
    return results;
  });

  // Module 4: Boost Mode & Game Profiles
  const emitBoostStatus = (status: BoostStatus) => {
    trayBoostActive = status.active;
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('boost:status-changed', status);
    }
    refreshTrayMenu();
  };

  ipcMain.handle('boost:status', () => {
    if (isShowcaseMode) return showcaseBoostStatus;
    return helperClient.boostStatus();
  });
  ipcMain.handle('boost:apps', () => helperClient.boostListApps());
  ipcMain.handle('boost:start', async (_event, rawReq: unknown) => {
    assertAuthorized();
    const req = BoostStartRequestSchema.parse(rawReq);
    if (isShowcaseMode) {
      await showcaseDelay(300);
      showcaseBoostStatus = {
        active: true,
        preset: req.preset,
        startedAt: new Date().toISOString(),
        activeGameName: null,
        timerResolutionActive: true,
        previousPowerPlan: 'Balanced',
        closedProcesses: req.closeApps,
        stepsLog: [
          `[SHOWCASE] Preset ${req.preset} attivato (dry-run)`,
          '[SHOWCASE] Timer Resolution 0.5 ms simulato',
          '[SHOWCASE] Power Plan High Performance simulato',
        ],
      };
      emitBoostStatus(showcaseBoostStatus);
      return showcaseBoostStatus;
    }
    const status = await helperClient.boostStart(req);
    emitBoostStatus(status);
    return status;
  });
  ipcMain.handle('boost:stop', async () => {
    if (isShowcaseMode) {
      await showcaseDelay(200);
      showcaseBoostStatus = {
        active: false,
        preset: null,
        startedAt: null,
        activeGameName: null,
        timerResolutionActive: false,
        previousPowerPlan: null,
        closedProcesses: [],
        stepsLog: [],
      };
      emitBoostStatus(showcaseBoostStatus);
      return showcaseBoostStatus;
    }
    const status = await helperClient.boostStop();
    emitBoostStatus(status);
    return status;
  });

  ipcMain.handle('games:list', () => store.getGames());
  ipcMain.handle('games:scan', () => {
    const merged = scanInstalledGames(store.getGames());
    return store.setGames(merged);
  });
  ipcMain.handle('games:add-manual', async (): Promise<GameEntry | null> => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      title: 'Select Game Executable',
      filters: [{ name: 'Windows Executables', extensions: ['exe'] }],
      properties: ['openFile'],
    });
    if (canceled || !filePaths[0]) return null;
    const exePath = filePaths[0];
    const exeName = basename(exePath);
    const displayName = exeName.replace(/\.exe$/i, '');
    const entry: GameEntry = {
      id: `manual:${exePath.toLowerCase()}`,
      name: displayName,
      platform: 'manual',
      installDir: dirname(exePath),
      exePath,
      exeName,
      coverDataUrl: null,
      lastPlayed: null,
      profile: {
        enabled: true,
        cpuPriority: 'High',
        ifeoHighPriority: false,
        gpuHighPerformance: true,
        disableFso: false,
        autoBoostPreset: 'competitive',
        routingRegion: 'none',
      },
    };
    return store.upsertGame(entry);
  });
  ipcMain.handle('games:remove', (_event, gameId: unknown) => {
    if (typeof gameId !== 'string') throw new Error('Invalid gameId');
    return store.removeGame(gameId);
  });
  ipcMain.handle('games:update-profile', async (_event, gameId: unknown, rawProfile: unknown) => {
    assertAuthorized();
    if (typeof gameId !== 'string') throw new Error('Invalid gameId');
    const profile = GameProfileSettingsSchema.parse(rawProfile);
    const updated = store.updateGameProfile(gameId, profile);
    if (!isShowcaseMode && updated?.exePath) {
      await helperClient
        .applyGameSettings({
          exePath: updated.exePath,
          gpuHighPerformance: profile.gpuHighPerformance,
          disableFso: profile.disableFso,
          ifeoHighPriority: profile.ifeoHighPriority,
        })
        .catch(() => false);
    }
    return updated;
  });
  ipcMain.handle('games:launch', async (_event, gameId: unknown): Promise<{ ok: boolean; error?: string }> => {
    assertAuthorized();
    if (typeof gameId !== 'string') return { ok: false, error: 'Invalid gameId' };
    const game = store.getGames().find((g) => g.id === gameId);
    if (!game) return { ok: false, error: 'Game not found' };

    try {
      // Activate Smart Game Boost before launching if configured
      if (game.profile.enabled && game.profile.autoBoostPreset !== 'none') {
        const status = await helperClient
          .boostStart({ preset: game.profile.autoBoostPreset, closeApps: [] })
          .catch(() => null);
        if (status) {
          emitBoostStatus(status);
        }
      }

      if (game.platform === 'steam' && game.steamAppId) {
        await shell.openExternal(`steam://rungameid/${game.steamAppId}`);
        return { ok: true };
      }

      if (game.exePath) {
        const err = await shell.openPath(game.exePath);
        if (err) return { ok: false, error: err };
        return { ok: true };
      }

      return { ok: false, error: 'No executable path configured for this game' };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Failed to launch game' };
    }
  });
  ipcMain.handle('games:watcher-status', () => gameWatcher.getStatus());

  // Module 5: Network Tools & Cleaner + Startup Manager
  ipcMain.handle('network:ping-regions', () => pingAllRegions());
  ipcMain.handle('network:traceroute', (_event, host: unknown) => {
    const validated = PingHostSchema.parse(host);
    return runTraceroute(validated);
  });
  ipcMain.handle('network:benchmark-dns', () => benchmarkDnsProviders());
  ipcMain.handle('network:apply-dns', async (_event, rawReq: unknown) => {
    assertAuthorized();
    const req = CustomDnsRequestSchema.parse(rawReq);
    if (isShowcaseMode) {
      await showcaseDelay(240);
      return { ok: true, message: `[SHOWCASE] DNS ${req.primary} / ${req.secondary} simulato` };
    }
    return helperClient.applyCustomDns(req.primary, req.secondary);
  });
  ipcMain.handle('network:reset-stack', async () => {
    assertAuthorized();
    if (isShowcaseMode) {
      await showcaseDelay(350);
      return { ok: true, message: '[SHOWCASE] Reset Winsock / TCP-IP simulato' };
    }
    return helperClient.resetNetworkStack();
  });
  ipcMain.handle('network:connections', () => listActiveConnections());

  ipcMain.handle('cleaner:scan', () => scanCleanerCategories());
  ipcMain.handle('cleaner:clean', async (_event, rawReq: unknown) => {
    assertAuthorized();
    const req = CleanerRunRequestSchema.parse(rawReq);
    if (isShowcaseMode) {
      await showcaseDelay(420);
      const dry = runCleaner({ ...req, dryRun: true });
      return { ...dry, dryRun: req.dryRun };
    }
    return runCleaner(req);
  });
  ipcMain.handle('cleaner:startup-list', async () => {
    const list = await listStartupItems();
    if (!isShowcaseMode) return list;
    return list.map((item) =>
      showcaseStartupOverrides.has(item.id)
        ? { ...item, enabled: showcaseStartupOverrides.get(item.id)! }
        : item
    );
  });
  ipcMain.handle('cleaner:startup-toggle', async (_event, itemId: unknown, enabled: unknown) => {
    assertAuthorized();
    if (typeof itemId !== 'string' || typeof enabled !== 'boolean') {
      throw new Error('Invalid startup toggle arguments');
    }
    if (isShowcaseMode) {
      await showcaseDelay(150);
      showcaseStartupOverrides.set(itemId, enabled);
      const list = await listStartupItems();
      return list.map((item) =>
        showcaseStartupOverrides.has(item.id)
          ? { ...item, enabled: showcaseStartupOverrides.get(item.id)! }
          : item
      );
    }
    return toggleStartupItem(itemId, enabled);
  });
  ipcMain.handle('cleaner:repair-system', async () => {
    assertAuthorized();
    if (isShowcaseMode) {
      await showcaseDelay(600);
      return { ok: true, summary: '[SHOWCASE] DISM + SFC simulato (nessuna modifica)' };
    }
    return helperClient.repairSystemFiles();
  });
  ipcMain.handle('cleaner:ghosts-scan', () => scanGhostDevices());
  ipcMain.handle('cleaner:ghosts-remove', async () => {
    assertAuthorized();
    if (isShowcaseMode) {
      await showcaseDelay(350);
      return { ok: true, removedCount: 3, failedCount: 0 };
    }
    return removeGhostDevices();
  });
  ipcMain.handle('cleaner:clean-ram', async () => {
    assertAuthorized();
    if (isShowcaseMode) {
      await showcaseDelay(320);
      return {
        ok: true,
        freedMb: 1240,
        freeBeforeMb: 9800,
        freeAfterMb: 11040,
        trimmedProcesses: 42,
      };
    }
    return cleanRamStandby();
  });
  ipcMain.handle('cleaner:list-processes', () => {
    assertAuthorized();
    return listActiveProcesses();
  });
  ipcMain.handle('cleaner:kill-process', async (_event, pid: unknown) => {
    assertAuthorized();
    if (typeof pid !== 'number' || !Number.isInteger(pid)) {
      return { ok: false, error: 'Invalid PID' };
    }
    if (isShowcaseMode) {
      await showcaseDelay(150);
      return { ok: true };
    }
    return killActiveProcess(pid);
  });

  // Hardware Tuning: GPU OC, Fan Curve & Interrupt / MSI Policy
  ipcMain.handle('tuning:gpu-info', () => helperClient.getGpuInfo());
  ipcMain.handle('tuning:gpu-apply', async (_event, rawReq: unknown) => {
    assertAuthorized();
    const req = GpuTuningApplyRequestSchema.parse(rawReq);
    if (isShowcaseMode) {
      await showcaseDelay(260);
      return { ok: true, message: '[SHOWCASE] Profilo GPU simulato (nessuna modifica hardware)' };
    }
    return helperClient.applyGpuTuning(req);
  });
  ipcMain.handle('tuning:gpu-reset', async () => {
    if (isShowcaseMode) {
      await showcaseDelay(200);
      return { ok: true, message: '[SHOWCASE] Reset GPU simulato' };
    }
    return helperClient.resetGpuTuning();
  });
  ipcMain.handle('tuning:fan-get', async () => {
    if (isShowcaseMode && showcaseFanCurve) return showcaseFanCurve;
    return helperClient.getFanCurve();
  });
  ipcMain.handle('tuning:fan-apply', async (_event, rawCfg: unknown) => {
    assertAuthorized();
    const cfg = FanCurveConfigSchema.parse(rawCfg);
    if (isShowcaseMode) {
      await showcaseDelay(240);
      showcaseFanCurve = cfg;
      return { ok: true, message: '[SHOWCASE] Curva ventole simulata' };
    }
    return helperClient.applyFanCurve(cfg);
  });
  ipcMain.handle('tuning:cpu-topology', () => helperClient.getCpuTopology());
  ipcMain.handle('tuning:interrupts-list', () => helperClient.listInterruptDevices());
  ipcMain.handle('tuning:interrupts-apply', async (_event, rawReq: unknown) => {
    assertAuthorized();
    const req = PciInterruptApplyRequestSchema.parse(rawReq);
    if (isShowcaseMode) {
      await showcaseDelay(220);
      return { ok: true, requiresReboot: false, message: '[SHOWCASE] MSI / Affinity simulato' };
    }
    return helperClient.applyInterruptPolicy(req);
  });
  ipcMain.handle('tuning:interrupts-auto', async () => {
    assertAuthorized();
    if (isShowcaseMode) {
      await showcaseDelay(340);
      return { ok: true, requiresReboot: false, message: '[SHOWCASE] Auto-Ottimizzazione PCIe simulata' };
    }
    return helperClient.autoOptimizeInterrupts();
  });
  ipcMain.handle('tuning:interrupts-reset', async (_event, instanceId: unknown) => {
    if (typeof instanceId !== 'string' || !instanceId.trim()) {
      throw new Error('Invalid PCI instanceId');
    }
    if (isShowcaseMode) {
      await showcaseDelay(180);
      return { ok: true, requiresReboot: false, message: '[SHOWCASE] Reset dispositivo PCIe simulato' };
    }
    return helperClient.resetInterruptDevice(instanceId.trim());
  });

  // BIOS Guide (read-only detection + 1-click UEFI reboot + restore point + system tools)
  ipcMain.handle('bios:get-info', () => getBiosSystemInfo());
  ipcMain.handle('bios:reboot-uefi', async () => {
    if (isShowcaseMode) {
      await showcaseDelay(250);
      return { ok: true, error: '[SHOWCASE] Riavvio UEFI bloccato in modalità demo.' };
    }
    return rebootToBios();
  });
  ipcMain.handle('bios:create-restore-point', async () => {
    if (isShowcaseMode) {
      await showcaseDelay(500);
      pushShowcaseLog('restore_point', 'vss', 'Windows Restore Point', 'none', 'Krovex-Showcase');
      return { ok: true, name: 'Krovex-Showcase (Simulato)' };
    }
    return createWindowsRestorePoint();
  });
  ipcMain.handle('bios:open-system-tool', (_event, tool: unknown) => {
    const allowed: SystemToolId[] = [
      'device_manager',
      'windows_update',
      'bluetooth',
      'printers',
      'display',
      'sound',
      'network',
      'control_panel',
      'legacy_sound',
      'legacy_network',
      'legacy_mouse',
      'legacy_power',
      'legacy_programs',
      'legacy_system',
      'legacy_restore',
      'legacy_firewall',
      'legacy_compmgmt',
    ];
    if (typeof tool !== 'string' || !allowed.includes(tool as SystemToolId)) {
      return { ok: false, error: 'Strumento non valido.' };
    }
    return openWindowsSystemTool(tool as SystemToolId);
  });
  ipcMain.handle('bios:restart-spooler', async () => {
    if (isShowcaseMode) {
      await showcaseDelay(220);
      return { ok: true };
    }
    return restartPrintSpooler();
  });
  ipcMain.handle('bios:run-diagnostics', () => runHardwareDiagnostics());

  // Windows Debloat & Safe Services Manager
  ipcMain.handle('debloat:scan', async () => {
    const res = await scanDebloatStatus();
    if (!isShowcaseMode) return res;
    return {
      ...res,
      apps: res.apps.map((a) => (showcaseRemovedBloat.has(a.id) ? { ...a, installed: false } : a)),
      services: res.services.map((s) =>
        showcaseDisabledServices.has(s.id)
          ? {
              ...s,
              state: showcaseDisabledServices.get(s.id) ? ('disabled' as const) : ('active' as const),
              startType: showcaseDisabledServices.get(s.id) ? 'Disabled' : 'Manual',
            }
          : s
      ),
    };
  });
  ipcMain.handle('debloat:remove-app', async (_event, appId: unknown) => {
    assertAuthorized();
    if (typeof appId !== 'string' || !appId.trim()) {
      return { ok: false, error: 'ID applicazione non valido.' };
    }
    if (isShowcaseMode) {
      await showcaseDelay(280);
      showcaseRemovedBloat.add(appId.trim());
      return { ok: true };
    }
    return removeBloatApp(appId.trim());
  });
  ipcMain.handle('debloat:set-service', async (_event, serviceGroupId: unknown, disable: unknown) => {
    assertAuthorized();
    if (typeof serviceGroupId !== 'string' || typeof disable !== 'boolean') {
      return { ok: false, error: 'Parametri servizio non validi.' };
    }
    if (isShowcaseMode) {
      await showcaseDelay(220);
      showcaseDisabledServices.set(serviceGroupId.trim(), disable);
      return { ok: true };
    }
    return setDebloatServiceState(serviceGroupId.trim(), disable);
  });
  ipcMain.handle('debloat:list-installables', async () => {
    const list = await listInstallableSoftware();
    if (!isShowcaseMode) return list;
    return list.map((item) =>
      showcaseInstalledApps.has(item.id) ? { ...item, installed: true } : item
    );
  });
  ipcMain.handle('debloat:install-item', async (_event, itemId: unknown) => {
    assertAuthorized();
    if (typeof itemId !== 'string' || !itemId.trim()) {
      return { ok: false, error: 'ID software non valido.' };
    }
    if (isShowcaseMode) {
      await showcaseDelay(420);
      showcaseInstalledApps.add(itemId.trim());
      return { ok: true };
    }
    return installSoftwareItem(itemId.trim());
  });
  ipcMain.handle('debloat:install-krovex-start', async () => {
    assertAuthorized();
    if (isShowcaseMode) {
      await showcaseDelay(450);
      return { ok: true };
    }
    return installKrovexStartMenu();
  });
  ipcMain.handle('debloat:uninstall-krovex-start', async () => {
    assertAuthorized();
    if (isShowcaseMode) {
      await showcaseDelay(320);
      return { ok: true };
    }
    return uninstallKrovexStartMenu();
  });
  ipcMain.handle('debloat:get-taskbar', async () => {
    if (isShowcaseMode && showcaseTaskbarState) return showcaseTaskbarState;
    return getTaskbarSettings();
  });
  ipcMain.handle('debloat:apply-taskbar', async (_event, rawCfg: unknown) => {
    assertAuthorized();
    const cfg = rawCfg as {
      style?: string;
      alignment?: string;
      cleanBar?: boolean;
      autoHide?: boolean;
    };
    const style =
      cfg?.style === 'transparent' || cfg?.style === 'glass' || cfg?.style === 'opaque_dark'
        ? cfg.style
        : 'default';
    const alignment = cfg?.alignment === 'left' ? 'left' : 'center';
    const cleanBar = Boolean(cfg?.cleanBar);
    const autoHide = Boolean(cfg?.autoHide);
    if (isShowcaseMode) {
      await showcaseDelay(220);
      showcaseTaskbarState = {
        style,
        alignment,
        cleanBar,
        autoHide,
        openShellInstalled: true,
      };
      return { ok: true, message: '[SHOWCASE] Barra delle applicazioni aggiornata (dry-run)' };
    }
    return applyTaskbarSettings({ style, alignment, cleanBar, autoHide });
  });
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, argv) => {
    if (argv.includes('--quit')) {
      isQuitting = true;
      tray?.destroy();
      tray = null;
      app.quit();
      return;
    }
    const deepLink = argv.find((arg) => arg.startsWith('krovex://'));
    if (deepLink) {
      handleDeepLinkUrl(deepLink);
    }
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  void app.whenReady().then(() => {
    // Register krovex:// protocol for 1-click browser sign-in
    try {
      app.setAsDefaultProtocolClient('krovex');
    } catch {
      // ignore if dev mode lacks protocol registration permission
    }

    store = new LocalStore();
    helperClient = new HelperClient();
    licenseClient = new LicenseClient(store, helperClient);
    licenseClient.onAuthStateChange((state) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('auth:state-changed', state);
      }
    });
    licenseClient.startBackgroundValidation();

    // Check if launched directly with krovex://auth?code=...
    const initialDeepLink = process.argv.find((arg) => arg.startsWith('krovex://'));
    if (initialDeepLink) {
      handleDeepLinkUrl(initialDeepLink);
    }

    gameWatcher = new GameWatcher(
      () => store.getGames(),
      helperClient,
      (status) => {
        trayBoostActive = status.active;
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('boost:status-changed', status);
        }
        refreshTrayMenu();
      },
      () => licenseClient.isAuthorized()
    );
    gameWatcher.start();
    telemetry = new TelemetryService(store.getSettings().pingHost);
    telemetry.setOnSample((sample) => {
      if (mainWindow && !mainWindow.isDestroyed() && mainWindow.isVisible()) {
        mainWindow.webContents.send('telemetry:sample', sample);
      }
      overlayManager.pushState(sample);
    });

    cloudRemoteWorker = new CloudRemoteWorker(
      licenseClient,
      telemetry,
      () => trayBoostActive,
      async (action) => {
        if (action === 'boost_on') {
          const st = await helperClient.boostStart({ preset: 'competitive', closeApps: [] });
          trayBoostActive = st.active;
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('boost:status-changed', st);
          }
          refreshTrayMenu();
        } else if (action === 'boost_off') {
          const st = await helperClient.boostStop();
          trayBoostActive = st.active;
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send('boost:status-changed', st);
          }
          refreshTrayMenu();
        } else if (action === 'fivem_repair') {
          await helperClient.repairFiveMPcCheck();
        } else if (action === 'run_cleaner') {
          runCleaner({
            categoryIds: ['user_temp', 'windows_temp', 'gpu_shader_cache', 'fivem_cache'],
            dryRun: false,
          });
        } else if (action === 'restore_defaults') {
          await helperClient.restoreAll();
        } else if (action === 'fan_balanced') {
          await helperClient.applyFanCurve({
            mode: 'always',
            presetName: 'Balanced',
            points: [
              { tempC: 35, fanPct: 25 },
              { tempC: 55, fanPct: 45 },
              { tempC: 70, fanPct: 70 },
              { tempC: 82, fanPct: 92 },
            ],
          });
        } else if (action === 'fan_aggressive') {
          await helperClient.applyFanCurve({
            mode: 'always',
            presetName: 'Aggressive',
            points: [
              { tempC: 35, fanPct: 40 },
              { tempC: 50, fanPct: 65 },
              { tempC: 65, fanPct: 85 },
              { tempC: 78, fanPct: 100 },
            ],
          });
        }
      }
    );
    cloudRemoteWorker.start();

    configureSecurityHeaders();
    registerIpcHandlers();
    createWindow();

    ensureTray();

    // Windows Taskbar JumpList: allow permanent quit right from the taskbar icon
    if (process.platform === 'win32') {
      try {
        app.setUserTasks([
          {
            program: process.execPath,
            arguments: '--quit',
            iconPath: process.execPath,
            iconIndex: 0,
            title: 'Chiudi Krovex permanentemente',
            description: 'Chiude Krovex e tutti i servizi in background',
          },
        ]);
      } catch {
        // ignore in dev mode
      }
    }

    // Register global gaming hotkeys
    try {
      globalShortcut.register('CommandOrControl+Shift+K', () => {
        if (!mainWindow) return;
        if (mainWindow.isVisible() && mainWindow.isFocused()) {
          mainWindow.hide();
        } else {
          showAndNavigate();
        }
      });
      globalShortcut.register('CommandOrControl+Shift+B', () => {
        if (!licenseClient.isAuthorized()) {
          showAndNavigate();
          return;
        }
        void (async () => {
          try {
            const st = trayBoostActive
              ? await helperClient.boostStop()
              : await helperClient.boostStart({ preset: 'competitive', closeApps: [] });
            trayBoostActive = st.active;
            overlayManager.setBoostActive(st.active);
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.webContents.send('boost:status-changed', st);
            }
            refreshTrayMenu();
          } catch {
            // ignore
          }
        })();
      });
      globalShortcut.register('CommandOrControl+Shift+O', () => {
        if (!licenseClient.isAuthorized()) return;
        const visible = overlayManager.toggle();
        if (visible) overlayManager.pushState(telemetry.getLatest());
      });
    } catch {
      // ignore if shortcut already taken
    }
  });

  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
  });

  app.on('before-quit', () => {
    isQuitting = true;
    trayPopover?.destroy();
    overlayManager.destroy();
    cloudRemoteWorker?.stop();
    telemetry?.stop();
    gameWatcher?.stop();
    licenseClient?.stop();
    helperClient?.stop();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
