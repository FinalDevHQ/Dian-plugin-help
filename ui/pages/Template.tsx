import { useState, useEffect, useRef, useCallback } from "react"
import { Card, Button, Label, Input, Skeleton } from "../components"
import { Icon } from "../icons"
import type { Config } from "../types"

const API = "/plugins/dian-help/api"

export default function TemplatePage({ config, onConfigChange }: {
  config: Config | null
  onConfigChange: (cfg: Config) => void
}) {
  const [template, setTemplate] = useState("")
  const [imageMode, setImageMode] = useState(false)
  const [puppeteerUrl, setPuppeteerUrl] = useState("http://127.0.0.1:3000")
  const [previewHtml, setPreviewHtml] = useState("")
  const [rendering, setRendering] = useState(false)
  const [renderResult, setRenderResult] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null)
  const [puppeteerStatus, setPuppeteerStatus] = useState<"idle" | "ok" | "fail">("idle")
  const [puppeteerMsg, setPuppeteerMsg] = useState("")
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const editorRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (config) {
      setTemplate(config.helpTemplate ?? "")
      setImageMode(config.imageMode ?? false)
      setPuppeteerUrl(config.puppeteerUrl ?? "http://127.0.0.1:3000")
    }
  }, [config])

  const showToast = (msg: string, ok = true) => {
    setToast({ msg, ok })
    setTimeout(() => setToast(null), 2500)
  }

  // 实时预览
  const updatePreview = useCallback(async () => {
    try {
      const resp = await fetch(`${API}/preview-html`, { method: "POST" })
      const html = await resp.text()
      setPreviewHtml(html)
    } catch { /* ignore */ }
  }, [])

  useEffect(() => {
    updatePreview()
    const t = setInterval(updatePreview, 5000)
    return () => clearInterval(t)
  }, [updatePreview])

  // 保存
  const save = async () => {
    setSaving(true)
    try {
      const resp = await fetch(`${API}/config`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ helpTemplate: template, imageMode, puppeteerUrl }),
      })
      const result = await resp.json() as { ok: boolean; config: Config }
      if (result.ok) {
        onConfigChange(result.config)
        showToast("保存成功")
      }
    } catch {
      showToast("保存失败", false)
    } finally {
      setSaving(false)
    }
  }

  // 测试 puppeteer 连接
  const testPuppeteer = async () => {
    setPuppeteerStatus("idle")
    setPuppeteerMsg("测试中…")
    try {
      const resp = await fetch(`${API}/puppeteer-status`)
      const result = await resp.json() as { ok: boolean; connected?: boolean; version?: string; message?: string; url?: string }
      if (result.ok) {
        setPuppeteerStatus("ok")
        setPuppeteerMsg(`已连接 · ${result.version ?? "未知版本"}`)
      } else {
        setPuppeteerStatus("fail")
        setPuppeteerMsg(result.message ?? "连接失败")
      }
    } catch (err: any) {
      setPuppeteerStatus("fail")
      setPuppeteerMsg(err.message ?? "请求失败")
    }
  }

  // 渲染图片
  const renderImage = async () => {
    setRendering(true)
    setRenderResult(null)
    try {
      const resp = await fetch(`${API}/render`, { method: "POST" })
      const result = await resp.json() as { ok: boolean; base64?: string; message?: string }
      if (result.ok && result.base64) {
        setRenderResult(result.base64)
      } else {
        showToast(result.message ?? "渲染失败", false)
      }
    } catch {
      showToast("渲染请求失败", false)
    } finally {
      setRendering(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* 页头 */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-[#1a1d2e]">模板配置</h2>
          <p className="text-[13px] text-[#9ca0b5] mt-0.5">自定义 help 指令的图片输出样式</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setImageMode(!imageMode)}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 ${
              imageMode ? "bg-[#3b47a0]" : "bg-[#dde0ed]"
            }`}
          >
            <span className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transform transition-transform duration-200 ${
              imageMode ? "translate-x-6" : "translate-x-1"
            }`} />
          </button>
          <span className="text-[13px] text-[#7c8198]">图片模式</span>
        </div>
      </div>

      {/* Puppeteer 配置 */}
      <Card>
        <div className="px-6 py-4 border-b border-[rgba(59,71,160,0.06)]">
          <h3 className="text-[13px] font-bold text-[#1a1d2e]">Puppeteer 渲染服务</h3>
          <p className="text-[11px] text-[#9ca0b5] mt-0.5">配置 puppeteer 插件的连接地址</p>
        </div>
        <div className="p-6 flex flex-col gap-4">
          <div className="flex gap-3">
            <div className="flex-1">
              <Label className="mb-2 block">服务地址</Label>
              <Input
                placeholder="http://127.0.0.1:3000"
                value={puppeteerUrl}
                onChange={(e) => setPuppeteerUrl(e.target.value)}
              />
            </div>
            <div className="flex items-end">
              <Button variant="secondary" onClick={testPuppeteer} className="h-10 whitespace-nowrap">
                测试连接
              </Button>
            </div>
          </div>
          {/* 连接状态 */}
          {puppeteerMsg && (
            <div className={`flex items-center gap-2 rounded-xl px-4 py-3 text-[12px] font-medium ${
              puppeteerStatus === "ok"
                ? "bg-[#ecfdf5] text-[#059669] ring-1 ring-inset ring-[rgba(5,150,105,0.12)]"
                : puppeteerStatus === "fail"
                ? "bg-[#fef2f2] text-[#dc4a5c] ring-1 ring-inset ring-[rgba(220,74,92,0.12)]"
                : "bg-[#eef0f6] text-[#7c8198]"
            }`}>
              <span className={`h-2 w-2 rounded-full ${
                puppeteerStatus === "ok" ? "bg-[#059669]" : puppeteerStatus === "fail" ? "bg-[#dc4a5c]" : "bg-[#9ca0b5]"
              }`} />
              {puppeteerMsg}
            </div>
          )}
        </div>
      </Card>

      {/* 主区域 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 左侧：编辑器 */}
        <Card>
          <div className="px-6 py-4 border-b border-[rgba(59,71,160,0.06)] flex items-center justify-between">
            <div>
              <h3 className="text-[13px] font-bold text-[#1a1d2e]">HTML 模板</h3>
              <p className="text-[11px] text-[#9ca0b5] mt-0.5">支持 Handlebars 风格模板语法</p>
            </div>
            <button
              onClick={async () => {
                await fetch(`${API}/config`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ helpTemplate: template, imageMode, puppeteerUrl }),
                })
                updatePreview()
              }}
              className="p-2 rounded-lg text-[#9ca0b5] hover:text-[#3b47a0] hover:bg-[rgba(59,71,160,0.06)] transition-all"
              title="刷新预览"
            >
              {Icon.refresh}
            </button>
          </div>
          <div className="p-4">
            <textarea
              ref={editorRef}
              value={template}
              onChange={(e) => setTemplate(e.target.value)}
              className="w-full h-[500px] rounded-xl border border-[rgba(59,71,160,0.08)] bg-[#1a1d2e] text-[#e2e8f0] font-mono text-[12px] leading-relaxed p-4 resize-none outline-none focus:border-[#5b6abf] focus:ring-2 focus:ring-[rgba(59,71,160,0.1)]"
              spellCheck={false}
            />
          </div>
        </Card>

        {/* 右侧：预览 */}
        <div className="flex flex-col gap-4">
          <Card className="flex-1">
            <div className="px-6 py-4 border-b border-[rgba(59,71,160,0.06)] flex items-center justify-between">
              <h3 className="text-[13px] font-bold text-[#1a1d2e]">实时预览</h3>
              <Button variant="secondary" className="h-8 text-[12px]" onClick={renderImage} disabled={rendering}>
                {rendering ? "渲染中…" : "渲染图片"}
              </Button>
            </div>
            <div className="p-4">
              {previewHtml ? (
                <iframe
                  ref={iframeRef}
                  srcDoc={previewHtml}
                  className="w-full h-[500px] rounded-xl border border-[rgba(59,71,160,0.06)] bg-white"
                  sandbox="allow-same-origin"
                />
              ) : (
                <div className="h-[500px] flex items-center justify-center">
                  <Skeleton className="h-full w-full" />
                </div>
              )}
            </div>
          </Card>

          {/* 渲染结果 */}
          {renderResult && (
            <Card>
              <div className="px-6 py-4 border-b border-[rgba(59,71,160,0.06)]">
                <h3 className="text-[13px] font-bold text-[#1a1d2e]">渲染结果</h3>
              </div>
              <div className="p-4">
                <img
                  src={`data:image/png;base64,${renderResult}`}
                  alt="渲染结果"
                  className="w-full rounded-xl border border-[rgba(59,71,160,0.06)]"
                />
              </div>
            </Card>
          )}
        </div>
      </div>

      {/* 变量说明 */}
      <Card>
        <div className="px-6 py-4 border-b border-[rgba(59,71,160,0.06)]">
          <h3 className="text-[13px] font-bold text-[#1a1d2e]">模板变量</h3>
        </div>
        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <VarCard name="{{totalCommands}}" desc="指令总数" example="5" />
          <VarCard name="{{version}}" desc="插件版本号" example="1.0.1" />
          <VarCard name="{{timestamp}}" desc="当前时间" example="2026/5/23 12:00:00" />
          <VarCard name="{{#each categories}}" desc="遍历分类列表" example="循环开始" />
          <VarCard name="{{this.name}}" desc="当前分类名称" example="系统" />
          <VarCard name="{{#each this.commands}}" desc="遍历当前分类的指令" example="循环开始" />
          <VarCard name="{{this.icon}}" desc="指令图标（emoji）" example="📖" />
          <VarCard name="{{this.pattern}}" desc="指令匹配模式" example="help" />
          <VarCard name="{{this.description}}" desc="指令描述" example="列出所有指令" />
          <VarCard name="{{#if this.description}}" desc="条件渲染（有描述时）" example="条件块" />
          <VarCard name="{{/if}}" desc="条件结束" example="" />
          <VarCard name="{{/each}}" desc="循环结束" example="" />
        </div>
      </Card>

      {/* 保存按钮 */}
      <div className="flex justify-end">
        <Button onClick={save} disabled={saving} className="px-8">
          {saving ? "保存中…" : "保存配置"}
        </Button>
      </div>

      {/* Toast */}
      {toast && (
        <div className={`fixed bottom-6 right-6 z-50 flex items-center gap-2.5 rounded-2xl border px-5 py-3.5 text-[13px] font-medium shadow-lg animate-fade-in ${
          toast.ok
            ? "border-[rgba(5,150,105,0.15)] bg-white/90 backdrop-blur-md text-[#059669]"
            : "border-[rgba(220,74,92,0.15)] bg-white/90 backdrop-blur-md text-[#dc4a5c]"
        }`}>
          {toast.ok ? "✓" : "✗"} {toast.msg}
        </div>
      )}
    </div>
  )
}

function VarCard({ name, desc, example }: { name: string; desc: string; example: string }) {
  return (
    <div className="rounded-xl border border-[rgba(59,71,160,0.06)] bg-[rgba(59,71,160,0.02)] p-3.5">
      <code className="text-[12px] font-mono font-semibold text-[#3b47a0]">{name}</code>
      <p className="text-[11px] text-[#7c8198] mt-1">{desc}</p>
      {example && (
        <p className="text-[10px] text-[#b0b4c8] mt-0.5 font-mono">例: {example}</p>
      )}
    </div>
  )
}
