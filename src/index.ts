import "reflect-metadata";
import {
  Plugin,
  Interceptor,
  pluginManager,
  type EventContext,
  type PluginSetupContext,
} from "@myfinal/plugin-runtime";

import { PKG_VERSION } from "./version.js";
import { type Config, loadConfig, saveConfig } from "./config.js";

@Plugin({
  name: "dian-help",
  description: "发送可配置的 help 指令，列出所有已注册的指令",
  version: PKG_VERSION,
  author: "FinalDevHQ",
  icon: "📖",
})
export default class HelpPlugin {
  private config = loadConfig();
  private runtimeConfigPath = "";

  @Interceptor(10)
  async logInterceptor(ctx: EventContext): Promise<void> {
    if (ctx.event.type === "message") {
      console.log(
        `[dian-help] <${ctx.event.platform}> ${ctx.event.payload.senderName ?? "?"}: ${ctx.event.payload.text ?? ""}`
      );
    }
  }

  onSetup(ctx: PluginSetupContext): void {
    this.runtimeConfigPath = (ctx as any).configPath ?? "";
    if (this.runtimeConfigPath) {
      this.config = loadConfig(this.runtimeConfigPath);
    }

    ctx.command({
      name: this.config.command,
      pattern: () => this.config.command,
      description: "列出所有已注册的指令",
      category: "系统",
      handler: async (c) => {
        const allPlugins = pluginManager.listPluginsMeta();
        const enabledPlugins = allPlugins.filter((p) => p.enabled && p.commands.length > 0);

        if (enabledPlugins.length === 0) {
          await c.reply("暂无已注册的指令。");
          return;
        }

        // 按 category 分组
        const groups: Record<string, Array<{ icon: string; name: string; pattern: string; description?: string }>> = {};
        let totalCount = 0;

        for (const plugin of enabledPlugins) {
          for (const cmd of plugin.commands) {
            const cat = (cmd as any).category ?? "其他";
            if (!groups[cat]) groups[cat] = [];
            groups[cat].push({
              icon: plugin.icon ?? "🔌",
              name: plugin.name,
              pattern: cmd.pattern,
              description: cmd.description,
            });
            totalCount++;
          }
        }

        const categoryOrder = ["系统", "趣味", "管理", "工具", "其他"];
        const sortedCategories = Object.keys(groups).sort(
          (a, b) => categoryOrder.indexOf(a) - categoryOrder.indexOf(b)
        );

        const lines: string[] = ["📖 指令列表："];

        for (const cat of sortedCategories) {
          lines.push(`\n── ${cat} ──`);
          for (const cmd of groups[cat]) {
            const desc = cmd.description ? `  ${cmd.description}` : "";
            lines.push(`  ${cmd.icon} ${cmd.pattern}${desc}`);
          }
        }

        lines.push(`\n共 ${totalCount} 条指令 | dian-help v${PKG_VERSION}`);
        await c.reply(lines.join("\n"));
      },
    });

    ctx.route("GET", "/config", (_req, reply) => {
      reply.send({ config: this.config });
    });

    ctx.route("GET", "/commands", (_req, reply) => {
      const plugins = pluginManager.listPluginsMeta()
        .filter((p) => p.enabled && p.commands.length > 0)
        .map((p) => ({
          name: p.name,
          description: p.description,
          icon: p.icon,
          commands: p.commands,
        }));
      reply.send({ plugins });
    });

    ctx.route("POST", "/config", (req, reply) => {
      const body = req.body as Partial<Config>;
      if (typeof body.command === "string" && body.command.trim()) {
        this.config.command = body.command.trim();
        saveConfig(this.config, this.runtimeConfigPath || undefined);
      }
      reply.send({ ok: true, config: this.config });
    });

    ctx.ui({ staticDir: "./public", entry: "index.html" });
  }
}
