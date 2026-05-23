import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DEFAULT_CONFIG_PATH = resolve(__dirname, "config.json");

export interface Config {
  command: string;
}

export const DEFAULTS: Config = { command: "help" };

export function loadConfig(configPath?: string): Config {
  const p = configPath ?? DEFAULT_CONFIG_PATH;
  try {
    if (existsSync(p)) {
      return { ...DEFAULTS, ...JSON.parse(readFileSync(p, "utf8")) as Config };
    }
  } catch { /* 读取失败时使用默认值 */ }
  return { ...DEFAULTS };
}

export function saveConfig(cfg: Config, configPath?: string): void {
  const p = configPath ?? DEFAULT_CONFIG_PATH;
  writeFileSync(p, JSON.stringify(cfg, null, 2));
}
