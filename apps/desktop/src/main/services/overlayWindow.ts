import { BrowserWindow, screen } from 'electron';
import type { TelemetrySample } from '@krovex/shared';

/**
 * External Click-Through Telemetry HUD Overlay (100% Anti-Cheat & FiveM PC-Check Safe).
 * Uses a standalone frameless transparent window with zero DLL injection.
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
      return;
    }

    const display = screen.getPrimaryDisplay();
    const x = display.workArea.x + 16;
    const y = display.workArea.y + 16;

    this.win = new BrowserWindow({
      width: 440,
      height: 44,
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
  }
  .hud {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    padding: 6px 12px;
    border-radius: 10px;
    background: rgba(10, 11, 14, 0.84);
    border: 1px solid rgba(255, 75, 43, 0.42);
    color: #e8eaed;
    font-size: 11px;
    font-variant-numeric: tabular-nums;
    backdrop-filter: blur(8px);
  }
  .brand { font-weight: 800; letter-spacing: 0.06em; color: #ff4b2b; }
  .sep { color: rgba(255,255,255,0.18); }
  .metric { display: inline-flex; align-items: baseline; gap: 4px; }
  .lbl { color: #8c93a3; font-size: 9px; font-weight: 600; }
  .val { font-family: Consolas, monospace; font-weight: 700; color: #ffffff; }
  .boost-on { color: #3ddc84; font-weight: 700; }
  .boost-off { color: #8c93a3; }
</style>
</head>
<body>
  <div class="hud">
    <span class="brand">KROVEX</span>
    <span class="sep">|</span>
    <span class="metric"><span class="lbl">CPU</span><span id="cpu" class="val">--%</span></span>
    <span class="metric"><span class="lbl">GPU</span><span id="gpu" class="val">--°C</span></span>
    <span class="metric"><span class="lbl">RAM</span><span id="ram" class="val">--%</span></span>
    <span class="metric"><span class="lbl">PING</span><span id="ping" class="val">--ms</span></span>
    <span class="sep">|</span>
    <span id="boost" class="boost-off">IDLE</span>
  </div>
  <script>
    window.__kxUpdate = function(d) {
      if (typeof d.cpu === 'number') document.getElementById('cpu').textContent = Math.round(d.cpu) + '%';
      if (typeof d.gpuTemp === 'number') document.getElementById('gpu').textContent = Math.round(d.gpuTemp) + '°C';
      if (typeof d.ram === 'number') document.getElementById('ram').textContent = Math.round(d.ram) + '%';
      if (typeof d.ping === 'number') document.getElementById('ping').textContent = Math.round(d.ping) + 'ms';
      if (typeof d.boost === 'boolean') {
        const b = document.getElementById('boost');
        b.textContent = d.boost ? 'BOOST' : 'IDLE';
        b.className = d.boost ? 'boost-on' : 'boost-off';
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
