import type { BenchmarkPair, SystemSummary } from '@krovex/shared';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function exportBeforeAfterPng(
  benchmarks: BenchmarkPair,
  summary: SystemSummary | null
): void {
  const width = 1200;
  const height = 630;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background
  ctx.fillStyle = '#0C0D10';
  ctx.fillRect(0, 0, width, height);

  // Subtle top-left accent glow
  const glow = ctx.createRadialGradient(140, 60, 10, 140, 60, 480);
  glow.addColorStop(0, 'rgba(255, 75, 43, 0.16)');
  glow.addColorStop(1, 'rgba(255, 75, 43, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Outer card frame
  drawRoundedRect(ctx, 48, 44, width - 96, height - 88, 16);
  ctx.fillStyle = '#14161B';
  ctx.fill();
  ctx.strokeStyle = '#23262E';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Brand badge
  drawRoundedRect(ctx, 84, 80, 128, 36, 8);
  ctx.fillStyle = '#FF4B2B';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 18px Inter, system-ui, sans-serif';
  ctx.fillText('KROVEX', 110, 104);

  ctx.fillStyle = '#8A8F98';
  ctx.font = '500 16px Inter, system-ui, sans-serif';
  ctx.fillText('Less latency. More control.', 230, 104);

  ctx.fillStyle = '#E8EAED';
  ctx.font = '700 32px Inter, system-ui, sans-serif';
  ctx.fillText('Measured Before / After Benchmark', 84, 166);

  ctx.fillStyle = '#8A8F98';
  ctx.font = '400 15px "JetBrains Mono", monospace';
  const hwLine = summary
    ? `${summary.cpuBrand}  ·  ${summary.gpuModel}  ·  ${summary.ramTotalGb} GB RAM`
    : 'Windows 10 / 11 Measured Telemetry Snapshot';
  ctx.fillText(hwLine.slice(0, 92), 84, 198);

  const b = benchmarks.before;
  const a = benchmarks.after;

  const metrics = [
    {
      label: 'PING (1.1.1.1)',
      before: b?.pingMs !== null && b?.pingMs !== undefined ? `${b.pingMs} ms` : '--',
      after: a?.pingMs !== null && a?.pingMs !== undefined ? `${a.pingMs} ms` : '--',
      delta:
        b?.pingMs !== null && b?.pingMs !== undefined && a?.pingMs !== null && a?.pingMs !== undefined
          ? `${(a.pingMs - b.pingMs) > 0 ? '+' : ''}${(a.pingMs - b.pingMs).toFixed(1)} ms`
          : '--',
      good:
        b?.pingMs !== null && b?.pingMs !== undefined && a?.pingMs !== null && a?.pingMs !== undefined
          ? a.pingMs <= b.pingMs
          : true,
    },
    {
      label: 'IDLE CPU',
      before: b ? `${b.cpuIdlePercent}%` : '--',
      after: a ? `${a.cpuIdlePercent}%` : '--',
      delta: b && a ? `${a.cpuIdlePercent - b.cpuIdlePercent > 0 ? '+' : ''}${a.cpuIdlePercent - b.cpuIdlePercent}%` : '--',
      good: b && a ? a.cpuIdlePercent <= b.cpuIdlePercent : true,
    },
    {
      label: 'RAM IN USE',
      before: b ? `${b.ramUsedGb} GB` : '--',
      after: a ? `${a.ramUsedGb} GB` : '--',
      delta: b && a ? `${a.ramUsedGb - b.ramUsedGb > 0 ? '+' : ''}${(a.ramUsedGb - b.ramUsedGb).toFixed(1)} GB` : '--',
      good: b && a ? a.ramUsedGb <= b.ramUsedGb : true,
    },
    {
      label: 'PROCESSES',
      before: b ? `${b.processCount}` : '--',
      after: a ? `${a.processCount}` : '--',
      delta: b && a ? `${a.processCount - b.processCount > 0 ? '+' : ''}${a.processCount - b.processCount}` : '--',
      good: b && a ? a.processCount <= b.processCount : true,
    },
  ];

  const cardW = 242;
  const gap = 22;
  const startX = 84;
  const startY = 236;

  metrics.forEach((m, idx) => {
    const x = startX + idx * (cardW + gap);
    drawRoundedRect(ctx, x, startY, cardW, 240, 12);
    ctx.fillStyle = '#0C0D10';
    ctx.fill();
    ctx.strokeStyle = '#23262E';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#8A8F98';
    ctx.font = '600 13px Inter, system-ui, sans-serif';
    ctx.fillText(m.label, x + 22, startY + 36);

    ctx.fillStyle = '#5E6470';
    ctx.font = '500 12px Inter, system-ui, sans-serif';
    ctx.fillText('BEFORE', x + 22, startY + 78);
    ctx.fillStyle = '#E8EAED';
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText(m.before, x + 22, startY + 106);

    ctx.fillStyle = '#5E6470';
    ctx.font = '500 12px Inter, system-ui, sans-serif';
    ctx.fillText('AFTER', x + 22, startY + 148);
    ctx.fillStyle = '#3DDC84';
    ctx.font = '700 26px "JetBrains Mono", monospace';
    ctx.fillText(m.after, x + 22, startY + 180);

    ctx.fillStyle = m.good ? '#3DDC84' : '#FFB020';
    ctx.font = '600 15px "JetBrains Mono", monospace';
    ctx.fillText(`Delta: ${m.delta}`, x + 22, startY + 216);
  });

  // Footer
  ctx.fillStyle = '#5E6470';
  ctx.font = '400 13px Inter, system-ui, sans-serif';
  ctx.fillText(
    'Real measured values captured on this PC · Anti-cheat safe · krovex.gg',
    84,
    546
  );

  const link = document.createElement('a');
  link.download = `krovex-before-after-${new Date().toISOString().slice(0, 10)}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
