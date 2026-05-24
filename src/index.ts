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

function isAllowed(config: Config, groupId?: string, userId?: string): boolean {
  const ids = [groupId, userId].filter(Boolean).map(String);

  // 白名单非空时：只允许白名单中的用户/群
  if (config.whitelist.length > 0) {
    return ids.some((id) => config.whitelist.includes(id));
  }

  // 黑名单非空时：禁止黑名单中的用户/群
  if (config.blacklist.length > 0) {
    return !ids.some((id) => config.blacklist.includes(id));
  }

  return true;
}

function buildCommandList(pluginWhitelist?: string[]) {
  const allPlugins = pluginManager.listPluginsMeta();
  let enabledPlugins = allPlugins.filter((p) => p.enabled && p.commands.length > 0);

  // 插件白名单过滤
  if (pluginWhitelist && pluginWhitelist.length > 0) {
    const set = new Set(pluginWhitelist.map((s) => s.toLowerCase()));
    enabledPlugins = enabledPlugins.filter((p) => set.has(p.name.toLowerCase()));
  }

  const categories: Array<{
    name: string;
    commands: Array<{ icon: string; pattern: string; description?: string }>;
  }> = [];
  let totalCount = 0;

  const categoryOrder = ["系统", "趣味", "管理", "工具", "其他"];
  const groups: Record<string, Array<{ icon: string; pattern: string; description?: string }>> = {};

  for (const plugin of enabledPlugins) {
    for (const cmd of plugin.commands) {
      const cat = (cmd as any).category ?? "其他";
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push({
        icon: plugin.icon ?? "🔌",
        pattern: cmd.pattern,
        description: cmd.description,
      });
      totalCount++;
    }
  }

  for (const cat of Object.keys(groups).sort(
    (a, b) => categoryOrder.indexOf(a) - categoryOrder.indexOf(b)
  )) {
    categories.push({ name: cat, commands: groups[cat] });
  }

  const plugins = enabledPlugins.map((plugin) => ({
    name: plugin.name,
    description: plugin.description,
    icon: plugin.icon,
    commandCount: plugin.commands.length,
  }));

  return { categories, plugins, totalCount };
}

function renderTemplate(template: string, data: Record<string, any>): string {
  let html = template;

  // {{totalCommands}}, {{version}}, {{timestamp}}
  html = html.replace(/\{\{totalCommands\}\}/g, String(data.totalCommands ?? 0));
  html = html.replace(/\{\{version\}\}/g, data.version ?? "");
  html = html.replace(/\{\{timestamp\}\}/g, data.timestamp ?? "");

  // 递归处理 #each 块
  html = processEachBlocks(html, data);
  return html;
}

function processEachBlocks(html: string, data: Record<string, any>): string {
  // 匹配 {{#each xxx}} ... {{/each}}，支持嵌套
  const eachRegex = /\{\{#each\s+(\S+)\}\}/;
  let match = html.match(eachRegex);
  if (!match) return html;

  const startIndex = match.index!;
  const blockName = match[1]; // e.g. "categories" or "this.commands"
  const openTag = match[0];
  const afterOpen = startIndex + openTag.length;

  // 找到匹配的 {{/each}}，计算嵌套深度
  let depth = 1;
  let pos = afterOpen;
  const innerEachRegex = /\{\{#each\s+\S+\}\}|\{\{\/each\}\}/g;
  innerEachRegex.lastIndex = pos;
  let closingIndex = -1;

  while (depth > 0) {
    const m = innerEachRegex.exec(html);
    if (!m) break;
    if (m[0].startsWith("{{#each")) {
      depth++;
    } else {
      depth--;
      if (depth === 0) {
        closingIndex = m.index;
      }
    }
  }

  if (closingIndex === -1) return html;

  const blockContent = html.substring(afterOpen, closingIndex);
  const afterClosing = closingIndex + "{{/each}}".length;

  // 解析 blockName: "categories" 或 "this.commands"
  const value = resolvePath(blockName, data);

  let rendered = "";
  if (Array.isArray(value)) {
    rendered = value.map((item, idx) => {
      const itemData = { ...data, this: item, "@index": idx };
      let blockHtml = blockContent;
      // 递归处理内部的 #each
      blockHtml = processEachBlocks(blockHtml, itemData);
      // 替换变量
      blockHtml = replaceVars(blockHtml, itemData);
      return blockHtml;
    }).join("");
  }

  // 拼接：开头 + 渲染结果 + 结尾
  const before = html.substring(0, startIndex);
  const after = html.substring(afterClosing);

  return processEachBlocks(before + rendered + after, data);
}

function resolvePath(path: string, data: Record<string, any>): any {
  const parts = path.split(".");
  let current: any = data;
  for (const part of parts) {
    if (current == null) return undefined;
    current = current[part];
  }
  return current;
}

function replaceVars(html: string, data: Record<string, any>): string {
  return html.replace(/\{\{(\S+?)\}\}/g, (_, path: string) => {
    // 跳过指令语法
    if (path.startsWith("#") || path.startsWith("/")) return `{{${path}}}`;
    const val = resolvePath(path, data);
    if (val === undefined || val === null) return "";
    // 处理 {{#if xxx}} ... {{/if}}
    return String(val);
  }).replace(
    /\{\{#if\s+(\S+?)\}\}([\s\S]*?)\{\{\/if\}\}/g,
    (_, path: string, content: string) => {
      const val = resolvePath(path, data);
      return val ? content : "";
    }
  );
}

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
        // 黑白名单检查
        if (!isAllowed(this.config, c.event.payload.groupId, c.event.payload.userId)) {
          return; // 静默忽略，不回复
        }

        const { categories, plugins, totalCount } = buildCommandList(this.config.pluginWhitelist);

        if (totalCount === 0) {
          await c.reply("暂无已注册的指令。");
          return;
        }

        if (this.config.imageMode) {
          const html = renderTemplate(this.config.helpTemplate, {
            categories,
            plugins,
            totalCommands: totalCount,
            version: PKG_VERSION,
            timestamp: new Date().toLocaleString("zh-CN"),
          });

          try {
            const renderUrl = `${this.config.puppeteerUrl}/plugins/puppeteer/api/render`;
            const resp = await fetch(renderUrl, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ html }),
            });
            const result = await resp.json() as { code: number; data?: string };
            if (result.code === 0 && result.data) {
              // 使用 sendAction 发送图片（OneBot 消息段格式）
              const groupId = c.event.payload.groupId;
              if (groupId) {
                await c.sendAction("send_group_msg", {
                  group_id: String(groupId),
                  message: [{ type: "image", data: { file: `base64://${result.data}` } }],
                });
              } else {
                await c.sendAction("send_private_msg", {
                  user_id: String(c.event.payload.userId),
                  message: [{ type: "image", data: { file: `base64://${result.data}` } }],
                });
              }
            } else {
              await c.reply("图片渲染失败，回退到文字模式：\n" + buildTextReply(plugins, totalCount));
            }
          } catch {
            await c.reply("图片渲染失败（puppeteer 未启动？），回退到文字模式：\n" + buildTextReply(plugins, totalCount));
          }
        } else {
          await c.reply(buildTextReply(plugins, totalCount));
        }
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
      }
      if (typeof body.imageMode === "boolean") {
        this.config.imageMode = body.imageMode;
      }
      if (typeof body.helpTemplate === "string") {
        this.config.helpTemplate = body.helpTemplate;
      }
      if (typeof body.puppeteerUrl === "string" && body.puppeteerUrl.trim()) {
        this.config.puppeteerUrl = body.puppeteerUrl.trim().replace(/\/+$/, "");
      }
      if (Array.isArray(body.blacklist)) {
        this.config.blacklist = body.blacklist;
      }
      if (Array.isArray(body.whitelist)) {
        this.config.whitelist = body.whitelist;
      }
      if (Array.isArray(body.pluginWhitelist)) {
        this.config.pluginWhitelist = body.pluginWhitelist;
      }
      saveConfig(this.config, this.runtimeConfigPath || undefined);
      reply.send({ ok: true, config: this.config });
    });

    ctx.route("POST", "/render", async (_req, reply) => {
      const { categories, plugins, totalCount } = buildCommandList(this.config.pluginWhitelist);
      const html = renderTemplate(this.config.helpTemplate, {
        categories,
        plugins,
        totalCommands: totalCount,
        version: PKG_VERSION,
        timestamp: new Date().toLocaleString("zh-CN"),
      });

      try {
        const renderUrl = `${this.config.puppeteerUrl}/plugins/puppeteer/api/render`;
        const resp = await fetch(renderUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ html }),
        });
        const result = await resp.json() as { code: number; data?: string; message?: string };
        reply.send({
          ok: result.code === 0,
          base64: result.data,
          message: result.message,
        });
      } catch (err: any) {
        reply.send({ ok: false, message: `puppeteer 连接失败: ${err.message}` });
      }
    });

    ctx.route("POST", "/preview-html", (_req, reply) => {
      const { categories, plugins, totalCount } = buildCommandList(this.config.pluginWhitelist);
      const html = renderTemplate(this.config.helpTemplate, {
        categories,
        plugins,
        totalCommands: totalCount,
        version: PKG_VERSION,
        timestamp: new Date().toLocaleString("zh-CN"),
      });
      reply.type("text/html").send(html);
    });

    ctx.route("GET", "/puppeteer-status", async (_req, reply) => {
      try {
        const statusUrl = `${this.config.puppeteerUrl}/plugins/puppeteer/api/status`;
        const resp = await fetch(statusUrl, { signal: AbortSignal.timeout(5000) });
        const result = await resp.json() as { code: number; data?: any };
        reply.send({
          ok: result.code === 0,
          connected: result.data?.browser?.connected ?? false,
          version: result.data?.browser?.version,
          url: this.config.puppeteerUrl,
        });
      } catch (err: any) {
        reply.send({
          ok: false,
          connected: false,
          message: err.message,
          url: this.config.puppeteerUrl,
        });
      }
    });

    ctx.ui({ staticDir: "./public", entry: "index.html" });
  }
}

function buildTextReply(
  plugins: Array<{ name: string; description?: string; icon?: string; commandCount: number }>,
  totalCount: number
): string {
  const lines: string[] = ["📖 指令列表："];
  for (let i = 0; i < plugins.length; i++) {
    const plugin = plugins[i];
    const branch = i === plugins.length - 1 ? "└" : "├";
    const displayName = plugin.description || plugin.name;
    const icon = plugin.icon ? `${plugin.icon} ` : "";
    lines.push(`${branch}─ ${icon}${displayName} (${plugin.commandCount}条)`);
  }
  lines.push(`共 ${totalCount} 条指令 | 发送具体指令名查看或直接使用对应命令`);
  lines.push(`dian-help v${PKG_VERSION}`);
  return lines.join("\n");
}
