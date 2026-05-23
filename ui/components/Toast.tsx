import { useState, useEffect } from "react"

export function Toast({ msg, ok, onClose }: { msg: string; ok: boolean; onClose: () => void }) {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    requestAnimationFrame(() => setVisible(true))
    const t = setTimeout(() => setVisible(false), 2500)
    return () => clearTimeout(t)
  }, [])
  return (
    <div className={`fixed bottom-6 right-6 z-50 flex items-center gap-2.5 rounded-2xl border px-5 py-3.5 text-[13px] font-medium shadow-lg transition-all duration-300 ${
      visible ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
    } ${
      ok
        ? "border-[rgba(5,150,105,0.15)] bg-white/90 backdrop-blur-md text-[#059669] shadow-[0_4px_20px_rgba(5,150,105,0.12)]"
        : "border-[rgba(220,74,92,0.15)] bg-white/90 backdrop-blur-md text-[#dc4a5c] shadow-[0_4px_20px_rgba(220,74,92,0.12)]"
    }`}>
      <span>{ok ? "✓" : "✗"} {msg}</span>
      <button onClick={() => { setVisible(false); setTimeout(onClose, 300) }} className="ml-1 rounded-lg p-1 hover:bg-[#eef0f6] transition-colors">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-3.5 h-3.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
    </div>
  )
}
