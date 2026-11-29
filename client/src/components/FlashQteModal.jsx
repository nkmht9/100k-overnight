import { useEffect, useRef, useState } from "react";
import { Zap, Check, X } from "lucide-react";

const QTE_DURATION_MS = 3800;

export const QTE_POOL = [
  {
    id: "angel_bridge",
    prompt: "Angel investor offers $25K bridge cash for 5% equity — wire now?",
    tag: "INVESTOR FLASH",
    deltas: { bankBalance: 25000, equitySold: 5, investorInterest: 8 },
    memoryFlag: "qte_angel_bridge_25k",
    summary: "+$25,000 • +5% EQUITY • +8% INVESTOR",
  },
  {
    id: "streamer_raid",
    prompt: "Top streamer asks for 500 keys for an instant 40K-viewer raid?",
    tag: "CREATOR SURGE",
    deltas: { playerBase: 18000, playerMood: 7, investorInterest: 6 },
    memoryFlag: "qte_streamer_40k_raid",
    summary: "+18,000 PLAYERS • +7% MOOD",
  },
  {
    id: "cloud_discount",
    prompt: "Cloud rep offers 60% emergency server discount for 48h?",
    tag: "INFRA DEAL",
    deltas: { bankBalance: 9500, playerMood: 3 },
    memoryFlag: "qte_cloud_60pct_discount",
    summary: "+$9,500 SAVED • +3% MOOD",
  },
  {
    id: "meme_collab",
    prompt: "Viral meme account wants official collab skin right now?",
    tag: "VIRAL DROP",
    deltas: { playerBase: 14000, playerMood: 9, bankBalance: -2500 },
    memoryFlag: "qte_viral_meme_collab",
    summary: "+14,000 PLAYERS • +9% MOOD • -$2,500",
  },
  {
    id: "frontpage_demo",
    prompt: "Indie showcase offers live front-page slot for 15 minutes?",
    tag: "STEAM SPOTLIGHT",
    deltas: { playerBase: 12000, investorInterest: 10, playerMood: 4 },
    memoryFlag: "qte_frontpage_spotlight",
    summary: "+12,000 PLAYERS • +10% INVESTOR",
  },
  {
    id: "modder_hotfix",
    prompt: "Community modder submits zero-cost netcode fix — merge live?",
    tag: "HOTFIX PR",
    deltas: { playerBase: 9000, playerMood: 8, bankBalance: 3000 },
    memoryFlag: "qte_modder_netcode_merge",
    summary: "+9,000 PLAYERS • +8% MOOD • +$3,000",
  },
];

export default function FlashQteModal({
  qte,
  isPaused = false,
  isUserPaused = false,
  onAccept,
  onDismiss,
}) {
  const [remainingMs, setRemainingMs] = useState(QTE_DURATION_MS);
  const resolvedRef = useRef(false);
  const lastTickRef = useRef(null);

  const onAcceptRef = useRef(onAccept);
  const onDismissRef = useRef(onDismiss);
  onAcceptRef.current = onAccept;
  onDismissRef.current = onDismiss;

  const locked = Boolean(isPaused || isUserPaused);

  // Reset countdown whenever a new QTE spawns
  useEffect(() => {
    if (!qte) return;
    resolvedRef.current = false;
    setRemainingMs(QTE_DURATION_MS);
    lastTickRef.current = performance.now();
  }, [qte]);

  // 3.8s depleting timer (paused while Gemini API calls are in flight or user paused)
  useEffect(() => {
    if (!qte || locked) {
      lastTickRef.current = null;
      return;
    }

    lastTickRef.current = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      const delta = Math.min(250, now - (lastTickRef.current ?? now));
      lastTickRef.current = now;

      setRemainingMs((prev) => {
        if (resolvedRef.current) return prev;
        const next = Math.max(0, prev - delta);
        if (next <= 0 && !resolvedRef.current) {
          resolvedRef.current = true;
          setTimeout(() => onDismissRef.current?.(true), 0);
        }
        return next;
      });
    }, 50);

    return () => clearInterval(id);
  }, [qte, locked]);

  // Instant Y / N keyboard shortcuts (ignored when typing inside inputs or paused)
  useEffect(() => {
    if (!qte || locked) return;
    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || e.target?.isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const key = e.key.toLowerCase();
      if (key === "y" && !resolvedRef.current) {
        e.preventDefault();
        resolvedRef.current = true;
        onAcceptRef.current?.(qte);
      } else if (key === "n" && !resolvedRef.current) {
        e.preventDefault();
        resolvedRef.current = true;
        onDismissRef.current?.(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [qte, locked]);

  if (!qte) return null;

  const pct = Math.max(0, Math.min(100, (remainingMs / QTE_DURATION_MS) * 100));
  const secLabel = (remainingMs / 1000).toFixed(1);
  const isCritical = remainingMs <= 1400;

  return (
    <div className="fixed top-3 left-72 right-72 xl:left-80 xl:right-80 z-50 flex justify-center pointer-events-none font-mono">
      <div className="pointer-events-auto w-full max-w-xl rounded-xl border border-[#ffb800]/80 bg-[#060908]/95 backdrop-blur-md p-3.5 shadow-[0_0_32px_rgba(255,184,0,0.32)] animate-feed-slide">
        <div className="flex items-center justify-between gap-2 text-[10px] tracking-[0.2em]">
          <span className="flex items-center gap-1.5 font-extrabold text-[#ffb800]">
            <Zap className="w-3.5 h-3.5 animate-pulse" />
            FLASH QTE // {qte.tag}
          </span>
          <div className="flex items-center gap-2">
            {isUserPaused && (
              <span className="rounded border border-[#ffb800]/60 bg-[#ffb800]/15 px-1.5 py-0.2 text-[9px] font-bold text-[#ffb800]">
                PAUSED
              </span>
            )}
            <span className={"font-bold tabular-nums " + (isCritical ? "text-[#ff2a85] animate-pulse" : "text-[#00f0ff]")}>
              {secLabel}s
            </span>
          </div>
        </div>

        <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-900 border border-slate-800 overflow-hidden">
          <div
            className={
              "h-full transition-[width] duration-75 ease-linear " +
              (isCritical
                ? "bg-[#ff2a85] shadow-[0_0_10px_rgba(255,42,133,0.7)]"
                : "bg-gradient-to-r from-[#ffb800] to-[#00f0ff]")
            }
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3">
          <p className="flex-1 min-w-[220px] font-sans text-sm font-semibold text-white leading-snug">
            {qte.prompt}
          </p>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={locked}
              onClick={() => {
                if (resolvedRef.current) return;
                resolvedRef.current = true;
                onAccept(qte);
              }}
              className="flex items-center gap-1.5 rounded-lg border border-emerald-400/70 bg-emerald-500/20 hover:bg-emerald-400 hover:text-slate-950 px-3 py-1.5 text-xs font-extrabold text-emerald-300 shadow-[0_0_12px_rgba(52,211,153,0.25)] transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Check className="w-3.5 h-3.5" />
              YES [Y]
            </button>
            <button
              type="button"
              disabled={locked}
              onClick={() => {
                if (resolvedRef.current) return;
                resolvedRef.current = true;
                onDismiss(false);
              }}
              className="flex items-center gap-1.5 rounded-lg border border-slate-600/80 bg-slate-900/90 hover:border-[#ff2a85]/70 hover:text-[#ff2a85] px-3 py-1.5 text-xs font-bold text-slate-300 transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <X className="w-3.5 h-3.5" />
              NO [N]
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
