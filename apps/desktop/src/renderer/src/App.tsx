import { Component, type ReactNode, useEffect, useState } from 'react';
import { motion, MotionConfig } from 'framer-motion';
import { CheckCircle2, Download, Megaphone, X } from 'lucide-react';
import type { DesktopAuthState, NavPageId, UpdateCheckResult } from '@krovex/shared';
import { Sidebar } from '@/components/layout/Sidebar';
import { TitleBar } from '@/components/layout/TitleBar';
import { AuthGate } from '@/components/auth/AuthGate';
import { OnboardingModal } from '@/components/onboarding/OnboardingModal';
import { ToastViewport } from '@/components/ui';
import { DashboardPage } from '@/pages/DashboardPage';
import { AutoConfigPage } from '@/pages/AutoConfigPage';
import { BoostPage } from '@/pages/BoostPage';
import { TweaksPage } from '@/pages/TweaksPage';
import { TuningPage } from '@/pages/TuningPage';
import { BiosPage } from '@/pages/BiosPage';
import { GuidePage } from '@/pages/GuidePage';
import { NetworkPage } from '@/pages/NetworkPage';
import { RoutePage } from '@/pages/RoutePage';
import { CleanerPage } from '@/pages/CleanerPage';
import { GamesPage } from '@/pages/GamesPage';
import { LogsPage } from '@/pages/LogsPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { LicensePage } from '@/pages/LicensePage';
import { useAppStore } from '@/store/useAppStore';
import { useTelemetryStore } from '@/store/useTelemetryStore';
import { sendDesktopHeartbeat, trackDesktopEvent } from '@/lib/analytics';
import { applyTheme, getSavedTheme } from '@/lib/theme';

const PAGE_COMPONENTS: Record<NavPageId, () => JSX.Element> = {
  dashboard: DashboardPage,
  autoconfig: AutoConfigPage,
  boost: BoostPage,
  tweaks: TweaksPage,
  tuning: TuningPage,
  bios: BiosPage,
  guide: GuidePage,
  network: NetworkPage,
  route: RoutePage,
  cleaner: CleanerPage,
  games: GamesPage,
  logs: LogsPage,
  settings: SettingsPage,
  license: LicensePage,
};

class PageErrorBoundary extends Component<
  { children: ReactNode; resetKey: string },
  { error: Error | null }
> {
  override state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  override componentDidUpdate(prevProps: { resetKey: string }) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.error) {
      this.setState({ error: null });
    }
  }

  override render() {
    if (this.state.error) {
      return (
        <div className="rounded-kx border border-kx-danger/40 bg-kx-surface p-6 text-xs">
          <h2 className="text-sm font-semibold text-kx-danger">Page failed to render</h2>
          <p className="mt-1 font-mono text-kx-muted">{this.state.error.message}</p>
          <button
            type="button"
            onClick={() => this.setState({ error: null })}
            className="mt-4 rounded-kx bg-kx-accent px-3 py-1.5 text-xs font-medium text-white"
          >
            Retry
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export function App() {
  const activePage = useAppStore((s) => s.activePage);
  const setActivePage = useAppStore((s) => s.setActivePage);
  const language = useAppStore((s) => s.settings.language);
  const boostActive = useAppStore((s) => s.boostActive);
  const setBoostActive = useAppStore((s) => s.setBoostActive);
  const bootstrap = useAppStore((s) => s.bootstrap);
  const initTelemetry = useTelemetryStore((s) => s.init);

  const [splashVisible, setSplashVisible] = useState(true);
  const [authState, setAuthState] = useState<DesktopAuthState | null>(null);
  const [updateInfo, setUpdateInfo] = useState<UpdateCheckResult | null>(null);
  const [liveBanner, setLiveBanner] = useState<{
    enabled: boolean;
    level: 'info' | 'warning' | 'accent';
    title: string;
    message: string;
    latestVersion: string;
  } | null>(null);

  useEffect(() => {
    if (!window.krovex?.auth) return;
    void window.krovex.auth
      .getState()
      .then(setAuthState)
      .catch(() => {
        setAuthState({
          authorized: false,
          status: 'UNAUTHENTICATED',
          user: null,
          licenseId: null,
          plan: null,
          keyMasked: null,
          expiresAt: null,
          lastHeartbeatAt: null,
          errorCode: 'AUTH_INIT_FAILED',
          errorMessage: 'Unable to verify session state.',
        });
      });
    const unsub = window.krovex.auth.onStateChange((st) => setAuthState(st));
    void window.krovex.updater?.check().then((info) => {
      if (info?.updateAvailable) setUpdateInfo(info);
    }).catch(() => {});
    return unsub;
  }, []);

  useEffect(() => {
    applyTheme(getSavedTheme());
    const t = setTimeout(() => setSplashVisible(false), 1150);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const apiBase =
      (import.meta.env?.['VITE_KROVEX_API_URL'] as string | undefined) ?? 'https://krovex-api.onrender.com';
    fetch(`${apiBase}/v1/public/banner`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.enabled) setLiveBanner(data);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    sendDesktopHeartbeat(activePage, language);
    trackDesktopEvent('page', activePage, language);
    const id = setInterval(() => sendDesktopHeartbeat(activePage, language), 30_000);
    return () => clearInterval(id);
  }, [activePage, language]);

  useEffect(() => {
    if (!window.krovex) return;
    return window.krovex.window.onNavigate((page) => {
      if (page in PAGE_COMPONENTS) {
        setActivePage(page as NavPageId);
      }
    });
  }, [setActivePage]);

  useEffect(() => {
    if (!window.krovex) return;
    void window.krovex.boost.getStatus().then((st) => setBoostActive(st.active)).catch(() => {});
    return window.krovex.boost.onStatusChange((st) => setBoostActive(st.active));
  }, [setBoostActive]);

  useEffect(() => {
    let cancelled = false;
    let cleanup: (() => void) | undefined;
    void initTelemetry().then((fn) => {
      if (cancelled) {
        fn?.();
      } else {
        cleanup = fn;
      }
    });
    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [initTelemetry]);

  const ActivePageComponent = PAGE_COMPONENTS[activePage];

  const isElectron = typeof window !== 'undefined' && Boolean(window.krovex?.auth);
  const isAuthorized = !isElectron || Boolean(authState?.authorized);

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex h-screen w-screen flex-col overflow-hidden bg-kx-bg text-kx-text">
        <TitleBar />

        {isElectron && !authState ? (
          <div className="flex flex-1 items-center justify-center bg-kx-bg text-xs text-kx-muted">
            Verifying Krovex session...
          </div>
        ) : authState && !authState.authorized ? (
          <AuthGate authState={authState} onAuthChange={setAuthState} />
        ) : (
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <Sidebar />

          <main className="kx-tech-grid relative flex-1 overflow-y-auto bg-kx-bg px-7 py-6">
            {/* Esports Dark Hardware ambient light fields (theme-aware & boost-reactive) */}
            <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
              <motion.div
                animate={{
                  background: boostActive
                    ? 'radial-gradient(640px circle at 14% 0%, rgba(61, 220, 132, 0.11), transparent 70%)'
                    : 'radial-gradient(640px circle at 14% 0%, rgb(var(--kx-accent-rgb) / 0.10), transparent 70%)',
                }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
                className="absolute inset-0"
              />
              <div className="kx-float-slow absolute -right-40 top-1/4 h-[420px] w-[420px] rounded-full bg-kx-accent/[0.045] blur-[120px]" />
              <div className="absolute -bottom-32 left-1/3 h-[340px] w-[480px] rounded-full bg-[#3DDC84]/[0.03] blur-[130px]" />
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,transparent_30%,rgba(8,9,12,0.58)_100%)]" />
            </div>

            <div key={activePage} className="relative z-10 mx-auto max-w-6xl">
              {updateInfo?.updateAvailable && (
                <div className="mb-4 flex items-center justify-between gap-3 rounded-kx border border-kx-success/40 bg-kx-success-muted px-4 py-2.5 text-xs text-kx-success">
                  <div className="flex items-center gap-2.5">
                    <Download className="h-3.5 w-3.5 shrink-0" />
                    <span className="font-semibold">
                      Krovex v{updateInfo.latestVersion} available (current v{updateInfo.currentVersion})
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void window.krovex?.updater.openDownload()}
                      className="rounded bg-kx-success px-2.5 py-1 text-[11px] font-semibold text-[#07110B]"
                    >
                      Download Update
                    </button>
                    <button
                      type="button"
                      onClick={() => setUpdateInfo(null)}
                      aria-label="Dismiss update"
                      className="rounded p-0.5 opacity-70 hover:opacity-100"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
              {liveBanner && (
                <div
                  className={`mb-4 flex items-center justify-between gap-3 rounded-kx border px-4 py-2.5 text-xs ${
                    liveBanner.level === 'warning'
                      ? 'border-kx-warning/40 bg-kx-warning-muted text-kx-warning'
                      : liveBanner.level === 'accent'
                        ? 'border-kx-accent/40 bg-kx-accent-muted text-kx-text'
                        : 'border-kx-border-strong bg-kx-surface text-kx-text'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Megaphone className="h-3.5 w-3.5 shrink-0 text-kx-accent" />
                    <span className="font-semibold shrink-0">{liveBanner.title}</span>
                    <span className="truncate opacity-90">{liveBanner.message}</span>
                    <span className="rounded bg-kx-bg px-1.5 py-0.5 font-mono text-[10px] text-kx-muted">
                      v{liveBanner.latestVersion}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLiveBanner(null)}
                    aria-label="Dismiss announcement"
                    className="rounded p-0.5 opacity-70 hover:opacity-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
              <PageErrorBoundary resetKey={activePage}>
                <ActivePageComponent />
              </PageErrorBoundary>
            </div>
          </main>
        </div>
        )}

        {/* Animated Boot Splash Screen */}
        {splashVisible && (
          <div className="kx-tech-grid fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#08090C]/98 backdrop-blur-md">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute h-[420px] w-[420px] rounded-full bg-kx-accent/15 blur-[120px]"
            />
            <div
              aria-hidden="true"
              className="kx-scanline pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-transparent via-kx-accent/15 to-transparent"
            />
            <div className="relative flex flex-col items-center rounded-2xl border border-kx-border-strong/70 bg-kx-surface/85 px-10 py-8 shadow-kx-modal backdrop-blur-md">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-kx-accent text-2xl font-extrabold text-white shadow-kx-accent">
                <svg viewBox="0 0 16 16" className="h-8 w-8 fill-white" aria-hidden="true">
                  <path d="M3.5 2.5h2.4v4.4l4.1-4.4h3L8.3 7.7l4.9 5.8h-3.1L5.9 8.7v4.8H3.5V2.5z" />
                </svg>
              </div>
              <h2 className="mt-4 text-lg font-bold tracking-[0.26em] text-white">KROVEX</h2>
              <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.14em] text-kx-muted">
                Less latency. More control.
              </p>
              <div className="mt-5 h-1 w-56 overflow-hidden rounded-full bg-kx-border">
                <div className="kx-boot-bar h-full w-full origin-left rounded-full bg-kx-accent shadow-kx-accent-sm" />
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-3 font-mono text-[10px] text-kx-success">
                <span className="inline-flex items-center gap-1 rounded border border-kx-success/25 bg-kx-success-muted px-2 py-0.5">
                  <CheckCircle2 className="h-3 w-3" />
                  DPAPI Backup
                </span>
                <span className="inline-flex items-center gap-1 rounded border border-kx-success/25 bg-kx-success-muted px-2 py-0.5">
                  <CheckCircle2 className="h-3 w-3" />
                  FiveM Guard
                </span>
                <span className="inline-flex items-center gap-1 rounded border border-kx-accent/30 bg-kx-accent-muted px-2 py-0.5 text-kx-accent">
                  <CheckCircle2 className="h-3 w-3" />
                  92 Tweaks
                </span>
              </div>
            </div>
          </div>
        )}

        {isAuthorized && <OnboardingModal />}
        <ToastViewport />
      </div>
    </MotionConfig>
  );
}
