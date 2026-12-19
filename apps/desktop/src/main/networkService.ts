import { execFile } from 'child_process';
import { Resolver } from 'dns/promises';
import { performance } from 'perf_hooks';
import { promisify } from 'util';
import {
  PingHostSchema,
  REGIONS_CATALOG,
  type DnsBenchmarkEntry,
  type ProcessConnectionSummary,
  type RegionEndpoint,
  type RegionPingResult,
  type TracerouteHop,
} from '@krovex/shared';

const execFileAsync = promisify(execFile);

const DNS_PROVIDERS = [
  { id: 'cloudflare', name: 'Cloudflare', primary: '1.1.1.1', secondary: '1.0.0.1' },
  { id: 'google', name: 'Google Public DNS', primary: '8.8.8.8', secondary: '8.8.4.4' },
  { id: 'quad9', name: 'Quad9', primary: '9.9.9.9', secondary: '149.112.112.112' },
  { id: 'opendns', name: 'OpenDNS', primary: '208.67.222.222', secondary: '208.67.220.220' },
  { id: 'adguard', name: 'AdGuard DNS', primary: '94.140.14.14', secondary: '94.140.15.15' },
] as const;

const BENCHMARK_DOMAINS = ['cloudflare.com', 'steampowered.com', 'riotgames.com'];

async function pingHostSamples(host: string, count = 4): Promise<number[]> {
  try {
    const args =
      process.platform === 'win32'
        ? ['-n', String(count), '-w', '800', host]
        : ['-c', String(count), '-W', '1', host];
    const { stdout } = await execFileAsync('ping', args, {
      timeout: count * 1200 + 1500,
      windowsHide: true,
    });

    const times: number[] = [];
    for (const line of stdout.split(/\r?\n/)) {
      if (/(?:time|tempo|durata|zeit|temps)\s*<\s*1\s*ms/i.test(line)) {
        times.push(0.5);
        continue;
      }
      const m = line.match(/(?:time|tempo|durata|zeit|temps)\s*[=:]\s*(\d+(?:[.,]\d+)?)\s*ms/i);
      if (m?.[1]) {
        const val = Number.parseFloat(m[1].replace(',', '.'));
        if (Number.isFinite(val)) times.push(val);
      }
    }
    return times;
  } catch {
    return [];
  }
}

export async function pingAllRegions(): Promise<RegionPingResult[]> {
  const endpoints = REGIONS_CATALOG as RegionEndpoint[];
  const samplesCount = 4;

  const raw = await Promise.all(
    endpoints.map(async (ep): Promise<RegionPingResult> => {
      const times = await pingHostSamples(ep.host, samplesCount);
      const loss = Number((((samplesCount - times.length) / samplesCount) * 100).toFixed(1));

      if (times.length === 0) {
        return {
          ...ep,
          avgMs: null,
          minMs: null,
          maxMs: null,
          jitterMs: 0,
          packetLossPercent: 100,
          recommended: false,
        };
      }

      const avg = Number((times.reduce((a, b) => a + b, 0) / times.length).toFixed(1));
      const min = Number(Math.min(...times).toFixed(1));
      const max = Number(Math.max(...times).toFixed(1));
      let diffSum = 0;
      for (let i = 1; i < times.length; i++) {
        diffSum += Math.abs(times[i]! - times[i - 1]!);
      }
      const jitter = times.length > 1 ? Number((diffSum / (times.length - 1)).toFixed(1)) : 0;

      return {
        ...ep,
        avgMs: avg,
        minMs: min,
        maxMs: max,
        jitterMs: jitter,
        packetLossPercent: Math.max(0, loss),
        recommended: false,
      };
    })
  );

  // Sort by lowest avg ping and mark best
  raw.sort((a, b) => (a.avgMs ?? 9999) - (b.avgMs ?? 9999));
  if (raw[0] && raw[0].avgMs !== null) {
    raw[0].recommended = true;
  }
  return raw;
}

export async function runTraceroute(rawHost: string): Promise<TracerouteHop[]> {
  const host = PingHostSchema.parse(rawHost);
  const hops: TracerouteHop[] = [];

  try {
    const { stdout } = await execFileAsync(
      'tracert.exe',
      ['-d', '-h', '14', '-w', '650', host],
      { timeout: 18_000, windowsHide: true }
    );

    for (const line of stdout.split(/\r?\n/)) {
      const match = line.match(/^\s*(\d+)\s+(.+)$/);
      if (!match?.[1] || !match[2]) continue;

      const hopNum = Number.parseInt(match[1], 10);
      const rest = match[2].trim();
      const ipMatch = rest.match(/(\d{1,3}(?:\.\d{1,3}){3}|[0-9a-fA-F:]{4,})/);
      const msMatches = [...rest.matchAll(/(\d+)\s*ms/gi)].map((m) => Number.parseInt(m[1]!, 10));
      const lt1 = /<\s*1\s*ms/i.test(rest);

      const avgMs =
        msMatches.length > 0
          ? Number((msMatches.reduce((a, b) => a + b, 0) / msMatches.length).toFixed(1))
          : lt1
            ? 0.5
            : null;

      hops.push({
        hop: hopNum,
        ip: ipMatch?.[1] ?? '*',
        ms: avgMs,
        timedOut: !ipMatch,
      });
    }
  } catch {
    // Return partial hops if tracert timed out
  }

  return hops;
}

export async function benchmarkDnsProviders(): Promise<DnsBenchmarkEntry[]> {
  const results = await Promise.all(
    DNS_PROVIDERS.map(async (provider): Promise<DnsBenchmarkEntry> => {
      const resolver = new Resolver({ timeout: 1500, tries: 1 });
      resolver.setServers([provider.primary]);

      const latencies: number[] = [];
      for (const domain of BENCHMARK_DOMAINS) {
        const start = performance.now();
        try {
          await resolver.resolve4(domain);
          latencies.push(performance.now() - start);
        } catch {
          // timeout or NXDOMAIN
        }
      }

      const avgMs =
        latencies.length > 0
          ? Number((latencies.reduce((a, b) => a + b, 0) / latencies.length).toFixed(1))
          : null;

      return {
        id: provider.id,
        name: provider.name,
        primary: provider.primary,
        secondary: provider.secondary,
        avgMs,
        successRate: Math.round((latencies.length / BENCHMARK_DOMAINS.length) * 100),
        recommended: false,
      };
    })
  );

  results.sort((a, b) => (a.avgMs ?? 9999) - (b.avgMs ?? 9999));
  if (results[0] && results[0].avgMs !== null) {
    results[0].recommended = true;
  }
  return results;
}

export async function listActiveConnections(): Promise<ProcessConnectionSummary[]> {
  if (process.platform !== 'win32') return [];

  try {
    const [netstatRes, tasklistRes] = await Promise.all([
      execFileAsync('netstat.exe', ['-ano'], {
        timeout: 4000,
        windowsHide: true,
        maxBuffer: 4 * 1024 * 1024,
      }),
      execFileAsync('tasklist.exe', ['/FO', 'CSV', '/NH'], {
        timeout: 3000,
        windowsHide: true,
        maxBuffer: 4 * 1024 * 1024,
      }),
    ]);

    const pidToName = new Map<number, string>();
    for (const line of tasklistRes.stdout.split(/\r?\n/)) {
      const m = line.match(/^"([^"]+)","(\d+)"/);
      if (m?.[1] && m[2]) {
        pidToName.set(Number.parseInt(m[2], 10), m[1]);
      }
    }

    const byPid = new Map<
      number,
      { tcp: number; udp: number; remotes: Set<string> }
    >();

    for (const line of netstatRes.stdout.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('TCP') && !trimmed.startsWith('UDP')) continue;
      const parts = trimmed.split(/\s+/);
      const proto = parts[0];
      const remote = parts[2] ?? '';
      const pidStr = parts[parts.length - 1] ?? '';
      const pid = Number.parseInt(pidStr, 10);
      if (!Number.isFinite(pid) || pid <= 0) continue;

      let bucket = byPid.get(pid);
      if (!bucket) {
        bucket = { tcp: 0, udp: 0, remotes: new Set() };
        byPid.set(pid, bucket);
      }

      if (proto === 'TCP') {
        bucket.tcp++;
        if (
          remote &&
          !remote.startsWith('0.0.0.0') &&
          !remote.startsWith('127.0.0.1') &&
          !remote.startsWith('[::]') &&
          bucket.remotes.size < 3
        ) {
          bucket.remotes.add(remote);
        }
      } else {
        bucket.udp++;
      }
    }

    return Array.from(byPid.entries())
      .map(([pid, info]) => ({
        pid,
        processName: pidToName.get(pid) ?? `PID ${pid}`,
        tcpCount: info.tcp,
        udpCount: info.udp,
        sampleRemotes: Array.from(info.remotes),
      }))
      .sort((a, b) => b.tcpCount + b.udpCount - (a.tcpCount + a.udpCount))
      .slice(0, 20);
  } catch {
    return [];
  }
}
