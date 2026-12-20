import { execFile } from 'child_process';
import { existsSync } from 'fs';
import { join } from 'path';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

export interface DebloatAppStatus {
  id: string;
  name: string;
  recommendation: 'Rimuovi' | 'Facoltativo';
  installed: boolean;
}

export interface DebloatServiceStatus {
  id: string;
  name: string;
  advice: string;
  serviceNames: string[];
  state: 'disabled' | 'active' | 'missing';
  startType: string;
}

export interface DebloatScanResult {
  apps: DebloatAppStatus[];
  services: DebloatServiceStatus[];
  scannedAt: string;
  error?: string;
}

interface AppDef {
  id: string;
  name: string;
  recommendation: 'Rimuovi' | 'Facoltativo';
  patterns: string[];
}

interface ServiceDef {
  id: string;
  name: string;
  advice: string;
  serviceNames: string[];
}

const DEBLOAT_APPS: readonly AppDef[] = [
  { id: 'clipchamp', name: 'Clipchamp', recommendation: 'Rimuovi', patterns: ['Clipchamp.Clipchamp'] },
  { id: 'teams', name: 'Microsoft Teams personale', recommendation: 'Rimuovi', patterns: ['MicrosoftTeams', 'MSTeams'] },
  { id: 'skype', name: 'Skype', recommendation: 'Rimuovi', patterns: ['Microsoft.SkypeApp'] },
  { id: 'xbox_gamebar', name: 'Xbox Game Bar', recommendation: 'Facoltativo', patterns: ['Microsoft.XboxGamingOverlay'] },
  { id: 'maps', name: 'Mappe', recommendation: 'Rimuovi', patterns: ['Microsoft.WindowsMaps'] },
  { id: 'weather', name: 'Meteo', recommendation: 'Rimuovi', patterns: ['Microsoft.BingWeather'] },
  { id: 'news', name: 'Notizie', recommendation: 'Rimuovi', patterns: ['Microsoft.BingNews'] },
  { id: 'feedback_hub', name: 'Feedback Hub', recommendation: 'Rimuovi', patterns: ['Microsoft.WindowsFeedbackHub'] },
  { id: 'onenote', name: 'OneNote', recommendation: 'Rimuovi', patterns: ['Microsoft.Office.OneNote'] },
  { id: 'cortana', name: 'Cortana (se presente)', recommendation: 'Rimuovi', patterns: ['Microsoft.549981C3F5F10'] },
  { id: 'paint3d', name: 'Paint 3D', recommendation: 'Rimuovi', patterns: ['Microsoft.MSPaint'] },
  { id: 'mixed_reality', name: 'Mixed Reality Portal', recommendation: 'Rimuovi', patterns: ['Microsoft.MixedReality.Portal'] },
  { id: 'm365_copilot', name: 'Microsoft 365 Copilot', recommendation: 'Facoltativo', patterns: ['Microsoft.MicrosoftOfficeHub', 'Microsoft.Copilot'] },
  { id: 'onedrive', name: 'Microsoft OneDrive (Sync Cloud)', recommendation: 'Facoltativo', patterns: ['__ONEDRIVE__'] },
  { id: 'solitaire', name: 'Solitario Microsoft', recommendation: 'Rimuovi', patterns: ['Microsoft.MicrosoftSolitaireCollection'] },
];

const DEBLOAT_SERVICES: readonly ServiceDef[] = [
  { id: 'fax', name: 'Fax', advice: 'Disabilita', serviceNames: ['Fax'] },
  { id: 'geolocation', name: 'Servizio geolocalizzazione', advice: 'Disabilita', serviceNames: ['lfsvc'] },
  { id: 'touch_keyboard', name: 'Servizio touch keyboard', advice: 'Se non hai touchscreen', serviceNames: ['TabletInputService'] },
  { id: 'remote_registry', name: 'Remote Registry', advice: 'Disabilita', serviceNames: ['RemoteRegistry'] },
  {
    id: 'xbox_services',
    name: 'Servizi Xbox',
    advice: 'Solo se non usi Xbox/Game Pass',
    serviceNames: ['XblAuthManager', 'XblGameSave', 'XboxGipSvc', 'XboxNetApiSvc'],
  },
  { id: 'windows_insider', name: 'Windows Insider Service', advice: 'Se non sei Insider', serviceNames: ['wisvc'] },
  { id: 'retail_demo', name: 'Retail Demo Service', advice: 'Disabilita', serviceNames: ['RetailDemo'] },
  { id: 'maps_broker', name: 'Downloaded Maps Manager', advice: 'Disabilita', serviceNames: ['MapsBroker'] },
  { id: 'smart_card', name: 'Smart Card', advice: 'Se non utilizzi smart card', serviceNames: ['SCardSvr'] },
  { id: 'bluetooth', name: 'Bluetooth Support Service', advice: 'Solo se non usi Bluetooth', serviceNames: ['bthserv'] },
];

export async function scanDebloatStatus(): Promise<DebloatScanResult> {
  if (process.platform !== 'win32') {
    return {
      apps: DEBLOAT_APPS.map((a) => ({
        id: a.id,
        name: a.name,
        recommendation: a.recommendation,
        installed: false,
      })),
      services: DEBLOAT_SERVICES.map((s) => ({
        id: s.id,
        name: s.name,
        advice: s.advice,
        serviceNames: s.serviceNames,
        state: 'missing',
        startType: 'N/A',
      })),
      scannedAt: new Date().toISOString(),
      error: 'Disponibile solo su Windows.',
    };
  }

  const allSvcNames = [...new Set(DEBLOAT_SERVICES.flatMap((s) => s.serviceNames))];
  const svcListPs = allSvcNames.map((n) => `'${n}'`).join(',');

  const psScript = `
$ErrorActionPreference = 'SilentlyContinue'
$pkgs = @(Get-AppxPackage | Select-Object -ExpandProperty Name)
$svcs = @{}
foreach ($sn in @(${svcListPs})) {
  $s = Get-Service -Name $sn
  if ($null -ne $s) {
    $svcs[$sn] = @{
      status = [string]$s.Status
      startType = [string]$s.StartType
    }
  }
}
[ordered]@{
  packages = $pkgs
  services = $svcs
} | ConvertTo-Json -Depth 4 -Compress
`.trim();

  try {
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', psScript],
      { timeout: 15000, windowsHide: true, maxBuffer: 2 * 1024 * 1024 }
    );

    const parsed = JSON.parse(stdout.trim() || '{}') as {
      packages?: string[];
      services?: Record<string, { status?: string; startType?: string }>;
    };
    const pkgSet = new Set((parsed.packages ?? []).map((p) => p.toLowerCase()));
    const svcMap = parsed.services ?? {};

    const oneDriveInstalled =
      existsSync(join(process.env['LOCALAPPDATA'] ?? '', 'Microsoft', 'OneDrive', 'OneDrive.exe')) ||
      existsSync('C:\\Program Files\\Microsoft OneDrive\\OneDrive.exe') ||
      existsSync('C:\\Program Files (x86)\\Microsoft OneDrive\\OneDrive.exe');

    const apps: DebloatAppStatus[] = DEBLOAT_APPS.map((a) => {
      const installed =
        a.id === 'onedrive'
          ? oneDriveInstalled
          : a.patterns.some((pat) => {
              const lower = pat.toLowerCase();
              for (const p of pkgSet) {
                if (p === lower || p.includes(lower)) return true;
              }
              return false;
            });
      return {
        id: a.id,
        name: a.name,
        recommendation: a.recommendation,
        installed,
      };
    });

    const services: DebloatServiceStatus[] = DEBLOAT_SERVICES.map((s) => {
      const found = s.serviceNames
        .map((n) => svcMap[n])
        .filter((v): v is { status?: string; startType?: string } => Boolean(v));
      if (found.length === 0) {
        return {
          id: s.id,
          name: s.name,
          advice: s.advice,
          serviceNames: s.serviceNames,
          state: 'missing',
          startType: 'Non presente',
        };
      }
      const allDisabled = found.every((f) => (f.startType ?? '').toLowerCase() === 'disabled');
      const primaryType = found[0]?.startType ?? 'Manual';
      return {
        id: s.id,
        name: s.name,
        advice: s.advice,
        serviceNames: s.serviceNames,
        state: allDisabled ? 'disabled' : 'active',
        startType: allDisabled ? 'Disabled' : primaryType,
      };
    });

    return {
      apps,
      services,
      scannedAt: new Date().toISOString(),
    };
  } catch (err) {
    return {
      apps: DEBLOAT_APPS.map((a) => ({
        id: a.id,
        name: a.name,
        recommendation: a.recommendation,
        installed: false,
      })),
      services: DEBLOAT_SERVICES.map((s) => ({
        id: s.id,
        name: s.name,
        advice: s.advice,
        serviceNames: s.serviceNames,
        state: 'missing',
        startType: 'N/D',
      })),
      scannedAt: new Date().toISOString(),
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function removeBloatApp(appId: string): Promise<{ ok: boolean; error?: string }> {
  if (process.platform !== 'win32') {
    return { ok: false, error: 'Disponibile solo su Windows.' };
  }
  const spec = DEBLOAT_APPS.find((a) => a.id === appId);
  if (!spec) {
    return { ok: false, error: 'Applicazione non valida.' };
  }

  if (appId === 'onedrive') {
    const winDir = process.env['WINDIR'] ?? 'C:\\Windows';
    const setup64 = join(winDir, 'SysWOW64', 'OneDriveSetup.exe');
    const setup32 = join(winDir, 'System32', 'OneDriveSetup.exe');
    const setupPath = existsSync(setup64) ? setup64 : existsSync(setup32) ? setup32 : null;
    if (!setupPath) {
      return { ok: false, error: 'OneDriveSetup.exe non trovato su questo PC.' };
    }
    try {
      await execFileAsync('taskkill.exe', ['/f', '/im', 'OneDrive.exe'], {
        timeout: 5000,
        windowsHide: true,
      }).catch(() => {});
      await execFileAsync(setupPath, ['/uninstall'], { timeout: 60000, windowsHide: true });
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message.slice(0, 180) : String(err),
      };
    }
  }

  const cmds = spec.patterns
    .map(
      (pat) =>
        `Get-AppxPackage -Name '*${pat}*' | Remove-AppxPackage -ErrorAction SilentlyContinue`
    )
    .join('; ');

  try {
    await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', cmds],
      { timeout: 30000, windowsHide: true }
    );
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message.slice(0, 180) : String(err),
    };
  }
}

export async function setDebloatServiceState(
  serviceGroupId: string,
  disable: boolean
): Promise<{ ok: boolean; error?: string }> {
  if (process.platform !== 'win32') {
    return { ok: false, error: 'Disponibile solo su Windows.' };
  }
  const spec = DEBLOAT_SERVICES.find((s) => s.id === serviceGroupId);
  if (!spec) {
    return { ok: false, error: 'Servizio non valido.' };
  }

  const startMode = disable ? 'Disabled' : 'Manual';
  const cmds = spec.serviceNames
    .map((sn) =>
      disable
        ? `if (Get-Service -Name '${sn}' -ErrorAction SilentlyContinue) { Stop-Service -Name '${sn}' -Force -ErrorAction SilentlyContinue; Set-Service -Name '${sn}' -StartupType ${startMode} -ErrorAction Stop }`
        : `if (Get-Service -Name '${sn}' -ErrorAction SilentlyContinue) { Set-Service -Name '${sn}' -StartupType ${startMode} -ErrorAction Stop }`
    )
    .join('; ');

  try {
    await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', cmds],
      { timeout: 20000, windowsHide: true }
    );
    return { ok: true };
  } catch (err) {
    const raw = err instanceof Error ? err.message : String(err);
    const needsAdmin = /access is denied|accesso negato|cannot open|privilege/i.test(raw);
    return {
      ok: false,
      error: needsAdmin
        ? 'Servono privilegi di Amministratore per modificare i servizi Windows.'
        : raw.slice(0, 180),
    };
  }
}

export interface InstallableSoftwareItem {
  id: string;
  name: string;
  category: 'driver' | 'browser' | 'gaming' | 'utility';
  description: string;
  method: 'winget' | 'url';
  wingetId?: string;
  officialUrl?: string;
}

const INSTALL_CATALOG: readonly InstallableSoftwareItem[] = [
  // Driver Ufficiali
  {
    id: 'nvidia_app',
    name: 'NVIDIA App (Driver GeForce)',
    category: 'driver',
    description: 'App ufficiale NVIDIA per scaricare sempre gli ultimi driver Game Ready.',
    method: 'winget',
    wingetId: 'Nvidia.NvidiaApp',
  },
  {
    id: 'amd_adrenalin',
    name: 'AMD Adrenalin & Chipset',
    category: 'driver',
    description: 'Apre la pagina ufficiale AMD per scaricare driver Radeon e Chipset Ryzen.',
    method: 'url',
    officialUrl: 'https://www.amd.com/en/support/download/drivers.html',
  },
  {
    id: 'intel_dsa',
    name: 'Intel Driver & Support Assistant',
    category: 'driver',
    description: 'Rileva e aggiorna automaticamente driver Intel Chipset, Wi-Fi, LAN e GPU.',
    method: 'winget',
    wingetId: 'Intel.IntelDriverAndSupportAssistant',
  },
  // Browser & Chat
  {
    id: 'brave',
    name: 'Brave Browser',
    category: 'browser',
    description: 'Browser veloce basato su Chromium con blocco tracker/pubblicità nativo.',
    method: 'winget',
    wingetId: 'Brave.Brave',
  },
  {
    id: 'discord',
    name: 'Discord',
    category: 'browser',
    description: 'Chat vocale e community gaming.',
    method: 'winget',
    wingetId: 'Discord.Discord',
  },
  {
    id: 'spotify',
    name: 'Spotify',
    category: 'browser',
    description: 'Musica e podcast in streaming.',
    method: 'winget',
    wingetId: 'Spotify.Spotify',
  },
  // Gaming
  {
    id: 'steam',
    name: 'Steam',
    category: 'gaming',
    description: 'Launcher principale per giochi PC.',
    method: 'winget',
    wingetId: 'Valve.Steam',
  },
  {
    id: 'epic_games',
    name: 'Epic Games Launcher',
    category: 'gaming',
    description: 'Launcher per Fortnite, Rocket League e giochi Epic.',
    method: 'winget',
    wingetId: 'EpicGames.EpicGamesLauncher',
  },
  {
    id: 'obs_studio',
    name: 'OBS Studio',
    category: 'gaming',
    description: 'Registrazione gameplay e streaming a basso impatto CPU/GPU.',
    method: 'winget',
    wingetId: 'OBSProject.OBSStudio',
  },
  {
    id: 'msi_afterburner',
    name: 'MSI Afterburner',
    category: 'gaming',
    description: 'Overclock/undervolt GPU e monitoraggio RTSS avanzato.',
    method: 'winget',
    wingetId: 'Guru3D.Afterburner',
  },
  // Utility & Runtime
  {
    id: 'vcredist',
    name: 'Visual C++ 2015–2022 (x64)',
    category: 'utility',
    description: 'Librerie runtime Microsoft indispensabili per evitare errori DLL nei giochi.',
    method: 'winget',
    wingetId: 'Microsoft.VCRedist.2015+.x64',
  },
  {
    id: 'sevenzip',
    name: '7-Zip',
    category: 'utility',
    description: 'Gestore archivi ZIP/RAR/7z leggero e gratuito.',
    method: 'winget',
    wingetId: '7zip.7zip',
  },
  {
    id: 'vlc',
    name: 'VLC Media Player',
    category: 'utility',
    description: 'Lettore video universale per qualsiasi formato clip/MP4/MKV.',
    method: 'winget',
    wingetId: 'VideoLAN.VLC',
  },
  {
    id: 'hwinfo',
    name: 'HWiNFO',
    category: 'utility',
    description: 'Monitoraggio sensori hardware completo (temperature VRM, CPU, GPU, RAM).',
    method: 'winget',
    wingetId: 'REALiX.HWiNFO',
  },
  {
    id: 'cpuz',
    name: 'CPU-Z',
    category: 'utility',
    description: 'Verifica immediata CPU, scheda madre, timing RAM e XMP/EXPO.',
    method: 'winget',
    wingetId: 'CPUID.CPU-Z',
  },
];

export function listInstallableSoftware(): InstallableSoftwareItem[] {
  return [...INSTALL_CATALOG];
}

export async function installSoftwareItem(
  itemId: string
): Promise<{ ok: boolean; message?: string; error?: string }> {
  if (process.platform !== 'win32') {
    return { ok: false, error: 'Disponibile solo su Windows.' };
  }
  const spec = INSTALL_CATALOG.find((i) => i.id === itemId);
  if (!spec) {
    return { ok: false, error: 'Software non riconosciuto.' };
  }

  if (spec.method === 'url' && spec.officialUrl) {
    const { shell } = await import('electron');
    await shell.openExternal(spec.officialUrl);
    return { ok: true, message: `Pagina ufficiale di ${spec.name} aperta nel browser.` };
  }

  if (!spec.wingetId) {
    return { ok: false, error: 'ID Winget mancante.' };
  }

  try {
    await execFileAsync(
      'winget.exe',
      [
        'install',
        '--id',
        spec.wingetId,
        '--exact',
        '--source',
        'winget',
        '--silent',
        '--accept-package-agreements',
        '--accept-source-agreements',
      ],
      { timeout: 180000, windowsHide: true, maxBuffer: 2 * 1024 * 1024 }
    );
    return { ok: true, message: `${spec.name} installato / aggiornato con successo!` };
  } catch (err) {
    const e = err as { message?: string; stdout?: string; stderr?: string; code?: number };
    const combined = `${e.message ?? ''}\n${e.stdout ?? ''}\n${e.stderr ?? ''}`;
    if (
      e.code === -1978335189 ||
      /already installed|no applicable update|no newer package|gi[aà] installato|nessun aggiornamento|nessun pacchetto/i.test(
        combined
      )
    ) {
      return { ok: true, message: `${spec.name} è già installato e aggiornato.` };
    }
    if (/ENOENT|not recognized/i.test(combined)) {
      return {
        ok: false,
        error: 'Winget non trovato su questo PC. Aggiorna "Programma di installazione app" dal Microsoft Store.',
      };
    }
    return {
      ok: false,
      error: `Installazione ${spec.name} non riuscita: ${(e.message ?? String(err)).slice(0, 180)}`,
    };
  }
}

export async function installKrovexStartMenu(): Promise<{
  ok: boolean;
  message?: string;
  error?: string;
}> {
  if (process.platform !== 'win32') {
    return { ok: false, error: 'Disponibile solo su Windows.' };
  }

  // 1. Install official Open-Shell engine via Winget (MIT)
  const openShellExe = 'C:\\Program Files\\Open-Shell\\StartMenu.exe';

  // 1. Install Open-Shell 100% silently (extract64 -> msiexec /qn /norestart ADDLOCAL=StartMenu, zero GUI)
  if (!existsSync(openShellExe)) {
    const installPs = `
$ErrorActionPreference = 'Stop'
$url = 'https://github.com/Open-Shell/Open-Shell-Menu/releases/download/v4.4.198/OpenShellSetup_4_4_198.exe'
$workDir = Join-Path $env:TEMP ('krovex-openshell-' + [guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Force -Path $workDir | Out-Null
$exePath = Join-Path $workDir 'OpenShellSetup_4_4_198.exe'
try {
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  Invoke-WebRequest -Uri $url -OutFile $exePath -UseBasicParsing

  # Extract official 64-bit MSI so msiexec runs 100% silently with zero wizard UI
  $ext = Start-Process -FilePath $exePath -ArgumentList 'extract64' -WorkingDirectory $workDir -Wait -PassThru -WindowStyle Hidden
  $msi = Get-ChildItem -Path $workDir -Filter '*.msi' -ErrorAction SilentlyContinue | Select-Object -First 1

  if ($null -ne $msi) {
    $msiArgs = "/i \`"$($msi.FullName)\`" /qn /norestart ADDLOCAL=StartMenu"
    $p = Start-Process -FilePath 'msiexec.exe' -ArgumentList $msiArgs -Verb RunAs -Wait -PassThru -WindowStyle Hidden
    if ($p.ExitCode -ne 0 -and $p.ExitCode -ne 3010 -and -not (Test-Path 'C:\\Program Files\\Open-Shell\\StartMenu.exe')) {
      throw "msiexec uscito con codice $($p.ExitCode)"
    }
  } else {
    $p = Start-Process -FilePath $exePath -ArgumentList '/qn ADDLOCAL=StartMenu' -Verb RunAs -Wait -PassThru -WindowStyle Hidden
    if ($p.ExitCode -ne 0 -and $p.ExitCode -ne 3010 -and -not (Test-Path 'C:\\Program Files\\Open-Shell\\StartMenu.exe')) {
      throw "Installer uscito con codice $($p.ExitCode)"
    }
  }
} finally {
  Remove-Item -Path $workDir -Recurse -Force -ErrorAction SilentlyContinue
}
`.trim();

    try {
      await execFileAsync(
        'powershell.exe',
        ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', installPs],
        { timeout: 180000, windowsHide: true, maxBuffer: 2 * 1024 * 1024 }
      );
    } catch (installErr) {
      const msg = installErr instanceof Error ? installErr.message : String(installErr);
      return {
        ok: false,
        error: `Impossibile installare Krovex Start Menu (accetta il prompt UAC o avvia Krovex come Amministratore): ${msg.slice(0, 160)}`,
      };
    }
  }

  // 2. Generate 3-state (48x144) Krovex Start button PNG sprite & apply dark theme registry
  const { app } = await import('electron');
  const iconCandidates = app.isPackaged
    ? [join(process.resourcesPath, 'icon.png')]
    : [join(app.getAppPath(), 'build', 'icon.png'), join(process.cwd(), 'build', 'icon.png')];
  const srcIcon = iconCandidates.find((p) => existsSync(p)) ?? '';
  const outDir = join(process.env['LOCALAPPDATA'] ?? '', 'Krovex');
  const spritePath = join(outDir, 'krovex-start-button.png');
  const skinPath = join(outDir, 'KrovexDark.skin7');

  const psScript = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
New-Item -ItemType Directory -Force -Path '${outDir.replace(/'/g, "''")}' | Out-Null

$bmp = New-Object System.Drawing.Bitmap(56, 168)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.Clear([System.Drawing.Color]::Transparent)

$srcPath = '${srcIcon.replace(/'/g, "''")}'
$iconImg = $null
if ($srcPath -and (Test-Path $srcPath)) {
  $iconImg = [System.Drawing.Image]::FromFile($srcPath)
}

function Add-RoundedRect($path, [float]$x, [float]$y, [float]$w, [float]$h, [float]$r) {
  $d = $r * 2
  $path.AddArc($x, $y, $d, $d, 180, 90)
  $path.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $path.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $path.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $path.CloseFigure()
}

for ($i = 0; $i -lt 3; $i++) {
  $y = $i * 56
  # Solid dark-obsidian rounded tile covering 100% of underlying Windows 11 Start button
  $gp = New-Object System.Drawing.Drawing2D.GraphicsPath
  Add-RoundedRect $gp 2 ($y + 2) 52 52 10

  if ($i -eq 0) {
    $tileBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 18, 21, 28))
    $borderPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(95, 255, 77, 26), 1.5)
  } elseif ($i -eq 1) {
    $tileBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 28, 22, 24))
    $borderPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(220, 255, 77, 26), 2.0)
  } else {
    $tileBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 40, 20, 18))
    $borderPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 255, 107, 61), 2.2)
  }

  $g.FillPath($tileBrush, $gp)
  $g.DrawPath($borderPen, $gp)
  $tileBrush.Dispose()
  $borderPen.Dispose()
  $gp.Dispose()

  $pad = if ($i -eq 2) { 12 } else { 10 }
  $size = 56 - ($pad * 2)
  if ($null -ne $iconImg) {
    $g.DrawImage($iconImg, $pad, $y + $pad, $size, $size)
  } else {
    $bgBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 255, 77, 26))
    $g.FillEllipse($bgBrush, $pad, $y + $pad, $size, $size)
    $bgBrush.Dispose()
  }
}

if ($null -ne $iconImg) { $iconImg.Dispose() }
$g.Dispose()
$bmp.Save('${spritePath.replace(/'/g, "''")}', [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose()

$skinContent = @"
About=Krovex Dark Obsidian Skin
Version=2

Main_opacity=solid
Main_background=#0A0C12
Main2_background=#10131C
Main_padding=8,8,8,8
Main2_padding=10,8,10,8
Main_icon_padding=4,4,8,4
Main_text_padding=2,6,8,6
Main2_text_padding=6,6,8,6

Main_font="Segoe UI",normal,-10
Main2_font="Segoe UI",normal,-10
Main_text_color=#F5F7FA,#FFFFFF,#64748B,#FFFFFF
Main2_text_color=#CBD5E1,#FFFFFF,#64748B,#FFFFFF

Main_selection=#FF4D1A
Main2_selection=#FF4D1A
Main_separator=#1E2433
Main2_separator=#1E2433

Programs_background=#0A0C12
Programs_selection=#FF4D1A
Programs_text_color=#F5F7FA,#FFFFFF,#64748B,#FFFFFF

Search_background=#141824
Search_text_color=#F5F7FA
Search_padding=8,8,8,8

Shutdown_background=#141824
Shutdown_selection=#FF4D1A
Shutdown_text_color=#F5F7FA,#FFFFFF
Shutdown_padding=8,6,8,6

Submenu_background=#0F1219
Submenu_selection=#FF4D1A
Submenu_text_color=#F5F7FA,#FFFFFF,#64748B,#FFFFFF
Submenu_separator=#1E2433
Submenu_font="Segoe UI",normal,-10

User_image_size=0
User_name_font="Segoe UI",bold,-11
User_name_color=#FF6B3D
"@
[IO.File]::WriteAllText('${skinPath.replace(/'/g, "''")}', $skinContent, [Text.Encoding]::ASCII)

$basePath = 'HKCU:\\Software\\OpenShell\\StartMenu'
$regPath = 'HKCU:\\Software\\OpenShell\\StartMenu\\Settings'

# Stop any running StartMenu.exe before applying settings so it reloads cleanly with the Krovex logo & skin
Stop-Process -Name 'StartMenu' -Force -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 350

New-Item -Path $basePath -Force | Out-Null
New-ItemProperty -Path $basePath -Name 'ShowedStyle2' -Value 1 -PropertyType DWord -Force | Out-Null
New-ItemProperty -Path $basePath -Name 'CSettingsDlg' -Value ([byte[]]@(0,0,0,0)) -PropertyType Binary -Force | Out-Null

New-Item -Path $regPath -Force | Out-Null
New-ItemProperty -Path $regPath -Name 'EnableStartButton' -Value 1 -PropertyType DWord -Force | Out-Null
New-ItemProperty -Path $regPath -Name 'StartButtonType' -Value 'CustomButton' -PropertyType String -Force | Out-Null
New-ItemProperty -Path $regPath -Name 'StartButtonPath' -Value '${spritePath.replace(/'/g, "''")}' -PropertyType String -Force | Out-Null
New-ItemProperty -Path $regPath -Name 'StartButtonSize' -Value 56 -PropertyType DWord -Force | Out-Null
New-ItemProperty -Path $regPath -Name 'MenuStyle' -Value 'Win7' -PropertyType String -Force | Out-Null
New-ItemProperty -Path $regPath -Name 'SkinW7' -Value '${skinPath.replace(/'/g, "''")}' -PropertyType String -Force | Out-Null
New-ItemProperty -Path $regPath -Name 'SkinVariationW7' -Value '' -PropertyType String -Force | Out-Null
New-ItemProperty -Path $regPath -Name 'EnableGlass' -Value 0 -PropertyType DWord -Force | Out-Null
New-ItemProperty -Path $regPath -Name 'GlassOverride' -Value 0 -PropertyType DWord -Force | Out-Null
New-ItemProperty -Path $regPath -Name 'ShowUserPicture' -Value 0 -PropertyType DWord -Force | Out-Null
New-ItemProperty -Path $regPath -Name 'SkipMetro' -Value 1 -PropertyType DWord -Force | Out-Null

$exe = 'C:\\Program Files\\Open-Shell\\StartMenu.exe'
if (Test-Path $exe) {
  Start-Process -FilePath $exe -ArgumentList '-nogui' -ErrorAction SilentlyContinue
}
`.trim();

  try {
    await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', psScript],
      { timeout: 25000, windowsHide: true }
    );
    return {
      ok: true,
      message: 'Krovex Start Menu installato con logo personalizzato Krovex!',
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message.slice(0, 180) : String(err),
    };
  }
}

export async function uninstallKrovexStartMenu(): Promise<{
  ok: boolean;
  message?: string;
  error?: string;
}> {
  if (process.platform !== 'win32') {
    return { ok: false, error: 'Disponibile solo su Windows.' };
  }
  const uninstallPs = `
$ErrorActionPreference = 'Stop'
Stop-Process -Name 'StartMenu' -Force -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 300

$paths = @(
  'HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*',
  'HKLM:\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*'
)
$entry = Get-ItemProperty $paths -ErrorAction SilentlyContinue |
  Where-Object { $_.DisplayName -like 'Open-Shell*' } |
  Select-Object -First 1

if ($null -ne $entry) {
  $guid = if ($entry.PSChildName -match '^\\{[0-9A-Fa-f-]+\\}$') { $entry.PSChildName } else { $null }
  if ($guid) {
    $p = Start-Process -FilePath 'msiexec.exe' -ArgumentList "/x $guid /qn /norestart" -Verb RunAs -Wait -PassThru -WindowStyle Hidden
    if ($p.ExitCode -ne 0 -and $p.ExitCode -ne 3010 -and $p.ExitCode -ne 1605) {
      throw "Disinstallazione MSI uscita con codice $($p.ExitCode)"
    }
  }
}

Remove-Item -Path 'HKCU:\\Software\\OpenShell' -Recurse -Force -ErrorAction SilentlyContinue
$sprite = Join-Path $env:LOCALAPPDATA 'Krovex\\krovex-start-button.png'
$skin = Join-Path $env:LOCALAPPDATA 'Krovex\\KrovexDark.skin7'
Remove-Item -Path $sprite,$skin -Force -ErrorAction SilentlyContinue
`.trim();

  try {
    await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', uninstallPs],
      { timeout: 120000, windowsHide: true }
    );
    return {
      ok: true,
      message: 'Menu Start originale di Windows ripristinato!',
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message.slice(0, 180) : String(err),
    };
  }
}

export type TaskbarStyleMode = 'default' | 'transparent' | 'glass' | 'opaque_dark';

export interface TaskbarSettingsState {
  style: TaskbarStyleMode;
  alignment: 'center' | 'left';
  cleanBar: boolean;
  autoHide: boolean;
  openShellInstalled: boolean;
}

export async function getTaskbarSettings(): Promise<TaskbarSettingsState> {
  const openShellInstalled = existsSync('C:\\Program Files\\Open-Shell\\StartMenu.exe');
  if (process.platform !== 'win32') {
    return { style: 'default', alignment: 'center', cleanBar: false, autoHide: false, openShellInstalled };
  }

  const ps = `
$adv = Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced' -ErrorAction SilentlyContinue
$srch = Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Search' -ErrorAction SilentlyContinue
$os = Get-ItemProperty 'HKCU:\\Software\\OpenShell\\StartMenu\\Settings' -ErrorAction SilentlyContinue
$stuck = Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StuckRects3' -Name Settings -ErrorAction SilentlyContinue

$al = if ($null -ne $adv.TaskbarAl -and [int]$adv.TaskbarAl -eq 0) { 'left' } else { 'center' }
$clean = (
  ($null -ne $srch.SearchboxTaskbarMode -and [int]$srch.SearchboxTaskbarMode -eq 0) -and
  ($null -ne $adv.ShowTaskViewButton -and [int]$adv.ShowTaskViewButton -eq 0)
)
$autoHide = $false
if ($null -ne $stuck -and $null -ne $stuck.Settings -and $stuck.Settings.Length -gt 8) {
  $autoHide = (([int]$stuck.Settings[8]) -band 1) -eq 1
}

$style = 'default'
if ($null -ne $os -and [int]$os.CustomTaskbar -eq 1) {
  $look = [string]$os.TaskbarLook
  if ($look -eq 'Transparent') { $style = 'transparent' }
  elseif ($look -eq 'Glass') { $style = 'glass' }
  elseif ($look -eq 'Opaque') { $style = 'opaque_dark' }
}

[PSCustomObject]@{ style = $style; alignment = $al; cleanBar = $clean; autoHide = $autoHide } | ConvertTo-Json -Compress
`.trim();

  try {
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', ps],
      { timeout: 6000, windowsHide: true }
    );
    const parsed = JSON.parse(stdout.trim()) as Partial<TaskbarSettingsState>;
    return {
      style:
        parsed.style === 'transparent' || parsed.style === 'glass' || parsed.style === 'opaque_dark'
          ? parsed.style
          : 'default',
      alignment: parsed.alignment === 'left' ? 'left' : 'center',
      cleanBar: Boolean(parsed.cleanBar),
      autoHide: Boolean(parsed.autoHide),
      openShellInstalled,
    };
  } catch {
    return { style: 'default', alignment: 'center', cleanBar: false, autoHide: false, openShellInstalled };
  }
}

export async function applyTaskbarSettings(cfg: {
  style: TaskbarStyleMode;
  alignment: 'center' | 'left';
  cleanBar: boolean;
  autoHide: boolean;
}): Promise<{ ok: boolean; message?: string; error?: string }> {
  if (process.platform !== 'win32') {
    return { ok: false, error: 'Disponibile solo su Windows.' };
  }

  const openShellInstalled = existsSync('C:\\Program Files\\Open-Shell\\StartMenu.exe');
  const alVal = cfg.alignment === 'left' ? 0 : 1;
  const searchVal = cfg.cleanBar ? 0 : 1;
  const taskViewVal = cfg.cleanBar ? 0 : 1;
  const widgetsVal = cfg.cleanBar ? 0 : 1;
  const copilotVal = cfg.cleanBar ? 0 : 1;
  const customTaskbar = cfg.style === 'default' ? 0 : 1;
  const taskbarLook =
    cfg.style === 'transparent' ? 'Transparent' : cfg.style === 'glass' ? 'Glass' : 'Opaque';
  const taskbarOpacity = cfg.style === 'transparent' ? 0 : cfg.style === 'glass' ? 68 : 100;
  const autoHideFlag = cfg.autoHide ? 1 : 0;

  const ps = `
$ErrorActionPreference = 'Stop'

# 1. Windows 11 native Taskbar alignment + clean items (instant)
$advPath = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\Advanced'
$srchPath = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Search'
New-Item -Path $advPath -Force | Out-Null
New-Item -Path $srchPath -Force | Out-Null
New-ItemProperty -Path $advPath -Name 'TaskbarAl' -Value ${alVal} -PropertyType DWord -Force | Out-Null
New-ItemProperty -Path $srchPath -Name 'SearchboxTaskbarMode' -Value ${searchVal} -PropertyType DWord -Force | Out-Null
New-ItemProperty -Path $advPath -Name 'ShowTaskViewButton' -Value ${taskViewVal} -PropertyType DWord -Force | Out-Null
New-ItemProperty -Path $advPath -Name 'TaskbarDa' -Value ${widgetsVal} -PropertyType DWord -Force | Out-Null
New-ItemProperty -Path $advPath -Name 'ShowCopilotButton' -Value ${copilotVal} -PropertyType DWord -Force | Out-Null

# 2. Taskbar Auto-Hide (StuckRects3 + SHAppBarMessage ABM_SETSTATE)
$stuckPath = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StuckRects3'
$stuck = Get-ItemProperty -Path $stuckPath -Name 'Settings' -ErrorAction SilentlyContinue
if ($null -ne $stuck -and $null -ne $stuck.Settings -and $stuck.Settings.Length -gt 8) {
  [byte[]]$bytes = $stuck.Settings
  if (${autoHideFlag} -eq 1) { $bytes[8] = ($bytes[8] -bor 1) } else { $bytes[8] = ($bytes[8] -band 0xFE) }
  Set-ItemProperty -Path $stuckPath -Name 'Settings' -Value $bytes -Force
}

Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class KxAppBar {
  [StructLayout(LayoutKind.Sequential)]
  public struct APPBARDATA {
    public int cbSize;
    public IntPtr hWnd;
    public uint uCallbackMessage;
    public uint uEdge;
    public int left, top, right, bottom;
    public int lParam;
  }
  [DllImport("shell32.dll")]
  public static extern uint SHAppBarMessage(uint dwMessage, ref APPBARDATA pData);
}
"@ -ErrorAction SilentlyContinue
try {
  $abd = New-Object KxAppBar+APPBARDATA
  $abd.cbSize = [Runtime.InteropServices.Marshal]::SizeOf($abd)
  $abd.lParam = ${autoHideFlag}
  [KxAppBar]::SHAppBarMessage(0x0000000A, [ref]$abd) | Out-Null
} catch {}

# 3. Open-Shell CustomTaskbar (Transparent / Krovex Glass / Opaque Dark / Default)
$osReg = 'HKCU:\\Software\\OpenShell\\StartMenu\\Settings'
New-Item -Path $osReg -Force | Out-Null
New-ItemProperty -Path $osReg -Name 'CustomTaskbar' -Value ${customTaskbar} -PropertyType DWord -Force | Out-Null
New-ItemProperty -Path $osReg -Name 'TaskbarLook' -Value '${taskbarLook}' -PropertyType String -Force | Out-Null
New-ItemProperty -Path $osReg -Name 'TaskbarOpacity' -Value ${taskbarOpacity} -PropertyType DWord -Force | Out-Null
New-ItemProperty -Path $osReg -Name 'TaskbarColor' -Value 0x120C0A -PropertyType DWord -Force | Out-Null

$exe = 'C:\\Program Files\\Open-Shell\\StartMenu.exe'
if (Test-Path $exe) {
  Stop-Process -Name 'StartMenu' -Force -ErrorAction SilentlyContinue
  Start-Sleep -Milliseconds 300
  Start-Process -FilePath $exe -ArgumentList '-nogui' -ErrorAction SilentlyContinue
}
`.trim();

  try {
    await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', ps],
      { timeout: 25000, windowsHide: true }
    );
    const note =
      cfg.style !== 'default' && !openShellInstalled
        ? ' (Installa prima Krovex Start Menu qui sopra per attivare Trasparente/Vetro!)'
        : '';
    return {
      ok: true,
      message: `Barra delle applicazioni aggiornata!${note}`,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message.slice(0, 180) : String(err),
    };
  }
}
