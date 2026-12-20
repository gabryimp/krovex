import { BrowserWindow, screen, type Tray } from 'electron';
import type { TelemetrySample } from '@krovex/shared';

export type TrayActionId =
  | 'open'
  | 'toggle-overlay'
  | 'boost-toggle'
  | 'preset-competitive'
  | 'preset-balanced'
  | 'preset-streaming'
  | 'preset-laptop'
  | 'fivem-repair'
  | 'clean-ram'
  | 'quick-clean'
  | 'ghost-clean'
  | 'restore-all'
  | 'jump-dashboard'
  | 'jump-tweaks'
  | 'jump-tuning'
  | 'jump-bios'
  | 'jump-cleaner'
  | 'jump-network'
  | 'quit';

const POPOVER_WIDTH = 312;
const POPOVER_HEIGHT = 496;

function buildPopoverHtml(): string {
  return `<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="UTF-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; user-select: none; }
  html, body {
    width: 100%;
    height: 100%;
    background: transparent;
    overflow: hidden;
    font-family: 'Segoe UI', Inter, -apple-system, sans-serif;
    color: #F4F5F7;
  }
  .shell {
    position: relative;
    width: 100%;
    height: 100%;
    padding: 8px;
    animation: popIn 0.16s cubic-bezier(0.22, 1, 0.36, 1) forwards;
  }
  @keyframes popIn {
    from { opacity: 0; transform: translateY(10px) scale(0.97); }
    to { opacity: 1; transform: translateY(0) scale(1); }
  }
  .panel {
    position: relative;
    width: 100%;
    height: 100%;
    border-radius: 16px;
    border: 1px solid rgba(255, 255, 255, 0.11);
    background: linear-gradient(165deg, rgba(16, 18, 25, 0.96) 0%, rgba(10, 11, 16, 0.97) 100%);
    box-shadow:
      0 20px 44px rgba(0, 0, 0, 0.65),
      0 0 0 1px rgba(255, 75, 43, 0.10) inset,
      0 1px 0 rgba(255, 255, 255, 0.08) inset;
    padding: 13px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    overflow: hidden;
  }
  .glow {
    position: absolute;
    top: -40px;
    right: -30px;
    width: 140px;
    height: 140px;
    background: radial-gradient(circle, rgba(255, 75, 43, 0.22) 0%, transparent 70%);
    pointer-events: none;
  }
  .panel.boost-on .glow {
    background: radial-gradient(circle, rgba(16, 185, 129, 0.26) 0%, transparent 70%);
  }
  .header {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 9px;
  }
  .logo {
    width: 28px;
    height: 28px;
    border-radius: 8px;
    background: linear-gradient(135deg, #FF4B2B 0%, #D9381E 100%);
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 0 16px rgba(255, 75, 43, 0.45);
    font-weight: 900;
    font-size: 14px;
    color: #fff;
  }
  .title { font-size: 13px; font-weight: 700; letter-spacing: 0.02em; }
  .subtitle { font-size: 10px; color: #8B90A0; }
  .status-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 8px;
    border-radius: 999px;
    font-size: 10px;
    font-weight: 600;
    border: 1px solid rgba(255, 255, 255, 0.09);
    background: rgba(255, 255, 255, 0.04);
    color: #A0A5B5;
  }
  .panel.boost-on .status-pill {
    border-color: rgba(16, 185, 129, 0.4);
    background: rgba(16, 185, 129, 0.14);
    color: #6EE7B7;
  }
  .dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #8B90A0;
  }
  .panel.boost-on .dot {
    background: #10B981;
    box-shadow: 0 0 8px #10B981;
    animation: pulse 1.4s ease-in-out infinite;
  }
  @keyframes pulse {
    0%, 100% { transform: scale(1); opacity: 1; }
    50% { transform: scale(1.35); opacity: 0.65; }
  }
  .metrics {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 6px;
  }
  .metric {
    border-radius: 10px;
    border: 1px solid rgba(255, 255, 255, 0.07);
    background: rgba(255, 255, 255, 0.03);
    padding: 6px 8px;
    text-align: center;
  }
  .m-label { font-size: 9px; color: #7E8394; text-transform: uppercase; letter-spacing: 0.06em; }
  .m-val { font-family: Consolas, monospace; font-size: 13px; font-weight: 700; margin-top: 1px; color: #fff; }
  .boost-btn {
    width: 100%;
    border: none;
    border-radius: 11px;
    padding: 10px 12px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: space-between;
    color: #fff;
    font-size: 12px;
    font-weight: 700;
    background: linear-gradient(90deg, #FF4B2B 0%, #E03D22 100%);
    box-shadow: 0 8px 20px -6px rgba(255, 75, 43, 0.55);
    transition: transform 0.12s ease, filter 0.12s ease;
  }
  .boost-btn:hover { filter: brightness(1.09); transform: translateY(-1px); }
  .boost-btn:active { transform: scale(0.98); }
  .panel.boost-on .boost-btn {
    background: linear-gradient(90deg, #10B981 0%, #059669 100%);
    box-shadow: 0 8px 20px -6px rgba(16, 185, 129, 0.5);
  }
  .kbd {
    font-family: Consolas, monospace;
    font-size: 9px;
    font-weight: 600;
    padding: 2px 5px;
    border-radius: 5px;
    background: rgba(0, 0, 0, 0.28);
    color: rgba(255, 255, 255, 0.9);
  }
  .presets {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 4px;
  }
  .preset {
    border: 1px solid rgba(255, 255, 255, 0.08);
    background: rgba(255, 255, 255, 0.03);
    color: #B4B8C5;
    border-radius: 7px;
    padding: 5px 2px;
    font-size: 9.5px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.12s ease;
  }
  .preset:hover {
    border-color: rgba(255, 75, 43, 0.45);
    background: rgba(255, 75, 43, 0.12);
    color: #fff;
  }
  .section-lbl {
    font-size: 9px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.1em;
    color: #6B7080;
    margin-bottom: -4px;
    padding-left: 2px;
  }
  .actions {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .item {
    width: 100%;
    border: 1px solid transparent;
    background: transparent;
    color: #DDE0E8;
    border-radius: 9px;
    padding: 7px 9px;
    font-size: 11.5px;
    font-weight: 500;
    display: flex;
    align-items: center;
    justify-content: space-between;
    cursor: pointer;
    transition: all 0.12s ease;
    text-align: left;
  }
  .item:hover {
    background: rgba(255, 255, 255, 0.06);
    border-color: rgba(255, 255, 255, 0.08);
    color: #fff;
  }
  .item-left { display: flex; align-items: center; gap: 8px; }
  .ico { width: 14px; height: 14px; color: #FF6B52; flex-shrink: 0; }
  .item .hint { font-family: Consolas, monospace; font-size: 9px; color: #6E7385; }
  .chips {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 4px;
  }
  .chip {
    border: 1px solid rgba(255, 255, 255, 0.07);
    background: rgba(255, 255, 255, 0.025);
    color: #AEB3C2;
    border-radius: 7px;
    padding: 5px 4px;
    font-size: 10px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.12s ease;
  }
  .chip:hover {
    border-color: rgba(255, 255, 255, 0.18);
    background: rgba(255, 255, 255, 0.07);
    color: #fff;
  }
  .footer {
    margin-top: auto;
    padding-top: 8px;
    border-top: 1px solid rgba(255, 255, 255, 0.08);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }
  .f-btn {
    border: 1px solid rgba(255, 255, 255, 0.08);
    background: rgba(255, 255, 255, 0.03);
    color: #A6ABB9;
    border-radius: 8px;
    padding: 6px 10px;
    font-size: 10.5px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.12s ease;
  }
  .f-btn:hover { color: #fff; background: rgba(255, 255, 255, 0.08); }
  .f-btn.quit {
    border-color: rgba(239, 68, 68, 0.25);
    color: #FCA5A5;
  }
  .f-btn.quit:hover {
    background: rgba(239, 68, 68, 0.18);
    color: #fff;
  }
</style>
</head>
<body>
  <div class="shell">
    <div id="panel" class="panel">
      <div class="glow"></div>

      <div class="header">
        <div class="brand">
          <div class="logo">K</div>
          <div>
            <div class="title">KROVEX</div>
            <div class="subtitle">Control Center</div>
          </div>
        </div>
        <div class="status-pill">
          <span class="dot"></span>
          <span id="statusText">Standby</span>
        </div>
      </div>

      <div class="metrics">
        <div class="metric">
          <div class="m-label">CPU</div>
          <div class="m-val" id="mCpu">--%</div>
        </div>
        <div class="metric">
          <div class="m-label">RAM</div>
          <div class="m-val" id="mRam">--%</div>
        </div>
        <div class="metric">
          <div class="m-label">PING</div>
          <div class="m-val" id="mPing">-- ms</div>
        </div>
      </div>

      <button class="boost-btn" onclick="go('boost-toggle')">
        <span id="boostLabel">Avvia Competitive Boost</span>
        <span class="kbd">Ctrl+Shift+B</span>
      </button>

      <div class="presets">
        <button class="preset" onclick="go('preset-competitive')">Comp</button>
        <button class="preset" onclick="go('preset-balanced')">Balanced</button>
        <button class="preset" onclick="go('preset-streaming')">Stream</button>
        <button class="preset" onclick="go('preset-laptop')">Laptop</button>
      </div>

      <div class="section-lbl">Azioni rapide</div>
      <div class="actions">
        <button class="item" onclick="go('open')">
          <span class="item-left">
            <svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M9 9h6v6H9z"/></svg>
            Apri Krovex
          </span>
          <span class="hint">Ctrl+Shift+K</span>
        </button>
        <button class="item" onclick="go('toggle-overlay')">
          <span class="item-left">
            <svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
            Overlay HUD
          </span>
          <span class="hint">Ctrl+Shift+O</span>
        </button>
        <button class="item" onclick="go('fivem-repair')">
          <span class="item-left">
            <svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/></svg>
            FiveM PC-Check (Verify &amp; Repair)
          </span>
        </button>
        <button class="item" onclick="go('clean-ram')">
          <span class="item-left">
            <svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg>
            Pulisci RAM Standby
          </span>
        </button>
        <button class="item" onclick="go('quick-clean')">
          <span class="item-left">
            <svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/></svg>
            Quick Clean Temp &amp; Shader
          </span>
        </button>
        <button class="item" onclick="go('ghost-clean')">
          <span class="item-left">
            <svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="m9 9 6 6"/><path d="m15 9-6 6"/></svg>
            Rimuovi Ghost Devices
          </span>
        </button>
      </div>

      <div class="section-lbl">Vai a</div>
      <div class="chips">
        <button class="chip" onclick="go('jump-dashboard')">Dashboard</button>
        <button class="chip" onclick="go('jump-tweaks')">Tweaks</button>
        <button class="chip" onclick="go('jump-tuning')">Tuning</button>
        <button class="chip" onclick="go('jump-bios')">BIOS</button>
        <button class="chip" onclick="go('jump-cleaner')">Cleaner</button>
        <button class="chip" onclick="go('jump-network')">Network</button>
      </div>

      <div class="footer">
        <button class="f-btn" onclick="go('restore-all')">Ripristina Tweaks</button>
        <button class="f-btn quit" onclick="go('quit')">Chiudi del tutto</button>
      </div>
    </div>
  </div>

  <script>
    function go(action) {
      window.location.href = 'krovex-tray://' + action;
    }
    window.__kxUpdate = function(data) {
      var panel = document.getElementById('panel');
      var statusText = document.getElementById('statusText');
      var boostLabel = document.getElementById('boostLabel');
      if (data.boostActive) {
        panel.classList.add('boost-on');
        statusText.textContent = 'BOOST ON';
        boostLabel.textContent = 'Ferma Smart Boost';
      } else {
        panel.classList.remove('boost-on');
        statusText.textContent = 'Standby';
        boostLabel.textContent = 'Avvia Competitive Boost';
      }
      document.getElementById('mCpu').textContent = (data.cpu != null ? Math.round(data.cpu) : '--') + '%';
      document.getElementById('mRam').textContent = (data.ram != null ? Math.round(data.ram) : '--') + '%';
      document.getElementById('mPing').textContent = (data.ping != null ? Math.round(data.ping) : '--') + ' ms';
    };
  </script>
</body>
</html>`;
}

export class TrayPopoverManager {
  private win: BrowserWindow | null = null;
  private onAction: (action: TrayActionId) => void;

  constructor(onAction: (action: TrayActionId) => void) {
    this.onAction = onAction;
  }

  private ensureWindow(): BrowserWindow {
    if (this.win && !this.win.isDestroyed()) return this.win;

    const win = new BrowserWindow({
      width: POPOVER_WIDTH,
      height: POPOVER_HEIGHT,
      frame: false,
      transparent: true,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      show: false,
      hasShadow: false,
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });

    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', (event, url) => {
      if (url.startsWith('krovex-tray://')) {
        event.preventDefault();
        const action = url.replace('krovex-tray://', '').replace(/\/$/, '') as TrayActionId;
        this.hide();
        this.onAction(action);
      }
    });

    win.on('blur', () => this.hide());
    win.on('closed', () => {
      this.win = null;
    });

    void win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(buildPopoverHtml())}`);
    this.win = win;
    return win;
  }

  pushState(boostActive: boolean, sample: TelemetrySample | null): void {
    if (!this.win || this.win.isDestroyed()) return;
    const payload = JSON.stringify({
      boostActive,
      cpu: sample?.cpuTotal ?? null,
      ram: sample?.ramPercent ?? null,
      ping: sample?.pingMs ?? null,
    });
    void this.win.webContents.executeJavaScript(`window.__kxUpdate && window.__kxUpdate(${payload});`).catch(() => {});
  }

  toggle(tray: Tray, boostActive: boolean, sample: TelemetrySample | null): void {
    const win = this.ensureWindow();
    if (win.isVisible()) {
      this.hide();
      return;
    }

    const trayBounds = tray.getBounds();
    const cursor = screen.getCursorScreenPoint();
    const display = screen.getDisplayNearestPoint(
      trayBounds.width > 0 ? { x: trayBounds.x, y: trayBounds.y } : cursor
    );
    const area = display.workArea;

    const anchorX = trayBounds.width > 0 ? trayBounds.x + trayBounds.width / 2 : cursor.x;
    const anchorY = trayBounds.height > 0 ? trayBounds.y : cursor.y;

    const x = Math.round(
      Math.max(area.x + 8, Math.min(anchorX - POPOVER_WIDTH / 2, area.x + area.width - POPOVER_WIDTH - 8))
    );
    const y = Math.round(
      anchorY - POPOVER_HEIGHT >= area.y
        ? anchorY - POPOVER_HEIGHT - 6
        : Math.min(anchorY + 8, area.y + area.height - POPOVER_HEIGHT - 8)
    );

    win.setPosition(x, y);
    this.pushState(boostActive, sample);
    win.show();
    win.focus();
  }

  hide(): void {
    if (this.win && !this.win.isDestroyed() && this.win.isVisible()) {
      this.win.hide();
    }
  }

  destroy(): void {
    if (this.win && !this.win.isDestroyed()) {
      this.win.destroy();
    }
    this.win = null;
  }
}
