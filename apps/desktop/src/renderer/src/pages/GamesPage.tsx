import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FolderPlus,
  Gamepad2,
  LayoutGrid,
  MoreHorizontal,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type {
  BoostPreset,
  CpuPriority,
  GameEntry,
  GameProfileSettings,
  RoutingRegion,
  WatcherStatus,
} from '@krovex/shared';
import {
  Badge,
  Button,
  Card,
  Modal,
  Select,
  StaggerContainer,
  StaggerItem,
  Toggle,
  toast,
} from '@/components/ui';
import { cn } from '@/lib/cn';
import { resolveFallbackGameCover } from '@/data/builtinPresets';

function platformLabel(platform: GameEntry['platform'], t: (k: string) => string): string {
  switch (platform) {
    case 'steam':
      return 'Steam';
    case 'epic':
      return 'Epic Games';
    case 'riot':
      return 'Riot Games';
    case 'battlenet':
      return 'Battle.net';
    case 'standalone':
      return t('extra.gamesHero.pcGame');
    default:
      return t('extra.gamesHero.manual');
  }
}

export function GamesPage() {
  const { t } = useTranslation();

  const [games, setGames] = useState<GameEntry[]>([]);
  const [watcher, setWatcher] = useState<WatcherStatus | null>(null);
  const [scanning, setScanning] = useState(false);
  const [launchingId, setLaunchingId] = useState<string | null>(null);
  const [selectedGameId, setSelectedGameId] = useState<string | null>(null);
  const [editingGame, setEditingGame] = useState<GameEntry | null>(null);
  const [draftProfile, setDraftProfile] = useState<GameProfileSettings | null>(null);

  const loadGames = useCallback(async () => {
    if (!window.krovex) return;
    const [list, ws] = await Promise.all([
      window.krovex.games.list().catch(() => []),
      window.krovex.games.getWatcherStatus().catch(() => null),
    ]);
    setGames(list);
    setWatcher(ws);
    setSelectedGameId((prev) => {
      if (prev && list.some((g) => g.id === prev)) return prev;
      return list[0]?.id ?? null;
    });
  }, []);

  useEffect(() => {
    void loadGames();
  }, [loadGames]);

  const featuredGame = useMemo(() => {
    if (games.length === 0) return null;
    return games.find((g) => g.id === selectedGameId) ?? games[0] ?? null;
  }, [games, selectedGameId]);

  const handleScan = async () => {
    if (!window.krovex) return;
    setScanning(true);
    try {
      const found = await window.krovex.games.scan();
      setGames(found);
      if (found.length > 0 && !found.some((g) => g.id === selectedGameId)) {
        setSelectedGameId(found[0]?.id ?? null);
      }
      toast(`Detected ${found.length} installed game(s)`, 'success');
    } finally {
      setScanning(false);
    }
  };

  const handleAddManual = async () => {
    if (!window.krovex) return;
    const added = await window.krovex.games.addManual();
    if (added) {
      await loadGames();
      setSelectedGameId(added.id);
      toast(`Added ${added.name}`, 'success');
    }
  };

  const handleRemove = async (game: GameEntry) => {
    if (!window.krovex) return;
    const next = await window.krovex.games.remove(game.id);
    setGames(next);
    if (selectedGameId === game.id) {
      setSelectedGameId(next[0]?.id ?? null);
    }
    toast(`Removed ${game.name}`, 'info');
  };

  const handleLaunch = async (game: GameEntry) => {
    if (!window.krovex) return;
    setLaunchingId(game.id);
    try {
      const res = await window.krovex.games.launch(game.id);
      if (!res.ok) {
        toast(res.error ?? `Unable to launch ${game.name}`, 'danger');
      } else {
        toast(
          game.profile.enabled && game.profile.autoBoostPreset !== 'none'
            ? `Launching ${game.name} with Smart Game Boost (${game.profile.autoBoostPreset})`
            : `Launching ${game.name}`,
          'success'
        );
      }
    } finally {
      setLaunchingId(null);
    }
  };

  const openEditor = (game: GameEntry) => {
    setEditingGame(game);
    setDraftProfile({ ...game.profile });
  };

  const saveProfile = async () => {
    if (!window.krovex || !editingGame || !draftProfile) return;
    const updated = await window.krovex.games.updateProfile(editingGame.id, draftProfile);
    if (updated) {
      setGames((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
      toast(`Profile saved for ${updated.name}`, 'success');
    }
    setEditingGame(null);
    setDraftProfile(null);
  };

  const toggleProfileEnabled = async (game: GameEntry, enabled: boolean) => {
    if (!window.krovex) return;
    const updated = await window.krovex.games.updateProfile(game.id, {
      ...game.profile,
      enabled,
    });
    if (updated) {
      setGames((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
    }
  };

  const featuredCover = featuredGame
    ? (featuredGame.coverDataUrl ??
      resolveFallbackGameCover(featuredGame.name, featuredGame.exeName))
    : null;

  return (
    <StaggerContainer className="space-y-5">
      {/* Header */}
      <StaggerItem className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-kx-text">
              {t('pages.games.title')}
            </h1>
            <Badge
              variant={watcher?.watching ? 'success' : 'neutral'}
              dot
              pulse={Boolean(watcher?.watching)}
            >
              {watcher?.activeGameName
                ? `${watcher.activeGameName}`
                : watcher?.watching
                  ? t('ui.games.watcherActive')
                  : t('ui.games.watcherIdle')}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-kx-muted">{t('pages.games.subtitle')}</p>
        </div>

        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => void handleAddManual()}>
            <FolderPlus className="h-3.5 w-3.5" />
            {t('ui.games.addExe')}
          </Button>
          <Button size="sm" loading={scanning} onClick={() => void handleScan()}>
            <RefreshCw className="h-3.5 w-3.5" />
            {t('pages.games.scanLibraries')}
          </Button>
        </div>
      </StaggerItem>

      <StaggerItem>
        <div className="flex items-center gap-2 rounded-kx border border-kx-success/25 bg-kx-success-muted px-3.5 py-2.5 text-xs text-kx-success">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>{t('pages.games.antiCheatSafe')}</span>
        </div>
      </StaggerItem>

      {games.length === 0 ? (
        <StaggerItem>
          <Card className="flex flex-col items-center justify-center py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-kx border border-kx-border-strong bg-kx-bg text-kx-muted">
              <Gamepad2 className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-sm font-semibold text-kx-text">{t('ui.games.noGamesTitle')}</h3>
            <p className="mt-1 max-w-sm text-xs text-kx-muted">{t('ui.games.noGamesDesc')}</p>
            <div className="mt-5 flex items-center gap-2">
              <Button size="sm" loading={scanning} onClick={() => void handleScan()}>
                {t('pages.games.scanLibraries')}
              </Button>
              <Button size="sm" variant="secondary" onClick={() => void handleAddManual()}>
                {t('ui.games.addExeManual')}
              </Button>
            </div>
          </Card>
        </StaggerItem>
      ) : (
        <>
          {/* Featured Game Hero Banner */}
          {featuredGame && (
            <StaggerItem>
              <div className="relative overflow-hidden rounded-kx border border-kx-border-strong bg-kx-surface shadow-kx-card">
                {/* Blurred Cover Backdrop */}
                {featuredCover && (
                  <img
                    src={featuredCover}
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-25 blur-2xl"
                  />
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-kx-bg/95 via-kx-surface/85 to-kx-surface/65" />

                <div className="relative z-10 flex flex-col justify-between gap-6 p-6 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1 space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="neutral" className="uppercase">
                        {platformLabel(featuredGame.platform, t)}
                      </Badge>
                      {featuredGame.profile.enabled &&
                        featuredGame.profile.autoBoostPreset !== 'none' && (
                          <Badge variant="accent">
                            {t('extra.gamesHero.smartBoost')} · {featuredGame.profile.autoBoostPreset}
                          </Badge>
                        )}
                      {featuredGame.profile.gpuHighPerformance && (
                        <Badge variant="success">{t('extra.gamesHero.highPerfGpu')}</Badge>
                      )}
                    </div>

                    <div>
                      <h2 className="truncate text-2xl font-bold tracking-tight text-kx-text">
                        {featuredGame.name}
                      </h2>
                      <p className="mt-1 max-w-lg text-xs leading-relaxed text-kx-muted">
                        {t('extra.gamesHero.heroDesc')}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <Button
                        size="md"
                        loading={launchingId === featuredGame.id}
                        onClick={() => void handleLaunch(featuredGame)}
                      >
                        <Play className="h-4 w-4 fill-current" />
                        {t('extra.gamesHero.launch')}
                      </Button>
                      <Button
                        size="md"
                        variant="secondary"
                        onClick={() => openEditor(featuredGame)}
                        aria-label={`Configure ${featuredGame.name}`}
                      >
                        <MoreHorizontal className="h-4 w-4" />
                        {t('ui.games.configure')}
                      </Button>
                      <div className="ml-1 flex items-center gap-2 rounded-kx border border-kx-border bg-kx-bg/60 px-2.5 py-1.5">
                        <span className="text-[11px] text-kx-muted">{t('extra.gamesHero.autoBoost')}</span>
                        <Toggle
                          checked={featuredGame.profile.enabled}
                          onChange={(enabled) => void toggleProfileEnabled(featuredGame, enabled)}
                          label={`Enable profile for ${featuredGame.name}`}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Crisp Poster Art on Right */}
                  <div className="hidden shrink-0 sm:block">
                    <div className="h-36 w-28 overflow-hidden rounded-kx border border-white/10 bg-kx-bg shadow-2xl">
                      {featuredCover ? (
                        <img
                          src={featuredCover}
                          alt={featuredGame.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-kx-surface-elevated">
                          <Gamepad2 className="h-8 w-8 text-kx-subtle" />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </StaggerItem>
          )}

          {/* Library Poster Grid */}
          <StaggerItem className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-kx-text">
              <LayoutGrid className="h-4 w-4 text-kx-accent" />
              <span>{t('extra.gamesHero.library')}</span>
              <span className="font-mono text-kx-muted">{games.length}</span>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {games.map((game) => {
                const coverSrc =
                  game.coverDataUrl ?? resolveFallbackGameCover(game.name, game.exeName);
                const isSelected = featuredGame?.id === game.id;

                return (
                  <div key={game.id} className="group flex flex-col">
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedGameId(game.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedGameId(game.id);
                        }
                      }}
                      className={cn(
                        'relative aspect-[3/4] w-full cursor-pointer overflow-hidden rounded-kx border bg-kx-surface transition-all duration-200',
                        isSelected
                          ? 'border-kx-accent ring-2 ring-kx-accent/35 shadow-kx-accent-sm'
                          : 'border-kx-border hover:border-kx-border-strong hover:-translate-y-0.5'
                      )}
                    >
                      {coverSrc ? (
                        <img
                          src={coverSrc}
                          alt={game.name}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-center bg-kx-surface-elevated p-4 text-center">
                          <Gamepad2 className="h-9 w-9 text-kx-subtle" />
                          <span className="mt-2 line-clamp-2 text-xs font-medium text-kx-muted">
                            {game.name}
                          </span>
                        </div>
                      )}

                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-70 transition-opacity group-hover:opacity-95" />

                      {/* Quick hover action bar */}
                      <div className="absolute inset-x-2 bottom-2 flex items-center justify-between gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleLaunch(game);
                          }}
                          className="flex items-center gap-1 rounded-md bg-kx-accent px-2.5 py-1 text-[11px] font-semibold text-white shadow hover:bg-kx-accent-hover"
                        >
                          <Play className="h-3 w-3 fill-current" />
                          {t('extra.gamesHero.play')}
                        </button>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditor(game);
                            }}
                            aria-label={`Configure ${game.name}`}
                            className="rounded-md border border-white/15 bg-black/70 p-1 text-white hover:bg-black/90"
                          >
                            <SlidersHorizontal className="h-3 w-3" />
                          </button>
                          {game.platform === 'manual' && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleRemove(game);
                              }}
                              aria-label={`Remove ${game.name}`}
                              className="rounded-md border border-white/15 bg-black/70 p-1 text-kx-danger hover:bg-black/90"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="mt-2 min-w-0 px-0.5">
                      <p className="truncate text-xs font-semibold text-kx-text">{game.name}</p>
                      <p className="truncate text-[11px] text-kx-muted">
                        {platformLabel(game.platform, t)}
                      </p>
                    </div>
                  </div>
                );
              })}

              {/* Dashed "+ Add Game" Card */}
              <div className="flex flex-col">
                <button
                  type="button"
                  onClick={() => void handleAddManual()}
                  className="group flex aspect-[3/4] w-full flex-col items-center justify-center rounded-kx border border-dashed border-kx-border-strong bg-kx-surface/40 p-4 text-center transition-all hover:border-kx-accent/60 hover:bg-kx-surface"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-full border border-kx-border-strong bg-kx-bg text-kx-muted transition-colors group-hover:border-kx-accent/50 group-hover:text-kx-accent">
                    <Plus className="h-5 w-5" />
                  </div>
                  <p className="mt-3 text-[11px] leading-snug text-kx-muted">
                    {t('extra.gamesHero.addCardHint')}
                  </p>
                </button>
                <p className="mt-2 px-0.5 text-xs font-medium text-kx-muted">
                  {t('ui.games.addExe')}
                </p>
              </div>
            </div>
          </StaggerItem>
        </>
      )}

      {/* Per-Game Profile Editor Modal */}
      <Modal
        open={Boolean(editingGame && draftProfile)}
        onClose={() => {
          setEditingGame(null);
          setDraftProfile(null);
        }}
        title={editingGame ? t('extra.gamesHero.profileTitle', { name: editingGame.name }) : t('ui.games.configure')}
        description={t('extra.gamesHero.profileDesc')}
        footer={
          <>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setEditingGame(null);
                setDraftProfile(null);
              }}
            >
              {t('ui.common.cancel')}
            </Button>
            <Button size="sm" onClick={() => void saveProfile()}>
              {t('ui.common.save')}
            </Button>
          </>
        }
      >
        {draftProfile && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-medium text-kx-text">{t('extra.gamesHero.cpuPriority')}</p>
                <p className="text-kx-muted">{t('extra.gamesHero.cpuPriorityDesc')}</p>
              </div>
              <Select<CpuPriority>
                value={draftProfile.cpuPriority}
                onChange={(cpuPriority) => setDraftProfile({ ...draftProfile, cpuPriority })}
                options={[
                  { value: 'Normal', label: 'Normal' },
                  { value: 'AboveNormal', label: 'Above Normal' },
                  { value: 'High', label: 'High' },
                ]}
              />
            </div>

            <div className="flex items-center justify-between gap-4 border-t border-kx-border pt-3.5">
              <div>
                <p className="font-medium text-kx-text">{t('extra.gamesHero.ifeoTitle')}</p>
                <p className="text-kx-muted">{t('extra.gamesHero.ifeoDesc')}</p>
              </div>
              <Toggle
                checked={Boolean(draftProfile.ifeoHighPriority)}
                onChange={(ifeoHighPriority) =>
                  setDraftProfile({ ...draftProfile, ifeoHighPriority })
                }
                label={t('extra.gamesHero.ifeoTitle')}
              />
            </div>

            <div className="flex items-center justify-between gap-4 border-t border-kx-border pt-3.5">
              <div>
                <p className="font-medium text-kx-text">{t('extra.gamesHero.autoBoostPreset')}</p>
                <p className="text-kx-muted">{t('extra.gamesHero.autoBoostPresetDesc')}</p>
              </div>
              <Select<BoostPreset | 'none'>
                value={draftProfile.autoBoostPreset}
                onChange={(autoBoostPreset) =>
                  setDraftProfile({ ...draftProfile, autoBoostPreset })
                }
                options={[
                  { value: 'none', label: t('extra.gamesHero.disabled') },
                  { value: 'competitive', label: t('autoconfig.boostPresets.competitive') },
                  { value: 'balanced', label: t('autoconfig.boostPresets.balanced') },
                  { value: 'streaming', label: t('autoconfig.boostPresets.streaming') },
                  { value: 'laptop', label: t('autoconfig.boostPresets.laptop') },
                ]}
              />
            </div>

            <div className="flex items-center justify-between gap-4 border-t border-kx-border pt-3.5">
              <div>
                <p className="font-medium text-kx-text">{t('extra.gamesHero.gpuHighPerf')}</p>
                <p className="text-kx-muted">{t('extra.gamesHero.gpuHighPerfDesc')}</p>
              </div>
              <Toggle
                checked={draftProfile.gpuHighPerformance}
                onChange={(gpuHighPerformance) =>
                  setDraftProfile({ ...draftProfile, gpuHighPerformance })
                }
                label={t('extra.gamesHero.gpuHighPerf')}
              />
            </div>

            <div className="flex items-center justify-between gap-4 border-t border-kx-border pt-3.5">
              <div>
                <p className="font-medium text-kx-text">{t('extra.gamesHero.disableFso')}</p>
                <p className="text-kx-muted">{t('extra.gamesHero.disableFsoDesc')}</p>
              </div>
              <Toggle
                checked={draftProfile.disableFso}
                onChange={(disableFso) => setDraftProfile({ ...draftProfile, disableFso })}
                label={t('extra.gamesHero.disableFso')}
              />
            </div>

            <div className="flex items-center justify-between gap-4 border-t border-kx-border pt-3.5">
              <div>
                <p className="font-medium text-kx-text">{t('extra.gamesHero.routeRegion')}</p>
                <p className="text-kx-muted">{t('extra.gamesHero.routeRegionDesc')}</p>
              </div>
              <Select<RoutingRegion>
                value={draftProfile.routingRegion}
                onChange={(routingRegion) => setDraftProfile({ ...draftProfile, routingRegion })}
                options={[
                  { value: 'none', label: t('extra.gamesHero.directOff') },
                  { value: 'auto', label: t('extra.gamesHero.autoBestNode') },
                  { value: 'eu-south', label: 'EU South (Milan)' },
                  { value: 'eu-central', label: 'EU Central (Frankfurt)' },
                  { value: 'eu-west', label: 'EU West (London)' },
                  { value: 'na-east', label: 'NA East (Virginia)' },
                ]}
              />
            </div>
          </div>
        )}
      </Modal>
    </StaggerContainer>
  );
}
