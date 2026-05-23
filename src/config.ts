import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const FALLBACK_CONFIG_PATH = resolve(__dirname, "config.json");

export interface Config {
  command: string;
}

export const DEFAULTS: Config = { command: "help" };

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
