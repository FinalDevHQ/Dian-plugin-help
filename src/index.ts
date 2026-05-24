import "reflect-metadata";
import {
  Plugin,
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

type RuntimeView = PluginSetupContext["dian"];
type CommandNode = ReturnType<RuntimeView["commands"]["roots"]>[number];
type CommandResolveResult = ReturnType<RuntimeView["commands"]["resolveHelpPath"]>;
type LegacyTemplateCommandNode = {
  name: string;
  pattern: string;
  description?: string;
  category?: string;
  children?: LegacyTemplateCommandNode[];
};

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function flattenCommands(commands: readonly LegacyTemplateCommandNode[] = []): LegacyTemplateCommandNode[] {
  const result: LegacyTemplateCommandNode[] = [];
  for (const command of commands) {
    result.push(command);
    result.push(...flattenCommands(command.children ?? []));
  }
  return result;
}

function stripHelpPrefix(text: string, command: string): string | null {
  const pattern = new RegExp(`^(?:${escapeRegExp(command)}|help|帮助|菜单)(?:\\s+(.*))?$`, "i");
  const match = text.trim().match(pattern);
  return match ? (match[1] ?? "").trim() : null;
}

function getEnabledTemplatePlugins(runtime: RuntimeView, pluginWhitelist?: string[]) {
  const snapshot = runtime.commands.snapshot() as LegacyTemplateCommandNode[];
  let enabledPlugins = runtime.plugins
    .list()
    .filter((p) => p.enabled)
    .map((plugin) => {
      const commands = snapshot.filter((command) => command.pluginId === plugin.name);
      return {
        ...plugin,
        commands: commands.length > 0 ? commands : plugin.commands,
        flattenedCommands: flattenCommands((commands.length > 0 ? commands : plugin.commands) as LegacyTemplateCommandNode[]),
      };
    })
    .filter((plugin) => plugin.commands.length > 0);

  // 插件白名单过滤
  if (pluginWhitelist && pluginWhitelist.length > 0) {
    const set = new Set(pluginWhitelist.map((s) => s.toLowerCase()));
    enabledPlugins = enabledPlugins.filter((p) => set.has(p.name.toLowerCase()));
  }

  return enabledPlugins;
}

function buildCommandList(runtime: RuntimeView, pluginWhitelist?: string[]) {
  const enabledPlugins = getEnabledTemplatePlugins(runtime, pluginWhitelist);

  const categories: Array<{
    name: string;
    commands: Array<{ icon: string; pattern: string; description?: string }>;
  }> = [];
  let totalCount = 0;

  const categoryOrder = ["系统", "趣味", "管理", "工具", "其他"];
  const groups: Record<string, Array<{ icon: string; pattern: string; description?: string }>> = {};

  for (const plugin of enabledPlugins) {
    for (const cmd of plugin.flattenedCommands) {
      if (!cmd.pattern) continue;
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
    commands: plugin.commands as CommandNode[],
    commandCount: plugin.commandCount ?? plugin.flattenedCommands.filter((command) => command.pattern).length,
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

  onSetup(ctx: PluginSetupContext): void {
    this.runtimeConfigPath = (ctx as any).configPath ?? "";
    if (this.runtimeConfigPath) {
      this.config = loadConfig(this.runtimeConfigPath);
    }

    ctx.command({
      name: this.config.command,
      pattern: () => new RegExp(`^(?:${escapeRegExp(this.config.command)}|help|帮助|菜单)(?:\\s+.+)?$`, "i"),
      description: "打开导航式指令菜单",
      category: "系统",
      handler: async (c) => {
        // 黑白名单检查
        if (!isAllowed(this.config, c.event.payload.groupId, c.event.payload.userId)) {
          return; // 静默忽略，不回复
        }

        const query = stripHelpPrefix(String(c.event.payload.text ?? ""), this.config.command) ?? "";
        const result = ctx.dian.commands.resolveHelpPath(query);
        const { categories, plugins, totalCount } = buildCommandList(ctx.dian, this.config.pluginWhitelist);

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
              await c.reply("图片渲染失败，回退到文字模式：\n" + buildNavigationReply(result));
            }
          } catch {
            await c.reply("图片渲染失败（puppeteer 未启动？），回退到文字模式：\n" + buildNavigationReply(result));
          }
        } else {
          await c.reply(buildNavigationReply(result));
        }
      },
    });

    ctx.route("GET", "/config", (_req, reply) => {
      reply.send({ config: this.config });
    });

    ctx.route("GET", "/commands", (_req, reply) => {
      const plugins = getEnabledTemplatePlugins(ctx.dian, this.config.pluginWhitelist)
        .map((p) => ({
          name: p.name,
          description: p.description,
          icon: p.icon,
          commands: p.flattenedCommands.filter((command) => command.pattern),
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
      const { categories, plugins, totalCount } = buildCommandList(ctx.dian, this.config.pluginWhitelist);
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
      const { categories, plugins, totalCount } = buildCommandList(ctx.dian, this.config.pluginWhitelist);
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

function buildNavigationReply(result: CommandResolveResult): string {
  switch (result.type) {
    case "root":
      return renderRoot(result.children);
    case "command":
      return renderCommandLevel(result.command, result.children, result.breadcrumb);
    case "ambiguous":
      return renderCandidates("找到多个匹配项，请使用更完整路径：", result.candidates);
    case "not_found":
      return result.suggestions.length > 0
        ? renderCandidates(`没有找到「${result.query}」，你是不是想看：`, result.suggestions)
        : `没有找到「${result.query}」。\n请发送 help 查看可用分类。`;
  }
}

function renderRoot(commands: CommandNode[]): string {
  const lines = ["📖 Dian 指令菜单", ""];
  appendOneLevel(lines, commands);
  lines.push("", "请输入 help <指令路径> 查看详情");
  return lines.join("\n");
}

function renderCommandLevel(command: CommandNode, children: CommandNode[], breadcrumb: Array<{ fullPath: string }>): string {
  const title = command.fullName || command.name;
  const headerDescription = command.description && children.length > 0 ? ` - ${command.description}` : "";
  const lines = [`📖 ${title}${headerDescription}`, ""];
  if (children.length > 0) {
    appendOneLevel(lines, children);
    lines.push("", `路径：${command.fullPath}`);
    lines.push(`请输入 help ${command.fullPath}.<子命令> 查看详情`);
    if (breadcrumb.length > 1) {
      const parent = breadcrumb[breadcrumb.length - 2];
      lines.push(`返回上级：help ${parent.fullPath}`);
    }
  } else {
    lines.push("作用：");
    lines.push(command.description ?? "该指令暂无说明。");
    if (command.usage) {
      lines.push("", "用法：", command.usage);
    }
    if (command.examples && command.examples.length > 0) {
      lines.push("", "示例：", ...command.examples);
    }
  }
  return lines.join("\n");
}

function appendOneLevel(lines: string[], commands: CommandNode[]): void {
  if (commands.length === 0) {
    lines.push("暂无可显示的指令。");
    return;
  }
  commands.forEach((command, index) => {
    const branch = index === commands.length - 1 ? "└" : "├";
    lines.push(`${branch}─ ${command.name}`);
  });
}

function renderCandidates(title: string, candidates: CommandNode[]): string {
  const lines = [title, ""];
  candidates.forEach((command, index) => {
    const branch = index === candidates.length - 1 ? "└" : "├";
    lines.push(`${branch}─ ${command.fullPath} - ${command.fullName}`);
  });
  return lines.join("\n");
}
