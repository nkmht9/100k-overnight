import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Clock, Send, Loader2, Radio } from "lucide-react";
import { playHoverClick, playKeyClick } from "../utils/sfx.js";

const TAG_COLORS = {
  SERVER: "bg-[#00f0ff]/15 text-[#00f0ff] border-[#00f0ff]/40",
  PR: "bg-emerald-500/15 text-emerald-300 border-emerald-400/40",
  FINANCE: "bg-[#ffb800]/15 text-[#ffb800] border-[#ffb800]/40",
  INVESTOR: "bg-[#ff2a85]/15 text-[#ff2a85] border-[#ff2a85]/45",
};

const PRIORITY_STYLES = {
  low: "bg-[#00f0ff]/15 text-[#00f0ff] border-[#00f0ff]/45",
  medium: "bg-[#ffb800]/15 text-[#ffb800] border-[#ffb800]/45",
  high: "bg-orange-500/20 text-[#ffb800] border-orange-400/60 shadow-[0_0_10px_rgba(255,184,0,0.2)]",
  critical:
    "bg-[#ff2a85]/20 text-[#ff2a85] border-[#ff2a85]/70 shadow-[0_0_14px_rgba(255,42,133,0.4)] animate-pulse",
};

export default function CrisisOverlay({
  crisis,
  currentDay,
  lastEval,
  isBusy,
  isTimedOut,
  isDisabled,
  isPaused = false,
  isHighlighted = false,
  crisisRemainingSec = 16,
  crisisPct = 100,
  onChoose,
}) {
  const [customText, setCustomText] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    if (isHighlighted && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isHighlighted]);

  if (!crisis) return null;

  const inputsLocked = Boolean(isBusy || isTimedOut || isDisabled || isPaused);
  const priority = String(crisis.priority || crisis.severity || "medium").toLowerCase();
  const priorityBadgeClass = PRIORITY_STYLES[priority] || PRIORITY_STYLES.medium;

  const clampedPct = Math.max(0, Math.min(100, crisisPct));
  const isUrgent = isTimedOut || clampedPct < 25 || crisisRemainingSec <= 4;
  const isCaution = !isUrgent && clampedPct <= 50;

  const barColorClass = isUrgent
    ? "bg-[#ff2a85] animate-pulse shadow-[0_0_12px_rgba(255,42,133,0.75)]"
    : isCaution
      ? "bg-[#ffb800] shadow-[0_0_8px_rgba(255,184,0,0.45)]"
      : "bg-[#00f0ff] shadow-[0_0_8px_rgba(0,240,255,0.45)]";

  const timerTextClass = isUrgent
    ? "text-[#ff2a85] animate-pulse"
    : isCaution
      ? "text-[#ffb800]"
      : "text-[#00f0ff]";

  const handleCustomSubmit = (e) => {
    e.preventDefault();
    if (!customText.trim() || inputsLocked) return;
    playKeyClick();
    onChoose({ customReply: customText.trim() });
    setCustomText("");
  };

  return (
    <div className="fixed bottom-3 left-72 right-72 xl:left-80 xl:right-80 z-20 flex justify-center pointer-events-none">
      <div
        className={
          "pointer-events-auto w-full max-w-xl rounded-2xl border cyber-glass p-3.5 transition-all duration-200 " +
          (isHighlighted
            ? "border-[#00f0ff] ring-2 ring-[#00f0ff]/55 shadow-[0_0_32px_rgba(0,240,255,0.28)]"
            : isUrgent
              ? "border-[#ff2a85]/70 shadow-[0_0_30px_rgba(255,42,133,0.2)]"
              : "border-[#00f0ff]/35 shadow-[0_0_28px_rgba(0,240,255,0.1)]")
        }
      >
        {lastEval && (
          <div className="mb-2 flex items-center justify-between rounded-lg bg-slate-950/85 border border-[#00f0ff]/25 px-2.5 py-1 text-[11px] font-mono">
            <span className="text-[#00f0ff] truncate">LAST MOVE: {lastEval.outcome_headline}</span>
            <span className="ml-2 shrink-0 font-bold text-[#ffb800]">GRADE {lastEval.grade}</span>
          </div>
        )}

        {isTimedOut && (
          <div className="mb-2 flex items-center justify-center gap-2 rounded-lg border border-[#ff2a85]/70 bg-[#220615]/90 px-3 py-1.5 font-mono text-xs font-bold tracking-wider text-[#ff2a85] shadow-[0_0_16px_rgba(255,42,133,0.3)] animate-pulse">
            <Radio className="w-4 h-4" />
            TIME EXPIRED — DEV RADIO SILENCE
          </div>
        )}

        {isPaused && !isTimedOut && (
          <div className="mb-2 flex items-center justify-center gap-2 rounded-lg border border-[#ffb800]/65 bg-[#1c1505]/90 px-3 py-1 font-mono text-[11px] font-bold tracking-wider text-[#ffb800]">
            PAUSED — PRESS [P] OR RESUME TO ACT
          </div>
        )}

        <div className="flex items-center justify-between gap-2 font-mono text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex items-center gap-1.5 font-bold text-[#ff2a85] tracking-wider uppercase truncate">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              {crisis.region}
            </span>
            <span
              className={
                "shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-bold tracking-wider uppercase " +
                priorityBadgeClass
              }
            >
              {priority}
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-slate-300 font-semibold">
              DAY {String(currentDay ?? crisis.day).padStart(2, "0")}
            </span>
            <span className={"flex items-center gap-1 font-bold tabular-nums " + timerTextClass}>
              <Clock className="w-3.5 h-3.5" />
              {crisisRemainingSec}s
            </span>
          </div>
        </div>

        <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-900/95 border border-slate-800 overflow-hidden">
          <div
            className={"h-full transition-[width] duration-100 ease-linear " + barColorClass}
            style={{ width: `${clampedPct}%` }}
          />
        </div>

        <h2 className="mt-2 text-base font-extrabold text-white tracking-tight leading-snug">
          {crisis.title}
        </h2>
        <p className="mt-0.5 text-xs text-slate-200 leading-snug">{crisis.description}</p>

        <div className="mt-2.5 grid gap-1.5">
          {(crisis.choices || []).map((c) => (
            <button
              key={c.id}
              type="button"
              disabled={inputsLocked}
              onMouseEnter={() => {
                if (!inputsLocked) playHoverClick();
              }}
              onClick={() => onChoose({ choiceId: c.id, choiceLabel: c.label })}
              className="group flex items-center justify-between gap-2.5 rounded-lg border border-slate-700/80 bg-slate-950/80 hover:border-[#00f0ff]/75 hover:bg-slate-900/95 hover:shadow-[0_0_16px_rgba(0,240,255,0.14)] disabled:opacity-45 disabled:cursor-not-allowed px-3 py-1.5 text-left transition cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-[#00f0ff]/15 border border-[#00f0ff]/35 font-mono text-[11px] font-bold text-[#00f0ff] group-hover:bg-[#00f0ff] group-hover:text-slate-950 transition">
                  {c.id}
                </span>
                <span className="text-xs text-slate-100 group-hover:text-white font-medium">
                  {c.label}
                </span>
              </div>
              <span
                className={
                  "shrink-0 rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold " +
                  (TAG_COLORS[c.tag] || TAG_COLORS.SERVER)
                }
              >
                {c.tag}
              </span>
            </button>
          ))}
        </div>

        <form onSubmit={handleCustomSubmit} className="mt-2 flex gap-2">
          <input
            ref={inputRef}
            type="text"
            maxLength={140}
            disabled={inputsLocked}
            value={customText}
            onChange={(e) => {
              playKeyClick({ soft: true });
              setCustomText(e.target.value);
            }}
            placeholder="Or type your own live dev response..."
            className="flex-1 rounded-lg border border-slate-700/80 bg-black/55 px-3 py-1.5 text-xs text-white placeholder-slate-400 focus:border-[#00f0ff] focus:shadow-[0_0_12px_rgba(0,240,255,0.2)] focus:outline-none disabled:opacity-45"
          />
          <button
            type="submit"
            disabled={inputsLocked || !customText.trim()}
            onMouseEnter={() => {
              if (!inputsLocked && customText.trim()) playHoverClick();
            }}
            className="flex items-center gap-1.5 rounded-lg bg-[#00f0ff] hover:bg-cyan-300 shadow-[0_0_14px_rgba(0,240,255,0.35)] disabled:opacity-40 disabled:shadow-none disabled:cursor-not-allowed px-3 py-1.5 font-mono text-[11px] font-bold text-slate-950 transition cursor-pointer"
          >
            {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            SEND
          </button>
        </form>
      </div>
    </div>
  );
}
