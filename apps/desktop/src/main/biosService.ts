import { execFile } from 'child_process';
import { promisify } from 'util';
import type { BiosSystemInfo } from '@krovex/shared';

const execFileAsync = promisify(execFile);

interface RawBiosPayload {
  boardManufacturer?: string;
  boardModel?: string;
  biosVendor?: string;
  biosVersion?: string;
  biosReleaseDate?: string;
  cpuName?: string;
  ramSpeed?: number;
  ramConfigured?: number;
  ramSmbiosType?: number;
  ramSticks?: number;
  ramTotalBytes?: number;
  uefiMode?: boolean | null;
  secureBoot?: boolean | null;
  tpmPresent?: boolean | null;
  virtEnabled?: boolean | null;
}

function detectCpuVendor(cpuName: string): 'intel' | 'amd' | 'other' {
  const lower = cpuName.toLowerCase();
  if (lower.includes('intel')) return 'intel';
  if (lower.includes('amd') || lower.includes('ryzen') || lower.includes('threadripper')) {
    return 'amd';
  }
  return 'other';
}

function detectRamType(smbiosType: number | undefined, speedMhz: number): BiosSystemInfo['ramType'] {
  // SMBIOS Memory Type codes: 24 = DDR3, 26 = DDR4, 34 = DDR5
  if (smbiosType === 34) return 'DDR5';
  if (smbiosType === 26) return 'DDR4';
  if (smbiosType === 24) return 'DDR3';
  if (speedMhz >= 4000) return 'DDR5';
  if (speedMhz >= 2000) return 'DDR4';
  if (speedMhz > 0) return 'DDR3';
  return 'unknown';
}

export async function getBiosSystemInfo(): Promise<BiosSystemInfo> {
  if (process.platform !== 'win32') {
    return {
      boardManufacturer: 'Unknown',
      boardModel: 'Non-Windows host',
      biosVendor: 'Unknown',
      biosVersion: 'N/A',
      biosReleaseDate: 'N/A',
      cpuName: 'Unknown CPU',
      cpuVendor: 'other',
      ramType: 'unknown',
      ramSpeedMhz: 0,
      ramConfiguredSpeedMhz: 0,
      ramSticks: 0,
      ramTotalGb: 0,
      xmpLikelyDisabled: false,
      xmpNote: 'Rilevamento BIOS disponibile solo su Windows.',
      uefiMode: null,
      secureBootEnabled: null,
      tpmPresent: null,
      virtualizationEnabled: null,
      detectedAt: new Date().toISOString(),
    };
  }

  const psScript = `
$ErrorActionPreference = 'SilentlyContinue'
$board = Get-CimInstance Win32_BaseBoard | Select-Object -First 1
$bios = Get-CimInstance Win32_BIOS | Select-Object -First 1
$cpu = Get-CimInstance Win32_Processor | Select-Object -First 1
$mem = @(Get-CimInstance Win32_PhysicalMemory)

$ramSpeed = 0
$ramConf = 0
$ramType = 0
$ramBytes = 0
if ($mem.Count -gt 0) {
  $ramSpeed = ($mem | Measure-Object -Property Speed -Maximum).Maximum
  $ramConf = ($mem | Measure-Object -Property ConfiguredClockSpeed -Maximum).Maximum
  $ramType = [int]($mem[0].SMBIOSMemoryType)
  $ramBytes = ($mem | Measure-Object -Property Capacity -Sum).Sum
}

$uefi = $null
try {
  $fw = (Get-ItemProperty -Path 'HKLM:\\System\\CurrentControlSet\\Control' -Name 'PEFirmwareType').PEFirmwareType
  if ($fw -eq 2) { $uefi = $true } elseif ($fw -eq 1) { $uefi = $false }
} catch {}

$secBoot = $null
try { $secBoot = [bool](Confirm-SecureBootUEFI) } catch {}

$tpm = $null
try {
  $t = Get-Tpm
  if ($null -ne $t) { $tpm = [bool]($t.TpmPresent -and $t.TpmReady) }
} catch {}

$virt = $null
try {
  if ($null -ne $cpu.VirtualizationFirmwareEnabled) {
    $virt = [bool]$cpu.VirtualizationFirmwareEnabled
  }
} catch {}

$relDate = ''
if ($bios.ReleaseDate) {
  $relDate = $bios.ReleaseDate.ToString('yyyy-MM-dd')
}

[ordered]@{
  boardManufacturer = [string]$board.Manufacturer
  boardModel = [string]$board.Product
  biosVendor = [string]$bios.Manufacturer
  biosVersion = [string]$bios.SMBIOSBIOSVersion
  biosReleaseDate = $relDate
  cpuName = [string]$cpu.Name
  ramSpeed = [int]$ramSpeed
  ramConfigured = [int]$ramConf
  ramSmbiosType = [int]$ramType
  ramSticks = [int]$mem.Count
  ramTotalBytes = [int64]$ramBytes
  uefiMode = $uefi
  secureBoot = $secBoot
  tpmPresent = $tpm
  virtEnabled = $virt
} | ConvertTo-Json -Compress
`.trim();

  try {
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', Buffer.from(psScript, 'utf16le').toString('base64')],
      { timeout: 12000, windowsHide: true, maxBuffer: 1024 * 1024 }
    );

    const parsed = JSON.parse(stdout.trim() || '{}') as RawBiosPayload;
    const cpuName = (parsed.cpuName ?? 'Unknown CPU').trim();
    const cpuVendor = detectCpuVendor(cpuName);
    const ramSpeedMhz = Number(parsed.ramSpeed ?? 0) || 0;
    const ramConfiguredSpeedMhz = Number(parsed.ramConfigured ?? ramSpeedMhz) || ramSpeedMhz;
    const effectiveSpeed = ramConfiguredSpeedMhz || ramSpeedMhz;
    const ramType = detectRamType(parsed.ramSmbiosType, effectiveSpeed);
    const ramTotalGb = parsed.ramTotalBytes
      ? Math.round((Number(parsed.ramTotalBytes) / 1024 ** 3) * 10) / 10
      : 0;

    let xmpLikelyDisabled = false;
    let xmpNote = 'Impossibile determinare lo stato XMP/EXPO.';

    if (ramType === 'DDR4') {
      if (effectiveSpeed > 0 && effectiveSpeed <= 2400) {
        xmpLikelyDisabled = true;
        xmpNote = `La tua RAM DDR4 sta girando a ${effectiveSpeed} MT/s (profilo base JEDEC). Attiva XMP/EXPO/DOCP nel BIOS per portarla alla velocità nominale.`;
      } else if (effectiveSpeed > 2400) {
        xmpNote = `La tua RAM DDR4 sta girando a ${effectiveSpeed} MT/s (XMP/EXPO probabilmente attivo).`;
      }
    } else if (ramType === 'DDR5') {
      if (effectiveSpeed > 0 && effectiveSpeed <= 4800) {
        xmpLikelyDisabled = true;
        xmpNote = `La tua RAM DDR5 sta girando a ${effectiveSpeed} MT/s (profilo base JEDEC). Attiva XMP/EXPO nel BIOS per sfruttare la banda reale.`;
      } else if (effectiveSpeed > 4800) {
        xmpNote = `La tua RAM DDR5 sta girando a ${effectiveSpeed} MT/s (XMP/EXPO probabilmente attivo).`;
      }
    }

    return {
      boardManufacturer: (parsed.boardManufacturer ?? 'Unknown').trim() || 'Unknown',
      boardModel: (parsed.boardModel ?? 'Unknown').trim() || 'Unknown',
      biosVendor: (parsed.biosVendor ?? 'Unknown').trim() || 'Unknown',
      biosVersion: (parsed.biosVersion ?? 'Unknown').trim() || 'Unknown',
      biosReleaseDate: (parsed.biosReleaseDate ?? 'N/A').trim() || 'N/A',
      cpuName,
      cpuVendor,
      ramType,
      ramSpeedMhz,
      ramConfiguredSpeedMhz: effectiveSpeed,
      ramSticks: Number(parsed.ramSticks ?? 0) || 0,
      ramTotalGb,
      xmpLikelyDisabled,
      xmpNote,
      uefiMode: typeof parsed.uefiMode === 'boolean' ? parsed.uefiMode : null,
      secureBootEnabled: typeof parsed.secureBoot === 'boolean' ? parsed.secureBoot : null,
      tpmPresent: typeof parsed.tpmPresent === 'boolean' ? parsed.tpmPresent : null,
      virtualizationEnabled: typeof parsed.virtEnabled === 'boolean' ? parsed.virtEnabled : null,
      detectedAt: new Date().toISOString(),
    };
  } catch (err) {
    return {
      boardManufacturer: 'Unknown',
      boardModel: 'Detection failed',
      biosVendor: 'Unknown',
      biosVersion: 'N/A',
      biosReleaseDate: 'N/A',
      cpuName: err instanceof Error ? err.message : 'Unable to read BIOS info',
      cpuVendor: 'other',
      ramType: 'unknown',
      ramSpeedMhz: 0,
      ramConfiguredSpeedMhz: 0,
      ramSticks: 0,
      ramTotalGb: 0,
      xmpLikelyDisabled: false,
      xmpNote: 'Avvia Krovex come Amministratore per leggere tutti i dettagli BIOS/UEFI.',
      uefiMode: null,
      secureBootEnabled: null,
      tpmPresent: null,
      virtualizationEnabled: null,
      detectedAt: new Date().toISOString(),
    };
  }
}

export async function rebootToBios(): Promise<{ ok: boolean; error?: string }> {
  if (process.platform !== 'win32') {
    return { ok: false, error: 'Disponibile solo su Windows.' };
  }
  try {
    await execFileAsync(
      'shutdown.exe',
      ['/r', '/fw', '/t', '3', '/c', 'Krovex: riavvio diretto nel BIOS/UEFI tra 3 secondi.'],
      { timeout: 5000, windowsHide: true }
    );
    return { ok: true };
  } catch (err) {
    const raw = err instanceof Error ? err.message : String(err);
    const needsAdmin = /access is denied|accesso negato|privilege|740|5/i.test(raw);
    return {
      ok: false,
      error: needsAdmin
        ? 'Servono privilegi di Amministratore per riavviare nel BIOS/UEFI. Riavvia Krovex come Admin.'
        : `Impossibile riavviare nel BIOS: ${raw}`,
    };
  }
}

export async function createWindowsRestorePoint(): Promise<{ ok: boolean; error?: string }> {
  if (process.platform !== 'win32') {
    return { ok: false, error: 'Disponibile solo su Windows.' };
  }
  try {
    await execFileAsync(
      'powershell.exe',
      [
        '-NoProfile',
        '-ExecutionPolicy',
        'Bypass',
        '-Command',
        "Checkpoint-Computer -Description 'Krovex Safety Backup' -RestorePointType 'MODIFY_SETTINGS' -ErrorAction Stop",
      ],
      { timeout: 60000, windowsHide: true }
    );
    return { ok: true };
  } catch (err) {
    const raw = err instanceof Error ? err.message : String(err);
    const needsAdmin = /access is denied|accesso negato|administrator|elevation/i.test(raw);
    return {
      ok: false,
      error: needsAdmin
        ? 'Servono privilegi di Amministratore per creare un punto di ripristino Windows.'
        : `Impossibile creare il punto di ripristino: ${raw.slice(0, 180)}`,
    };
  }
}

export type SystemToolId =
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
  | 'legacy_compmgmt';

const SYSTEM_TOOL_URIS: Partial<Record<SystemToolId, string>> = {
  windows_update: 'ms-settings:windowsupdate',
  bluetooth: 'ms-settings:bluetooth',
  printers: 'ms-settings:printers',
  display: 'ms-settings:display',
  sound: 'ms-settings:sound',
  network: 'ms-settings:network-ethernet',
};

const LEGACY_PANEL_COMMANDS: Partial<Record<SystemToolId, [string, string[]]>> = {
  device_manager: ['mmc.exe', ['devmgmt.msc']],
  control_panel: ['control.exe', []],
  legacy_sound: ['control.exe', ['mmsys.cpl']],
  legacy_network: ['control.exe', ['ncpa.cpl']],
  legacy_mouse: ['control.exe', ['main.cpl']],
  legacy_power: ['control.exe', ['powercfg.cpl']],
  legacy_programs: ['control.exe', ['appwiz.cpl']],
  legacy_system: ['control.exe', ['sysdm.cpl']],
  legacy_restore: ['rstrui.exe', []],
  legacy_firewall: ['mmc.exe', ['wf.msc']],
  legacy_compmgmt: ['mmc.exe', ['compmgmt.msc']],
};

export async function openWindowsSystemTool(
  tool: SystemToolId
): Promise<{ ok: boolean; error?: string }> {
  if (process.platform !== 'win32') {
    return { ok: false, error: 'Disponibile solo su Windows.' };
  }
  try {
    const legacyCmd = LEGACY_PANEL_COMMANDS[tool];
    if (legacyCmd) {
      void execFileAsync(legacyCmd[0], legacyCmd[1], { timeout: 5000, windowsHide: false }).catch(
        () => {}
      );
      return { ok: true };
    }
    const uri = SYSTEM_TOOL_URIS[tool];
    if (!uri) {
      return { ok: false, error: 'Strumento non riconosciuto.' };
    }
    const { shell } = await import('electron');
    await shell.openExternal(uri);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function restartPrintSpooler(): Promise<{ ok: boolean; error?: string }> {
  if (process.platform !== 'win32') {
    return { ok: false, error: 'Disponibile solo su Windows.' };
  }
  try {
    await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', 'Restart-Service -Name Spooler -Force -ErrorAction Stop'],
      { timeout: 15000, windowsHide: true }
    );
    return { ok: true };
  } catch (err) {
    const raw = err instanceof Error ? err.message : String(err);
    const needsAdmin = /access is denied|accesso negato|cannot open|privilege/i.test(raw);
    return {
      ok: false,
      error: needsAdmin
        ? 'Servono privilegi di Amministratore per riavviare lo Spooler di stampa.'
        : `Impossibile riavviare lo Spooler: ${raw.slice(0, 160)}`,
    };
  }
}
