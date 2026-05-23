import type { ReactNode } from "react"

export function highlight(text: string, query: string): ReactNode {
  if (!query.trim()) return text
  const regex = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi")
  const parts = text.split(regex)
  return parts.map((part, i) =>
    regex.test(part) ? (
      <mark key={i} className="rounded bg-[rgba(59,71,160,0.1)] text-[#3b47a0] px-0.5 font-semibold">{part}</mark>
    ) : (
      part
    )
  )
}

export function patternToName(pattern: string): string {
  return pattern
    .replace(/^\/\^?/, "")
    .replace(/\$\/[a-z]*$/, "")
    .replace(/\\\s\+/g, " ")
    .replace(/\\\./g, ".")
    .replace(/\.\+/g, " ...")
    .replace(/\[.*?\]/g, "")
    .replace(/\(\?:.*?\)/g, "")
    .replace(/\?/g, "")
    .trim()
}
