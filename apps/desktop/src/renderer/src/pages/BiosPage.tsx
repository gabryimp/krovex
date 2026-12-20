import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Info,
  MemoryStick,
  Microchip,
  Power,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { BiosSystemInfo } from '@krovex/shared';
import { Badge, Button, Card, toast } from '@/components/ui';
import { cn } from '@/lib/cn';

type BoardVendor = 'ASUS' | 'MSI' | 'Gigabyte' | 'ASRock';

interface BiosSettingItem {
  id: string;
  title: string;
  recommended: string;
  impact: 'Alto' | 'Medio' | 'Sicurezza';
  category: 'Memoria' | 'GPU' | 'Boot & Anti-Cheat' | 'CPU & Power' | 'Ventole';
  summary: string;
  warning?: string;
  appliesTo?: 'all' | 'amd' | 'intel';
  paths: Record<BoardVendor, string>;
}

const CHECKLIST_STORAGE_KEY = 'krovex_bios_checklist_v1';

const BIOS_SETTINGS: BiosSettingItem[] = [
  {
    id: 'xmp_expo',
    title: 'XMP / EXPO / DOCP',
    recommended: 'Profile 1 (Enabled)',
    impact: 'Alto',
    category: 'Memoria',
    summary:
      'Porta la RAM dalla frequenza base JEDEC (2133/2400 DDR4 o 4800 DDR5) alla frequenza reale dichiarata dal kit. Migliora sensibilmente gli 1% Low FPS e riduce lo stuttering.',
    paths: {
      ASUS: 'Ai Tweaker → Ai Overclock Tuner → XMP I / EXPO I / DOCP',
      MSI: 'OC → A-XMP (Intel) / EXPO (AMD) → Profile 1',
      Gigabyte: 'Tweaker → Extreme Memory Profile (X.M.P.) / EXPO → Profile 1',
      ASRock: 'OC Tweaker → DRAM Configuration → Load XMP / EXPO Setting',
    },
  },
  {
    id: 'rebar',
    title: 'Above 4G Decoding + Resizable BAR (SAM)',
    recommended: 'Enabled',
    impact: 'Alto',
    category: 'GPU',
    summary:
      'Consente alla CPU di accedere direttamente all’intera VRAM della scheda video invece di blocchi da 256 MB. Utile su GPU NVIDIA RTX 30/40/50, AMD RX 6000/7000/9000 e Intel Arc.',
    warning: 'Richiede CSM Disabled (modalità UEFI pura).',
    paths: {
      ASUS: 'Advanced → PCI Subsystem Settings → Above 4G Decoding + Re-Size BAR Support',
      MSI: 'Settings → Advanced → PCIe/PCI Sub-system → Above 4G Decoding + Re-Size BAR',
      Gigabyte: 'Settings → IO Ports → Above 4G Decoding + Re-Size BAR Support → Auto/Enabled',
      ASRock: 'Advanced → PCI Configuration → Above 4G Decoding + Re-Size BAR Support',
    },
  },
  {
    id: 'csm_uefi',
    title: 'CSM (Compatibility Support Module)',
    recommended: 'Disabled (Solo UEFI)',
    impact: 'Sicurezza',
    category: 'Boot & Anti-Cheat',
    summary:
      'Disattiva la modalità Legacy per usare UEFI puro: è obbligatorio per Resizable BAR, Secure Boot e avvio più rapido.',
    warning:
      'Disattiva CSM solo se Windows è già installato su disco GPT (se il sistema è in Legacy MBR non si avvierà finché non riattivi CSM).',
    paths: {
      ASUS: 'Boot → CSM (Compatibility Support Module) → Launch CSM → Disabled',
      MSI: 'Settings → Advanced → Windows OS Configuration → BIOS UEFI/CSM Mode → UEFI',
      Gigabyte: 'Boot → CSM Support → Disabled',
      ASRock: 'Boot → CSM → Launch CSM → Disabled',
    },
  },
  {
    id: 'tpm_secure_boot',
    title: 'TPM 2.0 + Secure Boot',
    recommended: 'Enabled',
    impact: 'Sicurezza',
    category: 'Boot & Anti-Cheat',
    summary:
      'Richiesti da Windows 11 e da molti anti-cheat competitivi (Riot Vanguard, FACEIT AC, ecc.).',
    warning:
      'Se Secure Boot è su "Setup Mode", usa l’opzione "Restore Factory Keys" prima di abilitarlo.',
    paths: {
      ASUS: 'Advanced → AMD fTPM / Intel PTT → Enabled  |  Boot → Secure Boot → Windows UEFI Mode',
      MSI: 'Settings → Security → Trusted Computing → TPM 2.0  |  Secure Boot → Enabled',
      Gigabyte: 'Settings → Miscellaneous → AMD fTPM / Intel PTT  |  Boot → Secure Boot → Enabled',
      ASRock: 'Advanced → CPU/Security → fTPM / PTT  |  Security → Secure Boot → Enabled',
    },
  },
  {
    id: 'c_states',
    title: 'Global C-State Control / Power Management',
    recommended: 'Disabled solo per test competitivi',
    impact: 'Medio',
    category: 'CPU & Power',
    summary:
      'Impedisce alla CPU di entrare in stati di riposo profondi, riducendo micro-latenze di risveglio in alcuni sistemi.',
    warning:
      'Aumenta leggermente i consumi e le temperature in idle. Su portatili o se vuoi temperature basse lascialo su Auto/Enabled.',
    paths: {
      ASUS: 'Advanced → AMD CBS / CPU Configuration → Global C-State Control',
      MSI: 'OC → Advanced CPU Configuration → Global C-State Control / CPU C-States',
      Gigabyte: 'Settings → AMD CBS / Advanced CPU Settings → Global C-State Control',
      ASRock: 'Advanced → AMD CBS / CPU Configuration → Global C-State Control',
    },
  },
  {
    id: 'pbo_power_limits',
    title: 'PBO (AMD) / Power Limits (Intel)',
    recommended: 'Auto o Stock Intel/AMD (Sicuro)',
    impact: 'Medio',
    category: 'CPU & Power',
    summary:
      'Nota informativa: Precision Boost Overdrive (AMD) o i Power Limit PL1/PL2 (Intel) gestiscono boost e consumi della CPU. Mantieni i valori stock se non hai un dissipatore adeguato.',
    warning:
      'NON modificare manualmente voltaggi (Vcore / SoC / VCCSA) senza esperienza: rischi instabilità, thermal throttling o danni.',
    paths: {
      ASUS: 'Ai Tweaker → Precision Boost Overdrive / Asus MultiCore Enhancement (lascia Auto/Disabled)',
      MSI: 'OC → Advanced CPU Configuration → PBO / CPU Cooler Tuning',
      Gigabyte: 'Tweaker → Advanced CPU Settings → PBO / Turbo Power Limits',
      ASRock: 'OC Tweaker → PBO / Base Frequency Boost',
    },
  },
  {
    id: 'virtualization',
    title: 'Virtualization (Intel VT-x / AMD SVM)',
    recommended: 'A scelta (Pro/Contro)',
    impact: 'Medio',
    category: 'CPU & Power',
    summary:
      'Tienilo ATTIVO se usi Docker, WSL2, macchine virtuali, emulatori Android o isolamento core. Se usi il PC solo per gaming puro e non usi VM, disattivarlo può ridurre leggermente l’overhead su alcuni sistemi.',
    paths: {
      ASUS: 'Advanced → CPU Configuration → Intel Virtualization Tech / SVM Mode',
      MSI: 'OC → CPU Features → Intel Virtualization Tech / SVM Mode',
      Gigabyte: 'Tweaker → Advanced CPU Settings → VT-x / SVM Mode',
      ASRock: 'Advanced → CPU Configuration → Intel Virtualization Tech / SVM Mode',
    },
  },
  {
    id: 'fast_boot_fan',
    title: 'Fast Boot & Curva Ventole BIOS',
    recommended: 'Curva PWM progressiva',
    impact: 'Medio',
    category: 'Ventole',
    summary:
      'Una curva ventole CPU/Case ben tarata nel BIOS mantiene temperature costanti evitando tagli di frequenza (thermal throttling). Fast Boot velocizza l’avvio, ma tienilo disattivato se devi entrare spesso nel BIOS.',
    paths: {
      ASUS: 'Q-Fan Control (F6) per le ventole  |  Boot → Fast Boot',
      MSI: 'Hardware Monitor per le ventole  |  Settings → Boot → Fast Boot',
      Gigabyte: 'Smart Fan 6 (F6) per le ventole  |  Boot → Fast Boot',
      ASRock: 'H/W Monitor → Fan-Tastic Tuning  |  Boot → Fast Boot',
    },
  },
];

function guessVendor(manufacturer: string): BoardVendor {
  const m = manufacturer.toLowerCase();
  if (m.includes('msi') || m.includes('micro-star')) return 'MSI';
  if (m.includes('gigabyte')) return 'Gigabyte';
  if (m.includes('asrock')) return 'ASRock';
  return 'ASUS';
}

function StatusPill({
  label,
  value,
}: {
  label: string;
  value: boolean | null;
}) {
  return (
    <div className="flex items-center gap-1.5 rounded-kx border border-kx-border bg-kx-bg/70 px-2.5 py-1 text-[11px]">
      {value === true ? (
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
      ) : value === false ? (
        <XCircle className="h-3.5 w-3.5 text-amber-400" />
      ) : (
        <Info className="h-3.5 w-3.5 text-kx-subtle" />
      )}
      <span className="text-kx-muted">{label}:</span>
      <span
        className={cn(
          'font-mono font-semibold',
          value === true
            ? 'text-emerald-300'
            : value === false
              ? 'text-amber-300'
              : 'text-kx-subtle'
        )}
      >
        {value === true ? 'ON' : value === false ? 'OFF' : 'N/D'}
      </span>
    </div>
  );
}

export function BiosPage() {
  const [info, setInfo] = useState<BiosSystemInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [vendor, setVendor] = useState<BoardVendor>('ASUS');
  const [confirmReboot, setConfirmReboot] = useState(false);
  const [rebooting, setRebooting] = useState(false);
  const [creatingRestore, setCreatingRestore] = useState(false);
  const [checked, setChecked] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem(CHECKLIST_STORAGE_KEY) || '{}') as Record<
        string,
        boolean
      >;
    } catch {
      return {};
    }
  });

  const loadInfo = async () => {
    setLoading(true);
    try {
      const data = await window.krovex.bios.getInfo();
      setInfo(data);
      setVendor(guessVendor(data.boardManufacturer));
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Errore lettura info BIOS', 'danger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadInfo();
  }, []);

  const toggleItem = (id: string) => {
    setChecked((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const completedCount = useMemo(
    () => BIOS_SETTINGS.filter((s) => checked[s.id]).length,
    [checked]
  );

  const handleCreateRestorePoint = async () => {
    setCreatingRestore(true);
    try {
      const res = await window.krovex.bios.createRestorePoint();
      if (res.ok) {
        toast('Punto di ripristino Windows creato con successo!', 'success');
      } else {
        toast(res.error ?? 'Impossibile creare il punto di ripristino.', 'danger');
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Errore punto di ripristino', 'danger');
    } finally {
      setCreatingRestore(false);
    }
  };

  const handleReboot = async () => {
    setRebooting(true);
    try {
      const res = await window.krovex.bios.rebootToUefi();
      if (!res.ok) {
        toast(res.error ?? 'Impossibile riavviare nel BIOS.', 'danger');
        setConfirmReboot(false);
      } else {
        toast('Riavvio nel BIOS/UEFI avviato (tra 3 secondi)...', 'success');
        setConfirmReboot(false);
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Errore riavvio UEFI', 'danger');
      setConfirmReboot(false);
    } finally {
      setRebooting(false);
    }
  };

  return (
    <div className="space-y-5 pb-10">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Microchip className="h-5 w-5 text-kx-accent" />
            <h1 className="text-xl font-bold tracking-tight text-white">Guida BIOS / UEFI</h1>
            <Badge variant="neutral">Sola Lettura · Sicuro</Badge>
          </div>
          <p className="mt-1 text-xs text-kx-muted">
            Krovex non modifica mai il BIOS automaticamente: qui trovi rilevamento hardware,
            checklist gaming/bassa latenza e il riavvio 1-click nel firmware UEFI.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => void loadInfo()} disabled={loading}>
            <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
            Aggiorna
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void handleCreateRestorePoint()}
            disabled={creatingRestore}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            {creatingRestore ? 'Creazione...' : 'Punto di ripristino'}
          </Button>
          <Button variant="primary" size="sm" onClick={() => setConfirmReboot(true)}>
            <Power className="h-3.5 w-3.5" />
            Riavvia nel BIOS (UEFI)
          </Button>
        </div>
      </div>

      {/* Hardware Auto-Detection Card */}
      <Card className="p-4">
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-kx border border-kx-border bg-kx-bg/60 p-3">
            <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-kx-subtle">
              <Microchip className="h-3.5 w-3.5 text-kx-accent" />
              Scheda Madre &amp; BIOS
            </div>
            <div className="mt-1.5 text-sm font-semibold text-white">
              {loading ? 'Rilevamento...' : `${info?.boardManufacturer ?? 'N/D'} ${info?.boardModel ?? ''}`}
            </div>
            <div className="mt-0.5 font-mono text-[11px] text-kx-muted">
              BIOS: {info?.biosVersion ?? 'N/D'} · {info?.biosReleaseDate ?? 'N/D'}
            </div>
          </div>

          <div className="rounded-kx border border-kx-border bg-kx-bg/60 p-3">
            <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-kx-subtle">
              <Cpu className="h-3.5 w-3.5 text-kx-accent" />
              Processore (CPU)
            </div>
            <div className="mt-1.5 truncate text-sm font-semibold text-white" title={info?.cpuName}>
              {loading ? 'Rilevamento...' : info?.cpuName ?? 'N/D'}
            </div>
            <div className="mt-1">
              <Badge variant={info?.cpuVendor === 'amd' ? 'warning' : 'neutral'}>
                {info?.cpuVendor === 'amd'
                  ? 'AMD'
                  : info?.cpuVendor === 'intel'
                    ? 'Intel'
                    : 'Altro'}
              </Badge>
            </div>
          </div>

          <div className="rounded-kx border border-kx-border bg-kx-bg/60 p-3">
            <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-wider text-kx-subtle">
              <MemoryStick className="h-3.5 w-3.5 text-kx-accent" />
              Memoria RAM
            </div>
            <div className="mt-1.5 text-sm font-semibold text-white">
              {loading
                ? 'Rilevamento...'
                : `${info?.ramTotalGb ?? 0} GB ${info?.ramType !== 'unknown' ? info?.ramType : ''} @ ${info?.ramConfiguredSpeedMhz || info?.ramSpeedMhz || 0} MT/s`}
            </div>
            <div className="mt-0.5 font-mono text-[11px] text-kx-muted">
              {info?.ramSticks ?? 0} moduli rilevati
            </div>
          </div>
        </div>

        {/* Firmware status pills */}
        <div className="mt-3 flex flex-wrap gap-2">
          <StatusPill label="Modalità UEFI" value={info?.uefiMode ?? null} />
          <StatusPill label="Secure Boot" value={info?.secureBootEnabled ?? null} />
          <StatusPill label="TPM 2.0" value={info?.tpmPresent ?? null} />
          <StatusPill label="Virtualization (VT-x/SVM)" value={info?.virtualizationEnabled ?? null} />
        </div>

        {/* XMP / EXPO alert */}
        {info && (
          <div
            className={cn(
              'mt-3 flex items-start gap-2.5 rounded-kx border p-3 text-xs',
              info.xmpLikelyDisabled
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
            )}
          >
            {info.xmpLikelyDisabled ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            ) : (
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            )}
            <div>
              <div className="font-semibold">
                {info.xmpLikelyDisabled
                  ? 'Attenzione: XMP / EXPO sembra disattivato'
                  : 'Stato velocità RAM'}
              </div>
              <p className="mt-0.5 opacity-90">{info.xmpNote}</p>
            </div>
          </div>
        )}
      </Card>

      {/* Safety Warning Banner */}
      <Card className="border-amber-500/35 bg-amber-500/5 p-4">
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <div className="space-y-1 text-xs text-amber-100/90">
            <div className="font-semibold text-amber-300">Avvisi di sicurezza prima di entrare nel BIOS</div>
            <ul className="list-disc space-y-0.5 pl-4 text-kx-text/85">
              <li>Cambia <strong>una voce alla volta</strong> e testa la stabilità in Windows prima di farne altre.</li>
              <li>Salva il tuo <strong>profilo BIOS attuale</strong> (Tools / Save Profile) prima di iniziare.</li>
              <li>Non toccare i voltaggi manualmente se non sai esattamente cosa stai facendo.</li>
              <li>
                Se il PC non si avvia dopo una modifica: spegni l’alimentatore, premi il tasto{' '}
                <strong>Clear CMOS</strong> (o rimuovi la batteria CR2032 sulla scheda madre per 2 minuti) per ripristinare i valori di fabbrica.
              </li>
            </ul>
          </div>
        </div>
      </Card>

      {/* Vendor selector + progress */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 rounded-kx border border-kx-border bg-kx-surface p-1">
          {(['ASUS', 'MSI', 'Gigabyte', 'ASRock'] as BoardVendor[]).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setVendor(b)}
              className={cn(
                'rounded-kx px-3 py-1.5 text-xs font-medium transition-colors',
                vendor === b
                  ? 'bg-kx-accent text-white'
                  : 'text-kx-muted hover:bg-kx-surface-hover hover:text-kx-text'
              )}
            >
              {b}
            </button>
          ))}
        </div>

        <div className="font-mono text-xs text-kx-muted">
          Checklist completata:{' '}
          <span className="font-semibold text-white">
            {completedCount}/{BIOS_SETTINGS.length}
          </span>
        </div>
      </div>

      {/* Checklist items */}
      <div className="grid gap-3">
        {BIOS_SETTINGS.map((item, idx) => {
          const done = Boolean(checked[item.id]);
          return (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.03, duration: 0.2 }}
            >
              <Card
                className={cn(
                  'p-4 transition-colors',
                  done && 'border-emerald-500/35 bg-emerald-500/[0.04]'
                )}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={done}
                    onChange={() => toggleItem(item.id)}
                    aria-label={`Segna ${item.title} come controllato`}
                    className="mt-1 h-4 w-4 cursor-pointer accent-[#FF4B2B]"
                  />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          'text-sm font-semibold',
                          done ? 'text-emerald-200 line-through opacity-80' : 'text-white'
                        )}
                      >
                        {item.title}
                      </span>
                      <Badge variant={item.impact === 'Alto' ? 'accent' : item.impact === 'Sicurezza' ? 'warning' : 'neutral'}>
                        {item.category}
                      </Badge>
                      <span className="font-mono text-[11px] text-emerald-300">
                        Consigliato: {item.recommended}
                      </span>
                    </div>
                    <p className="text-xs text-kx-muted">{item.summary}</p>
                    <div className="rounded-kx border border-kx-border/80 bg-kx-bg/80 px-2.5 py-1.5 font-mono text-[11px] text-kx-text">
                      <span className="mr-1.5 text-kx-accent">{vendor}:</span>
                      {item.paths[vendor]}
                    </div>
                    {item.warning && (
                      <div className="flex items-center gap-1.5 text-[11px] text-amber-300/90">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span>{item.warning}</span>
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            </motion.div>
          );
        })}
      </div>

      {/* Confirmation modal for UEFI Reboot */}
      {confirmReboot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <Card className="w-full max-w-md border-kx-accent/40 p-5">
            <div className="flex items-center gap-2.5 text-white">
              <Power className="h-5 w-5 text-kx-accent" />
              <h2 className="text-base font-bold">Riavviare subito nel BIOS/UEFI?</h2>
            </div>
            <p className="mt-2 text-xs text-kx-muted">
              Windows si riavvierà tra 3 secondi entrando direttamente nelle impostazioni firmware
              UEFI (equivalente a <code className="text-kx-text">shutdown /r /fw /t 3</code>).
              Salva tutti i file aperti prima di confermare.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setConfirmReboot(false)} disabled={rebooting}>
                Annulla
              </Button>
              <Button variant="primary" size="sm" onClick={() => void handleReboot()} disabled={rebooting}>
                {rebooting ? 'Avvio...' : 'Conferma e riavvia'}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
