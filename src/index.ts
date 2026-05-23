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

  @Interceptor(10)
  async logInterceptor(ctx: EventContext): Promise<void> {
    if (ctx.event.type === "message") {
      console.log(
        `[dian-help] <${ctx.event.platform}> ${ctx.event.payload.senderName ?? "?"}: ${ctx.event.payload.text ?? ""}`
      );
    }
  }

  onSetup(ctx: PluginSetupContext): void {
    ctx.command({
      name: this.config.command,
      pattern: () => this.config.command,
      description: "列出所有已注册的指令",
      category: "系统",
      handler: async (c) => {
        const lines: string[] = ["📖 指令列表："];

        for (const plugin of pluginManager.listPluginsMeta()) {
          if (!plugin.enabled) continue;
          if (plugin.commands.length === 0) continue;

          lines.push(`\n[${plugin.icon ?? "🔌"} ${plugin.name}]`);
          for (const cmd of plugin.commands) {
            const desc = cmd.description ? `  ${cmd.description}` : "";
            lines.push(`  ${cmd.pattern}${desc}`);
          }
        }

        if (lines.length === 1) {
          await c.reply("暂无已注册的指令。");
          return;
        }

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
        saveConfig(this.config);
      }
      reply.send({ ok: true, config: this.config });
    });

    ctx.ui({ staticDir: "./public", entry: "index.html" });
  }
}
