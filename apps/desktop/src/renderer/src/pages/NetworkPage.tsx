import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Activity, Globe, RefreshCw, RotateCcw, Route, ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type {
  DnsBenchmarkEntry,
  ProcessConnectionSummary,
  RegionPingResult,
  TracerouteHop,
} from '@krovex/shared';
import {
  Badge,
  Button,
  Card,
  Modal,
  StaggerContainer,
  StaggerItem,
  Tabs,
  toast,
} from '@/components/ui';

type NetworkTab = 'regions' | 'dns' | 'traceroute' | 'connections';

export function NetworkPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<NetworkTab>('regions');

  const [regions, setRegions] = useState<RegionPingResult[]>([]);
  const [pingingRegions, setPingingRegions] = useState(false);

  const [dnsResults, setDnsResults] = useState<DnsBenchmarkEntry[]>([]);
  const [testingDns, setTestingDns] = useState(false);
  const [applyingDnsId, setApplyingDnsId] = useState<string | null>(null);

  const [traceHost, setTraceHost] = useState('1.1.1.1');
  const [hops, setHops] = useState<TracerouteHop[]>([]);
  const [tracing, setTracing] = useState(false);

  const [connections, setConnections] = useState<ProcessConnectionSummary[]>([]);
  const [loadingConnections, setLoadingConnections] = useState(false);

  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const runRegionPing = useCallback(async () => {
    if (!window.krovex) return;
    setPingingRegions(true);
    try {
      const res = await window.krovex.network.pingRegions();
      setRegions(res);
    } finally {
      setPingingRegions(false);
    }
  }, []);

  const runDnsBenchmark = useCallback(async () => {
    if (!window.krovex) return;
    setTestingDns(true);
    try {
      const res = await window.krovex.network.benchmarkDns();
      setDnsResults(res);
    } finally {
      setTestingDns(false);
    }
  }, []);

  const runTrace = async () => {
    if (!window.krovex || !traceHost.trim()) return;
    setTracing(true);
    setHops([]);
    try {
      const res = await window.krovex.network.traceroute(traceHost.trim());
      setHops(res);
      if (res.length === 0) {
        toast('No traceroute hops returned for this host', 'warning');
      }
    } catch {
      toast('Invalid host for traceroute', 'danger');
    } finally {
      setTracing(false);
    }
  };

  const loadConnections = useCallback(async () => {
    if (!window.krovex) return;
    setLoadingConnections(true);
    try {
      const res = await window.krovex.network.listConnections();
      setConnections(res);
    } finally {
      setLoadingConnections(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'regions' && regions.length === 0) void runRegionPing();
    if (tab === 'dns' && dnsResults.length === 0) void runDnsBenchmark();
    if (tab === 'connections' && connections.length === 0) void loadConnections();
  }, [tab, regions.length, dnsResults.length, connections.length, runRegionPing, runDnsBenchmark, loadConnections]);

  const handleApplyDns = async (entry: DnsBenchmarkEntry) => {
    if (!window.krovex) return;
    setApplyingDnsId(entry.id);
    try {
      const res = await window.krovex.network.applyDns({
        primary: entry.primary,
        secondary: entry.secondary,
      });
      if (res.ok) {
        toast(`Applied ${entry.name} (${entry.primary}) + flushed DNS`, 'success');
      } else {
        toast(res.error ?? 'Failed to apply DNS', 'danger');
      }
    } finally {
      setApplyingDnsId(null);
    }
  };

  const handleResetStack = async () => {
    if (!window.krovex) return;
    setResetting(true);
    try {
      const res = await window.krovex.network.resetStack();
      setResetModalOpen(false);
      if (res.ok) {
        toast('Network stack reset complete — restart Windows to finish', 'success');
      } else {
        toast(res.error ?? 'Network reset failed', 'danger');
      }
    } finally {
      setResetting(false);
    }
  };

  return (
    <StaggerContainer className="space-y-5">
      <StaggerItem className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-kx-text">
            {t('pages.network.title')}
          </h1>
          <p className="mt-1 text-xs text-kx-muted">{t('pages.network.subtitle')}</p>
        </div>

        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => setResetModalOpen(true)}>
            <RotateCcw className="h-3.5 w-3.5" />
            {t('ui.network.resetStack')}
          </Button>
          <Tabs<NetworkTab>
            value={tab}
            onChange={setTab}
            options={[
              { value: 'regions', label: t('ui.network.regionsTab') },
              { value: 'dns', label: t('ui.network.dnsTab') },
              { value: 'traceroute', label: t('ui.network.tracerouteTab') },
              { value: 'connections', label: t('ui.network.connectionsTab') },
            ]}
          />
        </div>
      </StaggerItem>

      {/* Regions Ping Test */}
      {tab === 'regions' && (
        <StaggerItem className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-kx-muted">
              4-packet ICMP test across configured regional endpoints
            </span>
            <Button size="sm" loading={pingingRegions} onClick={() => void runRegionPing()}>
              <RefreshCw className="h-3.5 w-3.5" />
              {t('pages.network.runPingTest')}
            </Button>
          </div>

          <Card padding="none" className="overflow-hidden">
            <div className="grid grid-cols-12 border-b border-kx-border bg-kx-bg/50 px-5 py-2.5 text-[11px] font-medium uppercase tracking-wider text-kx-muted">
              <span className="col-span-4">{t('extra.netExtra.region')}</span>
              <span className="col-span-4">{t('extra.netExtra.latencyBar')}</span>
              <span className="col-span-2 text-right">{t('extra.netExtra.avgJitter')}</span>
              <span className="col-span-2 text-right">{t('extra.netExtra.loss')}</span>
            </div>
            {regions.length === 0 ? (
              <div className="p-6 text-center text-xs text-kx-muted">
                {pingingRegions ? 'Measuring regional latency...' : 'Click Run Ping Test to begin.'}
              </div>
            ) : (
              regions.map((row, idx) => {
                const ms = row.avgMs ?? 150;
                const pct = Math.max(8, Math.min(100, (ms / 130) * 100));
                const barColor =
                  ms < 28 ? 'bg-kx-success' : ms < 60 ? 'bg-kx-warning' : 'bg-kx-accent';
                return (
                  <div
                    key={row.id}
                    className="grid grid-cols-12 items-center border-b border-kx-border/60 px-5 py-3.5 text-sm transition-colors hover:bg-kx-surface-hover/50 last:border-b-0"
                  >
                    <div className="col-span-4 flex items-center gap-2">
                      <div>
                        <p className="font-medium text-kx-text">{row.name}</p>
                        <p className="tabular-nums-mono text-[11px] text-kx-muted">
                          {row.location} · {row.host}
                        </p>
                      </div>
                      {row.recommended && (
                        <Badge variant="success" dot pulse>{t('extra.netExtra.best')}</Badge>
                      )}
                    </div>
                    <div className="col-span-4 pr-6">
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-kx-border">
                        <motion.div
                          className={`h-full rounded-full ${barColor}`}
                          initial={{ width: 0 }}
                          animate={{ width: `${pct}%` }}
                          transition={{
                            duration: 0.45,
                            delay: idx * 0.05,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                        />
                      </div>
                    </div>
                    <span className="col-span-2 tabular-nums-mono text-right text-xs text-kx-text">
                      {row.avgMs !== null ? `${row.avgMs} ms` : 'Timeout'}{' '}
                      <span className="text-kx-muted">/ {row.jitterMs}</span>
                    </span>
                    <span
                      className={
                        row.packetLossPercent > 0
                          ? 'col-span-2 tabular-nums-mono text-right text-xs text-kx-danger'
                          : 'col-span-2 tabular-nums-mono text-right text-xs text-kx-success'
                      }
                    >
                      {row.packetLossPercent.toFixed(1)}%
                    </span>
                  </div>
                );
              })
            )}
          </Card>

          {/* Bufferbloat & Connection Stability Grade */}
          {regions.length > 0 && (() => {
            const valid = regions.filter((r) => r.avgMs !== null);
            const best = valid.reduce<RegionPingResult | undefined>(
              (a, b) => (!a || (b.avgMs ?? 999) < (a.avgMs ?? 999) ? b : a),
              undefined
            );
            const avgJitter =
              valid.length > 0
                ? valid.reduce((s, r) => s + r.jitterMs, 0) / valid.length
                : 0;
            const maxLoss = valid.reduce((m, r) => Math.max(m, r.packetLossPercent), 0);
            const grade =
              maxLoss > 2 || avgJitter > 18
                ? { letter: 'D', color: 'text-kx-danger', badge: 'danger' as const, hint: 'High jitter/loss detected. Prefer Ethernet over Wi-Fi and enable SQM/QoS on your router.' }
                : avgJitter > 10 || maxLoss > 0.5
                  ? { letter: 'B', color: 'text-kx-warning', badge: 'warning' as const, hint: 'Moderate bufferbloat. Close background downloads and use Cloudflare/Google DNS.' }
                  : avgJitter > 4
                    ? { letter: 'A', color: 'text-kx-success', badge: 'success' as const, hint: 'Low jitter & clean routing. Competitive-ready connection.' }
                    : { letter: 'A+', color: 'text-kx-success', badge: 'success' as const, hint: 'Ultra-stable fiber-grade latency with virtually zero bufferbloat.' };
            return (
              <Card className="flex flex-wrap items-center justify-between gap-4 p-4">
                <div className="flex items-center gap-4">
                  <div className={`flex h-12 w-12 items-center justify-center rounded-kx border border-kx-border-strong bg-kx-bg font-mono text-2xl font-extrabold ${grade.color}`}>
                    {grade.letter}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-kx-text">Bufferbloat &amp; Stability Grade</p>
                      <Badge variant={grade.badge}>
                        Avg Jitter {avgJitter.toFixed(1)} ms · Max Loss {maxLoss.toFixed(1)}%
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-kx-muted">{grade.hint}</p>
                  </div>
                </div>
                {best && (
                  <div className="text-right font-mono text-xs">
                    <p className="text-kx-muted">Optimal Node</p>
                    <p className="font-semibold text-kx-success">
                      {best.name} ({best.avgMs} ms)
                    </p>
                  </div>
                )}
              </Card>
            );
          })()}
        </StaggerItem>
      )}

      {/* DNS Benchmark */}
      {tab === 'dns' && (
        <StaggerItem className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-kx-muted">{t('extra.netExtra.dnsDesc')}</span>
            <Button size="sm" loading={testingDns} onClick={() => void runDnsBenchmark()}>
              <Globe className="h-3.5 w-3.5" />{t('extra.netExtra.runDns')}</Button>
          </div>

          <Card padding="none" className="overflow-hidden">
            <div className="divide-y divide-kx-border/60">
              {dnsResults.length === 0 ? (
                <div className="p-6 text-center text-xs text-kx-muted">
                  {testingDns ? 'Benchmarking DNS resolvers...' : 'No results yet.'}
                </div>
              ) : (
                dnsResults.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-kx-surface-hover/50"
                  >
                    <div className="flex items-center gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-kx-text">{entry.name}</span>
                          {entry.recommended && (
                            <Badge variant="success" dot>{t('extra.netExtra.fastest')}</Badge>
                          )}
                        </div>
                        <p className="tabular-nums-mono text-[11px] text-kx-muted">
                          {entry.primary} · {entry.secondary}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <span className="tabular-nums-mono text-xs font-medium text-kx-text">
                        {entry.avgMs !== null ? `${entry.avgMs} ms` : 'Timeout'}
                      </span>
                      <Button
                        size="sm"
                        variant={entry.recommended ? 'primary' : 'secondary'}
                        loading={applyingDnsId === entry.id}
                        onClick={() => void handleApplyDns(entry)}
                      >{t('extra.netExtra.applyDns')}</Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>
        </StaggerItem>
      )}

      {/* Traceroute Viewer */}
      {tab === 'traceroute' && (
        <StaggerItem className="space-y-3">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={traceHost}
              onChange={(e) => setTraceHost(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void runTrace();
              }}
              placeholder="1.1.1.1 or game server IP"
              className="tabular-nums-mono h-9 w-64 rounded-kx border border-kx-border bg-kx-surface px-3 text-xs text-kx-text focus:border-kx-accent focus:outline-none"
            />
            <Button size="sm" loading={tracing} onClick={() => void runTrace()}>
              <Route className="h-3.5 w-3.5" />{t('extra.netExtra.runTraceroute')}</Button>
          </div>

          <Card padding="none" className="overflow-hidden font-mono text-xs">
            {hops.length === 0 ? (
              <div className="p-6 text-center text-kx-muted">
                {tracing
                  ? `Tracing route to ${traceHost} (up to 14 hops)...`
                  : 'Enter a target IP or hostname and click Run Traceroute.'}
              </div>
            ) : (
              <div className="divide-y divide-kx-border/60">
                {hops.map((hop, idx) => (
                  <motion.div
                    key={hop.hop}
                    initial={{ opacity: 0, x: -6 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.16, delay: idx * 0.03 }}
                    className="flex items-center justify-between px-4 py-2.5"
                  >
                    <div className="flex items-center gap-4">
                      <span className="w-8 text-kx-subtle">#{hop.hop}</span>
                      <span className={hop.timedOut ? 'text-kx-subtle' : 'text-kx-text'}>
                        {hop.timedOut ? '* * * (Request timed out)' : hop.ip}
                      </span>
                    </div>
                    <span className="text-kx-muted">
                      {hop.ms !== null ? `${hop.ms} ms` : '--'}
                    </span>
                  </motion.div>
                ))}
              </div>
            )}
          </Card>
        </StaggerItem>
      )}

      {/* Live Connections Monitor */}
      {tab === 'connections' && (
        <StaggerItem className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-kx-muted">
              Active TCP/UDP sockets grouped by process (top 20)
            </span>
            <Button size="sm" variant="secondary" loading={loadingConnections} onClick={() => void loadConnections()}>
              <Activity className="h-3.5 w-3.5" />
              Refresh
            </Button>
          </div>

          <Card padding="none" className="overflow-hidden">
            <div className="grid grid-cols-12 border-b border-kx-border bg-kx-bg/50 px-4 py-2 text-[11px] font-medium uppercase tracking-wider text-kx-muted">
              <span className="col-span-4">Process</span>
              <span className="col-span-2 text-right">TCP / UDP</span>
              <span className="col-span-6 pl-4">Remote Endpoints</span>
            </div>
            <div className="divide-y divide-kx-border/60 text-xs">
              {connections.map((c) => (
                <div key={c.pid} className="grid grid-cols-12 items-center px-4 py-2.5">
                  <div className="col-span-4 truncate">
                    <span className="font-medium text-kx-text">{c.processName}</span>
                    <span className="tabular-nums-mono ml-2 text-[10px] text-kx-subtle">
                      PID {c.pid}
                    </span>
                  </div>
                  <span className="col-span-2 tabular-nums-mono text-right text-kx-text">
                    {c.tcpCount} / {c.udpCount}
                  </span>
                  <span className="col-span-6 truncate pl-4 font-mono text-[11px] text-kx-muted">
                    {c.sampleRemotes.length > 0 ? c.sampleRemotes.join(', ') : 'Listening / Local'}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </StaggerItem>
      )}

      {/* Network Reset Confirmation Modal */}
      <Modal
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        title="Reset Windows Network Stack?"
        description="Runs netsh winsock reset, netsh int ip reset, and ipconfig /flushdns. Requires an elevated helper and a Windows reboot."
        footer={
          <>
            <Button size="sm" variant="ghost" onClick={() => setResetModalOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" variant="danger" loading={resetting} onClick={() => void handleResetStack()}>
              Confirm Reset
            </Button>
          </>
        }
      >
        <div className="flex items-center gap-2.5 rounded-kx border border-kx-warning/30 bg-kx-warning-muted p-3 text-xs text-kx-warning">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>Active network connections may briefly disconnect until you restart Windows.</span>
        </div>
      </Modal>
    </StaggerContainer>
  );
}
