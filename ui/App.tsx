import { useState, useEffect, useCallback, useMemo, useRef } from "react"
import { Card, CardContent, Label, Input, Button, Badge, Skeleton, StatCard, ChatBubbleUser, ChatBubbleBot } from "./components"
import { Toast } from "./components/Toast"
import { CommandRow } from "./components/CommandRow"
import { useDebounce } from "./hooks"
import { highlight } from "./utils"
import { Icon, CATEGORY_ICONS } from "./icons"
import { API, type Config, type PluginMeta } from "./types"
import TemplatePage from "./pages/Template"

type Page = "commands" | "template"

export default function App() {
  const [page, setPage]               = useState<Page>("commands")
  const [config, setConfig]           = useState<Config | null>(null)
  const [plugins, setPlugins]         = useState<PluginMeta[]>([])
  const [error, setError]             = useState<string | null>(null)
  const [cmd, setCmd]                 = useState("")
  const [saving, setSaving]           = useState(false)
  const [toast, setToast]             = useState<{ msg: string; ok: boolean } | null>(null)
  const [search, setSearch]           = useState("")
  const [loading, setLoading]         = useState(true)
  const searchRef = useRef<HTMLInputElement>(null)

  const debouncedSearch = useDebounce(search, 200)
  const previewCmd = cmd || config?.command || "help"

  const showToast = (msg: string, ok = true) => setToast({ msg, ok })

  const load = useCallback(async () => {
    try {
      const [cfgRes, pluginsRes] = await Promise.all([
        fetch(`${API}/config`).then((r) => r.json()) as Promise<{ config: Config }>,
        fetch(`${API}/commands`).then((r) => r.json()) as Promise<{ plugins: PluginMeta[] }>,
      ])
      setConfig(cfgRes.config)
      setPlugins(pluginsRes.plugins)
      setError(null)
      setCmd((prev) => prev || cfgRes.config.command)
    } catch {
      setError("无法连接到插件 API")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
    const t = setInterval(load, 8000)
    return () => clearInterval(t)
  }, [load])

  const save = async () => {
    if (!cmd.trim()) return
    setSaving(true)
    try {
      await fetch(`${API}/config`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ command: cmd }),
      })
      showToast("保存成功")
      load()
    } catch {
      showToast("保存失败", false)
    } finally {
      setSaving(false)
    }
  }

  const filteredPlugins = useMemo(() => {
    if (!debouncedSearch.trim()) return plugins
    const q = debouncedSearch.toLowerCase()
    return plugins
      .map((p) => ({
        ...p,
        commands: p.commands.filter(
          (c) =>
            c.pattern.toLowerCase().includes(q) ||
            c.description?.toLowerCase().includes(q) ||
            p.name.toLowerCase().includes(q)
        ),
      }))
      .filter((p) => p.commands.length > 0)
  }, [plugins, debouncedSearch])

  const groupedPlugins = useMemo(() => {
    const groups: Record<string, { plugin: PluginMeta; commands: PluginMeta["commands"][number][] }[]> = {}
    for (const p of filteredPlugins) {
      for (const cmd of p.commands) {
        const cat = cmd.category ?? "其他"
        if (!groups[cat]) groups[cat] = []
        const existing = groups[cat].find((g) => g.plugin.name === p.name)
        if (existing) {
          existing.commands.push(cmd)
        } else {
          groups[cat].push({ plugin: p, commands: [cmd] })
        }
      }
    }
    return groups
  }, [filteredPlugins])

  const totalCommands = plugins.reduce((n, p) => n + p.commands.length, 0)
  const totalPlugins = plugins.filter((p) => p.commands.length > 0).length
  const categoryOrder = ["系统", "GitHub 订阅", "趣味", "管理", "工具", "其他"]
  const sortedCategories = Object.keys(groupedPlugins).sort(
    (a, b) => categoryOrder.indexOf(a) - categoryOrder.indexOf(b)
  )

  const previewCommands = useMemo(() => {
    const all: Array<{ icon: string; pattern: string; desc: string }> = []
    for (const p of plugins) {
      for (const c of p.commands) {
        all.push({ icon: p.icon ?? "🔌", pattern: c.pattern, desc: c.description ?? "" })
        if (all.length >= 6) return all
      }
    }
    return all
  }, [plugins])

  return (
    <div className="min-h-screen p-6 lg:p-8 flex flex-col gap-7 max-w-[1400px] mx-auto">
      {/* 页头 */}
      <header className="flex items-center justify-between animate-fade-in">
        <div className="flex items-center gap-4">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#3b47a0] to-[#5b6abf] text-white shadow-[0_4px_14px_rgba(59,71,160,0.3)]">
            {Icon.book}
          </div>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-bold text-[#1a1d2e] tracking-tight">Dian Help</h1>
              <span className="inline-flex items-center rounded-full bg-[#ecfdf5] px-2.5 py-0.5 text-[11px] font-semibold text-[#059669] ring-1 ring-inset ring-[rgba(5,150,105,0.15)]">
                <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-[#059669] animate-pulse-soft" />
                {config ? "运行中" : "加载中"}
              </span>
            </div>
            <p className="text-[13px] text-[#9ca0b5] mt-0.5">
              {error ?? (config
                ? <>触发指令 <code className="font-mono font-semibold text-[#3b47a0] bg-[rgba(59,71,160,0.06)] rounded-md px-1.5 py-0.5">{config.command}</code></>
                : "—")}
            </p>
          </div>
        </div>

        {/* 导航标签 */}
        <nav className="flex items-center gap-1 bg-white/60 backdrop-blur-md rounded-xl border border-[rgba(59,71,160,0.08)] p-1">
          <button
            onClick={() => setPage("commands")}
            className={`px-4 py-2 rounded-lg text-[13px] font-medium transition-all duration-200 ${
              page === "commands"
                ? "bg-[#3b47a0] text-white shadow-sm"
                : "text-[#7c8198] hover:text-[#3b47a0] hover:bg-[rgba(59,71,160,0.04)]"
            }`}
          >
            指令列表
          </button>
          <button
            onClick={() => setPage("template")}
            className={`px-4 py-2 rounded-lg text-[13px] font-medium transition-all duration-200 ${
              page === "template"
                ? "bg-[#3b47a0] text-white shadow-sm"
                : "text-[#7c8198] hover:text-[#3b47a0] hover:bg-[rgba(59,71,160,0.04)]"
            }`}
          >
            模板配置
          </button>
        </nav>
      </header>

      {/* 页面内容 */}
      {page === "template" ? (
        <TemplatePage config={config} onConfigChange={setConfig} />
      ) : (
        <>
          {/* 统计卡片 */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 animate-slide-up" style={{ animationDelay: "0.05s" }}>
            <StatCard label="指令总数" value={totalCommands} icon={Icon.command} accent="text-[#3b47a0]" accentBg="bg-[rgba(59,71,160,0.08)]" />
            <StatCard label="活跃插件" value={totalPlugins} icon={Icon.puzzle} accent="text-[#7c3aed]" accentBg="bg-[rgba(124,58,237,0.08)]" />
            <StatCard label="触发指令" value={<span className="font-mono text-[22px]">{previewCmd}</span>} icon={Icon.zap} accent="text-[#c2506a]" accentBg="bg-[rgba(194,80,106,0.08)]" />
          </div>

          {/* 主区域 */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* 左侧 */}
            <div className="lg:col-span-4 flex flex-col gap-5 animate-slide-up">
              <Card>
                <div className="px-6 py-4 border-b border-[rgba(59,71,160,0.06)]">
                  <h3 className="text-[13px] font-bold text-[#1a1d2e]">触发指令配置</h3>
                  <p className="text-[11px] text-[#9ca0b5] mt-0.5">改后立即生效</p>
                </div>
                <CardContent className="flex flex-col gap-5 pt-5">
                  <div>
                    <Label className="mb-2 block">指令名称</Label>
                    <Input placeholder="help" value={cmd} onChange={(e) => setCmd(e.target.value)} onKeyDown={(e) => e.key === "Enter" && save()} />
                  </div>
                  <Button onClick={save} disabled={saving || !cmd.trim()} className="w-full">
                    {saving ? (
                      <span className="flex items-center gap-2">
                        <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/></svg>
                        保存中…
                      </span>
                    ) : "保存配置"}
                  </Button>
                </CardContent>
              </Card>

              <Card>
                <div className="px-6 py-4 border-b border-[rgba(59,71,160,0.06)]">
                  <h3 className="text-[13px] font-bold text-[#1a1d2e]">实时预览</h3>
                  <p className="text-[11px] text-[#9ca0b5] mt-0.5">模拟用户发送指令后的效果</p>
                </div>
                <CardContent className="pt-5">
                  <div className="rounded-2xl bg-[#f5f6fa] border border-[rgba(59,71,160,0.04)] p-4 flex flex-col gap-3 min-h-[280px]">
                    <ChatBubbleUser>{previewCmd}</ChatBubbleUser>
                    <ChatBubbleBot>
                      <div className="flex flex-col gap-1.5">
                        <p className="text-[12px] font-semibold text-[#3b47a0] mb-1">📖 指令列表</p>
                        {previewCommands.length === 0 ? (
                          <p className="text-[11px] text-[#9ca0b5]">暂无已注册的指令</p>
                        ) : previewCommands.map((c, i) => (
                          <div key={i} className="flex items-center gap-2 py-1">
                            <span className="text-[11px]">{c.icon}</span>
                            <code className="text-[11px] font-mono font-semibold text-[#3b47a0]">{c.pattern}</code>
                            {c.desc && <span className="text-[10px] text-[#9ca0b5] truncate">{c.desc}</span>}
                          </div>
                        ))}
                        {previewCommands.length > 0 && (
                          <p className="text-[10px] text-[#a9b1e7] mt-1 pt-1 border-t border-[rgba(59,71,160,0.06)]">
                            共 {totalCommands} 条指令 · dian-help
                          </p>
                        )}
                      </div>
                    </ChatBubbleBot>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* 右侧 */}
            <div className="lg:col-span-8 animate-slide-up" style={{ animationDelay: "0.15s" }}>
              <Card className="overflow-hidden">
                <div className="px-5 py-4 border-b border-[rgba(59,71,160,0.06)] flex items-center gap-3">
                  <div className="relative flex-1">
                    <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9ca0b5]">{Icon.search}</div>
                    <input
                      ref={searchRef}
                      placeholder="搜索指令名称、描述…"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="w-full h-10 rounded-xl border border-[rgba(59,71,160,0.08)] bg-[rgba(59,71,160,0.02)] pl-10 pr-10 py-2 text-[13px] text-[#1a1d2e] outline-none transition-all duration-200 placeholder:text-[#b0b4c8] focus:border-[#5b6abf] focus:bg-white focus:ring-3 focus:ring-[rgba(59,71,160,0.06)]"
                    />
                    {search && (
                      <button onClick={() => { setSearch(""); searchRef.current?.focus() }} className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 rounded-md text-[#9ca0b5] hover:text-[#3b47a0] hover:bg-[rgba(59,71,160,0.06)] transition-all">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-3.5 h-3.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                      </button>
                    )}
                  </div>
                  <button onClick={load} className="p-2.5 rounded-xl border border-[rgba(59,71,160,0.08)] text-[#9ca0b5] hover:text-[#3b47a0] hover:bg-[rgba(59,71,160,0.04)] hover:border-[rgba(59,71,160,0.12)] transition-all duration-200" title="刷新">
                    {Icon.refresh}
                  </button>
                </div>

                <div className="p-3 min-h-[400px]">
                  {loading ? (
                    <div className="p-3 flex flex-col gap-3">
                      {[1, 2, 3].map((i) => (
                        <div key={i} className="flex flex-col gap-2.5">
                          <Skeleton className="h-4 w-28" />
                          <Skeleton className="h-14 w-full" />
                          <Skeleton className="h-14 w-full" />
                        </div>
                      ))}
                    </div>
                  ) : error ? (
                    <div className="flex flex-col items-center gap-4 py-20">
                      {Icon.error}
                      <p className="text-[13px] text-[#7c8198]">{error}</p>
                      <Button variant="secondary" onClick={load}>重试</Button>
                    </div>
                  ) : sortedCategories.length === 0 ? (
                    <div className="flex flex-col items-center gap-4 py-20">
                      {Icon.empty}
                      <p className="text-[13px] text-[#7c8198]">{debouncedSearch ? "没有匹配的指令" : "暂无已注册的指令"}</p>
                      {debouncedSearch && (
                        <Button variant="ghost" className="text-[12px]" onClick={() => { setSearch(""); searchRef.current?.focus() }}>清除搜索</Button>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-1">
                      {sortedCategories.map((cat, catIdx) => {
                        const catCount = groupedPlugins[cat].reduce((n, g) => n + g.commands.length, 0)
                        return (
                          <div key={cat} className="animate-fade-in" style={{ animationDelay: `${catIdx * 0.03}s` }}>
                            <div className="px-4 pt-4 pb-2 flex items-center gap-2">
                              <span className="text-[#9ca0b5]">{CATEGORY_ICONS[cat] ?? Icon.command}</span>
                              <span className="text-[12px] font-bold uppercase tracking-wider text-[#7c8198]">{cat}</span>
                              <span className="text-[10px] font-semibold tabular-nums text-[#b0b4c8] bg-[#eef0f6] rounded-full px-2 py-0.5">{catCount}</span>
                              <div className="flex-1 h-px bg-gradient-to-r from-[rgba(59,71,160,0.08)] to-transparent" />
                            </div>
                            <div className="flex flex-col gap-0.5">
                              {groupedPlugins[cat].map(({ plugin: p, commands }) =>
                                commands.map((c, i) => (
                                  <CommandRow key={`${p.name}-${i}`} cmd={c} pluginIcon={p.icon ?? "🔌"} query={debouncedSearch} />
                                ))
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>

                {!loading && !error && sortedCategories.length > 0 && (
                  <div className="px-6 py-3.5 border-t border-[rgba(59,71,160,0.06)] flex items-center justify-between text-[11px] text-[#9ca0b5]">
                    <span>{totalCommands} 条指令 · {totalPlugins} 个插件</span>
                    <span className="flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#059669] animate-pulse-soft" />
                      每 8 秒自动刷新
                    </span>
                  </div>
                )}
              </Card>
            </div>
          </div>
        </>
      )}

      {/* Footer */}
      <footer className="flex items-center justify-center gap-2 py-3 text-[11px] text-[#b0b4c8]">
        <span>dian-help v1.0.1</span>
        <span>·</span>
        <a href="https://github.com/FinalDevHQ/Dian-plugin-help" target="_blank" rel="noopener noreferrer" className="hover:text-[#3b47a0] transition-colors underline underline-offset-2 decoration-[rgba(59,71,160,0.15)] hover:decoration-[#3b47a0]">源码</a>
      </footer>

      {toast && <Toast msg={toast.msg} ok={toast.ok} onClose={() => setToast(null)} />}
    </div>
  )
}
