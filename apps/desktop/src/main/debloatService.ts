import { execFile } from 'child_process';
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

    const apps: DebloatAppStatus[] = DEBLOAT_APPS.map((a) => {
      const installed = a.patterns.some((pat) => {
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
