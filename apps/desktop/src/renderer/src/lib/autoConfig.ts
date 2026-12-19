import type {
  BoostPreset,
  DnsBenchmarkEntry,
  GameEntry,
  SystemSummary,
  TweakWithState,
} from '@krovex/shared';
import { BUILTIN_PRESETS, FIVEM_PRESET_ID } from '@/data/builtinPresets';

/**
 * Krovex AI Auto-Config Engine.
 *
 * Deterministic, explainable rule engine: every catalog tweak receives an
 * include/exclude decision plus a translatable reason key. It never proposes
 * anything that touches FiveM PC-Check services, Defender, UAC or HVCI (those
 * are not in the catalog and are hard-blocked by the helper anyway).
 */

export type AutoConfigGameId =
  | 'preset.fivem'
  | 'preset.cs2'
  | 'preset.valorant'
  | 'preset.fortnite'
  | 'preset.warzone'
  | 'preset.minecraft';

export const AUTO_CONFIG_GAME_IDS: AutoConfigGameId[] = [
  'preset.fivem',
  'preset.cs2',
  'preset.valorant',
  'preset.fortnite',
  'preset.warzone',
  'preset.minecraft',
];

const GAME_MATCHERS: Array<{ id: AutoConfigGameId; match: RegExp }> = [
  { id: 'preset.fivem', match: /fivem|citizenfx/i },
  { id: 'preset.cs2', match: /counter[-\s]*strike|\bcs2\b|csgo/i },
  { id: 'preset.valorant', match: /valorant/i },
  { id: 'preset.fortnite', match: /fortnite/i },
  { id: 'preset.warzone', match: /warzone|call of duty|\bcod\b/i },
  { id: 'preset.minecraft', match: /minecraft|javaw/i },
];

export function detectGamePresetIds(games: GameEntry[]): AutoConfigGameId[] {
  const found = new Set<AutoConfigGameId>();
  for (const game of games) {
    const haystack = `${game.name} ${game.exeName ?? ''}`;
    for (const m of GAME_MATCHERS) {
      if (m.match.test(haystack)) found.add(m.id);
    }
  }
  return AUTO_CONFIG_GAME_IDS.filter((id) => found.has(id));
}

/** Translatable reason identifiers (see i18n `autoconfig.reasons.*`). */
export type AutoConfigReason =
  | 'baseLatency'
  | 'basePrivacy'
  | 'baseNetwork'
  | 'win11Only'
  | 'needsWin11'
  | 'competitiveInput'
  | 'noCompetitiveGame'
  | 'laptopBattery'
  | 'desktopPower'
  | 'ramEnough'
  | 'ramTooLow'
  | 'lowRamVisuals'
  | 'visualsNotNeeded'
  | 'gpuScheduling'
  | 'gpuUnknown'
  | 'mpoStutter'
  | 'amdOnly'
  | 'amdDetected'
  | 'wiredOnly'
  | 'wiredDetected'
  | 'fiveMSafe'
  | 'advancedManual'
  | 'alreadyApplied'
  | 'unsupported'
  | 'dnsFastest'
  | 'dnsNotFastest'
  | 'dnsNoBenchmark'
  | 'notNeeded'
  | 'diskWrites'
  | 'cs2Only'
  | 'noGamesSelected'
  | 'svchostRam32'
  | 'svchostRam16'
  | 'svchostUse32'
  | 'intelHybridDetected'
  | 'intelHybridOnly'
  | 'dualCcdX3dDetected'
  | 'dualCcdX3dOnly'
  | 'schedulerAlt';

export interface AutoConfigItem {
  tweakId: string;
  title: string;
  risk: TweakWithState['risk'];
  category: TweakWithState['category'];
  include: boolean;
  alreadyApplied: boolean;
  requiresReboot: boolean;
  reason: AutoConfigReason;
}

export interface AutoConfigInput {
  summary: SystemSummary;
  tweaks: TweakWithState[];
  selectedGames: AutoConfigGameId[];
  dnsResults: DnsBenchmarkEntry[] | null;
}

export interface AutoConfigPlan {
  fiveMSafeMode: boolean;
  competitive: boolean;
  gpuPresetId: string | null;
  boostPreset: BoostPreset;
  dnsTweakId: string | null;
  dnsName: string | null;
  items: AutoConfigItem[];
  /** Tweaks that will actually be applied (included and not yet applied). */
  toApply: string[];
  rebootNeeded: boolean;
  /** Rough 0-100 "optimization coverage" before and after the plan. */
  scoreBefore: number;
  scoreAfter: number;
}

const DNS_TWEAKS: Array<{ tweakId: string; primary: string }> = [
  { tweakId: 'net.dns_cloudflare', primary: '1.1.1.1' },
  { tweakId: 'net.dns_google', primary: '8.8.8.8' },
  { tweakId: 'net.dns_quad9', primary: '9.9.9.9' },
];

const COMPETITIVE_GAMES: AutoConfigGameId[] = [
  'preset.cs2',
  'preset.valorant',
  'preset.fortnite',
  'preset.warzone',
];

type Decision = { include: boolean; reason: AutoConfigReason };

export function buildAutoConfigPlan(input: AutoConfigInput): AutoConfigPlan {
  const { summary, tweaks, selectedGames, dnsResults } = input;
  const games = new Set(selectedGames);
  const fiveMSafeMode = games.has(FIVEM_PRESET_ID as AutoConfigGameId);
  const competitive = COMPETITIVE_GAMES.some((g) => games.has(g));
  const anyGame = games.size > 0;
  const win11 = summary.osBuildNumber >= 22000;
  const laptop = summary.isLaptop;
  const wired = summary.networkType === 'wired';
  const ram = summary.ramTotalGb;
  const vendor = summary.gpuVendor;
  const cpuBrand = summary.cpuBrand || '';
  const isIntelHybrid =
    /intel/i.test(cpuBrand) && /(12\d{3}|13\d{3}|14\d{3}|core.*ultra)/i.test(cpuBrand);
  const isDualCcdX3d = /(7900X3D|7950X3D|9900X3D|9950X3D)/i.test(cpuBrand);

  // Fastest benchmarked DNS among the ones Krovex can apply via catalog tweaks.
  let dnsTweakId: string | null = null;
  let dnsName: string | null = null;
  if (dnsResults && dnsResults.length > 0) {
    const candidates = dnsResults
      .filter((d) => d.avgMs !== null && d.successRate >= 80)
      .map((d) => ({ d, tweak: DNS_TWEAKS.find((x) => x.primary === d.primary) }))
      .filter((x): x is { d: DnsBenchmarkEntry; tweak: { tweakId: string; primary: string } } =>
        Boolean(x.tweak)
      )
      .sort((a, b) => (a.d.avgMs ?? 9999) - (b.d.avgMs ?? 9999));
    if (candidates[0]) {
      dnsTweakId = candidates[0].tweak.tweakId;
      dnsName = candidates[0].d.name;
    }
  }

  const decide = (t: TweakWithState): Decision => {
    switch (t.id) {
      // ── Universal safe base ──────────────────────────────────────────────
      case 'perf.power_plan_high':
      case 'perf.game_mode_on':
      case 'perf.disable_game_dvr':
      case 'perf.startup_delay_zero':
      case 'perf.disable_accessibility_popups':
      case 'perf.disable_background_uwp_apps':
      case 'perf.mmcss_audio_priority':
      case 'perf.block_wu_drivers':
      case 'perf.block_wpbt_injection':
      case 'perf.disable_xbox_controller_bar':
      case 'perf.enable_long_paths':
      case 'perf.taskbar_end_task':
        return { include: true, reason: 'baseLatency' };
      case 'perf.svchost_split_32gb':
        return ram >= 31
          ? { include: true, reason: 'svchostRam32' }
          : { include: false, reason: 'ramTooLow' };
      case 'perf.svchost_split_16gb':
        if (ram >= 31) return { include: false, reason: 'svchostUse32' };
        return ram >= 15.5
          ? { include: true, reason: 'svchostRam16' }
          : { include: false, reason: 'ramTooLow' };
      case 'perf.intel_prefer_pcores':
        if (!win11) return { include: false, reason: 'needsWin11' };
        return isIntelHybrid
          ? { include: true, reason: 'intelHybridDetected' }
          : { include: false, reason: 'intelHybridOnly' };
      case 'perf.amd_x3d_dual_ccd_fix':
        return isDualCcdX3d
          ? { include: true, reason: 'dualCcdX3dDetected' }
          : { include: false, reason: 'dualCcdX3dOnly' };
      case 'perf.scheduler_quantum_0x24':
        return competitive
          ? { include: true, reason: 'competitiveInput' }
          : { include: false, reason: 'noCompetitiveGame' };
      case 'perf.scheduler_quantum_0x26':
      case 'perf.scheduler_quantum_0x28':
        return { include: false, reason: 'schedulerAlt' };
      case 'perf.disable_timer_coalescing':
      case 'perf.dwm_low_latency':
        if (laptop) return { include: false, reason: 'laptopBattery' };
        return competitive
          ? { include: true, reason: 'desktopPower' }
          : { include: false, reason: 'noCompetitiveGame' };
      case 'perf.nvidia_disable_dynamic_pstate':
        return { include: false, reason: 'advancedManual' };
      case 'perf.ntfs_disable_last_access':
        return { include: true, reason: 'diskWrites' };
      case 'net.tcp_safe_defaults':
      case 'net.qos_zero_reserved':
      case 'net.disable_delivery_opt_p2p':
        return { include: true, reason: 'baseNetwork' };
      case 'priv.disable_windows_tips':
      case 'priv.chrome_search_bg_off':
      case 'priv.debloat_policies':
      case 'priv.disable_advertising_id':
      case 'priv.disable_bing_feeds':
        return { include: true, reason: 'basePrivacy' };
      case 'perf.windowed_flip_model':
        return win11 ? { include: true, reason: 'win11Only' } : { include: false, reason: 'needsWin11' };

      // ── Laptop vs desktop power ──────────────────────────────────────────
      case 'perf.disable_power_throttling':
      case 'perf.usb_pcie_power_off':
        return laptop
          ? { include: false, reason: 'laptopBattery' }
          : { include: true, reason: 'desktopPower' };

      // ── Input ────────────────────────────────────────────────────────────
      case 'perf.disable_mouse_accel':
        return competitive || games.has('preset.minecraft')
          ? { include: true, reason: 'competitiveInput' }
          : { include: false, reason: anyGame ? 'noCompetitiveGame' : 'noGamesSelected' };

      // ── Visual load (only on weak machines or Minecraft) ────────────────
      case 'perf.disable_transparency_delays':
        return ram <= 8 || games.has('preset.minecraft')
          ? { include: true, reason: 'lowRamVisuals' }
          : { include: false, reason: 'visualsNotNeeded' };
      case 'perf.reduce_visual_effects':
        return ram <= 8 || summary.cpuPhysicalCores <= 4
          ? { include: true, reason: 'lowRamVisuals' }
          : { include: false, reason: 'visualsNotNeeded' };

      // ── Advanced competitive (blocked in FiveM Safe Mode) ───────────────
      case 'perf.mmcss_gaming':
        return anyGame
          ? { include: true, reason: 'competitiveInput' }
          : { include: false, reason: 'noGamesSelected' };
      case 'perf.core_parking_off':
        if (laptop) return { include: false, reason: 'laptopBattery' };
        return competitive
          ? { include: true, reason: 'desktopPower' }
          : { include: false, reason: 'noCompetitiveGame' };
      case 'perf.global_timer_resolution':
        if (!win11) return { include: false, reason: 'needsWin11' };
        return competitive || games.has('preset.minecraft')
          ? { include: true, reason: 'win11Only' }
          : { include: false, reason: 'noCompetitiveGame' };
      case 'perf.memory_kernel_ram':
        return ram >= 15.5
          ? { include: anyGame, reason: anyGame ? 'ramEnough' : 'noGamesSelected' }
          : { include: false, reason: 'ramTooLow' };
      case 'perf.hw_gpu_scheduling':
        return vendor === 'unknown'
          ? { include: false, reason: 'gpuUnknown' }
          : { include: anyGame, reason: anyGame ? 'gpuScheduling' : 'noGamesSelected' };
      case 'perf.disable_mpo':
        return vendor === 'nvidia' || vendor === 'amd'
          ? { include: anyGame, reason: anyGame ? 'mpoStutter' : 'noGamesSelected' }
          : { include: false, reason: 'gpuUnknown' };
      case 'perf.amd_ulps_off':
        return vendor === 'amd'
          ? { include: true, reason: 'amdDetected' }
          : { include: false, reason: 'amdOnly' };
      case 'net.disable_nagle':
        return competitive || games.has('preset.minecraft')
          ? { include: true, reason: 'competitiveInput' }
          : { include: false, reason: 'noCompetitiveGame' };
      case 'net.afd_fast_send':
      case 'net.disable_rsc':
        if (!wired) return { include: false, reason: 'wiredOnly' };
        return competitive
          ? { include: true, reason: 'wiredDetected' }
          : { include: false, reason: 'noCompetitiveGame' };
      case 'net.tcp_low_latency_extra':
        return games.has('preset.cs2')
          ? { include: true, reason: 'cs2Only' }
          : { include: false, reason: 'cs2Only' };

      // ── DNS: only the benchmark winner ───────────────────────────────────
      case 'net.dns_cloudflare':
      case 'net.dns_google':
      case 'net.dns_quad9':
        if (!dnsTweakId) return { include: false, reason: 'dnsNoBenchmark' };
        return t.id === dnsTweakId
          ? { include: true, reason: 'dnsFastest' }
          : { include: false, reason: 'dnsNotFastest' };

      // ── Manual-only / not needed ─────────────────────────────────────────
      case 'perf.input_queue_size':
      case 'perf.disable_fso_global':
      case 'net.tcp_ctcp':
        return { include: false, reason: 'advancedManual' };
      default:
        return { include: false, reason: 'notNeeded' };
    }
  };

  const items: AutoConfigItem[] = tweaks.map((t) => {
    let d = decide(t);
    if (!t.supported) {
      d = { include: false, reason: 'unsupported' };
    } else if (d.include && t.risk === 'advanced') {
      d = { include: false, reason: 'advancedManual' };
    } else if (d.include && fiveMSafeMode && t.risk !== 'safe') {
      d = { include: false, reason: 'fiveMSafe' };
    }
    return {
      tweakId: t.id,
      title: t.title,
      risk: t.risk,
      category: t.category,
      include: d.include,
      alreadyApplied: t.applied,
      requiresReboot: t.requiresReboot,
      reason: d.include && t.applied ? 'alreadyApplied' : d.reason,
    };
  });

  // Included first (pending before applied), then excluded; stable by category.
  items.sort((a, b) => {
    if (a.include !== b.include) return a.include ? -1 : 1;
    if (a.include && a.alreadyApplied !== b.alreadyApplied) return a.alreadyApplied ? 1 : -1;
    return a.category.localeCompare(b.category);
  });

  const included = items.filter((i) => i.include);
  const toApply = included.filter((i) => !i.alreadyApplied).map((i) => i.tweakId);
  const rebootNeeded = included.some((i) => !i.alreadyApplied && i.requiresReboot);

  const gpuPresetId =
    vendor === 'nvidia'
      ? 'preset.nvidia'
      : vendor === 'amd'
        ? 'preset.amd'
        : vendor === 'intel'
          ? 'preset.intel_arc'
          : null;

  const boostPreset: BoostPreset = laptop ? 'laptop' : competitive ? 'competitive' : 'balanced';

  const total = Math.max(1, included.length);
  const appliedNow = included.filter((i) => i.alreadyApplied).length;
  const scoreBefore = Math.round((appliedNow / total) * 100);
  const scoreAfter = included.length > 0 ? 100 : 0;

  return {
    fiveMSafeMode,
    competitive,
    gpuPresetId: gpuPresetId && BUILTIN_PRESETS.some((p) => p.id === gpuPresetId) ? gpuPresetId : null,
    boostPreset,
    dnsTweakId,
    dnsName,
    items,
    toApply,
    rebootNeeded,
    scoreBefore,
    scoreAfter,
  };
}
