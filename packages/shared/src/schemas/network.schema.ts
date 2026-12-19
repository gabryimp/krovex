import { z } from 'zod';

export interface RegionEndpoint {
  id: string;
  name: string;
  location: string;
  host: string;
}

export interface RegionPingResult {
  id: string;
  name: string;
  location: string;
  host: string;
  avgMs: number | null;
  minMs: number | null;
  maxMs: number | null;
  jitterMs: number;
  packetLossPercent: number;
  recommended: boolean;
}

export interface TracerouteHop {
  hop: number;
  ip: string;
  ms: number | null;
  timedOut: boolean;
}

export interface DnsBenchmarkEntry {
  id: string;
  name: string;
  primary: string;
  secondary: string;
  avgMs: number | null;
  successRate: number;
  recommended: boolean;
}

export interface ProcessConnectionSummary {
  pid: number;
  processName: string;
  tcpCount: number;
  udpCount: number;
  sampleRemotes: string[];
}

export const CustomDnsRequestSchema = z.object({
  primary: z.string().ip({ version: 'v4' }),
  secondary: z.union([z.string().ip({ version: 'v4' }), z.literal('')]),
});
export type CustomDnsRequest = z.infer<typeof CustomDnsRequestSchema>;
