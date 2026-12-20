import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

export interface HardwareDiagnosticsReport {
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
}

export async function runHardwareDiagnostics(): Promise<HardwareDiagnosticsReport> {
  if (process.platform !== 'win32') {
    return {
      wheaErrorCount7d: null,
      disks: [],
      netAdapters: [],
      checkedAt: new Date().toISOString(),
      error: 'Disponibile solo su Windows.',
    };
  }

  const psScript = `
$ErrorActionPreference = 'SilentlyContinue'

$whea = $null
try {
  $ev = Get-WinEvent -FilterHashtable @{ LogName = 'System'; ProviderName = 'Microsoft-Windows-WHEA-Logger'; StartTime = (Get-Date).AddDays(-7) } -ErrorAction Stop
  $whea = @($ev).Count
} catch {
  $whea = 0
}

$disks = @()
try {
  foreach ($d in (Get-PhysicalDisk | Select-Object -First 6)) {
    $temp = $null
    try {
      $rc = $d | Get-StorageReliabilityCounter
      if ($null -ne $rc -and $rc.Temperature -gt 0) { $temp = [int]$rc.Temperature }
    } catch {}
    $disks += [ordered]@{
      name = [string]$d.FriendlyName
      health = [string]$d.HealthStatus
      mediaType = [string]$d.MediaType
      sizeGb = [math]::Round(($d.Size / 1GB), 0)
      tempC = $temp
    }
  }
} catch {}

$nets = @()
try {
  foreach ($n in (Get-NetAdapter | Where-Object { $_.Status -eq 'Up' } | Select-Object -First 6)) {
    $spd = [string]$n.LinkSpeed
    $isEth = ($n.Name -match 'Ethernet|LAN') -or ($n.InterfaceDescription -match 'Ethernet|GbE|2\.5G|Realtek|Intel.*I2')
    $slow = $isEth -and ($spd -match '^100 Mbps|^10 Mbps')
    $nets += [ordered]@{
      name = [string]$n.Name
      linkSpeed = $spd
      isSlowEthernet = [bool]$slow
    }
  }
} catch {}

[ordered]@{
  wheaErrorCount7d = $whea
  disks = $disks
  netAdapters = $nets
} | ConvertTo-Json -Depth 4 -Compress
`.trim();

  try {
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', Buffer.from(psScript, 'utf16le').toString('base64')],
      { timeout: 15000, windowsHide: true, maxBuffer: 1024 * 1024 }
    );
    const parsed = JSON.parse(stdout.trim() || '{}') as {
      wheaErrorCount7d?: number | null;
      disks?: HardwareDiagnosticsReport['disks'];
      netAdapters?: HardwareDiagnosticsReport['netAdapters'];
    };
    return {
      wheaErrorCount7d: typeof parsed.wheaErrorCount7d === 'number' ? parsed.wheaErrorCount7d : null,
      disks: Array.isArray(parsed.disks) ? parsed.disks : [],
      netAdapters: Array.isArray(parsed.netAdapters) ? parsed.netAdapters : [],
      checkedAt: new Date().toISOString(),
    };
  } catch (err) {
    return {
      wheaErrorCount7d: null,
      disks: [],
      netAdapters: [],
      checkedAt: new Date().toISOString(),
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
