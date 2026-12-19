import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronRight,
  Cpu,
  Gamepad2,
  KeyRound,
  Radio,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Modal, toast } from '@/components/ui';
import { cn } from '@/lib/cn';
import { BUILTIN_PRESETS, FIVEM_PRESET_ID } from '@/data/builtinPresets';
import type { AutoConfigGameId } from '@/lib/autoConfig';
import { useAppStore } from '@/store/useAppStore';

interface WizardGameTile {
  id: string;
  name: string;
  image?: string;
  imagePosition?: string;
  presetId?: AutoConfigGameId;
  accentGradient: string;
}

const WIZARD_GAMES: WizardGameTile[] = [
  ...BUILTIN_PRESETS.filter((p) => p.kind === 'game').map((p) => ({
    id: p.id,
    name: p.name,
    image: p.image,
    imagePosition: p.imagePosition,
    presetId: p.id as AutoConfigGameId,
    accentGradient: 'from-[#FF4B2B]/30 to-[#0C0D10]',
  })),
  { id: 'extra.roblox', name: 'Roblox', accentGradient: 'from-zinc-700/60 to-zinc-950' },
  { id: 'extra.apex', name: 'Apex Legends', presetId: 'preset.warzone', accentGradient: 'from-red-900/60 to-zinc-950' },
  { id: 'extra.lol', name: 'League of Legends', presetId: 'preset.valorant', accentGradient: 'from-amber-900/50 to-zinc-950' },
  { id: 'extra.rl', name: 'Rocket League', presetId: 'preset.fortnite', accentGradient: 'from-orange-900/50 to-zinc-950' },
  { id: 'extra.ow2', name: 'Overwatch 2', presetId: 'preset.cs2', accentGradient: 'from-amber-800/50 to-zinc-950' },
  { id: 'extra.r6', name: 'Rainbow Six Siege', presetId: 'preset.cs2', accentGradient: 'from-stone-700/60 to-zinc-950' },
];

type WizardGoal = 'competitive' | 'fivem_safe' | 'balanced' | 'streaming';

const WIZARD_GOALS: Array<{
  id: WizardGoal;
  titleKey: string;
  descKey: string;
  icon: typeof Zap;
  badgeKey: string;
}> = [
  {
    id: 'competitive',
    titleKey: 'extra.wizard.goalCompetitiveTitle',
    descKey: 'extra.wizard.goalCompetitiveDesc',
    icon: Zap,
    badgeKey: 'autoconfig.boostPresets.competitive',
  },
  {
    id: 'fivem_safe',
    titleKey: 'extra.wizard.goalFiveMTitle',
    descKey: 'extra.wizard.goalFiveMDesc',
    icon: ShieldCheck,
    badgeKey: 'ui.common.safe',
  },
  {
    id: 'balanced',
    titleKey: 'extra.wizard.goalBalancedTitle',
    descKey: 'extra.wizard.goalBalancedDesc',
    icon: Cpu,
    badgeKey: 'autoconfig.boostPresets.balanced',
  },
  {
    id: 'streaming',
    titleKey: 'extra.wizard.goalStreamingTitle',
    descKey: 'extra.wizard.goalStreamingDesc',
    icon: Radio,
    badgeKey: 'autoconfig.boostPresets.streaming',
  },
];

export const WIZARD_GAMES_STORAGE_KEY = 'krovex.wizard.selectedGames';

export function OnboardingModal() {
  const { t } = useTranslation();
  const open = useAppStore((s) => s.onboardingOpen);
  const license = useAppStore((s) => s.license);
  const completeOnboarding = useAppStore((s) => s.completeOnboarding);
  const activateLicense = useAppStore((s) => s.activateLicense);
  const setActivePage = useAppStore((s) => s.setActivePage);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedTileIds, setSelectedTileIds] = useState<string[]>([FIVEM_PRESET_ID]);
  const [goal, setGoal] = useState<WizardGoal>('competitive');
  const [keyInput, setKeyInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const toggleTile = (id: string) => {
    setSelectedTileIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const resolvedPresetIds = (): AutoConfigGameId[] => {
    const out = new Set<AutoConfigGameId>();
    for (const tileId of selectedTileIds) {
      const tile = WIZARD_GAMES.find((g) => g.id === tileId);
      if (tile?.presetId) out.add(tile.presetId);
    }
    if (goal === 'fivem_safe') out.add(FIVEM_PRESET_ID as AutoConfigGameId);
    return Array.from(out);
  };

  const handleActivate = async () => {
    setError(null);
    setSubmitting(true);
    const result = await activateLicense(keyInput);
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error ?? 'Invalid key');
      return;
    }
    toast(t('license.activatedToast'), 'success');
    setKeyInput('');
  };

  const handleFinish = async (openAutoConfig = false) => {
    try {
      localStorage.setItem(WIZARD_GAMES_STORAGE_KEY, JSON.stringify(resolvedPresetIds()));
    } catch {
      // ignore storage errors
    }
    setStep(1);
    await completeOnboarding();
    if (openAutoConfig) {
      setActivePage('autoconfig');
    }
  };

  const fiveMSelected =
    selectedTileIds.includes(FIVEM_PRESET_ID) || goal === 'fivem_safe';

  const stepLabels = [
    t('extra.wizard.stepGames'),
    t('extra.wizard.stepGoals'),
    t('extra.wizard.stepReady'),
  ];

  return (
    <Modal
      open={open}
      dismissible={false}
      maxWidthClass="max-w-3xl"
      title={`${t('extra.wizard.setupTitle')} · ${t('onboarding.stepOf', { current: step, total: 3 })}`}
      footer={
        <div className="flex w-full items-center justify-between">
          <Button variant="ghost" size="sm" onClick={() => void handleFinish(false)}>
            {t('onboarding.skip')}
          </Button>
          <div className="flex items-center gap-2">
            {step > 1 && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
              >
                {t('onboarding.back')}
              </Button>
            )}
            {step < 3 ? (
              <Button size="sm" onClick={() => setStep((s) => (s === 1 ? 2 : 3))}>
                {t('onboarding.next')}
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <Button size="sm" onClick={() => void handleFinish(true)}>
                <Sparkles className="h-3.5 w-3.5" />
                {t('extra.wizard.openAutoConfig')}
              </Button>
            )}
          </div>
        </div>
      }
    >
      {/* 3-Step Segmented Progress Bar */}
      <div className="mb-6 grid grid-cols-3 gap-2.5">
        {stepLabels.map((label, idx) => {
          const stepNum = idx + 1;
          const active = stepNum <= step;
          return (
            <div key={label} className="space-y-1.5">
              <div
                className={cn(
                  'h-1 w-full rounded-full transition-colors duration-200',
                  active ? 'bg-kx-accent' : 'bg-kx-border'
                )}
              />
              <p
                className={cn(
                  'text-[11px] font-medium',
                  stepNum === step ? 'text-kx-text' : 'text-kx-muted'
                )}
              >
                {label}
              </p>
            </div>
          );
        })}
      </div>

      {/* Step 1: Choose Games */}
      {step === 1 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h3 className="text-lg font-semibold text-kx-text">
                {t('extra.wizard.chooseGamesTitle')}
              </h3>
              <p className="mt-0.5 text-xs text-kx-muted">{t('extra.wizard.chooseGamesDesc')}</p>
            </div>
            {fiveMSelected && (
              <Badge variant="success" dot>
                {t('extra.wizard.fiveMSafeActive')}
              </Badge>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
            {WIZARD_GAMES.map((tile) => {
              const selected = selectedTileIds.includes(tile.id);
              return (
                <button
                  key={tile.id}
                  type="button"
                  onClick={() => toggleTile(tile.id)}
                  aria-pressed={selected}
                  className={cn(
                    'group relative aspect-[3/4] overflow-hidden rounded-kx border text-left transition-all duration-150',
                    selected
                      ? 'border-kx-accent ring-2 ring-kx-accent/40 shadow-kx-accent-sm'
                      : 'border-kx-border opacity-75 hover:opacity-100 hover:border-kx-border-strong'
                  )}
                >
                  {tile.image ? (
                    <img
                      src={tile.image}
                      alt={tile.name}
                      className={cn('h-full w-full object-cover', tile.imagePosition)}
                      draggable={false}
                    />
                  ) : (
                    <div
                      className={cn(
                        'flex h-full w-full flex-col items-center justify-center bg-gradient-to-br p-2 text-center',
                        tile.accentGradient
                      )}
                    >
                      <Gamepad2 className="h-6 w-6 text-white/40" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent" />
                  <span className="absolute inset-x-2 bottom-2 text-[11px] font-semibold leading-tight text-white">
                    {tile.name}
                  </span>
                  {selected && (
                    <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-kx-accent text-white shadow">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Step 2: Goals */}
      {step === 2 && (
        <div className="space-y-4">
          <div>
            <h3 className="text-lg font-semibold text-kx-text">{t('extra.wizard.goalTitle')}</h3>
            <p className="mt-0.5 text-xs text-kx-muted">{t('extra.wizard.goalDesc')}</p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {WIZARD_GOALS.map((item) => {
              const Icon = item.icon;
              const active = goal === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setGoal(item.id)}
                  className={cn(
                    'flex items-start gap-3 rounded-kx border p-4 text-left transition-all',
                    active
                      ? 'border-kx-accent bg-kx-accent-muted/40 shadow-kx-accent-sm'
                      : 'border-kx-border bg-kx-bg/60 hover:border-kx-border-strong'
                  )}
                >
                  <div
                    className={cn(
                      'flex h-9 w-9 shrink-0 items-center justify-center rounded-kx border',
                      active
                        ? 'border-kx-accent/40 bg-kx-accent text-white'
                        : 'border-kx-border bg-kx-surface text-kx-muted'
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-kx-text">{t(item.titleKey)}</span>
                      <Badge variant={active ? 'accent' : 'neutral'}>{t(item.badgeKey)}</Badge>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-kx-muted">
                      {t(item.descKey)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Step 3: Ready + Optional License Key */}
      {step === 3 && (
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-kx border border-kx-success/30 bg-kx-success-muted text-kx-success">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-kx-text">{t('extra.wizard.readyTitle')}</h3>
              <p className="mt-0.5 text-xs text-kx-muted">
                {t('extra.wizard.readySummary', {
                  count: selectedTileIds.length,
                  goal: t(WIZARD_GOALS.find((g) => g.id === goal)?.titleKey ?? 'extra.wizard.goalCompetitiveTitle'),
                })}
              </p>
            </div>
          </div>

          <ul className="space-y-2 rounded-kx border border-kx-border bg-kx-bg p-3.5 text-xs text-kx-text">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-kx-success" />
              {t('extra.wizard.point1')}
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-kx-success" />
              {t('extra.wizard.point2')}
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-kx-success" />
              {t('extra.wizard.point3')}
            </li>
          </ul>

          {/* Optional License Key */}
          {license.status === 'ACTIVE' ? (
            <div className="flex items-center gap-2 rounded-kx border border-kx-success/30 bg-kx-success-muted px-3.5 py-2.5 text-xs text-kx-success">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                {t('extra.wizard.licenseActive', {
                  plan: license.plan ?? '',
                  key: license.maskedKey ?? '',
                })}
              </span>
            </div>
          ) : (
            <div className="space-y-2 rounded-kx border border-kx-border bg-kx-surface-elevated/40 p-3.5">
              <div className="flex items-center gap-2 text-xs font-medium text-kx-text">
                <KeyRound className="h-3.5 w-3.5 text-kx-accent" />
                <span>{t('extra.wizard.haveKey')}</span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value.toUpperCase())}
                  placeholder="KRVX-XXXX-XXXX-XXXX"
                  className="tabular-nums-mono h-9 flex-1 rounded-kx border border-kx-border bg-kx-bg px-3 text-xs text-kx-text placeholder:text-kx-subtle focus:border-kx-accent focus:outline-none"
                />
                <Button
                  size="sm"
                  variant="secondary"
                  loading={submitting}
                  disabled={!keyInput.trim()}
                  onClick={() => void handleActivate()}
                >
                  {t('license.activateBtn')}
                </Button>
              </div>
              {error && <p className="text-[11px] text-kx-danger">{error}</p>}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
