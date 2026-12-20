import { BrowserWindow, screen } from 'electron';
import type { TelemetrySample } from '@krovex/shared';

/**
 * Minimal Animated Click-Through Telemetry HUD Overlay
 * (100% Anti-Cheat & FiveM PC-Check Safe — zero DLL injection).
 */
export class OverlayWindowManager {
  private win: BrowserWindow | null = null;
  private boostActive = false;

  isVisible(): boolean {
    return Boolean(this.win && !this.win.isDestroyed() && this.win.isVisible());
  }

  setBoostActive(active: boolean): void {
    this.boostActive = active;
    this.pushState(null);
  }

  toggle(): boolean {
    if (this.isVisible()) {
      this.hide();
      return false;
    }
    this.show();
    return true;
  }

  show(): void {
    if (this.win && !this.win.isDestroyed()) {
      this.win.showInactive();
      void this.win.webContents
        .executeJavaScript('document.body.classList.remove("enter"); void document.body.offsetWidth; document.body.classList.add("enter");')
        .catch(() => {});
      return;
    }

    const display = screen.getPrimaryDisplay();
    const x = display.workArea.x + 16;
    const y = display.workArea.y + 16;

    this.win = new BrowserWindow({
      width: 500,
      height: 54,
      x,
      y,
      frame: false,
      transparent: true,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      focusable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      hasShadow: false,
      webPreferences: {
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
      },
    });

    this.win.setAlwaysOnTop(true, 'screen-saver');
    this.win.setIgnoreMouseEvents(true, { forward: true });
    this.win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

    const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    background: transparent;
    font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
    user-select: none;
    overflow: hidden;
    padding: 4px;
  }
  @keyframes hudEnter {
    from { opacity: 0; transform: translateY(-8px) scale(0.96); }
    to { opacity: 1; transform: translateY(0) scale(1); }
  }
  @keyframes pulseDot {
    0%, 100% { transform: scale(1); opacity: 1; }
    50% { transform: scale(1.45); opacity: 0.45; }
  }
  @keyframes boostSweep {
    0% { background-position: -200% 0; }
    100% { background-position: 200% 0; }
  }
  .hud {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 12px;
    padding: 8px 14px;
    border-radius: 12px;
    background: rgba(9, 10, 14, 0.84);
    border: 1px solid rgba(255, 75, 43, 0.38);
    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.06);
    color: #e8eaed;
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    backdrop-filter: blur(12px);
    overflow: hidden;
    transition: border-color 320ms ease, box-shadow 320ms ease;
    animation: hudEnter 280ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
  }
  body.enter .hud {
    animation: hudEnter 280ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
  }
  .hud.boost {
    border-color: rgba(61, 220, 132, 0.55);
    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.48), 0 0 18px rgba(61, 220, 132, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.08);
  }
  .hud.boost::before {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(110deg, transparent 30%, rgba(61, 220, 132, 0.12) 50%, transparent 70%);
    background-size: 200% 100%;
    animation: boostSweep 3.2s linear infinite;
    pointer-events: none;
  }
  .brand-wrap {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #ff4b2b;
    box-shadow: 0 0 8px #ff4b2b;
    animation: pulseDot 1.9s ease-in-out infinite;
    transition: background 280ms ease, box-shadow 280ms ease;
  }
  .hud.boost .dot {
    background: #3ddc84;
    box-shadow: 0 0 9px #3ddc84;
  }
  .brand {
    font-weight: 800;
    font-size: 10px;
    letter-spacing: 0.1em;
    color: #ffffff;
  }
  .sep {
    width: 1px;
    height: 18px;
    background: rgba(255, 255, 255, 0.12);
  }
  .metric {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 44px;
  }
  .metric-top {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 5px;
  }
  .lbl {
    color: #8c93a3;
    font-size: 8.5px;
    font-weight: 700;
    letter-spacing: 0.06em;
  }
  .val {
    font-family: 'Cascadia Mono', Consolas, monospace;
    font-size: 11px;
    font-weight: 700;
    color: #ffffff;
    transition: color 240ms ease;
  }
  .val.good { color: #3ddc84; }
  .val.warn { color: #f59e0b; }
  .val.hot  { color: #ff4b2b; }
  .bar {
    width: 100%;
    height: 2px;
    border-radius: 2px;
    background: rgba(255, 255, 255, 0.09);
    overflow: hidden;
  }
  .bar-fill {
    height: 100%;
    width: 0%;
    border-radius: 2px;
    background: linear-gradient(90deg, #ff4b2b, #ff7a59);
    transition: width 550ms cubic-bezier(0.22, 1, 0.36, 1), background 300ms ease;
  }
  .hud.boost .bar-fill {
    background: linear-gradient(90deg, #3ddc84, #70f0a8);
  }
  .pill {
    padding: 3px 8px;
    border-radius: 999px;
    font-size: 9px;
    font-weight: 800;
    letter-spacing: 0.08em;
    color: #9ca3af;
    background: rgba(255, 255, 255, 0.06);
    border: 1px solid rgba(255, 255, 255, 0.1);
    transition: all 260ms ease;
  }
  .hud.boost .pill {
    color: #3ddc84;
    background: rgba(61, 220, 132, 0.12);
    border-color: rgba(61, 220, 132, 0.42);
  }
</style>
</head>
<body>
  <div id="hud" class="hud">
    <div class="brand-wrap">
      <span class="dot"></span>
      <span class="brand">KROVEX</span>
    </div>
    <span class="sep"></span>
    <div class="metric">
      <div class="metric-top"><span class="lbl">CPU</span><span id="cpu" class="val">--%</span></div>
      <div class="bar"><div id="cpuBar" class="bar-fill"></div></div>
    </div>
    <div class="metric">
      <div class="metric-top"><span class="lbl">GPU</span><span id="gpu" class="val">--°</span></div>
      <div class="bar"><div id="gpuBar" class="bar-fill"></div></div>
    </div>
    <div class="metric">
      <div class="metric-top"><span class="lbl">RAM</span><span id="ram" class="val">--%</span></div>
      <div class="bar"><div id="ramBar" class="bar-fill"></div></div>
    </div>
    <div class="metric" style="min-width:46px">
      <div class="metric-top"><span class="lbl">PING</span><span id="ping" class="val">--ms</span></div>
      <div class="bar"><div id="pingBar" class="bar-fill"></div></div>
    </div>
    <span id="boost" class="pill">IDLE</span>
  </div>
  <script>
    function cls(el, good, warn) {
      el.className = 'val ' + (good ? 'good' : warn ? 'warn' : 'hot');
    }
    window.__kxUpdate = function(d) {
      if (typeof d.cpu === 'number') {
        var c = Math.max(0, Math.min(100, Math.round(d.cpu)));
        var cpuEl = document.getElementById('cpu');
        cpuEl.textContent = c + '%';
        cls(cpuEl, c < 55, c < 82);
        document.getElementById('cpuBar').style.width = c + '%';
      }
      if (typeof d.gpuTemp === 'number') {
        var g = Math.round(d.gpuTemp);
        var gpuEl = document.getElementById('gpu');
        gpuEl.textContent = g + '°';
        cls(gpuEl, g < 68, g < 80);
        document.getElementById('gpuBar').style.width = Math.max(5, Math.min(100, (g / 95) * 100)) + '%';
      }
      if (typeof d.ram === 'number') {
        var r = Math.max(0, Math.min(100, Math.round(d.ram)));
        var ramEl = document.getElementById('ram');
        ramEl.textContent = r + '%';
        cls(ramEl, r < 68, r < 85);
        document.getElementById('ramBar').style.width = r + '%';
      }
      if (typeof d.ping === 'number') {
        var p = Math.round(d.ping);
        var pingEl = document.getElementById('ping');
        pingEl.textContent = p + 'ms';
        cls(pingEl, p < 35, p < 70);
        document.getElementById('pingBar').style.width = Math.max(6, Math.min(100, (p / 120) * 100)) + '%';
      }
      if (typeof d.boost === 'boolean') {
        var hud = document.getElementById('hud');
        var b = document.getElementById('boost');
        hud.classList.toggle('boost', d.boost);
        b.textContent = d.boost ? 'BOOST' : 'IDLE';
      }
    };
  </script>
</body>
</html>`;

    void this.win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    this.win.on('closed', () => {
      this.win = null;
    });
  }

  hide(): void {
    if (this.win && !this.win.isDestroyed()) {
      this.win.hide();
    }
  }

  destroy(): void {
    if (this.win && !this.win.isDestroyed()) {
      this.win.destroy();
      this.win = null;
    }
  }

  pushState(sample: TelemetrySample | null): void {
    if (!this.win || this.win.isDestroyed() || !this.win.isVisible()) return;
    const payload = {
      cpu: sample?.cpuTotal,
      gpuTemp: sample?.gpuTempC ?? undefined,
      ram: sample?.ramPercent,
      ping: sample?.pingMs ?? undefined,
      boost: this.boostActive,
    };
    void this.win.webContents
      .executeJavaScript(`window.__kxUpdate && window.__kxUpdate(${JSON.stringify(payload)})`)
      .catch(() => {});
  }
}
