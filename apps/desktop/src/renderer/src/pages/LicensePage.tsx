import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  AtSign,
  CheckCircle2,
  Copy,
  ExternalLink,
  Gamepad2,
  Globe,
  KeyRound,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, StaggerContainer, StaggerItem, toast } from '@/components/ui';
import { cn } from '@/lib/cn';
import { useAppStore } from '@/store/useAppStore';

function formatDaysRemaining(
  expiresAt: string | null,
  t: (k: string, opts?: Record<string, unknown>) => string
): string {
  if (!expiresAt) return t('extra.account.lifetime');
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (diffMs <= 0) return t('extra.account.expired');
  const days = Math.ceil(diffMs / (24 * 60 * 60 * 1000));
  return t('extra.account.daysRemaining', { days });
}

export function LicensePage() {
  const { t } = useTranslation();
  const license = useAppStore((s) => s.license);
  const activateLicense = useAppStore((s) => s.activateLicense);
  const validateLicense = useAppStore((s) => s.validateLicense);
  const deactivateLicense = useAppStore((s) => s.deactivateLicense);
  const setOnboardingOpen = useAppStore((s) => s.setOnboardingOpen);

  const [authTab, setAuthTab] = useState<'account' | 'key'>('account');
  const [accountMode, setAccountMode] = useState<'signup' | 'signin'>('signup');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [keyInput, setKeyInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [validating, setValidating] = useState(false);

  const handleActivate = async () => {
    setError(null);
    setSubmitting(true);
    const result = await activateLicense(keyInput);
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error ?? 'Invalid license key');
      return;
    }
    setKeyInput('');
    toast(t('license.activatedToast'), 'success');
  };

  const handleAccountSubmit = () => {
    if (!email.trim() || !password.trim()) {
      toast('Enter your email and password, or sign in via the Krovex website', 'warning');
      return;
    }
    toast('Opening Krovex Account Portal to complete sign-in...', 'info');
    void window.krovex?.license.openPortal();
  };

  const handleValidate = async () => {
    setValidating(true);
    const updated = await validateLicense();
    setValidating(false);
    if (updated.errorCode === 'SERVER_UNREACHABLE') {
      toast('Server unreachable — using offline grace period', 'warning');
    } else if (updated.status === 'ACTIVE') {
      toast('License re-validated with Krovex API', 'success');
    } else {
      toast(`License status: ${updated.status}`, 'danger');
    }
  };

  const handleDeactivate = async () => {
    await deactivateLicense();
    toast(t('license.deactivatedToast'), 'info');
  };

  const copyHwid = async () => {
    if (!license.shortHwid) return;
    await navigator.clipboard.writeText(license.shortHwid);
    toast('Hardware ID copied to clipboard', 'info');
  };

  const statusVariant =
    license.status === 'ACTIVE'
      ? 'success'
      : license.status === 'INACTIVE'
        ? 'neutral'
        : 'danger';

  return (
    <StaggerContainer className="space-y-5 max-w-4xl">
      <StaggerItem className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-kx-text">{t('license.title')}</h1>
          <p className="mt-1 text-xs text-kx-muted">{t('license.subtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => setOnboardingOpen(true)}>
            <Sparkles className="h-3.5 w-3.5" />
            {t('extra.account.setupWizard')}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => void window.krovex?.license.openPortal()}
          >
            <ExternalLink className="h-3.5 w-3.5" />
            {t('extra.account.manageWebsite')}
          </Button>
          <Badge variant={statusVariant} dot pulse={license.status === 'ACTIVE'}>
            {license.status === 'ACTIVE' ? t('license.statusActive') : license.status}
          </Badge>
        </div>
      </StaggerItem>

      {license.errorCode && (
        <StaggerItem>
          <div className="flex items-center gap-2.5 rounded-kx border border-kx-warning/35 bg-kx-warning-muted px-4 py-3 text-xs text-kx-warning">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              {license.errorCode === 'SERVER_UNREACHABLE'
                ? t('extra.account.offlineNotice', {
                    hours: license.offlineGraceHoursRemaining ?? 0,
                  })
                : `License notice: ${license.errorCode}`}
            </span>
          </div>
        </StaggerItem>
      )}

      {license.status === 'ACTIVE' ? (
        <StaggerItem>
          <Card active className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-xs text-kx-muted">{t('license.plan')}</p>
                <p className="mt-1 font-semibold text-kx-text">{license.plan}</p>
              </div>
              <div>
                <p className="text-xs text-kx-muted">{t('license.key')}</p>
                <p className="tabular-nums-mono mt-1 text-kx-text">{license.maskedKey}</p>
              </div>
              <div>
                <p className="text-xs text-kx-muted">{t('license.device')}</p>
                <p className="tabular-nums-mono mt-1 text-kx-text">{license.deviceLabel}</p>
              </div>
              <div>
                <p className="text-xs text-kx-muted">{t('license.expires')}</p>
                <p className="tabular-nums-mono mt-1 text-kx-success">
                  {formatDaysRemaining(license.expiresAt, t)}
                </p>
              </div>
              <div>
                <p className="text-xs text-kx-muted">{t('extra.account.hwid')}</p>
                <button
                  type="button"
                  onClick={() => void copyHwid()}
                  className="tabular-nums-mono mt-1 inline-flex items-center gap-1.5 text-xs text-kx-text hover:text-kx-accent"
                >
                  {license.shortHwid ?? '--'}
                  <Copy className="h-3 w-3 text-kx-muted" />
                </button>
              </div>
              <div>
                <p className="text-xs text-kx-muted">{t('extra.account.lastCheck')}</p>
                <p className="tabular-nums-mono mt-1 text-xs text-kx-muted">
                  {license.lastValidatedAt
                    ? new Date(license.lastValidatedAt).toLocaleString()
                    : t('extra.account.pending')}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-kx-border pt-4">
              <Button
                variant="secondary"
                size="sm"
                loading={validating}
                onClick={() => void handleValidate()}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {t('extra.account.revalidate')}
              </Button>
              <Button variant="danger" size="sm" onClick={() => void handleDeactivate()}>
                {t('license.deactivateBtn')}
              </Button>
            </div>
          </Card>
        </StaggerItem>
      ) : (
        <StaggerItem>
          {/* Split-Screen Krovex Account & License Activation */}
          <Card padding="none" className="overflow-hidden">
            <div className="grid grid-cols-1 md:grid-cols-2">
              {/* Left Brand Column */}
              <div className="relative flex flex-col justify-between border-b border-kx-border bg-gradient-to-br from-[#FF4B2B]/12 via-kx-bg to-kx-surface p-7 md:border-b-0 md:border-r">
                <div className="space-y-5">
                  <div className="flex h-12 w-12 items-center justify-center rounded-kx bg-kx-accent text-lg font-extrabold text-white shadow-kx-accent">
                    K
                  </div>

                  <div>
                    <h2 className="text-2xl font-bold tracking-tight text-kx-text">
                      {t('extra.account.welcomeTitle')}
                    </h2>
                    <p className="mt-1.5 text-xs text-kx-muted">
                      {t('extra.account.welcomeDesc')}
                    </p>
                  </div>

                  <ul className="space-y-3 pt-1 text-xs text-kx-text">
                    <li className="flex items-center gap-2.5">
                      <Zap className="h-4 w-4 text-kx-accent" />
                      <span>{t('extra.account.perk1')}</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Globe className="h-4 w-4 text-kx-accent" />
                      <span>{t('extra.account.perk2')}</span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Gamepad2 className="h-4 w-4 text-kx-accent" />
                      <span>{t('extra.account.perk3')}</span>
                    </li>
                  </ul>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-kx-border/80 pt-4 text-[11px] text-kx-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-kx-success" />
                    {t('extra.account.dpapiGrace')}
                  </span>
                  {license.shortHwid && (
                    <button
                      type="button"
                      onClick={() => void copyHwid()}
                      className="tabular-nums-mono inline-flex items-center gap-1 hover:text-kx-text"
                    >
                      {license.shortHwid}
                      <Copy className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>

              {/* Right Auth / License Column */}
              <div className="flex flex-col justify-center p-7">
                {/* Mode Toggle: Account vs License Key */}
                <div className="mb-5 grid grid-cols-2 rounded-kx border border-kx-border bg-kx-bg p-1 text-xs">
                  <button
                    type="button"
                    onClick={() => setAuthTab('account')}
                    className={cn(
                      'rounded-[7px] py-1.5 font-medium transition-colors',
                      authTab === 'account'
                        ? 'bg-kx-surface-elevated text-kx-text shadow-sm'
                        : 'text-kx-muted hover:text-kx-text'
                    )}
                  >
                    {t('extra.account.tabAccount')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthTab('key')}
                    className={cn(
                      'rounded-[7px] py-1.5 font-medium transition-colors',
                      authTab === 'key'
                        ? 'bg-kx-surface-elevated text-kx-text shadow-sm'
                        : 'text-kx-muted hover:text-kx-text'
                    )}
                  >
                    {t('extra.account.tabKey')}
                  </button>
                </div>

                {authTab === 'account' ? (
                  <div className="space-y-4">
                    <div>
                      <h3 className="text-lg font-semibold text-kx-text">
                        {accountMode === 'signup'
                          ? t('extra.account.createAccountTitle')
                          : t('extra.account.signInTitle')}
                      </h3>
                      <p className="mt-0.5 text-xs text-kx-muted">
                        {accountMode === 'signup' ? (
                          <>
                            {t('extra.account.alreadyHave')}{' '}
                            <button
                              type="button"
                              onClick={() => setAccountMode('signin')}
                              className="font-medium text-kx-accent hover:underline"
                            >
                              {t('extra.account.signInLink')}
                            </button>
                          </>
                        ) : (
                          <>
                            {t('extra.account.newToKrovex')}{' '}
                            <button
                              type="button"
                              onClick={() => setAccountMode('signup')}
                              className="font-medium text-kx-accent hover:underline"
                            >
                              {t('extra.account.createLink')}
                            </button>
                          </>
                        )}
                      </p>
                    </div>

                    <div className="space-y-2.5">
                      {accountMode === 'signup' && (
                        <div className="relative">
                          <AtSign className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-kx-muted" />
                          <input
                            type="text"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            placeholder={t('extra.account.username')}
                            className="h-9 w-full rounded-kx border border-kx-border bg-kx-bg pl-9 pr-3 text-xs text-kx-text placeholder:text-kx-subtle focus:border-kx-accent focus:outline-none"
                          />
                        </div>
                      )}
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-kx-muted" />
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder={t('extra.account.email')}
                          className="h-9 w-full rounded-kx border border-kx-border bg-kx-bg pl-9 pr-3 text-xs text-kx-text placeholder:text-kx-subtle focus:border-kx-accent focus:outline-none"
                        />
                      </div>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-kx-muted" />
                        <input
                          type="password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleAccountSubmit();
                          }}
                          placeholder={t('extra.account.password')}
                          className="h-9 w-full rounded-kx border border-kx-border bg-kx-bg pl-9 pr-3 text-xs text-kx-text placeholder:text-kx-subtle focus:border-kx-accent focus:outline-none"
                        />
                      </div>
                    </div>

                    <Button className="w-full" onClick={handleAccountSubmit}>
                      {accountMode === 'signup'
                        ? t('extra.account.createBtn')
                        : t('extra.account.signInBtn')}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>

                    <div className="flex items-center gap-3 text-[10px] uppercase tracking-wider text-kx-subtle">
                      <span className="h-px flex-1 bg-kx-border" />
                      <span>{t('extra.account.or')}</span>
                      <span className="h-px flex-1 bg-kx-border" />
                    </div>

                    <Button
                      variant="secondary"
                      className="w-full"
                      onClick={() => void window.krovex?.license.openPortal()}
                    >
                      <Globe className="h-3.5 w-3.5" />
                      {t('extra.account.signInWebsite')}
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-start gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-kx border border-kx-border-strong bg-kx-bg text-kx-accent">
                        <KeyRound className="h-4 w-4" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-kx-text">
                          {t('license.activateTitle')}
                        </h3>
                        <p className="mt-0.5 text-xs text-kx-muted">{t('license.activateDesc')}</p>
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      <input
                        type="text"
                        value={keyInput}
                        onChange={(e) => setKeyInput(e.target.value.toUpperCase())}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && keyInput.trim().length >= 16)
                            void handleActivate();
                        }}
                        placeholder="XXXX-XXXX-XXXX-XXXX"
                        className="tabular-nums-mono h-10 w-full rounded-kx border border-kx-border bg-kx-bg px-3 text-xs tracking-wider text-kx-text placeholder:text-kx-subtle focus:border-kx-accent focus:outline-none"
                      />
                      <Button
                        className="w-full"
                        loading={submitting}
                        onClick={() => void handleActivate()}
                        disabled={keyInput.trim().length < 16}
                      >
                        {t('license.activateBtn')}
                      </Button>
                    </div>
                    {error && <p className="text-xs text-kx-danger">{error}</p>}
                  </div>
                )}
              </div>
            </div>
          </Card>
        </StaggerItem>
      )}

      <StaggerItem>
        <div className="flex items-center gap-2 text-[11px] text-kx-subtle">
          <CheckCircle2 className="h-3.5 w-3.5 text-kx-muted" />
          <span>{t('extra.account.apiNotice')}</span>
        </div>
      </StaggerItem>
    </StaggerContainer>
  );
}
