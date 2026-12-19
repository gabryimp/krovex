import { existsSync, readdirSync, readFileSync, statSync } from 'fs';
import { basename, join } from 'path';
import type { GameEntry, GameProfileSettings } from '@krovex/shared';

const DEFAULT_PROFILE: GameProfileSettings = {
  enabled: true,
  cpuPriority: 'High',
  ifeoHighPriority: false,
  gpuHighPerformance: true,
  disableFso: false,
  autoBoostPreset: 'competitive',
  routingRegion: 'none',
};

// Known Steam non-game tools, runtimes, overlays, utilities & software
const IGNORED_STEAM_APPIDS = new Set([
  '228980', // Steamworks Common Redistributables
  '1070560', // Steam Linux Runtime
  '1391110', // Steam Linux Runtime - Soldier
  '1493710', // Proton Experimental
  '1628350', // Steam Linux Runtime - Sniper
  '1826330', // Steam Linux Runtime
  '2180100', // Proton Hotfix
  '2348590', // Proton
  '250820', // SteamVR
  '431960', // Wallpaper Engine
  '993090', // Lossless Scaling
  '629520', // Soundpad
  '1905180', // OBS Studio
  '365670', // Blender
  '388080', // Borderless Gaming
  '223850', // 3DMark
  '400040', // ShareX
  '367670', // Controller Companion
  '1274830', // TranslucentTB
  '961200', // DisplayFusion
  '1009850', // Overwolf / tools
  '1366800', // Crosshair X
  '1491500', // Crosshair V2
  '431730', // Aseprite
  '966610', // FPS Monitor
  '207000', // Source SDK
  '211', // Source SDK
  '243750', // Source SDK Base 2013
]);

// Title patterns that indicate software, tools, servers, SDKs, or bonus content rather than actual games
const NON_GAME_TITLE_PATTERNS: RegExp[] = [
  /\bredistributable/i,
  /\bsteamworks\b/i,
  /\bproton\b/i,
  /\bsteam\s+linux\s+runtime\b/i,
  /\bsteamvr\b/i,
  /\bdedicated\s+server\b/i,
  /\bserver\s+tool\b/i,
  /\b(dev\s*kit|devkit|sdk|creation\s+kit|authoring\s+tool|mod\s+kit|modding\s+tool)\b/i,
  /\b(unreal\s+engine|wallpaper\s+engine|godot\s+engine|rpg\s+maker)\b/i,
  /\b(soundtrack|original\s+soundtrack|digital\s+art\s*book|artbook|wallpapers?)\b/i,
  /\b(benchmark|lossless\s+scaling|soundpad|obs\s+studio|borderless\s+gaming|sharex|blender|aseprite|crosshair\s*[xv0-9]*|fps\s+monitor|translucenttb|controller\s+companion|displayfusion|virtual\s+desktop)\b/i,
  /\b(epic\s+online\s+services|quixel|twinmotion|metahuman)\b/i,
];

const IGNORED_EXE_PATTERNS: RegExp[] = [
  /unins/i,
  /crash/i,
  /setup/i,
  /redist/i,
  /updater/i,
  /launcher/i,
  /vcredist/i,
  /dxsetup/i,
  /easyanticheat/i,
  /battleye/i,
  /beclient/i,
  /beservice/i,
  /cefprocess/i,
  /webhelper/i,
  /ue4prereq/i,
  /ueprereq/i,
  /prereq/i,
  /cleanup/i,
  /touchup/i,
  /activationui/i,
  /report/i,
];

function isNonGameTitle(name: string): boolean {
  return NON_GAME_TITLE_PATTERNS.some((re) => re.test(name));
}

function readCoverAsDataUrl(filePath: string): string | null {
  try {
    if (!existsSync(filePath)) return null;
    const stat = statSync(filePath);
    if (stat.size > 600_000) return null; // avoid huge assets in memory
    const buf = readFileSync(filePath);
    const mime = filePath.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
    return `data:${mime};base64,${buf.toString('base64')}`;
  } catch {
    return null;
  }
}

function collectExeCandidates(
  dir: string,
  depth: number,
  maxDepth: number,
  out: Array<{ path: string; size: number; shippingBonus: number }>
): void {
  if (depth > maxDepth) return;
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isFile() && entry.name.toLowerCase().endsWith('.exe')) {
      const lower = entry.name.toLowerCase();
      if (IGNORED_EXE_PATTERNS.some((re) => re.test(lower))) continue;
      try {
        const size = statSync(full).size;
        if (size < 150_000) continue; // skip tiny stub exes
        const shippingBonus = lower.includes('shipping') || lower.includes('win64') ? 50_000_000 : 0;
        out.push({ path: full, size, shippingBonus });
      } catch {
        // ignore unreadable file
      }
    } else if (entry.isDirectory() && depth < maxDepth) {
      const dirLower = entry.name.toLowerCase();
      if (
        dirLower === '_commonredist' ||
        dirLower === 'redist' ||
        dirLower === 'directx' ||
        dirLower === 'easyanticheat' ||
        dirLower === 'battleye' ||
        dirLower === 'support' ||
        dirLower === 'installer' ||
        dirLower === 'logs'
      ) {
        continue;
      }
      collectExeCandidates(full, depth + 1, maxDepth, out);
    }
  }
}

function findLikelyExe(installDir: string): string | null {
  try {
    if (!existsSync(installDir)) return null;
    const candidates: Array<{ path: string; size: number; shippingBonus: number }> = [];
    // Search root + up to 3 nested levels (covers UE Binaries/Win64 and CS2 game/bin/win64)
    collectExeCandidates(installDir, 0, 3, candidates);
    candidates.sort((a, b) => b.size + b.shippingBonus - (a.size + a.shippingBonus));
    return candidates[0]?.path ?? null;
  } catch {
    return null;
  }
}

function scanSteam(): GameEntry[] {
  const results: GameEntry[] = [];
  const steamRoots = [
    'C:\\Program Files (x86)\\Steam',
    'C:\\Program Files\\Steam',
    'D:\\Steam',
    'D:\\SteamLibrary',
    'E:\\SteamLibrary',
  ];

  const steamMainRoot = steamRoots.find((r) => existsSync(join(r, 'steamapps')));
  if (!steamMainRoot) return results;

  const libraryPaths = new Set<string>([steamMainRoot]);
  const vdfPath = join(steamMainRoot, 'steamapps', 'libraryfolders.vdf');
  if (existsSync(vdfPath)) {
    try {
      const content = readFileSync(vdfPath, 'utf-8');
      const pathMatches = content.matchAll(/"path"\s+"([^"]+)"/g);
      for (const m of pathMatches) {
        if (m[1]) {
          libraryPaths.add(m[1].replace(/\\\\/g, '\\'));
        }
      }
    } catch {
      // ignore malformed vdf
    }
  }

  for (const libRoot of libraryPaths) {
    const steamapps = join(libRoot, 'steamapps');
    if (!existsSync(steamapps)) continue;

    let files: string[];
    try {
      files = readdirSync(steamapps).filter(
        (f) => f.startsWith('appmanifest_') && f.endsWith('.acf')
      );
    } catch {
      continue;
    }

    for (const file of files) {
      try {
        const acf = readFileSync(join(steamapps, file), 'utf-8');
        const appId = acf.match(/"appid"\s+"(\d+)"/)?.[1];
        const name = acf.match(/"name"\s+"([^"]+)"/)?.[1];
        const installdir = acf.match(/"installdir"\s+"([^"]+)"/)?.[1];
        const lastPlayedEpoch = acf.match(/"LastPlayed"\s+"(\d+)"/)?.[1];
        const sizeOnDisk = Number(acf.match(/"SizeOnDisk"\s+"(\d+)"/)?.[1] ?? '0');

        if (!appId || !name || !installdir) continue;
        if (IGNORED_STEAM_APPIDS.has(appId) || isNonGameTitle(name)) continue;
        // Skip tiny utility/runtime manifests (< 25 MB)
        if (sizeOnDisk > 0 && sizeOnDisk < 25 * 1024 * 1024) continue;

        const fullInstallDir = join(steamapps, 'common', installdir);
        if (!existsSync(fullInstallDir)) continue;

        const exePath = findLikelyExe(fullInstallDir);
        // Only include entries that actually have a runnable game executable
        if (!exePath) continue;

        const cacheDir = join(steamMainRoot, 'appcache', 'librarycache');
        const cover =
          readCoverAsDataUrl(join(cacheDir, `${appId}_header.jpg`)) ??
          readCoverAsDataUrl(join(cacheDir, `${appId}_library_600x900.jpg`)) ??
          readCoverAsDataUrl(join(cacheDir, appId, 'header.jpg'));

        const lastPlayed =
          lastPlayedEpoch && Number(lastPlayedEpoch) > 0
            ? new Date(Number(lastPlayedEpoch) * 1000).toISOString()
            : null;

        results.push({
          id: `steam:${appId}`,
          name,
          platform: 'steam',
          installDir: fullInstallDir,
          exePath,
          exeName: basename(exePath),
          coverDataUrl: cover,
          steamAppId: appId,
          lastPlayed,
          profile: { ...DEFAULT_PROFILE },
        });
      } catch {
        // skip unreadable manifest
      }
    }
  }

  return results;
}

function scanEpic(): GameEntry[] {
  const results: GameEntry[] = [];
  const manifestsDir = 'C:\\ProgramData\\Epic\\EpicGamesLauncher\\Data\\Manifests';
  if (!existsSync(manifestsDir)) return results;

  try {
    const files = readdirSync(manifestsDir).filter((f) => f.endsWith('.item'));
    for (const file of files) {
      try {
        const raw = JSON.parse(readFileSync(join(manifestsDir, file), 'utf-8')) as Record<
          string,
          unknown
        >;
        const name = typeof raw.DisplayName === 'string' ? raw.DisplayName : null;
        const installDir = typeof raw.InstallLocation === 'string' ? raw.InstallLocation : null;
        const launchExe = typeof raw.LaunchExecutable === 'string' ? raw.LaunchExecutable : null;
        const appName = typeof raw.AppName === 'string' ? raw.AppName : null;
        const mainGameAppName =
          typeof raw.MainGameAppName === 'string' ? raw.MainGameAppName : null;
        const isIncomplete = raw.bIsIncompleteInstall === true;
        const categories = Array.isArray(raw.AppCategories)
          ? raw.AppCategories.filter((c): c is string => typeof c === 'string').map((c) =>
              c.toLowerCase()
            )
          : [];

        if (!name || !installDir || !existsSync(installDir)) continue;
        if (isIncomplete || isNonGameTitle(name)) continue;
        // Skip DLC/add-on manifests where MainGameAppName differs from AppName
        if (mainGameAppName && appName && mainGameAppName !== appName) continue;
        // Skip Unreal Engine, editors, plugins & non-game Epic entries
        if (categories.length > 0 && !categories.includes('games')) continue;

        const exePath = launchExe ? join(installDir, launchExe) : findLikelyExe(installDir);
        if (!exePath || !existsSync(exePath)) continue;

        results.push({
          id: `epic:${appName ?? name.toLowerCase().replace(/\s+/g, '-')}`,
          name,
          platform: 'epic',
          installDir,
          exePath,
          exeName: basename(exePath),
          coverDataUrl: null,
          lastPlayed: null,
          profile: { ...DEFAULT_PROFILE },
        });
      } catch {
        // skip invalid manifest
      }
    }
  } catch {
    // ignore
  }

  return results;
}

function scanRiot(): GameEntry[] {
  const results: GameEntry[] = [];
  const drives = ['C:', 'D:', 'E:'];
  const templates = [
    {
      id: 'riot:valorant',
      name: 'VALORANT',
      relDir: 'Riot Games\\VALORANT\\live',
      relExe: 'Riot Games\\VALORANT\\live\\ShooterGame\\Binaries\\Win64\\VALORANT-Win64-Shipping.exe',
    },
    {
      id: 'riot:lol',
      name: 'League of Legends',
      relDir: 'Riot Games\\League of Legends',
      relExe: 'Riot Games\\League of Legends\\Game\\League of Legends.exe',
    },
  ];

  for (const tpl of templates) {
    for (const drive of drives) {
      const dir = join(drive + '\\', tpl.relDir);
      const exe = join(drive + '\\', tpl.relExe);
      if (existsSync(dir) && existsSync(exe)) {
        results.push({
          id: tpl.id,
          name: tpl.name,
          platform: 'riot',
          installDir: dir,
          exePath: exe,
          exeName: basename(exe),
          coverDataUrl: null,
          lastPlayed: null,
          profile: { ...DEFAULT_PROFILE },
        });
        break;
      }
    }
  }

  return results;
}

function scanStandaloneAndBattleNet(): GameEntry[] {
  const results: GameEntry[] = [];
  const localAppData = process.env.LOCALAPPDATA ?? '';

  // FiveM
  if (localAppData) {
    const fivemDir = join(localAppData, 'FiveM');
    const fivemExe = join(fivemDir, 'FiveM.exe');
    if (existsSync(fivemExe)) {
      results.push({
        id: 'standalone:fivem',
        name: 'FiveM',
        platform: 'standalone',
        installDir: fivemDir,
        exePath: fivemExe,
        exeName: 'FiveM.exe',
        coverDataUrl: null,
        lastPlayed: null,
        profile: { ...DEFAULT_PROFILE },
      });
    }
  }

  // Minecraft (official launcher)
  const mcCandidates = [
    {
      dir: 'C:\\XboxGames\\Minecraft Launcher\\Content',
      exe: 'C:\\XboxGames\\Minecraft Launcher\\Content\\Minecraft.exe',
    },
    {
      dir: 'C:\\Program Files (x86)\\Minecraft Launcher',
      exe: 'C:\\Program Files (x86)\\Minecraft Launcher\\MinecraftLauncher.exe',
    },
  ];
  for (const mc of mcCandidates) {
    if (existsSync(mc.exe)) {
      results.push({
        id: 'standalone:minecraft',
        name: 'Minecraft',
        platform: 'standalone',
        installDir: mc.dir,
        exePath: mc.exe,
        exeName: basename(mc.exe),
        coverDataUrl: null,
        lastPlayed: null,
        profile: { ...DEFAULT_PROFILE },
      });
      break;
    }
  }

  // Call of Duty / Warzone (Battle.net)
  const codDirs = [
    'C:\\Program Files (x86)\\Call of Duty',
    'D:\\Call of Duty',
    'E:\\Call of Duty',
    'C:\\Games\\Call of Duty',
    'D:\\Games\\Call of Duty',
  ];
  for (const dir of codDirs) {
    const exe = join(dir, '_retail_', 'cod.exe');
    if (existsSync(exe)) {
      results.push({
        id: 'battlenet:warzone',
        name: 'Call of Duty: Warzone',
        platform: 'battlenet',
        installDir: dir,
        exePath: exe,
        exeName: 'cod.exe',
        coverDataUrl: null,
        lastPlayed: null,
        profile: { ...DEFAULT_PROFILE },
      });
      break;
    }
  }

  return results;
}

export function scanInstalledGames(existing: GameEntry[]): GameEntry[] {
  const existingById = new Map(existing.map((g) => [g.id, g]));
  const discovered = [
    ...scanSteam(),
    ...scanEpic(),
    ...scanRiot(),
    ...scanStandaloneAndBattleNet(),
  ];

  const merged = new Map<string, GameEntry>();

  // Preserve manual games first
  for (const g of existing) {
    if (g.platform === 'manual') {
      merged.set(g.id, g);
    }
  }

  for (const found of discovered) {
    const prev = existingById.get(found.id);
    if (prev) {
      merged.set(found.id, {
        ...found,
        profile: prev.profile, // keep user customizations
      });
    } else {
      merged.set(found.id, found);
    }
  }

  return Array.from(merged.values()).sort((a, b) => a.name.localeCompare(b.name));
}
