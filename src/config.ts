import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const FALLBACK_CONFIG_PATH = resolve(__dirname, "config.json");

export interface Config {
  command: string;
  imageMode: boolean;
  helpTemplate: string;
  puppeteerUrl: string;
  /** 黑名单：这些群/用户不响应 help 指令 */
  blacklist: string[];
  /** 白名单：非空时只在这些群/用户中响应（优先级高于黑名单） */
  whitelist: string[];
  /** 插件白名单：非空时只显示这些插件的指令（留空显示全部） */
  pluginWhitelist: string[];
}

export const DEFAULT_TEMPLATE = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body {
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans SC", sans-serif;
    background: linear-gradient(135deg, #eef0fb 0%, #f5f6fa 50%, #fdf2f4 100%);
    padding: 40px;
    color: #1a1d2e;
    min-width: 700px;
  }
  .container {
    max-width: 680px;
    margin: 0 auto;
    background: rgba(255,255,255,0.85);
    backdrop-filter: blur(20px);
    border-radius: 20px;
    box-shadow: 0 4px 24px rgba(59,71,160,0.08), 0 1px 3px rgba(0,0,0,0.04);
    border: 1px solid rgba(255,255,255,0.6);
    overflow: hidden;
  }

  /* ── Header ──────────────────────── */
  .header {
    background: linear-gradient(135deg, #2d3680 0%, #3b47a0 40%, #5b6abf 100%);
    color: white;
    padding: 28px 32px;
    position: relative;
    overflow: hidden;
  }
  .header::before {
    content: '';
    position: absolute;
    top: -30%;
    right: -10%;
    width: 200px;
    height: 200px;
    background: radial-gradient(circle, rgba(255,255,255,0.1) 0%, transparent 70%);
    border-radius: 50%;
  }
  .header::after {
    content: '';
    position: absolute;
    bottom: -40%;
    left: 20%;
    width: 150px;
    height: 150px;
    background: radial-gradient(circle, rgba(255,255,255,0.06) 0%, transparent 70%);
    border-radius: 50%;
  }
  .header-top {
    display: flex;
    align-items: center;
    gap: 14px;
    position: relative;
    z-index: 1;
  }
  .header-icon {
    width: 44px;
    height: 44px;
    background: rgba(255,255,255,0.15);
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 22px;
    backdrop-filter: blur(10px);
    border: 1px solid rgba(255,255,255,0.2);
  }
  .header h1 {
    font-size: 20px;
    font-weight: 800;
    letter-spacing: -0.02em;
  }
  .header-sub {
    margin-top: 6px;
    font-size: 12px;
    opacity: 0.7;
    font-weight: 500;
    position: relative;
    z-index: 1;
  }
  .header-badge {
    margin-left: auto;
    background: rgba(255,255,255,0.18);
    backdrop-filter: blur(10px);
    border: 1px solid rgba(255,255,255,0.25);
    border-radius: 20px;
    padding: 5px 14px;
    font-size: 12px;
    font-weight: 600;
    position: relative;
    z-index: 1;
  }

  /* ── Section ──────────────────────── */
  .section {
    padding: 20px 28px 8px;
  }
  .section-header {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 14px;
  }
  .section-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex-shrink: 0;
  }
  .section-title {
    font-size: 12px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.1em;
    color: #5b6abf;
  }
  .section-count {
    font-size: 10px;
    font-weight: 600;
    color: #9ca0b5;
    background: #eef0f6;
    border-radius: 10px;
    padding: 2px 8px;
    margin-left: 4px;
  }
  .section-line {
    flex: 1;
    height: 1px;
    background: linear-gradient(90deg, rgba(59,71,160,0.1), transparent);
  }

  /* ── Command Row ──────────────────── */
  .cmd-row {
    display: flex;
    align-items: center;
    padding: 10px 14px;
    border-radius: 12px;
    margin-bottom: 4px;
    transition: all 0.15s;
    border: 1px solid transparent;
  }
  .cmd-row:hover {
    background: rgba(59,71,160,0.03);
    border-color: rgba(59,71,160,0.06);
  }
  .cmd-icon {
    font-size: 16px;
    margin-right: 12px;
    width: 24px;
    text-align: center;
    flex-shrink: 0;
  }
  .cmd-info {
    flex: 1;
    min-width: 0;
  }
  .cmd-name {
    font-size: 13px;
    font-weight: 600;
    color: #1a1d2e;
    font-family: 'SF Mono', 'Fira Code', 'Consolas', monospace;
  }
  .cmd-desc {
    font-size: 11px;
    color: #9ca0b5;
    margin-top: 2px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  /* ── Divider ──────────────────────── */
  .section + .section {
    border-top: 1px solid rgba(59,71,160,0.04);
  }

  /* ── Footer ──────────────────────── */
  .footer {
    padding: 16px 28px;
    border-top: 1px solid rgba(59,71,160,0.06);
    display: flex;
    justify-content: space-between;
    align-items: center;
    background: rgba(59,71,160,0.01);
  }
  .footer-left {
    font-size: 11px;
    color: #9ca0b5;
    font-weight: 500;
  }
  .footer-right {
    font-size: 10px;
    color: #b0b4c8;
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .footer-dot {
    width: 6px;
    height: 6px;
    background: #059669;
    border-radius: 50%;
  }
</style>
</head>
<body>
<div class="container">
  <div class="header">
    <div class="header-top">
      <div class="header-icon">📖</div>
      <div>
        <h1>指令列表</h1>
        <div class="header-sub">Dian Help · 一键查看所有可用指令</div>
      </div>
      <div class="header-badge">共 {{totalCommands}} 条指令</div>
    </div>
  </div>
  {{#each categories}}
  <div class="section">
    <div class="section-header">
      <div class="section-dot" style="background: #5b6abf;"></div>
      <span class="section-title">{{this.name}}</span>
      <div class="section-line"></div>
    </div>
    {{#each this.commands}}
    <div class="cmd-row">
      <span class="cmd-icon">{{this.icon}}</span>
      <div class="cmd-info">
        <div class="cmd-name">{{this.pattern}}</div>
        {{#if this.description}}<div class="cmd-desc">{{this.description}}</div>{{/if}}
      </div>
    </div>
    {{/each}}
  </div>
  {{/each}}
  <div class="footer">
    <div class="footer-left">dian-help v{{version}}</div>
    <div class="footer-right">
      <div class="footer-dot"></div>
      <span>{{timestamp}}</span>
    </div>
  </div>
</div>
</body>
</html>`;

export const DEFAULTS: Config = {
  command: "help",
  imageMode: false,
  helpTemplate: DEFAULT_TEMPLATE,
  puppeteerUrl: "http://127.0.0.1:3000",
  blacklist: [],
  whitelist: [],
  pluginWhitelist: [],
};

export function loadConfig(configPath?: string): Config {
  const p = configPath || FALLBACK_CONFIG_PATH;
  try {
    if (existsSync(p)) {
      return { ...DEFAULTS, ...JSON.parse(readFileSync(p, "utf8")) as Config };
    }
  } catch { /* 读取失败时使用默认值 */ }
  return { ...DEFAULTS };
}

export function saveConfig(cfg: Config, configPath?: string): void {
  const p = configPath || FALLBACK_CONFIG_PATH;
  try {
    const dir = dirname(p);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    writeFileSync(p, JSON.stringify(cfg, null, 2), "utf-8");
  } catch { /* ignore */ }
}
