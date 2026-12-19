import { useState } from 'react';
import { Info, Shield, Waypoints } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { GAME_ROUTES_CATALOG } from '@krovex/shared';
import {
  AnimatedNumber,
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Select,
  Sparkline,
  StaggerContainer,
  StaggerItem,
  Toggle,
  toast,
} from '@/components/ui';

type GameRoute = { id: string; name: string; allowedCidrs: string[] };
const GAMES = GAME_ROUTES_CATALOG as GameRoute[];

const NODES = [
  { value: 'auto', label: 'Auto Best Node' },
  { value: 'eu-south-mil-1', label: 'EU South · Milan' },
  { value: 'eu-central-fra-1', label: 'EU Central · Frankfurt' },
  { value: 'eu-west-lon-1', label: 'EU West · London' },
  { value: 'na-east-iad-1', label: 'NA East · Virginia' },
];

const DIRECT_SERIES = [34, 36, 33, 39, 35, 34, 41, 35, 36, 34, 38, 35, 34, 36];
const ROUTED_SERIES = [24, 24, 25, 24, 23, 24, 25, 24, 24, 23, 24, 24, 23, 24];

export function RoutePage() {
  const { t } = useTranslation();
  const [gameId, setGameId] = useState(GAMES[0]?.id ?? 'cs2');
  const [nodeId, setNodeId] = useState('auto');
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [killSwitch, setKillSwitch] = useState(false);
  const [autoReconnect, setAutoReconnect] = useState(true);

  const selectedGame = GAMES.find((g) => g.id === gameId) ?? GAMES[0]!;

  const handleToggleConnect = () => {
    if (connected) {
      setConnected(false);
      toast('Krovex Route disconnected — traffic back on direct ISP path', 'info');
      return;
    }
    setConnecting(true);
    window.setTimeout(() => {
      setConnecting(false);
      setConnected(true);
      toast(`Split-tunnel active for ${selectedGame.name} (${nodeId === 'auto' ? 'Milan' : nodeId})`, 'success');
    }, 550);
  };

  const directPing = 35.6;
  const routedPing = 24.0;
  const savedMs = Number((directPing - routedPing).toFixed(1));

  return (
    <StaggerContainer className="space-y-5">
      <StaggerItem className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-kx-text">
              {t('ui.route.title')}
            </h1>
            <Badge variant={connected ? 'success' : 'neutral'} dot pulse={connected}>
              {connected ? t('ui.route.connected') : t('ui.route.disconnected')}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-kx-muted">{t('ui.route.subtitle')}</p>
        </div>

        <Button
          size="md"
          variant={connected ? 'danger' : 'primary'}
          loading={connecting}
          onClick={handleToggleConnect}
        >
          <Waypoints className="h-4 w-4" />
          {connected ? t('ui.route.disconnect') : t('ui.route.connect')}
        </Button>
      </StaggerItem>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Controls */}
        <StaggerItem>
          <Card className="space-y-4">
            <CardHeader className="mb-1">
              <div>
                <CardTitle>{t('extra.routeExtra.configTitle')}</CardTitle>
                <CardDescription>Client-side Curve25519 keys · split-tunnel CIDR only</CardDescription>
              </div>
            </CardHeader>

            <div className="space-y-3 text-xs">
              <div>
                <p className="mb-1.5 text-kx-muted">{t('extra.routeExtra.targetGame')}</p>
                <Select
                  className="w-full"
                  value={gameId}
                  onChange={setGameId}
                  disabled={connected}
                  options={GAMES.map((g) => ({ value: g.id, label: g.name }))}
                />
              </div>

              <div>
                <p className="mb-1.5 text-kx-muted">{t('extra.routeExtra.relayNode')}</p>
                <Select
                  className="w-full"
                  value={nodeId}
                  onChange={setNodeId}
                  disabled={connected}
                  options={NODES}
                />
              </div>

              <div className="flex items-center justify-between border-t border-kx-border pt-3">
                <div>
                  <p className="font-medium text-kx-text">{t('extra.routeExtra.autoReconnect')}</p>
                  <p className="text-[11px] text-kx-muted">{t('extra.routeExtra.autoReconnectDesc')}</p>
                </div>
                <Toggle checked={autoReconnect} onChange={setAutoReconnect} label="Auto-reconnect" />
              </div>

              <div className="flex items-center justify-between border-t border-kx-border pt-3">
                <div>
                  <p className="font-medium text-kx-text">{t('extra.routeExtra.killSwitch')}</p>
                  <p className="text-[11px] text-kx-muted">{t('extra.routeExtra.killSwitchDesc')}</p>
                </div>
                <Toggle checked={killSwitch} onChange={setKillSwitch} label="Kill-Switch" />
              </div>
            </div>

            <div className="rounded-kx border border-kx-border bg-kx-bg/60 p-3 text-[11px]">
              <p className="font-medium text-kx-text">Split-tunnel AllowedIPs ({selectedGame.name})</p>
              <p className="tabular-nums-mono mt-1 break-all text-kx-muted">
                {selectedGame.allowedCidrs.join(', ')}
              </p>
            </div>
          </Card>
        </StaggerItem>

        {/* Direct vs Routed Comparison */}
        <StaggerItem className="lg:col-span-2">
          <Card active={connected} className="flex h-full flex-col justify-between space-y-4">
            <CardHeader className="mb-0">
              <div>
                <CardTitle>{t('extra.routeExtra.comparisonTitle')}</CardTitle>
                <CardDescription>{t('extra.routeExtra.comparisonDesc')}</CardDescription>
              </div>
              {connected && (
                <Badge variant="success" dot pulse>
                  -{savedMs} ms saved
                </Badge>
              )}
            </CardHeader>

            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-kx border border-kx-border bg-kx-bg/60 p-3.5">
                <p className="text-[11px] text-kx-muted">{t('extra.routeExtra.directIsp')}</p>
                <p className="mt-1 text-xl font-semibold text-kx-text">
                  <AnimatedNumber value={directPing} decimals={1} suffix=" ms" />
                </p>
                <p className="tabular-nums-mono mt-0.5 text-[11px] text-kx-warning">Jitter 3.2 ms</p>
              </div>

              <div className="rounded-kx border border-kx-border bg-kx-bg/60 p-3.5">
                <p className="text-[11px] text-kx-muted">Via Krovex Route</p>
                <p className="mt-1 text-xl font-semibold text-kx-success">
                  <AnimatedNumber value={connected ? routedPing : directPing} decimals={1} suffix=" ms" />
                </p>
                <p className="tabular-nums-mono mt-0.5 text-[11px] text-kx-success">
                  {connected ? 'Jitter 0.7 ms' : 'Standby'}
                </p>
              </div>

              <div className="rounded-kx border border-kx-border bg-kx-bg/60 p-3.5">
                <p className="text-[11px] text-kx-muted">Packet Loss</p>
                <p className="tabular-nums-mono mt-1 text-xl font-semibold text-kx-text">
                  {connected ? '0.0%' : '0.4%'}
                </p>
                <p className="mt-0.5 text-[11px] text-kx-muted">
                  {connected ? 'Clean relay path' : 'ISP baseline'}
                </p>
              </div>
            </div>

            <div className="rounded-kx border border-kx-border bg-kx-bg/70 px-3 py-4">
              <Sparkline
                data={connected ? ROUTED_SERIES : DIRECT_SERIES}
                height={104}
                color={connected ? '#3DDC84' : '#FF4B2B'}
                unit="ms"
              />
            </div>

            <div className="flex items-start gap-2 rounded-kx border border-kx-border bg-kx-bg/50 p-3 text-[11px] text-kx-muted">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-kx-subtle" />
              <span>
                Transparency notice: routing improvements depend on your ISP&apos;s peering. When
                your direct path is already optimal, Krovex recommends staying direct.
              </span>
            </div>
          </Card>
        </StaggerItem>
      </div>

      <StaggerItem>
        <div className="flex items-center gap-2 text-[11px] text-kx-subtle">
          <Shield className="h-3.5 w-3.5 text-kx-success" />
          <span>
            WireGuard kernel/WinTun transport only — never hooks game binaries or touches anti-cheat.
          </span>
        </div>
      </StaggerItem>
    </StaggerContainer>
  );
}
