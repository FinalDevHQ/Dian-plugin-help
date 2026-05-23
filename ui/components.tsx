import { type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from "react"

// ── Card ────────────────────────────────────────────────────────────────────
export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`glass-strong rounded-2xl shadow-[0_1px_3px_rgba(59,71,160,0.06)] transition-shadow duration-200 hover:shadow-[0_4px_16px_rgba(59,71,160,0.08)] ${className}`}>
      {children}
    </div>
  )
}

export function CardHeader({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`flex flex-col gap-1 px-6 pt-5 pb-2 ${className}`}>{children}</div>
}

export function CardContent({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`px-6 pb-6 ${className}`}>{children}</div>
}

// ── Label ───────────────────────────────────────────────────────────────────
export function Label({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <label className={`text-[11px] font-semibold uppercase tracking-widest text-[#7c8198] ${className}`}>
      {children}
    </label>
  )
}

// ── Input ───────────────────────────────────────────────────────────────────
export function Input({ className = "", ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`flex h-11 w-full min-w-0 rounded-xl border border-[rgba(59,71,160,0.1)] bg-white/60 px-4 py-2 text-[13px] text-[#1a1d2e] shadow-[inset_0_1px_2px_rgba(59,71,160,0.04)] outline-none transition-all duration-200 placeholder:text-[#9ca0b5] focus:border-[#5b6abf] focus:bg-white focus:ring-3 focus:ring-[rgba(59,71,160,0.08)] disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    />
  )
}

// ── Button ──────────────────────────────────────────────────────────────────
type ButtonVariant = "default" | "secondary" | "ghost" | "danger"
export function Button({
  variant = "default",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  const variants: Record<ButtonVariant, string> = {
    default:   "bg-[#3b47a0] text-white hover:bg-[#2d3680] shadow-[0_2px_8px_rgba(59,71,160,0.25)] hover:shadow-[0_4px_14px_rgba(59,71,160,0.35)] active:scale-[0.98]",
    secondary: "bg-[#eef0f6] text-[#3b47a0] hover:bg-[#dde2f0] active:scale-[0.98]",
    ghost:     "text-[#7c8198] hover:bg-[#eef0f6] hover:text-[#3b47a0]",
    danger:    "bg-[#dc4a5c] text-white hover:bg-[#c9394d] shadow-[0_2px_8px_rgba(220,74,92,0.25)] active:scale-[0.98]",
  }
  return (
    <button
      {...props}
      className={`inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-5 text-[13px] font-semibold transition-all duration-200 disabled:pointer-events-none disabled:opacity-50 ${variants[variant]} ${className}`}
    />
  )
}

// ── Badge ───────────────────────────────────────────────────────────────────
export function Badge({
  children,
  className = "",
  variant = "default",
}: {
  children: ReactNode
  className?: string
  variant?: "default" | "success" | "indigo" | "pink" | "muted"
}) {
  const variants: Record<string, string> = {
    default:  "bg-[#eef0f6] text-[#3b47a0]",
    success:  "bg-[#ecfdf5] text-[#059669] ring-1 ring-inset ring-[rgba(5,150,105,0.15)]",
    indigo:   "bg-[#eef0fb] text-[#3b47a0] ring-1 ring-inset ring-[rgba(59,71,160,0.12)]",
    pink:     "bg-[#fdf2f4] text-[#c2506a] ring-1 ring-inset ring-[rgba(194,80,106,0.12)]",
    muted:    "bg-[#f5f6fa] text-[#9ca0b5]",
  }
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${variants[variant]} ${className}`}>
      {children}
    </span>
  )
}

// ── Skeleton ────────────────────────────────────────────────────────────────
export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`skeleton-shimmer rounded-xl ${className}`} />
}

// ── StatCard ────────────────────────────────────────────────────────────────
export function StatCard({
  label,
  value,
  icon,
  accent,
  accentBg,
}: {
  label: string
  value: string | number | ReactNode
  icon: React.JSX.Element
  accent: string
  accentBg: string
}) {
  return (
    <div className="glass-strong rounded-2xl p-5 shadow-[0_1px_3px_rgba(59,71,160,0.06)] transition-all duration-200 hover:shadow-[0_4px_16px_rgba(59,71,160,0.1)] hover:-translate-y-0.5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-[#9ca0b5]">{label}</p>
          <p className="text-[28px] font-bold text-[#1a1d2e] mt-2.5 tabular-nums leading-none">{value}</p>
        </div>
        <div className={`p-3 rounded-2xl ${accentBg} ${accent} transition-transform duration-200`}>
          {icon}
        </div>
      </div>
    </div>
  )
}

// ── ChatBubble ──────────────────────────────────────────────────────────────
export function ChatBubbleUser({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-end gap-2.5 animate-fade-in">
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#5b6abf] to-[#3b47a0] flex items-center justify-center text-white text-[11px] font-bold shrink-0 shadow-sm">
        U
      </div>
      <div className="max-w-[75%] rounded-2xl rounded-br-md bg-[#3b47a0] text-white px-4 py-2.5 text-[13px] shadow-[0_2px_8px_rgba(59,71,160,0.2)]">
        {children}
      </div>
    </div>
  )
}

export function ChatBubbleBot({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-end gap-2.5 animate-fade-in" style={{ animationDelay: "0.1s" }}>
      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#eef0fb] to-[#d4d8f3] flex items-center justify-center text-[#3b47a0] text-[14px] shrink-0 shadow-sm">
        📖
      </div>
      <div className="max-w-[85%] rounded-2xl rounded-bl-md bg-white border border-[rgba(59,71,160,0.06)] px-4 py-3 text-[13px] shadow-[0_2px_8px_rgba(59,71,160,0.06)] text-[#1a1d2e]">
        {children}
      </div>
    </div>
  )
}
