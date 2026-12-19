import type { TweakWithState } from '@krovex/shared';
import fivemImg from '@/assets/presets/fivem.jpg';
import cs2Img from '@/assets/presets/cs2.jpg';
import valorantImg from '@/assets/presets/valorant.jpg';
import fortniteImg from '@/assets/presets/fortnite.jpg';
import warzoneImg from '@/assets/presets/warzone.jpg';
import minecraftImg from '@/assets/presets/minecraft.jpg';
import nvidiaImg from '@/assets/presets/nvidia.jpg';
import amdImg from '@/assets/presets/amd.png';
import intelArcImg from '@/assets/presets/intel-arc.jpg';

export type BuiltinPresetKind = 'game' | 'gpu';

export interface BuiltinPreset {
  id: string;
  name: string;
  subtitle: string;
  kind: BuiltinPresetKind;
  badge: string;
  image: string;
  imagePosition?: string;
  /** Strictly risk === 'safe' tweaks (used when FiveM is selected). */
  safeTweakIds: string[];
  /** Full competitive / high-FPS tweaks (unlocked when FiveM is NOT selected). */
  fullTweakIds: string[];
}

export const FIVEM_PRESET_ID = 'preset.fivem';

export const BUILTIN_PRESETS: BuiltinPreset[] = [
  // ── Game Presets ──────────────────────────────────────────────────────────
  {
    id: FIVEM_PRESET_ID,
    name: 'FiveM',
    subtitle: 'Safe-only tweaks + live PC-Check Guard (all monitored services & Defender verified).',
    kind: 'game',
    badge: 'AC Safe Only',
    image: fivemImg,
    imagePosition: 'object-center',
    safeTweakIds: [
      'perf.power_plan_high',
      'perf.disable_power_throttling',
      'perf.game_mode_on',
      'perf.disable_game_dvr',
      'perf.usb_pcie_power_off',
      'perf.disable_accessibility_popups',
      'perf.startup_delay_zero',
      'perf.disable_background_uwp_apps',
      'net.tcp_safe_defaults',
      'net.qos_zero_reserved',
      'priv.chrome_search_bg_off',
      'priv.debloat_policies',
    ],
    // FiveM strictly stays on safe-only tweaks
    fullTweakIds: [
      'perf.power_plan_high',
      'perf.disable_power_throttling',
      'perf.game_mode_on',
      'perf.disable_game_dvr',
      'perf.usb_pcie_power_off',
      'perf.disable_accessibility_popups',
      'perf.startup_delay_zero',
      'perf.disable_background_uwp_apps',
      'net.tcp_safe_defaults',
      'net.qos_zero_reserved',
      'priv.chrome_search_bg_off',
      'priv.debloat_policies',
    ],
  },
  {
    id: 'preset.cs2',
    name: 'Counter-Strike 2',
    subtitle: 'Raw 1:1 mouse, MMCSS, core parking off, Nagle off & low-jitter TCP stack.',
    kind: 'game',
    badge: 'Competitive',
    image: cs2Img,
    imagePosition: 'object-top',
    safeTweakIds: [
      'perf.power_plan_high',
      'perf.disable_power_throttling',
      'perf.game_mode_on',
      'perf.disable_game_dvr',
      'perf.disable_mouse_accel',
      'perf.usb_pcie_power_off',
      'perf.disable_accessibility_popups',
      'net.tcp_safe_defaults',
      'net.qos_zero_reserved',
    ],
    fullTweakIds: [
      'perf.power_plan_high',
      'perf.disable_power_throttling',
      'perf.core_parking_off',
      'perf.game_mode_on',
      'perf.disable_game_dvr',
      'perf.mmcss_gaming',
      'perf.global_timer_resolution',
      'perf.disable_mouse_accel',
      'perf.input_queue_size',
      'perf.usb_pcie_power_off',
      'perf.disable_accessibility_popups',
      'net.disable_nagle',
      'net.tcp_safe_defaults',
      'net.tcp_low_latency_extra',
      'net.qos_zero_reserved',
      'net.afd_fast_send',
    ],
  },
  {
    id: 'preset.valorant',
    name: 'VALORANT',
    subtitle: 'Vanguard-compatible low input lag — leaves HVCI & Defender untouched.',
    kind: 'game',
    badge: 'Vanguard Safe',
    image: valorantImg,
    imagePosition: 'object-top',
    safeTweakIds: [
      'perf.power_plan_high',
      'perf.disable_power_throttling',
      'perf.game_mode_on',
      'perf.disable_game_dvr',
      'perf.disable_mouse_accel',
      'perf.usb_pcie_power_off',
      'perf.disable_accessibility_popups',
      'net.tcp_safe_defaults',
      'net.qos_zero_reserved',
    ],
    fullTweakIds: [
      'perf.power_plan_high',
      'perf.disable_power_throttling',
      'perf.core_parking_off',
      'perf.game_mode_on',
      'perf.disable_game_dvr',
      'perf.mmcss_gaming',
      'perf.global_timer_resolution',
      'perf.disable_mouse_accel',
      'perf.usb_pcie_power_off',
      'perf.disable_accessibility_popups',
      'net.disable_nagle',
      'net.tcp_safe_defaults',
      'net.qos_zero_reserved',
      'net.afd_fast_send',
    ],
  },
  {
    id: 'preset.fortnite',
    name: 'Fortnite',
    subtitle: 'Reduces late-game stutters, trims background Store apps & optimizes packet queues.',
    kind: 'game',
    badge: 'Performance',
    image: fortniteImg,
    imagePosition: 'object-center',
    safeTweakIds: [
      'perf.power_plan_high',
      'perf.game_mode_on',
      'perf.disable_game_dvr',
      'perf.disable_mouse_accel',
      'perf.usb_pcie_power_off',
      'perf.disable_background_uwp_apps',
      'net.tcp_safe_defaults',
    ],
    fullTweakIds: [
      'perf.power_plan_high',
      'perf.disable_power_throttling',
      'perf.core_parking_off',
      'perf.game_mode_on',
      'perf.disable_game_dvr',
      'perf.mmcss_gaming',
      'perf.global_timer_resolution',
      'perf.disable_mouse_accel',
      'perf.usb_pcie_power_off',
      'perf.disable_background_uwp_apps',
      'net.disable_nagle',
      'net.tcp_safe_defaults',
      'net.afd_fast_send',
    ],
  },
  {
    id: 'preset.warzone',
    name: 'Call of Duty: Warzone',
    subtitle: 'High-bandwidth AFD datagrams, kernel RAM lock, and steady CPU scheduling.',
    kind: 'game',
    badge: 'Low Stutter',
    image: warzoneImg,
    imagePosition: 'object-top',
    safeTweakIds: [
      'perf.power_plan_high',
      'perf.game_mode_on',
      'perf.disable_game_dvr',
      'perf.usb_pcie_power_off',
      'net.tcp_safe_defaults',
      'net.qos_zero_reserved',
    ],
    fullTweakIds: [
      'perf.power_plan_high',
      'perf.disable_power_throttling',
      'perf.core_parking_off',
      'perf.game_mode_on',
      'perf.disable_game_dvr',
      'perf.mmcss_gaming',
      'perf.memory_kernel_ram',
      'perf.usb_pcie_power_off',
      'net.disable_nagle',
      'net.tcp_safe_defaults',
      'net.afd_fast_send',
    ],
  },
  {
    id: 'preset.minecraft',
    name: 'Minecraft',
    subtitle: 'Lightweight desktop footprint, zero animation overhead, high-FPS scheduler.',
    kind: 'game',
    badge: 'High FPS',
    image: minecraftImg,
    imagePosition: 'object-center',
    safeTweakIds: [
      'perf.power_plan_high',
      'perf.game_mode_on',
      'perf.disable_game_dvr',
      'perf.disable_mouse_accel',
      'perf.disable_transparency_delays',
      'perf.disable_background_uwp_apps',
      'perf.startup_delay_zero',
    ],
    fullTweakIds: [
      'perf.power_plan_high',
      'perf.disable_power_throttling',
      'perf.core_parking_off',
      'perf.game_mode_on',
      'perf.disable_game_dvr',
      'perf.mmcss_gaming',
      'perf.global_timer_resolution',
      'perf.disable_mouse_accel',
      'perf.disable_transparency_delays',
      'perf.disable_background_uwp_apps',
      'perf.startup_delay_zero',
      'net.disable_nagle',
    ],
  },

  // ── GPU / Hardware Presets ────────────────────────────────────────────────
  {
    id: 'preset.nvidia',
    name: 'NVIDIA GeForce',
    subtitle: 'HAGS, MPO stutter fix, PCIe link power management off & MMCSS GPU priority.',
    kind: 'gpu',
    badge: 'GPU',
    image: nvidiaImg,
    imagePosition: 'object-center',
    safeTweakIds: ['perf.usb_pcie_power_off', 'perf.disable_game_dvr'],
    fullTweakIds: [
      'perf.hw_gpu_scheduling',
      'perf.disable_mpo',
      'perf.usb_pcie_power_off',
      'perf.disable_game_dvr',
      'perf.mmcss_gaming',
    ],
  },
  {
    id: 'preset.amd',
    name: 'AMD Radeon',
    subtitle: 'Disables Radeon ULPS deep sleep, MPO overlay stutter & PCIe power saving.',
    kind: 'gpu',
    badge: 'GPU',
    image: amdImg,
    imagePosition: 'object-center',
    safeTweakIds: ['perf.usb_pcie_power_off', 'perf.disable_game_dvr'],
    fullTweakIds: [
      'perf.amd_ulps_off',
      'perf.hw_gpu_scheduling',
      'perf.disable_mpo',
      'perf.usb_pcie_power_off',
      'perf.disable_game_dvr',
    ],
  },
  {
    id: 'preset.intel_arc',
    name: 'Intel Arc',
    subtitle: 'Enables HAGS, keeps PCIe active & removes Game DVR capture overhead.',
    kind: 'gpu',
    badge: 'GPU',
    image: intelArcImg,
    imagePosition: 'object-center',
    safeTweakIds: ['perf.usb_pcie_power_off', 'perf.disable_game_dvr'],
    fullTweakIds: [
      'perf.hw_gpu_scheduling',
      'perf.usb_pcie_power_off',
      'perf.disable_game_dvr',
      'perf.mmcss_gaming',
    ],
  },
];

export interface CombinedPresetPlan {
  selectedPresets: BuiltinPreset[];
  fiveMSafeMode: boolean;
  tweakIds: string[];
  heldBackIds: string[];
}

export function computeCombinedProfile(
  selectedIds: string[],
  tweakById: Map<string, TweakWithState>
): CombinedPresetPlan {
  const selectedSet = new Set(selectedIds);
  const selectedPresets = BUILTIN_PRESETS.filter((p) => selectedSet.has(p.id));
  const fiveMSafeMode = selectedSet.has(FIVEM_PRESET_ID);

  const safeUnion = new Set<string>();
  const fullUnion = new Set<string>();

  for (const preset of selectedPresets) {
    for (const id of preset.safeTweakIds) safeUnion.add(id);
    for (const id of preset.fullTweakIds) fullUnion.add(id);
  }

  if (fiveMSafeMode) {
    // Enforce strictly risk === 'safe' whenever FiveM is part of the selection
    const tweakIds = Array.from(safeUnion).filter((id) => {
      const item = tweakById.get(id);
      return !item || item.risk === 'safe';
    });
    const allowedSet = new Set(tweakIds);
    const heldBackIds = Array.from(fullUnion).filter((id) => !allowedSet.has(id));
    return { selectedPresets, fiveMSafeMode: true, tweakIds, heldBackIds };
  }

  return {
    selectedPresets,
    fiveMSafeMode: false,
    tweakIds: Array.from(fullUnion),
    heldBackIds: [],
  };
}

const FALLBACK_GAME_COVERS: Array<{ match: RegExp; image: string }> = [
  { match: /fivem|gta\s*v|grand theft auto/i, image: fivemImg },
  { match: /counter[-\s]*strike|cs2|csgo/i, image: cs2Img },
  { match: /valorant/i, image: valorantImg },
  { match: /fortnite/i, image: fortniteImg },
  { match: /warzone|call of duty|cod\.exe/i, image: warzoneImg },
  { match: /minecraft|javaw/i, image: minecraftImg },
];

export function resolveFallbackGameCover(
  name: string,
  exeName?: string | null
): string | null {
  const haystack = `${name} ${exeName ?? ''}`;
  for (const entry of FALLBACK_GAME_COVERS) {
    if (entry.match.test(haystack)) {
      return entry.image;
    }
  }
  return null;
}
