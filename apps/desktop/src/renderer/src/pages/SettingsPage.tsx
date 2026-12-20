import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  ClipboardCheck,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  History,
  Monitor,
  Palette,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Wifi,
  Wrench,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Language } from '@krovex/shared';
import { Button, Card, Toggle, toast } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';
import { applyTheme, getSavedTheme, KROVEX_THEMES, type KrovexThemeId } from '@/lib/theme';

interface LanguageOption {
  code: Language;
  label: string;
  native: string;
}

const LANGUAGES: LanguageOption[] = [
  { code: 'en', label: 'English', native: 'EN' },
  { code: 'it', label: 'Italiano', native: 'IT' },
  { code: 'es', label: 'Español', native: 'ES' },
  { code: 'fr', label: 'Français', native: 'FR' },
  { code: 'de', label: 'Deutsch', native: 'DE' },
  { code: 'pt', label: 'Português', native: 'PT' },
];

function FlagIcon({ code }: { code: Language }) {
  switch (code) {
    case 'en':
      return (
        <svg viewBox="0 0 24 16" className="h-4 w-6 shrink-0 rounded-[2px] border border-white/10">
          <rect width="24" height="16" fill="#012169" />
          <path d="M0 0L24 16M24 0L0 16" stroke="#FFFFFF" strokeWidth="3" />
          <path d="M0 0L24 16M24 0L0 16" stroke="#C8102E" strokeWidth="1.5" />
          <path d="M12 0V16M0 8H24" stroke="#FFFFFF" strokeWidth="5" />
          <path d="M12 0V16M0 8H24" stroke="#C8102E" strokeWidth="3" />
        </svg>
      );
    case 'it':
      return (
        <svg viewBox="0 0 24 16" className="h-4 w-6 shrink-0 rounded-[2px] border border-white/10">
          <rect width="8" height="16" x="0" fill="#009246" />
          <rect width="8" height="16" x="8" fill="#FFFFFF" />
          <rect width="8" height="16" x="16" fill="#CE2B37" />
        </svg>
      );
    case 'es':
      return (
        <svg viewBox="0 0 24 16" className="h-4 w-6 shrink-0 rounded-[2px] border border-white/10">
          <rect width="24" height="4" y="0" fill="#AA151B" />
          <rect width="24" height="8" y="4" fill="#F1BF00" />
          <rect width="24" height="4" y="12" fill="#AA151B" />
        </svg>
      );
    case 'fr':
      return (
        <svg viewBox="0 0 24 16" className="h-4 w-6 shrink-0 rounded-[2px] border border-white/10">
          <rect width="8" height="16" x="0" fill="#002395" />
          <rect width="8" height="16" x="8" fill="#FFFFFF" />
          <rect width="8" height="16" x="16" fill="#ED2939" />
        </svg>
      );
    case 'de':
      return (
        <svg viewBox="0 0 24 16" className="h-4 w-6 shrink-0 rounded-[2px] border border-white/10">
          <rect width="24" height="5.33" y="0" fill="#000000" />
          <rect width="24" height="5.33" y="5.33" fill="#DD0000" />
          <rect width="24" height="5.34" y="10.66" fill="#FFCE00" />
        </svg>
      );
    case 'pt':
      return (
        <svg viewBox="0 0 24 16" className="h-4 w-6 shrink-0 rounded-[2px] border border-white/10">
          <rect width="9.6" height="16" x="0" fill="#006600" />
          <rect width="14.4" height="16" x="9.6" fill="#FF0000" />
          <circle cx="9.6" cy="8" r="3" fill="#FFCC00" />
        </svg>
      );
  }
}

export function SettingsPage() {
  const { t } = useTranslation();
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const setOnboardingOpen = useAppStore((s) => s.setOnboardingOpen);
  const [activeTheme, setActiveTheme] = useState<KrovexThemeId>(() => getSavedTheme());
  const [exportingDiag, setExportingDiag] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [overlayVisible, setOverlayVisible] = useState(false);
  const [troubleBusy, setTroubleBusy] = useState<string | null>(null);

  useEffect(() => {
    void window.krovex?.overlay?.getStatus().then((r) => setOverlayVisible(r.visible)).catch(() => {});
  }, []);

  const handleToggleOverlay = async () => {
    if (!window.krovex?.overlay) return;
    try {
      const res = await window.krovex.overlay.toggle();
      setOverlayVisible(res.visible);
      toast(
        res.visible
          ? isIt
            ? 'Overlay HUD attivo (Ctrl+Shift+O per nascondere)'
            : 'In-Game HUD Overlay enabled (Ctrl+Shift+O to hide)'
          : isIt
            ? 'Overlay HUD disattivato'
            : 'In-Game HUD Overlay hidden',
        'success'
      );
    } catch {
      toast(isIt ? 'Impossibile aprire overlay HUD' : 'Failed to toggle HUD overlay', 'danger');
    }
  };

  const isIt = settings.language === 'it';
  const [remoteQrUrl, setRemoteQrUrl] = useState<string | null>(null);
  const remoteControlUrl = 'https://krovex-tau.vercel.app/account?tab=remote';

  useEffect(() => {
    void QRCode.toDataURL(remoteControlUrl, {
      width: 148,
      margin: 1,
      color: { dark: '#0B0C10', light: '#FFFFFF' },
    })
      .then(setRemoteQrUrl)
      .catch(() => {});
  }, []);

  const handleThemeSelect = (id: KrovexThemeId) => {
    applyTheme(id);
    setActiveTheme(id);
    toast(t('settings.saved'), 'success');
  };

  const handleCopyFiveMReport = async () => {
    if (!window.krovex) return;
    setExportingDiag(true);
    try {
      const [summary, report, tweaks] = await Promise.all([
        window.krovex.telemetry.getSummary().catch(() => null),
        window.krovex.tweaks.checkFiveMPcCheck().catch(() => null),
        window.krovex.tweaks.list().catch(() => []),
      ]);
      const applied = tweaks.filter((tw) => tw.applied).length;
      const lines = [
        '=== KROVEX FIVEM DEEP DIAGNOSTIC REPORT ===',
        `Generated: ${new Date().toISOString()}`,
        `OS: ${summary?.osDistro ?? 'Windows'} (Build ${summary?.osBuildNumber ?? '—'})`,
        `CPU: ${summary?.cpuBrand ?? '—'} | GPU: ${summary?.gpuModel ?? '—'}`,
        `Applied Tweaks: ${applied} / ${tweaks.length} (100% Reversible DPAPI)`,
        `FiveM PC-Check Guard: ${report ? (report.ready ? 'PASS (ALL HEALTHY)' : 'NEEDS ATTENTION') : 'N/A'}`,
        ...(report?.services.map((s) => `  - ${s.name}: ${s.status} (${s.startType}) [${s.healthy ? 'OK' : 'WARN'}]`) ?? []),
      ];
      await navigator.clipboard.writeText(lines.join('\n'));
      toast(
        isIt
          ? 'Report Diagnostico FiveM copiato negli appunti!'
          : 'FiveM Deep Diagnostic Report copied to clipboard!',
        'success'
      );
    } finally {
      setExportingDiag(false);
    }
  };

  const handleCheckUpdate = async () => {
    if (!window.krovex?.updater) return;
    setCheckingUpdate(true);
    try {
      const res = await window.krovex.updater.check();
      if (res.updateAvailable) {
        toast(
          isIt
            ? `Nuova versione v${res.latestVersion} disponibile! Apertura download...`
            : `New version v${res.latestVersion} available! Opening download...`,
          'success'
        );
        await window.krovex.updater.openDownload();
      } else {
        toast(
          isIt
            ? `Krovex è aggiornato (v${res.currentVersion}).`
            : `Krovex is up to date (v${res.currentVersion}).`,
          'info'
        );
      }
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleChange = async (patch: Parameters<typeof updateSettings>[0]) => {
    await updateSettings(patch);
    toast(t('settings.saved'), 'success');
  };

  const runTroubleshoot = async (id: string, fn: () => Promise<void>) => {
    setTroubleBusy(id);
    try {
      await fn();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Operazione non riuscita.', 'danger');
    } finally {
      setTroubleBusy(null);
    }
  };

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-kx-text">{t('settings.title')}</h1>
        <p className="mt-1 text-xs text-kx-muted">{t('settings.subtitle')}</p>
      </div>

      <Card padding="none" className="divide-y divide-kx-border">
        <div className="px-5 py-4">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-kx-accent" />
            <p className="text-sm font-medium text-kx-text">{t('settings.language')}</p>
          </div>
          <p className="mt-0.5 text-xs text-kx-muted">{t('settings.languageDesc')}</p>

          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {LANGUAGES.map((lang) => {
              const active = settings.language === lang.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => void handleChange({ language: lang.code })}
                  className={`flex items-center justify-between gap-2 rounded-kx border px-3 py-2.5 text-left transition-colors ${
                    active
                      ? 'border-kx-accent bg-kx-accent-muted text-kx-text'
                      : 'border-kx-border bg-kx-bg/60 text-kx-muted hover:border-kx-border-strong hover:text-kx-text'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <FlagIcon code={lang.code} />
                    <span className="text-xs font-medium">{lang.label}</span>
                  </div>
                  {active ? (
                    <Check className="h-3.5 w-3.5 text-kx-accent" />
                  ) : (
                    <span className="tabular-nums-mono text-[10px] text-kx-subtle">
                      {lang.native}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 px-5 py-4">
          <div>
            <p className="text-sm font-medium text-kx-text">{t('settings.startWithWindows')}</p>
            <p className="mt-0.5 text-xs text-kx-muted">{t('settings.startWithWindowsDesc')}</p>
          </div>
          <Toggle
            checked={settings.startWithWindows}
            onChange={(startWithWindows) => void handleChange({ startWithWindows })}
            label={t('settings.startWithWindows')}
          />
        </div>

        <div className="flex items-center justify-between gap-4 px-5 py-4">
          <div>
            <p className="text-sm font-medium text-kx-text">{t('settings.minimizeToTray')}</p>
            <p className="mt-0.5 text-xs text-kx-muted">{t('settings.minimizeToTrayDesc')}</p>
          </div>
          <Toggle
            checked={settings.minimizeToTray}
            onChange={(minimizeToTray) => void handleChange({ minimizeToTray })}
            label={t('settings.minimizeToTray')}
          />
        </div>

        <div className="flex items-center justify-between gap-4 px-5 py-4">
          <div>
            <p className="text-sm font-medium text-kx-text">{t('settings.autoUpdate')}</p>
            <p className="mt-0.5 text-xs text-kx-muted">{t('settings.autoUpdateDesc')}</p>
          </div>
          <Toggle
            checked={settings.autoUpdate}
            onChange={(autoUpdate) => void handleChange({ autoUpdate })}
            label={t('settings.autoUpdate')}
          />
        </div>

        <div className="flex items-center justify-between gap-4 px-5 py-4">
          <div>
            <p className="text-sm font-medium text-kx-text">{t('settings.onboardingReset')}</p>
            <p className="mt-0.5 text-xs text-kx-muted">{t('settings.onboardingResetDesc')}</p>
          </div>
          <Button size="sm" variant="secondary" onClick={() => setOnboardingOpen(true)}>
            {t('settings.onboardingResetBtn')}
          </Button>
        </div>

        {/* Accent Theme Selector */}
        <div className="px-5 py-4">
          <div className="flex items-center gap-2">
            <Palette className="h-4 w-4 text-kx-accent" />
            <p className="text-sm font-medium text-kx-text">
              {isIt ? 'Tema Interfaccia' : 'Interface Theme'}
            </p>
          </div>
          <p className="mt-0.5 text-xs text-kx-muted">
            {isIt
              ? 'Personalizza il colore d’accento di Krovex Desktop in tempo reale.'
              : 'Customize Krovex Desktop accent color in real time.'}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {KROVEX_THEMES.map((th) => {
              const selected = activeTheme === th.id;
              return (
                <button
                  key={th.id}
                  type="button"
                  onClick={() => handleThemeSelect(th.id)}
                  className={`flex items-center gap-2 rounded-kx border px-3 py-2 text-left text-xs transition-colors ${
                    selected
                      ? 'border-kx-accent bg-kx-accent-muted text-kx-text font-semibold'
                      : 'border-kx-border bg-kx-bg/60 text-kx-muted hover:border-kx-border-strong hover:text-kx-text'
                  }`}
                >
                  <span
                    className="h-3 w-3 shrink-0 rounded-full border border-white/20"
                    style={{ backgroundColor: th.swatch }}
                  />
                  <span className="truncate">{th.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* External Click-Through In-Game Telemetry HUD Overlay */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <Monitor className="h-4 w-4 text-kx-accent" />
              <p className="text-sm font-medium text-kx-text">
                {isIt ? 'Overlay HUD In-Game (Click-Through · Zero DLL Injection)' : 'In-Game HUD Overlay (Click-Through · Zero DLL Injection)'}
              </p>
            </div>
            <p className="mt-0.5 text-xs text-kx-muted">
              {isIt
                ? 'Mostra CPU, GPU °C, RAM, Ping e stato Boost in sovrimpressione esterna 100% Anti-Cheat Safe. Scorciatoia: Ctrl+Shift+O.'
                : 'Displays live CPU, GPU °C, RAM, Ping and Boost status in an external 100% Anti-Cheat Safe HUD. Hotkey: Ctrl+Shift+O.'}
            </p>
          </div>
          <Toggle checked={overlayVisible} onChange={() => void handleToggleOverlay()} />
        </div>

        {/* FiveM Deep Diagnostic Report & Manual Update Check */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-kx-success" />
              <p className="text-sm font-medium text-kx-text">
                {isIt ? 'FiveM Deep Diagnostic Report & Aggiornamenti' : 'FiveM Deep Diagnostic Report & Updates'}
              </p>
            </div>
            <p className="mt-0.5 text-xs text-kx-muted">
              {isIt
                ? 'Copia un report completo dello stato servizi PC-Check / Defender o verifica nuovi aggiornamenti.'
                : 'Copy a full PC-Check / Defender compliance report or check for new Krovex releases.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={exportingDiag}
              onClick={() => void handleCopyFiveMReport()}
            >
              <ClipboardCheck className="h-3.5 w-3.5" />
              {isIt ? 'Copia Report FiveM' : 'Copy FiveM Report'}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={checkingUpdate}
              onClick={() => void handleCheckUpdate()}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${checkingUpdate ? 'animate-spin' : ''}`} />
              {isIt ? 'Cerca Aggiornamenti' : 'Check Updates'}
            </Button>
          </div>
        </div>

        {/* Mobile Cloud Remote Control QR Code */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
          <div className="max-w-md space-y-1.5">
            <div className="flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-kx-accent" />
              <p className="text-sm font-medium text-kx-text">
                {isIt ? 'Controllo Remoto da Telefono (QR Code)' : 'Phone Remote Control (QR Code)'}
              </p>
            </div>
            <p className="text-xs text-kx-muted">
              {isIt
                ? 'Inquadra il QR Code con la fotocamera del telefono per aprire subito il pannello Controllo Remoto su /account (Smart Boost, ventole NVIDIA, cleaner e stato PC live).'
                : 'Scan the QR Code with your phone camera to open the Remote Control panel on /account (Smart Boost, NVIDIA fan curve, cleaner, and live PC status).'}
            </p>
            <p className="break-all font-mono text-[11px] text-kx-subtle">{remoteControlUrl}</p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  void navigator.clipboard.writeText(remoteControlUrl);
                  toast(isIt ? 'Link Controllo Remoto copiato!' : 'Remote Control link copied!', 'success');
                }}
              >
                <Copy className="h-3.5 w-3.5" />
                {isIt ? 'Copia link' : 'Copy link'}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void window.krovex?.license.openPortal()}
              >
                <ExternalLink className="h-3.5 w-3.5" />
                {isIt ? 'Apri Portale' : 'Open Portal'}
              </Button>
            </div>
          </div>

          {remoteQrUrl && (
            <div className="rounded-xl border border-kx-border bg-white p-2 shadow-sm">
              <img
                src={remoteQrUrl}
                alt="Krovex Phone Remote QR Code"
                className="h-32 w-32 rounded-lg"
              />
            </div>
          )}
        </div>
      </Card>

      {/* Sicurezza, Punto di Ripristino & Centro Troubleshoot (1-Click) */}
      <Card className="space-y-4 border-emerald-500/30 bg-kx-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <h2 className="text-sm font-semibold text-kx-text">
                {isIt
                  ? 'Sicurezza, Punto di Ripristino & Troubleshoot'
                  : 'Safety, Restore Point & Troubleshoot Center'}
              </h2>
            </div>
            <p className="text-xs text-kx-muted">
              {isIt
                ? 'Tutti i 105 tweak creano backup cifrati DPAPI e un Punto di Ripristino Windows. Se hai un problema di rete, barra, FiveM o sistema, risolvi tutto qui in 1 click.'
                : 'All 105 tweaks create DPAPI-encrypted backups and a Windows Restore Point. Fix network, taskbar, FiveM, or system issues here in 1 click.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="primary"
              loading={troubleBusy === 'restore_point'}
              disabled={troubleBusy !== null && troubleBusy !== 'restore_point'}
              onClick={() =>
                void runTroubleshoot('restore_point', async () => {
                  const res = await window.krovex?.bios.createRestorePoint();
                  if (res?.ok) {
                    toast(
                      isIt
                        ? 'Punto di ripristino Windows creato con successo!'
                        : 'Windows Restore Point created successfully!',
                      'success'
                    );
                  } else {
                    toast(res?.error ?? 'Impossibile creare il punto di ripristino.', 'danger');
                  }
                })
              }
            >
              <History className="h-3.5 w-3.5" />
              {isIt ? 'Crea Punto di Ripristino' : 'Create Restore Point'}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={troubleBusy !== null}
              onClick={() => void window.krovex?.bios.openSystemTool('legacy_restore')}
            >
              <ExternalLink className="h-3.5 w-3.5" />
              {isIt ? 'Apri Ripristino Windows' : 'Open Windows Restore'}
            </Button>
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            disabled={troubleBusy !== null}
            onClick={() =>
              void runTroubleshoot('restore_tweaks', async () => {
                await window.krovex?.tweaks.restoreAll();
                toast(
                  isIt
                    ? 'Tutti i tweak sono stati ripristinati ai valori originali Windows!'
                    : 'All tweaks restored to Windows defaults!',
                  'success'
                );
              })
            }
            className="flex items-start gap-3 rounded-kx border border-kx-border bg-kx-bg/70 p-3 text-left transition-colors hover:border-kx-accent/60 hover:bg-kx-surface-hover disabled:opacity-50"
          >
            <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-kx-accent" />
            <div>
              <p className="text-xs font-semibold text-kx-text">
                {troubleBusy === 'restore_tweaks'
                  ? 'Ripristino in corso...'
                  : isIt
                    ? 'Ripristina tutti i 105 Tweak'
                    : 'Restore All 105 Tweaks'}
              </p>
              <p className="mt-0.5 text-[11px] text-kx-muted">
                {isIt
                  ? 'Annulla tutte le modifiche al registro/servizi dai backup DPAPI.'
                  : 'Reverts all registry & service tweaks from DPAPI backups.'}
              </p>
            </div>
          </button>

          <button
            type="button"
            disabled={troubleBusy !== null}
            onClick={() =>
              void runTroubleshoot('dism_sfc', async () => {
                toast(
                  isIt
                    ? 'Avvio DISM RestoreHealth + SFC /scannow (può richiedere qualche minuto)...'
                    : 'Running DISM RestoreHealth + SFC /scannow...',
                  'info'
                );
                const res = await window.krovex?.cleaner.repairSystemFiles();
                if (res?.ok) {
                  toast(res.summary ?? 'Riparazione file di sistema completata!', 'success');
                } else {
                  toast(res?.error ?? 'Riparazione DISM/SFC non riuscita.', 'danger');
                }
              })
            }
            className="flex items-start gap-3 rounded-kx border border-kx-border bg-kx-bg/70 p-3 text-left transition-colors hover:border-kx-accent/60 hover:bg-kx-surface-hover disabled:opacity-50"
          >
            <Wrench className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div>
              <p className="text-xs font-semibold text-kx-text">
                {troubleBusy === 'dism_sfc'
                  ? 'Riparazione DISM + SFC...'
                  : isIt
                    ? 'Ripara File di Sistema (DISM + SFC)'
                    : 'Repair Windows Files (DISM + SFC)'}
              </p>
              <p className="mt-0.5 text-[11px] text-kx-muted">
                {isIt
                  ? 'Ripara file corrotti di Windows, freeze e schermate nere.'
                  : 'Repairs corrupted Windows system files and freezes.'}
              </p>
            </div>
          </button>

          <button
            type="button"
            disabled={troubleBusy !== null}
            onClick={() =>
              void runTroubleshoot('net_reset', async () => {
                const res = await window.krovex?.network.resetStack();
                if (res?.ok) {
                  toast(
                    isIt
                      ? 'Stack di rete (Winsock / TCP-IP / DNS) ripristinato! Consigliato riavvio.'
                      : 'Network stack reset! Reboot recommended.',
                    'success'
                  );
                } else {
                  toast(res?.error ?? 'Reset rete non riuscito.', 'danger');
                }
              })
            }
            className="flex items-start gap-3 rounded-kx border border-kx-border bg-kx-bg/70 p-3 text-left transition-colors hover:border-kx-accent/60 hover:bg-kx-surface-hover disabled:opacity-50"
          >
            <Wifi className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
            <div>
              <p className="text-xs font-semibold text-kx-text">
                {troubleBusy === 'net_reset'
                  ? 'Reset rete in corso...'
                  : isIt
                    ? 'Reset Completo Rete & DNS'
                    : 'Full Network & DNS Reset'}
              </p>
              <p className="mt-0.5 text-[11px] text-kx-muted">
                {isIt
                  ? 'Ripristina Winsock, TCP/IP e svuota la cache DNS di Windows.'
                  : 'Resets Winsock, TCP/IP stack and flushes DNS cache.'}
              </p>
            </div>
          </button>

          <button
            type="button"
            disabled={troubleBusy !== null}
            onClick={() =>
              void runTroubleshoot('fivem_repair', async () => {
                const res = await window.krovex?.tweaks.repairFiveMPcCheck();
                toast(
                  res?.ready
                    ? isIt
                      ? 'FiveM PC-Check Guard: tutti i servizi verificati e pronti!'
                      : 'FiveM PC-Check Guard: all services healthy!'
                    : isIt
                      ? 'Servizi FiveM PC-Check riparati.'
                      : 'FiveM PC-Check services repaired.',
                  'success'
                );
              })
            }
            className="flex items-start gap-3 rounded-kx border border-kx-border bg-kx-bg/70 p-3 text-left transition-colors hover:border-kx-accent/60 hover:bg-kx-surface-hover disabled:opacity-50"
          >
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <div>
              <p className="text-xs font-semibold text-kx-text">
                {troubleBusy === 'fivem_repair'
                  ? 'Verifica FiveM...'
                  : isIt
                    ? 'Verifica & Ripara FiveM PC-Check'
                    : 'Verify & Repair FiveM PC-Check'}
              </p>
              <p className="mt-0.5 text-[11px] text-kx-muted">
                {isIt
                  ? 'Ripristina SysMain, DPS, EventLog, DiagTrack, BAM e Defender.'
                  : 'Restores SysMain, DPS, EventLog, DiagTrack, BAM & Defender.'}
              </p>
            </div>
          </button>

          <button
            type="button"
            disabled={troubleBusy !== null}
            onClick={() =>
              void runTroubleshoot('reset_ui', async () => {
                await window.krovex?.debloat.applyTaskbarSettings({
                  style: 'default',
                  alignment: 'center',
                  cleanBar: false,
                  autoHide: false,
                });
                await window.krovex?.debloat.uninstallKrovexStart();
                toast(
                  isIt
                    ? 'Barra delle applicazioni e Menu Start Windows ripristinati!'
                    : 'Windows Taskbar & Start Menu restored!',
                  'success'
                );
              })
            }
            className="flex items-start gap-3 rounded-kx border border-kx-border bg-kx-bg/70 p-3 text-left transition-colors hover:border-kx-accent/60 hover:bg-kx-surface-hover disabled:opacity-50"
          >
            <Monitor className="mt-0.5 h-4 w-4 shrink-0 text-purple-400" />
            <div>
              <p className="text-xs font-semibold text-kx-text">
                {troubleBusy === 'reset_ui'
                  ? 'Ripristino Barra/Start...'
                  : isIt
                    ? 'Ripristina Barra & Menu Start Windows'
                    : 'Restore Windows Taskbar & Start'}
              </p>
              <p className="mt-0.5 text-[11px] text-kx-muted">
                {isIt
                  ? 'Rimuove Krovex Start Menu e riporta la barra al default Windows.'
                  : 'Removes Krovex Start Menu and resets Taskbar to default.'}
              </p>
            </div>
          </button>

          <button
            type="button"
            disabled={troubleBusy !== null}
            onClick={() =>
              void runTroubleshoot('export_diag', async () => {
                const res = await window.krovex?.logs.exportDiagnostics();
                if (res?.ok) {
                  toast(
                    isIt
                      ? 'Report Diagnostico salvato! Allegalo nel ticket Discord.'
                      : 'Diagnostic Report saved! Attach it to your Discord ticket.',
                    'success'
                  );
                }
              })
            }
            className="flex items-start gap-3 rounded-kx border border-kx-border bg-kx-bg/70 p-3 text-left transition-colors hover:border-kx-accent/60 hover:bg-kx-surface-hover disabled:opacity-50"
          >
            <FileText className="mt-0.5 h-4 w-4 shrink-0 text-kx-accent" />
            <div>
              <p className="text-xs font-semibold text-kx-text">
                {troubleBusy === 'export_diag'
                  ? 'Esportazione...'
                  : isIt
                    ? 'Esporta Report Diagnostico (.txt)'
                    : 'Export Diagnostic Report (.txt)'}
              </p>
              <p className="mt-0.5 text-[11px] text-kx-muted">
                {isIt
                  ? 'Genera un file privacy-safe per assistenza rapida su Discord.'
                  : 'Generates a privacy-safe support log for Discord tickets.'}
              </p>
            </div>
          </button>
        </div>
      </Card>
    </div>
  );
}
