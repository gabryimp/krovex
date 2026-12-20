import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  Bluetooth,
  BookOpenCheck,
  CheckCircle2,
  Cpu,
  ExternalLink,
  HardDrive,
  Microchip,
  Monitor,
  Network,
  Printer,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Volume2,
  Wrench,
} from 'lucide-react';
import { Badge, Button, Card, toast } from '@/components/ui';
import { cn } from '@/lib/cn';
import { BiosPage } from '@/pages/BiosPage';

type SystemToolId =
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

interface ChecklistItem {
  id: string;
  title: string;
  detail: string;
  tip?: string;
  tool?: SystemToolId;
  toolLabel?: string;
}

interface ChecklistGroup {
  id: string;
  title: string;
  desc: string;
  icon: typeof Cpu;
  accent: string;
  items: ChecklistItem[];
}

const STORAGE_KEY = 'krovex_maintenance_guide_v1';

const CHECKLIST_GROUPS: ChecklistGroup[] = [
  {
    id: 'drivers',
    title: '1. Driver & Aggiornamenti',
    desc: 'Base solida e stabile prima di applicare tweak o giocare.',
    icon: Cpu,
    accent: 'text-kx-accent',
    items: [
      {
        id: 'drv_chipset',
        title: 'Installa i driver Chipset ufficiali (AMD / Intel)',
        detail:
          'Scaricali sempre direttamente dal sito AMD o Intel (non affidarti solo a Windows Update). Migliora scheduling CPU e porte USB.',
        tool: 'device_manager',
        toolLabel: 'Apri Gestione Dispositivi',
      },
      {
        id: 'drv_gpu',
        title: 'Aggiorna driver GPU (NVIDIA / AMD / Intel)',
        detail:
          'Usa NVIDIA App / AMD Adrenalin / Intel Driver Assistant. Se hai problemi grafici o cali FPS improvvisi, fai una pulizia completa con DDU in Modalità Provvisoria.',
      },
      {
        id: 'drv_winupdate',
        title: 'Completa Windows Update e riavvii in sospeso',
        detail:
          'Aggiornamenti fermi a metà possono tenere attivi processi in background e causare micro-stuttering.',
        tool: 'windows_update',
        toolLabel: 'Apri Windows Update',
      },
      {
        id: 'drv_ssd',
        title: 'Controlla firmware SSD/NVMe',
        detail:
          'Usa il software del produttore (Samsung Magician, WD Dashboard, Crucial Storage Executive) per verificare salute e firmware del disco.',
      },
    ],
  },
  {
    id: 'bluetooth',
    title: '2. Bluetooth & Periferiche Wireless',
    desc: 'Evita disconnessioni di cuffie, controller, mouse e tastiere.',
    icon: Bluetooth,
    accent: 'text-sky-400',
    items: [
      {
        id: 'bt_power',
        title: 'Disattiva risparmio energetico sulle porte USB / Bluetooth',
        detail:
          'In Gestione Dispositivi → Controller USB / Bluetooth → Proprietà → Risparmio energia, togli la spunta da "Consenti al computer di spegnere il dispositivo".',
        tool: 'device_manager',
        toolLabel: 'Apri Gestione Dispositivi',
      },
      {
        id: 'bt_dongle',
        title: 'Evita interferenze 2.4 GHz (USB 2.0 vs USB 3.0)',
        detail:
          'Le porte USB 3.0 possono disturbare i dongle wireless 2.4 GHz di mouse e cuffie. Usa una porta USB 2.0 oppure una prolunga vicina al mousepad.',
      },
      {
        id: 'bt_ghost',
        title: 'Rimuovi dispositivi Bluetooth bloccati o duplicati',
        detail:
          'Se cuffie o controller non si riconnettono più, rimuovili dalle impostazioni Bluetooth e rifai l’abbinamento pulito.',
        tool: 'bluetooth',
        toolLabel: 'Apri Bluetooth',
      },
    ],
  },
  {
    id: 'printers',
    title: '3. Stampanti & Spooler',
    desc: 'Sblocca code di stampa ferme e ripulisci driver vecchi.',
    icon: Printer,
    accent: 'text-emerald-400',
    items: [
      {
        id: 'prn_duplicates',
        title: 'Rimuovi stampanti fantasma o offline duplicate',
        detail:
          'Elimina vecchie stampanti non più usate per tenere pulito il sistema e velocizzare l’apertura delle finestre di stampa.',
        tool: 'printers',
        toolLabel: 'Apri Stampanti',
      },
      {
        id: 'prn_drivers',
        title: 'Usa driver ufficiali del produttore (non generici)',
        detail:
          'HP, Epson, Canon e Brother funzionano molto meglio con il driver completo ufficiale rispetto al driver generico Windows IPP.',
      },
      {
        id: 'prn_spooler',
        title: 'Sblocca coda di stampa ferma (Spooler)',
        detail:
          'Se un documento rimane incastrato in stampa, usa il pulsante "Riavvia Spooler" qui sotto per sbloccare subito il servizio.',
        tip: 'Se giochi soltanto e non usi stampanti, puoi mettere il servizio Spooler su "Manuale".',
      },
    ],
  },
  {
    id: 'display_audio_net',
    title: '4. Monitor, Audio & Rete Base',
    desc: 'Controlli rapidi spesso dimenticati che fanno una differenza enorme.',
    icon: Monitor,
    accent: 'text-amber-400',
    items: [
      {
        id: 'mon_hz',
        title: 'Imposta la frequenza massima (Hz) del monitor',
        detail:
          'Verifica in Impostazioni Schermo → Schermo avanzato di non essere bloccato a 60 Hz su un monitor 144/165/240 Hz.',
        tool: 'display',
        toolLabel: 'Apri Schermo',
      },
      {
        id: 'aud_format',
        title: 'Imposta audio a 24-bit / 48000 Hz e disattiva effetti inutili',
        detail:
          'Standard consigliato per gaming e Discord: evita crackling, distorsioni e ritardi audio.',
        tool: 'sound',
        toolLabel: 'Apri Audio',
      },
      {
        id: 'net_link',
        title: 'Controlla velocità link Ethernet (1 Gbps vs 100 Mbps)',
        detail:
          'Un cavo Ethernet difettoso può limitare la linea a 100 Mbps invece di 1000/2500 Mbps. Controlla lo stato della scheda di rete.',
        tool: 'network',
        toolLabel: 'Apri Rete',
      },
    ],
  },
];

const QUICK_TOOLS: Array<{ id: SystemToolId; label: string; icon: typeof Wrench }> = [
  { id: 'device_manager', label: 'Gestione Dispositivi', icon: Wrench },
  { id: 'windows_update', label: 'Windows Update', icon: RefreshCw },
  { id: 'bluetooth', label: 'Bluetooth & Dispositivi', icon: Bluetooth },
  { id: 'printers', label: 'Stampanti & Scanner', icon: Printer },
  { id: 'display', label: 'Impostazioni Schermo', icon: Monitor },
  { id: 'sound', label: 'Audio', icon: Volume2 },
  { id: 'network', label: 'Rete Ethernet', icon: Network },
];

const LEGACY_PANELS: Array<{ id: SystemToolId; label: string; cmd: string }> = [
  { id: 'legacy_sound', label: 'Audio Classico', cmd: 'mmsys.cpl' },
  { id: 'legacy_network', label: 'Connessioni di Rete', cmd: 'ncpa.cpl' },
  { id: 'legacy_mouse', label: 'Proprietà Mouse', cmd: 'main.cpl' },
  { id: 'legacy_power', label: 'Risparmio Energia', cmd: 'powercfg.cpl' },
  { id: 'legacy_programs', label: 'Programmi e Funzionalità', cmd: 'appwiz.cpl' },
  { id: 'legacy_system', label: 'Proprietà di Sistema', cmd: 'sysdm.cpl' },
  { id: 'legacy_restore', label: 'Ripristino Sistema', cmd: 'rstrui.exe' },
  { id: 'legacy_firewall', label: 'Windows Firewall', cmd: 'wf.msc' },
  { id: 'legacy_compmgmt', label: 'Gestione Computer', cmd: 'compmgmt.msc' },
  { id: 'control_panel', label: 'Pannello di Controllo', cmd: 'control.exe' },
];

export function GuidePage() {
  const [activeTab, setActiveTab] = useState<'maintenance' | 'bios'>('maintenance');
  const [checked, setChecked] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') as Record<string, boolean>;
    } catch {
      return {};
    }
  });
  const [spoolerBusy, setSpoolerBusy] = useState(false);
  const [restorePointBusy, setRestorePointBusy] = useState(false);
  const [diagBusy, setDiagBusy] = useState(false);
  const [diag, setDiag] = useState<{
    wheaErrorCount7d: number | null;
    disks: Array<{ name: string; health: string; mediaType: string; sizeGb: number; tempC: number | null }>;
    netAdapters: Array<{ name: string; linkSpeed: string; isSlowEthernet: boolean }>;
    checkedAt: string;
    error?: string;
  } | null>(null);

  const handleRunDiagnostics = async () => {
    setDiagBusy(true);
    try {
      const res = await window.krovex.bios.runDiagnostics();
      setDiag(res);
      if (res.error) {
        toast(res.error, 'danger');
      } else {
        toast('Diagnostica hardware completata!', 'success');
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Errore diagnostica', 'danger');
    } finally {
      setDiagBusy(false);
    }
  };

  const allItems = useMemo(() => CHECKLIST_GROUPS.flatMap((g) => g.items), []);
  const doneCount = useMemo(
    () => allItems.filter((i) => checked[i.id]).length,
    [allItems, checked]
  );
  const pct = Math.round((doneCount / allItems.length) * 100);

  const toggle = (id: string) => {
    setChecked((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const resetAll = () => {
    setChecked({});
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const openTool = async (tool: SystemToolId) => {
    const res = await window.krovex.bios.openSystemTool(tool);
    if (!res.ok) {
      toast(res.error ?? 'Impossibile aprire lo strumento di Windows.', 'danger');
    }
  };

  const handleCreateRestorePoint = async () => {
    setRestorePointBusy(true);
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
      setRestorePointBusy(false);
    }
  };

  const handleRestartSpooler = async () => {
    setSpoolerBusy(true);
    try {
      const res = await window.krovex.bios.restartPrintSpooler();
      if (res.ok) {
        toast('Spooler di stampa riavviato con successo!', 'success');
      } else {
        toast(res.error ?? 'Impossibile riavviare lo Spooler.', 'danger');
      }
    } finally {
      setSpoolerBusy(false);
    }
  };

  return (
    <div className="space-y-5 pb-10">
      {/* Top Tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-kx border border-kx-border bg-kx-surface p-1">
          <button
            type="button"
            onClick={() => setActiveTab('maintenance')}
            className={cn(
              'inline-flex items-center gap-2 rounded-kx px-3.5 py-1.5 text-xs font-semibold transition-colors',
              activeTab === 'maintenance'
                ? 'bg-kx-accent text-white shadow-sm'
                : 'text-kx-muted hover:bg-kx-surface-hover hover:text-kx-text'
            )}
          >
            <BookOpenCheck className="h-3.5 w-3.5" />
            Manutenzione &amp; Diagnostica
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('bios')}
            className={cn(
              'inline-flex items-center gap-2 rounded-kx px-3.5 py-1.5 text-xs font-semibold transition-colors',
              activeTab === 'bios'
                ? 'bg-kx-accent text-white shadow-sm'
                : 'text-kx-muted hover:bg-kx-surface-hover hover:text-kx-text'
            )}
          >
            <Microchip className="h-3.5 w-3.5" />
            Guida BIOS / UEFI
          </button>
        </div>
      </div>

      {activeTab === 'bios' ? (
        <BiosPage />
      ) : (
        <>
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <BookOpenCheck className="h-5 w-5 text-kx-accent" />
            <h1 className="text-xl font-bold tracking-tight text-white">
              Guide &amp; Check Manutenzione PC
            </h1>
            <Badge variant="neutral">
              {doneCount}/{allItems.length} completate
            </Badge>
          </div>
          <p className="mt-1 text-xs text-kx-muted">
            Checklist pratica di tutto ciò che conviene verificare su Windows: driver, Bluetooth,
            stampanti, audio, monitor e rete — con scorciatoie 1-click.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void handleCreateRestorePoint()}
            disabled={restorePointBusy}
          >
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            {restorePointBusy ? 'Creazione...' : 'Crea Punto di Ripristino'}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void handleRestartSpooler()}
            disabled={spoolerBusy}
          >
            <Printer className="h-3.5 w-3.5" />
            {spoolerBusy ? 'Riavvio...' : 'Riavvia Spooler Stampa'}
          </Button>
          {doneCount > 0 && (
            <Button variant="ghost" size="sm" onClick={resetAll}>
              <RotateCcw className="h-3.5 w-3.5" />
              Azzera spunte
            </Button>
          )}
        </div>
      </div>

      {/* Progress bar */}
      <Card className="p-4">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-white">Avanzamento manutenzione PC</span>
          <span className="font-mono text-kx-accent">{pct}%</span>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-kx-bg">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              'h-full rounded-full',
              pct === 100 ? 'bg-emerald-500' : 'bg-kx-accent'
            )}
          />
        </div>
      </Card>

      {/* Real Hardware Diagnostics (WHEA / SSD / Ethernet) */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-kx-accent" />
            <div>
              <h2 className="text-sm font-bold text-white">
                Diagnostica Reale (WHEA · SSD/NVMe · Link Ethernet)
              </h2>
              <p className="text-[11px] text-kx-muted">
                Controlla errori hardware degli ultimi 7 giorni, salute/temperatura dischi e se la
                LAN è bloccata a 100 Mbps.
              </p>
            </div>
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={() => void handleRunDiagnostics()}
            disabled={diagBusy}
          >
            <RefreshCw className={cn('h-3.5 w-3.5', diagBusy && 'animate-spin')} />
            {diagBusy ? 'Scansione...' : 'Avvia Diagnostica'}
          </Button>
        </div>

        {diag && (
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {/* WHEA */}
            <div className="rounded-kx border border-kx-border bg-kx-bg/60 p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-kx-subtle">
                Errori WHEA (7 giorni)
              </div>
              <div
                className={cn(
                  'mt-1 font-mono text-lg font-bold',
                  diag.wheaErrorCount7d === 0
                    ? 'text-emerald-400'
                    : diag.wheaErrorCount7d && diag.wheaErrorCount7d > 0
                      ? 'text-amber-400'
                      : 'text-white'
                )}
              >
                {diag.wheaErrorCount7d ?? 'N/D'}
              </div>
              <p className="mt-0.5 text-[11px] text-kx-muted">
                {diag.wheaErrorCount7d === 0
                  ? 'Nessun errore hardware rilevato.'
                  : diag.wheaErrorCount7d && diag.wheaErrorCount7d > 0
                    ? 'Possibile instabilità XMP/EXPO/OC.'
                    : 'Avvia come Admin per leggere gli eventi.'}
              </p>
            </div>

            {/* Disks */}
            <div className="rounded-kx border border-kx-border bg-kx-bg/60 p-3">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-kx-subtle">
                <HardDrive className="h-3 w-3 text-kx-accent" />
                Salute SSD / Dischi
              </div>
              <div className="mt-1.5 space-y-1 text-[11px]">
                {diag.disks.length === 0 ? (
                  <span className="text-kx-muted">Nessun disco letto.</span>
                ) : (
                  diag.disks.map((d, i) => (
                    <div key={i} className="flex items-center justify-between gap-2">
                      <span className="truncate text-kx-text" title={d.name}>
                        {d.name}
                      </span>
                      <span className="shrink-0 font-mono text-emerald-400">
                        {d.health}
                        {d.tempC ? ` · ${d.tempC}°C` : ''}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Ethernet */}
            <div className="rounded-kx border border-kx-border bg-kx-bg/60 p-3">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-kx-subtle">
                <Network className="h-3 w-3 text-kx-accent" />
                Link Rete Attivi
              </div>
              <div className="mt-1.5 space-y-1 text-[11px]">
                {diag.netAdapters.length === 0 ? (
                  <span className="text-kx-muted">Nessuna scheda attiva.</span>
                ) : (
                  diag.netAdapters.map((n, i) => (
                    <div key={i} className="flex items-center justify-between gap-2">
                      <span className="truncate text-kx-text">{n.name}</span>
                      <span
                        className={cn(
                          'shrink-0 font-mono font-semibold',
                          n.isSlowEthernet ? 'text-amber-400' : 'text-emerald-400'
                        )}
                      >
                        {n.linkSpeed}
                        {n.isSlowEthernet && ' '}
                        {n.isSlowEthernet && <AlertTriangle className="inline h-3 w-3" />}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* 1-Click Windows Shortcuts */}
      <Card className="p-4">
        <div className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-kx-subtle">
          Scorciatoie rapide di Windows
        </div>
        <div className="flex flex-wrap gap-2">
          {QUICK_TOOLS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => void openTool(t.id)}
                className="inline-flex items-center gap-2 rounded-kx border border-kx-border bg-kx-bg/70 px-3 py-1.5 text-xs font-medium text-kx-text transition-colors hover:border-kx-accent/45 hover:bg-kx-surface-hover hover:text-white"
              >
                <Icon className="h-3.5 w-3.5 text-kx-accent" />
                {t.label}
                <ExternalLink className="h-3 w-3 text-kx-subtle" />
              </button>
            );
          })}
        </div>

        <div className="mt-4 border-t border-kx-border/70 pt-3">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-kx-subtle">
            Pannelli Classici di Windows (Legacy)
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {LEGACY_PANELS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => void openTool(p.id)}
                className="flex flex-col items-start rounded-kx border border-kx-border bg-kx-bg/60 px-2.5 py-2 text-left transition-colors hover:border-kx-accent/45 hover:bg-kx-surface-hover"
              >
                <span className="text-[11px] font-semibold text-white">{p.label}</span>
                <span className="font-mono text-[10px] text-kx-subtle">{p.cmd}</span>
              </button>
            ))}
          </div>
        </div>
      </Card>

      {/* Checklist Groups */}
      <div className="space-y-4">
        {CHECKLIST_GROUPS.map((group) => {
          const Icon = group.icon;
          const groupDone = group.items.filter((i) => checked[i.id]).length;
          return (
            <Card key={group.id} className="p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Icon className={cn('h-4 w-4', group.accent)} />
                  <div>
                    <h2 className="text-sm font-bold text-white">{group.title}</h2>
                    <p className="text-[11px] text-kx-muted">{group.desc}</p>
                  </div>
                </div>
                <span className="font-mono text-[11px] text-kx-muted">
                  {groupDone}/{group.items.length}
                </span>
              </div>

              <div className="space-y-2">
                {group.items.map((item) => {
                  const done = Boolean(checked[item.id]);
                  return (
                    <div
                      key={item.id}
                      className={cn(
                        'flex items-start gap-3 rounded-kx border p-3 transition-colors',
                        done
                          ? 'border-emerald-500/35 bg-emerald-500/[0.05]'
                          : 'border-kx-border bg-kx-bg/50'
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={done}
                        onChange={() => toggle(item.id)}
                        aria-label={item.title}
                        className="mt-0.5 h-4 w-4 cursor-pointer accent-[#FF4B2B]"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={cn(
                              'text-xs font-semibold',
                              done ? 'text-emerald-200 line-through opacity-80' : 'text-white'
                            )}
                          >
                            {item.title}
                          </span>
                          {done && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />}
                        </div>
                        <p className="text-[11px] leading-relaxed text-kx-muted">{item.detail}</p>
                        {item.tip && (
                          <p className="text-[11px] text-amber-300/90">Tip: {item.tip}</p>
                        )}
                        {item.tool && item.toolLabel && (
                          <button
                            type="button"
                            onClick={() => void openTool(item.tool!)}
                            className="mt-1 inline-flex items-center gap-1.5 rounded border border-kx-border bg-kx-surface px-2 py-1 text-[10px] font-medium text-kx-text hover:border-kx-accent/50 hover:text-white"
                          >
                            <ExternalLink className="h-3 w-3 text-kx-accent" />
                            {item.toolLabel}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          );
        })}
      </div>
        </>
      )}
    </div>
  );
}
