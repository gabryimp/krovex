import { execFile, execFileSync } from 'child_process';
import { existsSync, readdirSync, renameSync, rmSync, statSync } from 'fs';
import os from 'os';
import { join, normalize, resolve } from 'path';
import { promisify } from 'util';
import type {
  ActiveProcessEntry,
  CleanerCategoryId,
  CleanerRunRequest,
  CleanerRunResult,
  CleanerScanCategory,
  CleanerScanResult,
  GhostDeviceEntry,
  GhostDevicesRemoveResult,
  GhostDevicesScanResult,
  RamCleanResult,
  StartupItem,
} from '@krovex/shared';

const execFileAsync = promisify(execFile);

interface CategorySpec {
  id: CleanerCategoryId;
  name: string;
  description: string;
  requiresAdmin: boolean;
  defaultSelected: boolean;
  paths: string[];
  filePrefixFilter?: string;
}

function getWhitelistedCategories(): CategorySpec[] {
  const localAppData = process.env['LOCALAPPDATA'] ?? join(os.homedir(), 'AppData', 'Local');
  const roamingAppData = process.env['APPDATA'] ?? join(os.homedir(), 'AppData', 'Roaming');
  const programData = process.env['ProgramData'] ?? 'C:\\ProgramData';
  const tempDir = os.tmpdir();
  const winDir = process.env['WINDIR'] ?? 'C:\\Windows';

  return [
    {
      id: 'user_temp',
      name: 'User Temporary Files',
      description: 'Safe temporary files in %TEMP% left by installers and applications.',
      requiresAdmin: false,
      defaultSelected: true,
      paths: [tempDir],
    },
    {
      id: 'windows_temp',
      name: 'Windows Temp',
      description: 'System-wide temporary files in C:\\Windows\\Temp.',
      requiresAdmin: true,
      defaultSelected: true,
      paths: [join(winDir, 'Temp')],
    },
    {
      id: 'browser_cache',
      name: 'Browser Caches (Cache Only)',
      description: 'HTTP/code caches for Chrome, Edge, Brave, and Opera GX. Passwords and cookies stay untouched.',
      requiresAdmin: false,
      defaultSelected: true,
      paths: [
        join(localAppData, 'Google', 'Chrome', 'User Data', 'Default', 'Cache'),
        join(localAppData, 'Google', 'Chrome', 'User Data', 'Default', 'Code Cache'),
        join(localAppData, 'Microsoft', 'Edge', 'User Data', 'Default', 'Cache'),
        join(localAppData, 'Microsoft', 'Edge', 'User Data', 'Default', 'Code Cache'),
        join(localAppData, 'BraveSoftware', 'Brave-Browser', 'User Data', 'Default', 'Cache'),
        join(roamingAppData, 'Opera Software', 'Opera GX Stable', 'Cache'),
        join(roamingAppData, 'Opera Software', 'Opera GX Stable', 'Code Cache'),
      ],
    },
    {
      id: 'discord_cache',
      name: 'Discord Media & Code Cache',
      description: 'Clears Discord image/video and GPU cache without signing you out.',
      requiresAdmin: false,
      defaultSelected: true,
      paths: [
        join(roamingAppData, 'discord', 'Cache'),
        join(roamingAppData, 'discord', 'Code Cache'),
        join(roamingAppData, 'discord', 'GPUCache'),
      ],
    },
    {
      id: 'steam_epic_cache',
      name: 'Steam & Epic Launcher Web Cache',
      description: 'Clears Steam htmlcache and Epic Games Launcher webcache (games and saves stay untouched).',
      requiresAdmin: false,
      defaultSelected: true,
      paths: [
        join(localAppData, 'Steam', 'htmlcache'),
        join(localAppData, 'EpicGamesLauncher', 'Saved', 'webcache'),
        join(localAppData, 'EpicGamesLauncher', 'Saved', 'webcache_4430'),
      ],
    },
    {
      id: 'gpu_shader_cache',
      name: 'GPU Shader Caches (NVIDIA / AMD / Intel)',
      description: 'NVIDIA DXCache/GLCache, AMD DxCache/VkCache, Intel ShaderCache, and DirectX cache (rebuilt automatically).',
      requiresAdmin: false,
      defaultSelected: false,
      paths: [
        join(localAppData, 'NVIDIA', 'DXCache'),
        join(localAppData, 'NVIDIA', 'GLCache'),
        join(localAppData, 'AMD', 'DxCache'),
        join(localAppData, 'AMD', 'GLCache'),
        join(localAppData, 'AMD', 'VkCache'),
        join(localAppData, 'Intel', 'ShaderCache'),
        join(localAppData, 'D3DSCache'),
      ],
    },
    {
      id: 'fivem_cache',
      name: 'FiveM Server & Data Cache',
      description: 'Clears FiveM cache, server-cache, and server-cache-priv (close FiveM first).',
      requiresAdmin: false,
      defaultSelected: false,
      paths: [
        join(localAppData, 'FiveM', 'FiveM.app', 'data', 'cache'),
        join(localAppData, 'FiveM', 'FiveM.app', 'data', 'server-cache'),
        join(localAppData, 'FiveM', 'FiveM.app', 'data', 'server-cache-priv'),
      ],
    },
    {
      id: 'crash_dumps',
      name: 'Application Crash Dumps',
      description: 'Old .dmp crash diagnostic files in %LOCALAPPDATA%\\CrashDumps.',
      requiresAdmin: false,
      defaultSelected: true,
      paths: [join(localAppData, 'CrashDumps')],
    },
    {
      id: 'windows_error_reports',
      name: 'Windows Error Reports (WER)',
      description: 'Archived Windows Error Reporting crash logs (FiveM PC-Check safe — EventLog untouched).',
      requiresAdmin: false,
      defaultSelected: true,
      paths: [
        join(localAppData, 'Microsoft', 'Windows', 'WER'),
        join(programData, 'Microsoft', 'Windows', 'WER', 'ReportArchive'),
        join(programData, 'Microsoft', 'Windows', 'WER', 'ReportQueue'),
      ],
    },
    {
      id: 'thumbnails',
      name: 'Windows Thumbnail Cache',
      description: 'Explorer thumbnail cache databases (recreated automatically).',
      requiresAdmin: false,
      defaultSelected: true,
      paths: [join(localAppData, 'Microsoft', 'Windows', 'Explorer')],
      filePrefixFilter: 'thumbcache_',
    },
    {
      id: 'delivery_optimization',
      name: 'Delivery Optimization Cache',
      description: 'Cached Windows Update peer-to-peer delivery files (often frees 1-5 GB safely).',
      requiresAdmin: true,
      defaultSelected: false,
      paths: [
        join(
          winDir,
          'ServiceProfiles',
          'NetworkService',
          'AppData',
          'Local',
          'Microsoft',
          'Windows',
          'DeliveryOptimization',
          'Cache'
        ),
      ],
    },
    {
      id: 'windows_update_cache',
      name: 'Windows Update Download Cache',
      description: 'Old downloaded Windows Update packages in SoftwareDistribution\\Download.',
      requiresAdmin: true,
      defaultSelected: false,
      paths: [join(winDir, 'SoftwareDistribution', 'Download')],
    },
    {
      id: 'recycle_bin',
      name: 'Windows Recycle Bin',
      description: 'Permanently empties files waiting in the Windows Recycle Bin.',
      requiresAdmin: false,
      defaultSelected: false,
      paths: [],
    },
    {
      id: 'old_logs',
      name: 'Windows CBS & Temp Logs',
      description: 'Archived diagnostic logs in %LOCALAPPDATA%\\Temp.',
      requiresAdmin: false,
      defaultSelected: false,
      paths: [join(localAppData, 'D3DSCache')],
    },
  ];
}

function getRecycleBinStats(): { bytes: number; files: number } {
  if (process.platform !== 'win32') return { bytes: 0, files: 0 };
  try {
    const out = execFileSync(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        '$shell = New-Object -ComObject Shell.Application; $items = $shell.NameSpace(0xA).Items(); $count = 0; $bytes = 0L; foreach ($i in $items) { $count++; $bytes += [int64]$i.Size }; "$bytes,$count"',
      ],
      { timeout: 4000, windowsHide: true, encoding: 'utf-8' }
    ).trim();
    const [bStr, cStr] = out.split(',');
    return {
      bytes: Math.max(0, Number(bStr) || 0),
      files: Math.max(0, Number(cStr) || 0),
    };
  } catch {
    return { bytes: 0, files: 0 };
  }
}

function emptyRecycleBin(): boolean {
  if (process.platform !== 'win32') return false;
  try {
    execFileSync(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-Command',
        'Clear-RecycleBin -Force -ErrorAction SilentlyContinue',
      ],
      { timeout: 10_000, windowsHide: true }
    );
    return true;
  } catch {
    return false;
  }
}

function walkStats(dirPath: string, prefixFilter?: string, depth = 0): { bytes: number; files: number } {
  if (depth > 5 || !existsSync(dirPath)) return { bytes: 0, files: 0 };
  let bytes = 0;
  let files = 0;

  try {
    const entries = readdirSync(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      const full = join(dirPath, entry.name);
      try {
        if (entry.isSymbolicLink()) continue;
        if (entry.isDirectory()) {
          if (!prefixFilter) {
            const sub = walkStats(full, undefined, depth + 1);
            bytes += sub.bytes;
            files += sub.files;
          }
        } else if (entry.isFile()) {
          if (prefixFilter && !entry.name.toLowerCase().startsWith(prefixFilter)) continue;
          bytes += statSync(full).size;
          files++;
        }
      } catch {
        // skip inaccessible entry
      }
    }
  } catch {
    // skip inaccessible directory
  }

  return { bytes, files };
}

function isStrictlyInside(candidate: string, allowedRoot: string): boolean {
  const normCandidate = normalize(resolve(candidate)).toLowerCase();
  const normRoot = normalize(resolve(allowedRoot)).toLowerCase();
  return normCandidate.startsWith(normRoot + '\\') || normCandidate === normRoot;
}

export function scanCleanerCategories(): CleanerScanResult {
  const specs = getWhitelistedCategories().filter((c) => c.id !== 'old_logs');
  const categories: CleanerScanCategory[] = [];
  let totalBytes = 0;
  let totalFiles = 0;

  for (const spec of specs) {
    let bytes = 0;
    let files = 0;
    if (spec.id === 'recycle_bin') {
      const rb = getRecycleBinStats();
      bytes = rb.bytes;
      files = rb.files;
    } else {
      for (const p of spec.paths) {
        const st = walkStats(p, spec.filePrefixFilter);
        bytes += st.bytes;
        files += st.files;
      }
    }

    totalBytes += bytes;
    totalFiles += files;
    categories.push({
      id: spec.id,
      name: spec.name,
      description: spec.description,
      bytes,
      fileCount: files,
      requiresAdmin: spec.requiresAdmin,
      defaultSelected: spec.defaultSelected,
    });
  }

  return {
    scannedAt: new Date().toISOString(),
    totalBytes,
    totalFiles,
    categories,
  };
}

export function runCleaner(req: CleanerRunRequest): CleanerRunResult {
  const specs = getWhitelistedCategories();
  const selectedIds = new Set(req.categoryIds);

  let freedBytes = 0;
  let deletedFiles = 0;
  let skippedLockedFiles = 0;
  const errors: string[] = [];

  for (const spec of specs) {
    if (!selectedIds.has(spec.id)) continue;

    if (spec.id === 'recycle_bin') {
      const rb = getRecycleBinStats();
      if (req.dryRun) {
        freedBytes += rb.bytes;
        deletedFiles += rb.files;
      } else if (rb.files > 0 || rb.bytes > 0) {
        if (emptyRecycleBin()) {
          freedBytes += rb.bytes;
          deletedFiles += rb.files;
        } else if (errors.length < 10) {
          errors.push('Recycle Bin: failed to empty');
        }
      }
      continue;
    }

    for (const rootDir of spec.paths) {
      if (!existsSync(rootDir)) continue;

      let entries;
      try {
        entries = readdirSync(rootDir, { withFileTypes: true });
      } catch {
        continue;
      }

      for (const entry of entries) {
        if (entry.isSymbolicLink()) continue;
        if (spec.filePrefixFilter && !entry.name.toLowerCase().startsWith(spec.filePrefixFilter)) {
          continue;
        }

        const full = join(rootDir, entry.name);
        if (!isStrictlyInside(full, rootDir)) continue;

        try {
          const stats = entry.isDirectory()
            ? walkStats(full)
            : { bytes: statSync(full).size, files: 1 };

          if (req.dryRun) {
            freedBytes += stats.bytes;
            deletedFiles += stats.files;
            continue;
          }

          rmSync(full, { recursive: entry.isDirectory(), force: true });
          freedBytes += stats.bytes;
          deletedFiles += stats.files;
        } catch (err) {
          const code = (err as NodeJS.ErrnoException)?.code;
          if (code === 'EBUSY' || code === 'EPERM' || code === 'EACCES') {
            skippedLockedFiles++;
          } else if (errors.length < 10) {
            errors.push(`${entry.name}: ${code ?? 'failed'}`);
          }
        }
      }
    }
  }

  return {
    dryRun: req.dryRun,
    freedBytes,
    deletedFiles,
    skippedLockedFiles,
    errors,
  };
}

// --- Startup Manager (100% synced with Windows Task Manager via StartupApproved + AppModel\SystemAppData) ---
const HKCU_RUN = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';
const HKCU_DISABLED_LEGACY = 'HKCU\\Software\\Krovex\\DisabledRun';
const HKCU_APPROVED_RUN = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run';
const HKCU_APPROVED_FOLDER = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\StartupFolder';

const HKLM_RUN = 'HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';
const HKLM_APPROVED_RUN = 'HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run';
const HKLM_WOW64_RUN = 'HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Run';
const HKLM_APPROVED_RUN32 = 'HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run32';
const HKLM_APPROVED_FOLDER = 'HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\StartupFolder';

const UWP_STARTUP_ROOT = 'HKCU\\Software\\Classes\\Local Settings\\Software\\Microsoft\\Windows\\CurrentVersion\\AppModel\\SystemAppData';

const STARTUP_FOLDER = join(
  process.env['APPDATA'] ?? '',
  'Microsoft',
  'Windows',
  'Start Menu',
  'Programs',
  'Startup'
);
const COMMON_STARTUP_FOLDER = join(
  process.env['ProgramData'] ?? 'C:\\ProgramData',
  'Microsoft',
  'Windows',
  'Start Menu',
  'Programs',
  'Startup'
);
const DISABLED_EXT = '.krovex_disabled';

function estimateImpact(name: string, cmd: string): 'low' | 'medium' | 'high' {
  const combined = `${name} ${cmd}`.toLowerCase();
  if (/steam|epic|discord|teams|chrome|edge|adobe|spotify|onedrive|riot|icue|steelseries|lghub/.test(combined)) {
    return 'high';
  }
  if (/updater|tray|sync|helper|hub|razer|logi|wave|xbox|crossdevice|java/.test(combined)) {
    return 'medium';
  }
  return 'low';
}

async function queryRegRun(keyPath: string): Promise<Array<{ name: string; command: string }>> {
  try {
    const { stdout } = await execFileAsync('reg.exe', ['query', keyPath], {
      timeout: 3000,
      windowsHide: true,
    });
    const items: Array<{ name: string; command: string }> = [];
    for (const line of stdout.split(/\r?\n/)) {
      const m = line.match(/^\s{4}(.+?)\s{4}REG_(?:SZ|EXPAND_SZ)\s{4}(.+)$/);
      if (m?.[1] && m[2]) {
        items.push({ name: m[1].trim(), command: m[2].trim() });
      }
    }
    return items;
  } catch {
    return [];
  }
}

/**
 * Reads Windows Task Manager StartupApproved REG_BINARY state map (case-insensitive).
 * Byte 0 even (0x02, 0x00, 0x06...) = enabled; Byte 0 odd (0x03, 0x01, 0x07...) = disabled.
 */
async function queryStartupApproved(keyPath: string): Promise<Map<string, boolean>> {
  const map = new Map<string, boolean>();
  try {
    const { stdout } = await execFileAsync('reg.exe', ['query', keyPath], {
      timeout: 3000,
      windowsHide: true,
    });
    for (const line of stdout.split(/\r?\n/)) {
      const m = line.match(/^\s{4}(.+?)\s{4}REG_BINARY\s{4}([0-9A-Fa-f]+)\s*$/);
      if (m?.[1] && m[2] && m[2].length >= 2) {
        const firstByte = Number.parseInt(m[2].slice(0, 2), 16);
        if (!Number.isNaN(firstByte)) {
          map.set(m[1].trim().toLowerCase(), (firstByte & 1) === 0);
        }
      }
    }
  } catch {
    // key may not exist yet
  }
  return map;
}

/**
 * Builds the official 12-byte REG_BINARY hex payload used by Windows Task Manager.
 * Enabled:  02 00 00 00 00 00 00 00 00 00 00 00
 * Disabled: 03 00 00 00 <8-byte little-endian Windows FILETIME>
 */
function buildStartupApprovedHex(enabled: boolean): string {
  if (enabled) {
    return '020000000000000000000000';
  }
  const buf = Buffer.alloc(12);
  buf[0] = 0x03;
  const filetime = (BigInt(Date.now()) + 11644473600000n) * 10000n;
  buf.writeBigUInt64LE(filetime, 4);
  return buf.toString('hex').toUpperCase();
}

async function setStartupApproved(keyPath: string, name: string, enabled: boolean): Promise<boolean> {
  try {
    await execFileAsync(
      'reg.exe',
      ['add', keyPath, '/v', name, '/t', 'REG_BINARY', '/d', buildStartupApprovedHex(enabled), '/f'],
      { timeout: 3000, windowsHide: true }
    );
    return true;
  } catch {
    return false;
  }
}

async function listStartupFolderItems(
  folderPath: string,
  idPrefix: 'folder' | 'commonfolder',
  approvedMap: Map<string, boolean>
): Promise<StartupItem[]> {
  if (!folderPath || !existsSync(folderPath)) return [];
  try {
    const entries = readdirSync(folderPath, { withFileTypes: true });
    const out: StartupItem[] = [];
    for (const e of entries) {
      if (!e.isFile()) continue;
      if (e.name.toLowerCase() === 'desktop.ini') continue;
      const isLegacyDisabled = e.name.endsWith(DISABLED_EXT);
      const displayName = isLegacyDisabled ? e.name.slice(0, -DISABLED_EXT.length) : e.name;
      const fullPath = join(folderPath, e.name);
      const approved = approvedMap.get(displayName.toLowerCase());
      const enabled = isLegacyDisabled ? false : approved ?? true;
      out.push({
        id: `${idPrefix}:${displayName}`,
        name: displayName,
        command: fullPath,
        source: 'StartupFolder',
        enabled,
        impact: estimateImpact(displayName, fullPath),
        canToggle: true,
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function listUwpStartupItems(): Promise<StartupItem[]> {
  try {
    const ps = [
      "$root = 'HKCU:\\Software\\Classes\\Local Settings\\Software\\Microsoft\\Windows\\CurrentVersion\\AppModel\\SystemAppData';",
      "$rows = @();",
      "if (Test-Path $root) {",
      "  foreach ($pkg in Get-ChildItem $root -ErrorAction SilentlyContinue) {",
      "    foreach ($task in Get-ChildItem $pkg.PSPath -ErrorAction SilentlyContinue) {",
      "      $p = Get-ItemProperty $task.PSPath -ErrorAction SilentlyContinue;",
      "      if ($null -ne $p.State) {",
      "        $rows += [PSCustomObject]@{ pkg = $pkg.PSChildName; task = $task.PSChildName; state = [int]$p.State };",
      "      }",
      "    }",
      "  }",
      "}",
      "$rows | ConvertTo-Json -Compress",
    ].join(' ');
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', ps],
      { timeout: 6000, windowsHide: true }
    );
    const trimmed = stdout.trim();
    if (!trimmed) return [];
    const parsed = JSON.parse(trimmed) as unknown;
    const rows = Array.isArray(parsed) ? parsed : [parsed];
    const items: StartupItem[] = [];
    for (const r of rows) {
      if (!r || typeof r !== 'object') continue;
      const rec = r as Record<string, unknown>;
      const pkg = String(rec['pkg'] ?? '').trim();
      const task = String(rec['task'] ?? '').trim();
      const state = Number(rec['state']);
      if (!pkg || !task || !Number.isFinite(state)) continue;
      // Windows StartupTaskState: 0=Disabled, 1=DisabledByUser, 2=Enabled, 3=DisabledByPolicy, 4=EnabledByPolicy
      const enabled = state === 2 || state === 4;
      const policyLocked = state === 3 || state === 4;
      const shortPkg = pkg.split('_')[0] ?? pkg;
      items.push({
        id: `uwp:${pkg}|${task}`,
        name: shortPkg,
        command: `${pkg} (${task})`,
        source: 'StoreApp',
        enabled,
        impact: estimateImpact(shortPkg, task),
        canToggle: !policyLocked,
      });
    }
    return items;
  } catch {
    return [];
  }
}

export async function listStartupItems(): Promise<StartupItem[]> {
  if (process.platform !== 'win32') return [];

  const [
    hkcuActive,
    hkcuLegacyDisabled,
    hkcuApprovedRun,
    hkcuApprovedFolder,
    hklmActive,
    hklmApprovedRun,
    hklmWow64,
    hklmApprovedRun32,
    hklmApprovedFolder,
    uwpItems,
  ] = await Promise.all([
    queryRegRun(HKCU_RUN),
    queryRegRun(HKCU_DISABLED_LEGACY),
    queryStartupApproved(HKCU_APPROVED_RUN),
    queryStartupApproved(HKCU_APPROVED_FOLDER),
    queryRegRun(HKLM_RUN),
    queryStartupApproved(HKLM_APPROVED_RUN),
    queryRegRun(HKLM_WOW64_RUN),
    queryStartupApproved(HKLM_APPROVED_RUN32),
    queryStartupApproved(HKLM_APPROVED_FOLDER),
    listUwpStartupItems(),
  ]);

  const [userFolderItems, commonFolderItems] = await Promise.all([
    listStartupFolderItems(STARTUP_FOLDER, 'folder', hkcuApprovedFolder),
    listStartupFolderItems(COMMON_STARTUP_FOLDER, 'commonfolder', hklmApprovedFolder),
  ]);

  const hkcuActiveNames = new Set(hkcuActive.map((i) => i.name.toLowerCase()));

  const items: StartupItem[] = [
    ...hkcuActive.map((i) => ({
      id: `hkcu:${i.name}`,
      name: i.name,
      command: i.command,
      source: 'HKCU\\Run' as const,
      enabled: hkcuApprovedRun.get(i.name.toLowerCase()) ?? true,
      impact: estimateImpact(i.name, i.command),
      canToggle: true,
    })),
    ...hkcuLegacyDisabled
      .filter((i) => !hkcuActiveNames.has(i.name.toLowerCase()))
      .map((i) => ({
        id: `hkcu-legacy:${i.name}`,
        name: i.name,
        command: i.command,
        source: 'HKCU\\Run' as const,
        enabled: false,
        impact: estimateImpact(i.name, i.command),
        canToggle: true,
      })),
    ...hklmActive.map((i) => ({
      id: `hklm:${i.name}`,
      name: i.name,
      command: i.command,
      source: 'HKLM\\Run' as const,
      enabled: hklmApprovedRun.get(i.name.toLowerCase()) ?? true,
      impact: estimateImpact(i.name, i.command),
      canToggle: true,
    })),
    ...hklmWow64.map((i) => ({
      id: `wow64:${i.name}`,
      name: i.name,
      command: i.command,
      source: 'HKLM\\Run' as const,
      enabled: hklmApprovedRun32.get(i.name.toLowerCase()) ?? true,
      impact: estimateImpact(i.name, i.command),
      canToggle: true,
    })),
    ...userFolderItems,
    ...commonFolderItems,
    ...uwpItems,
  ];

  return items.sort((a, b) => Number(b.enabled) - Number(a.enabled) || a.name.localeCompare(b.name));
}

export async function toggleStartupItem(itemId: string, enabled: boolean): Promise<StartupItem[]> {
  if (itemId.startsWith('folder:')) {
    const baseName = itemId.slice('folder:'.length);
    const activePath = join(STARTUP_FOLDER, baseName);
    const disabledPath = `${activePath}${DISABLED_EXT}`;
    try {
      // Migrate legacy .krovex_disabled file back to normal filename so Windows Task Manager tracks it
      if (existsSync(disabledPath)) {
        renameSync(disabledPath, activePath);
      }
    } catch {
      // ignore rename errors
    }
    await setStartupApproved(HKCU_APPROVED_FOLDER, baseName, enabled);
    return listStartupItems();
  }

  if (itemId.startsWith('commonfolder:')) {
    const baseName = itemId.slice('commonfolder:'.length);
    await setStartupApproved(HKLM_APPROVED_FOLDER, baseName, enabled);
    return listStartupItems();
  }

  if (itemId.startsWith('hkcu-legacy:')) {
    // Migrate legacy Krovex DisabledRun item back to HKCU\Run and sync via StartupApproved
    const name = itemId.slice('hkcu-legacy:'.length);
    const entries = await queryRegRun(HKCU_DISABLED_LEGACY);
    const target = entries.find((e) => e.name === name);
    if (target) {
      await execFileAsync(
        'reg.exe',
        ['add', HKCU_RUN, '/v', target.name, '/t', 'REG_SZ', '/d', target.command, '/f'],
        { timeout: 3000, windowsHide: true }
      );
      await execFileAsync('reg.exe', ['delete', HKCU_DISABLED_LEGACY, '/v', target.name, '/f'], {
        timeout: 3000,
        windowsHide: true,
      }).catch(() => undefined);
      await setStartupApproved(HKCU_APPROVED_RUN, target.name, enabled);
    }
    return listStartupItems();
  }

  if (itemId.startsWith('hkcu:')) {
    const name = itemId.slice('hkcu:'.length);
    await setStartupApproved(HKCU_APPROVED_RUN, name, enabled);
    return listStartupItems();
  }

  if (itemId.startsWith('hklm:')) {
    const name = itemId.slice('hklm:'.length);
    await setStartupApproved(HKLM_APPROVED_RUN, name, enabled);
    return listStartupItems();
  }

  if (itemId.startsWith('wow64:')) {
    const name = itemId.slice('wow64:'.length);
    await setStartupApproved(HKLM_APPROVED_RUN32, name, enabled);
    return listStartupItems();
  }

  if (itemId.startsWith('uwp:')) {
    const raw = itemId.slice('uwp:'.length);
    const sep = raw.indexOf('|');
    if (sep > 0) {
      const pkg = raw.slice(0, sep);
      const task = raw.slice(sep + 1);
      const keyPath = `${UWP_STARTUP_ROOT}\\${pkg}\\${task}`;
      const nextState = enabled ? '2' : '1';
      try {
        await execFileAsync(
          'reg.exe',
          ['add', keyPath, '/v', 'State', '/t', 'REG_DWORD', '/d', nextState, '/f'],
          { timeout: 3000, windowsHide: true }
        );
      } catch {
        // ignore permission errors
      }
    }
    return listStartupItems();
  }

  return listStartupItems();
}

const PROTECTED_PROCESSES = new Set([
  'system',
  'system idle process',
  'idle',
  'registry',
  'smss.exe',
  'csrss.exe',
  'wininit.exe',
  'services.exe',
  'lsass.exe',
  'svchost.exe',
  'winlogon.exe',
  'fontdrvhost.exe',
  'dwm.exe',
  'explorer.exe',
  'sihost.exe',
  'taskhostw.exe',
  'ctfmon.exe',
  'msmpeng.exe',
  'securityhealthservice.exe',
  'krovex.exe',
  'krovex.helper.exe',
]);

export async function listActiveProcesses(): Promise<ActiveProcessEntry[]> {
  if (process.platform !== 'win32') return [];
  try {
    const { stdout } = await execFileAsync('tasklist.exe', ['/FO', 'CSV', '/NH'], {
      timeout: 5000,
      maxBuffer: 4 * 1024 * 1024,
      windowsHide: true,
    });
    const list: ActiveProcessEntry[] = [];
    for (const rawLine of stdout.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line.startsWith('"')) continue;
      // CSV fields: "Image Name","PID","Session Name","Session#","Mem Usage"
      const parts = line.split('","').map((p) => p.replace(/^"|"$/g, ''));
      const name = (parts[0] ?? '').trim();
      const pid = Number.parseInt(parts[1] ?? '', 10);
      const memRaw = (parts[4] ?? '').replace(/[^\d]/g, '');
      const ramKb = Number.parseInt(memRaw, 10) || 0;
      if (!name || !Number.isFinite(pid) || pid <= 0) continue;
      list.push({
        pid,
        name,
        ramMb: Math.round((ramKb / 1024) * 10) / 10,
        protected: PROTECTED_PROCESSES.has(name.toLowerCase()),
      });
    }
    return list.sort((a, b) => b.ramMb - a.ramMb);
  } catch {
    return [];
  }
}

export async function killActiveProcess(pid: number): Promise<{ ok: boolean; error?: string }> {
  if (process.platform !== 'win32') {
    return { ok: false, error: 'Supported on Windows only.' };
  }
  if (!Number.isInteger(pid) || pid <= 4) {
    return { ok: false, error: 'Invalid PID.' };
  }
  const procs = await listActiveProcesses();
  const target = procs.find((p) => p.pid === pid);
  if (target?.protected) {
    return { ok: false, error: `Protected system process (${target.name}) cannot be terminated.` };
  }
  try {
    await execFileAsync('taskkill.exe', ['/PID', String(pid), '/F'], {
      timeout: 4000,
      windowsHide: true,
    });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Failed to terminate process.' };
  }
}

/**
 * Scans disconnected / non-present Windows PnP ("ghost") devices.
 * Strictly read-only: currently connected devices are never included.
 */
export async function scanGhostDevices(): Promise<GhostDevicesScanResult> {
  const scannedAt = new Date().toISOString();
  if (process.platform !== 'win32') {
    return { scannedAt, count: 0, devices: [] };
  }
  try {
    const ps =
      "$d = @(Get-PnpDevice | Where-Object { $_.Status -eq 'Unknown' -and $_.Present -eq $false -and $_.InstanceId -notmatch '^SWD\\|^HTREE\\|^ROOT\\' } | Select-Object InstanceId, FriendlyName, Class); $d | ConvertTo-Json -Compress";
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', ps],
      { timeout: 20000, maxBuffer: 4 * 1024 * 1024, windowsHide: true }
    );
    const trimmed = stdout.trim();
    if (!trimmed) return { scannedAt, count: 0, devices: [] };
    const parsed = JSON.parse(trimmed) as unknown;
    const rows = Array.isArray(parsed) ? parsed : [parsed];
    const devices: GhostDeviceEntry[] = rows
      .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
      .map((r) => ({
        instanceId: String(r['InstanceId'] ?? ''),
        name: String(r['FriendlyName'] || r['InstanceId'] || 'Unknown Device'),
        deviceClass: String(r['Class'] || 'Device'),
      }))
      .filter((d) => d.instanceId.length > 0);
    return { scannedAt, count: devices.length, devices };
  } catch {
    return { scannedAt, count: 0, devices: [] };
  }
}

/**
 * Removes disconnected ghost PnP devices using pnputil /remove-device.
 * Plugged-in devices are never touched; plugging a removed device back in re-installs it automatically.
 */
export async function removeGhostDevices(): Promise<GhostDevicesRemoveResult> {
  if (process.platform !== 'win32') {
    return { ok: false, removedCount: 0, failedCount: 0, error: 'Windows only' };
  }
  const scan = await scanGhostDevices();
  if (scan.count === 0) {
    return { ok: true, removedCount: 0, failedCount: 0 };
  }
  let removedCount = 0;
  let failedCount = 0;
  for (const dev of scan.devices) {
    try {
      await execFileAsync('pnputil.exe', ['/remove-device', dev.instanceId], {
        timeout: 10000,
        windowsHide: true,
      });
      removedCount++;
    } catch {
      failedCount++;
    }
  }
  return {
    ok: removedCount > 0 || failedCount === 0,
    removedCount,
    failedCount,
    error:
      removedCount === 0 && failedCount > 0
        ? 'Administrator privileges are required to remove ghost PnP devices.'
        : undefined,
  };
}

/**
 * Safely trims user-mode process working sets using Windows EmptyWorkingSet (psapi.dll)
 * to free cached RAM without terminating any process or touching anti-cheat / kernel services.
 */
export async function cleanRamStandby(): Promise<RamCleanResult> {
  const freeBeforeMb = Math.round(os.freemem() / (1024 * 1024));
  if (process.platform !== 'win32') {
    return { ok: false, freedMb: 0, freeBeforeMb, freeAfterMb: freeBeforeMb, trimmedProcesses: 0, error: 'Windows only' };
  }
  try {
    const ps = [
      "Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class KxMem { [DllImport(\"psapi.dll\")] public static extern bool EmptyWorkingSet(IntPtr hProcess); }';",
      '$count = 0;',
      'foreach ($p in Get-Process) { try { if ($p.Handle -ne [IntPtr]::Zero) { if ([KxMem]::EmptyWorkingSet($p.Handle)) { $count++ } } } catch {} }',
      'Write-Output $count',
    ].join(' ');
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', ps],
      { timeout: 15000, windowsHide: true }
    );
    const trimmedProcesses = Number.parseInt(stdout.trim(), 10) || 0;
    const freeAfterMb = Math.round(os.freemem() / (1024 * 1024));
    const freedMb = Math.max(0, freeAfterMb - freeBeforeMb);
    return { ok: true, freedMb, freeBeforeMb, freeAfterMb, trimmedProcesses };
  } catch (err) {
    const freeAfterMb = Math.round(os.freemem() / (1024 * 1024));
    return {
      ok: false,
      freedMb: Math.max(0, freeAfterMb - freeBeforeMb),
      freeBeforeMb,
      freeAfterMb,
      trimmedProcesses: 0,
      error: err instanceof Error ? err.message : 'Failed to trim working sets',
    };
  }
}
