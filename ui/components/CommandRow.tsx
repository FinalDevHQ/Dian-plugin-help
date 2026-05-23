import { useState } from "react"
import { highlight, patternToName } from "../utils"
import { Icon } from "../icons"
import type { CommandMeta } from "../types"

export function CommandRow({ cmd, pluginIcon, query }: {
  cmd: CommandMeta; pluginIcon: string; query: string
}) {
  const [copied, setCopied] = useState(false)
  const displayName = cmd.description?.split(/\s/)[0] ?? patternToName(cmd.pattern)
  const displayDesc = cmd.description ?? ""

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(cmd.pattern)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch { /* ignore */ }
  }

  return (
    <div className="group relative flex items-center gap-4 px-5 py-3.5 rounded-xl transition-all duration-200 hover:bg-[rgba(59,71,160,0.03)] hover:shadow-[0_1px_4px_rgba(59,71,160,0.06)]">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-[13px] font-semibold text-[#1a1d2e]">
            {highlight(displayName, query)}
          </span>
          {pluginIcon && <span className="text-[11px]">{pluginIcon}</span>}
        </div>
        {displayDesc && (
          <p className="text-[12px] text-[#9ca0b5] mt-0.5 truncate">
            {highlight(displayDesc, query)}
          </p>
        )}
        <code className="inline-block mt-1 text-[10px] font-mono text-[#a9b1e7] bg-[rgba(59,71,160,0.04)] rounded-md px-1.5 py-0.5">
          {cmd.pattern}
        </code>
      </div>
      <button
        onClick={handleCopy}
        className="shrink-0 p-2 rounded-lg text-[#9ca0b5] opacity-0 group-hover:opacity-100 hover:bg-[rgba(59,71,160,0.06)] hover:text-[#3b47a0] transition-all duration-200"
        title="复制指令"
      >
        {copied ? Icon.check : Icon.copy}
      </button>
    </div>
  )
}
