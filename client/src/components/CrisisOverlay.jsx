import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Clock, Send, Loader2, Radio } from "lucide-react";
import { playHoverClick, playKeyClick } from "../utils/sfx.js";

const TAG_COLORS = {
  SERVER: "bg-cyan-500/20 text-cyan-300 border-cyan-500/30",
  PR: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
  FINANCE: "bg-amber-500/20 text-amber-300 border-amber-500/30",
  INVESTOR: "bg-purple-500/20 text-purple-300 border-purple-500/30",
};

const PRIORITY_STYLES = {
  low: "bg-sky-500/15 text-sky-300 border-sky-400/35",
  medium: "bg-amber-500/15 text-amber-300 border-amber-400/35",
  high: "bg-orange-500/20 text-orange-300 border-orange-400/45",
  critical: "bg-rose-500/20 text-rose-300 border-rose-500/50 animate-pulse",
};

export default function CrisisOverlay({
  crisis,
  currentDay,
  lastEval,
  isBusy,
  isTimedOut,
  isDisabled,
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

  const inputsLocked = Boolean(isBusy || isTimedOut || isDisabled);
  const priority = String(crisis.priority || crisis.severity || "medium").toLowerCase();
  const priorityBadgeClass = PRIORITY_STYLES[priority] || PRIORITY_STYLES.medium;

  const clampedPct = Math.max(0, Math.min(100, crisisPct));
  const isUrgent = isTimedOut || clampedPct < 25 || crisisRemainingSec <= 4;
  const isCaution = !isUrgent && clampedPct <= 50;

  const barColorClass = isUrgent
    ? "bg-rose-500 animate-pulse shadow-[0_0_10px_rgba(244,63,94,0.65)]"
    : isCaution
      ? "bg-amber-400"
      : "bg-cyan-400";

  const timerTextClass = isUrgent
    ? "text-rose-400 animate-pulse"
    : isCaution
      ? "text-amber-300"
      : "text-cyan-300";

  const handleCustomSubmit = (e) => {
    e.preventDefault();
    if (!customText.trim() || inputsLocked) return;
    playKeyClick();
    onChoose({ customReply: customText.trim() });
    setCustomText("");
  };

  return (
    <div className="fixed bottom-5 left-80 right-5 z-20 flex justify-center pointer-events-none">
      <div
        className={
          "pointer-events-auto w-full max-w-2xl rounded-2xl border bg-[#0B1520]/92 backdrop-blur-md p-5 shadow-2xl transition-all duration-200 " +
          (isHighlighted
            ? "border-cyan-400 ring-2 ring-cyan-400/50 shadow-cyan-500/20"
            : isUrgent
              ? "border-rose-500/60"
              : "border-amber-400/35")
        }
      >
        {lastEval && (
          <div className="mb-3 flex items-center justify-between rounded-lg bg-slate-900/90 border border-cyan-500/25 px-3 py-1.5 text-xs font-mono">
            <span className="text-cyan-300 truncate">LAST MOVE: {lastEval.outcome_headline}</span>
            <span className="ml-2 shrink-0 font-bold text-amber-300">GRADE {lastEval.grade}</span>
          </div>
        )}

        {isTimedOut && (
          <div className="mb-3 flex items-center justify-center gap-2 rounded-lg border border-rose-500/60 bg-rose-950/80 px-3 py-2 font-mono text-xs font-bold tracking-wider text-rose-300 animate-pulse">
            <Radio className="w-4 h-4" />
            TIME EXPIRED — DEV RADIO SILENCE
          </div>
        )}

        <div className="flex items-center justify-between gap-2 font-mono text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex items-center gap-1.5 font-bold text-rose-400 tracking-wider uppercase truncate">
              <AlertTriangle className="w-4 h-4 shrink-0" />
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
            <span className="text-slate-400">
              DAY {String(currentDay ?? crisis.day).padStart(2, "0")}
            </span>
            <span className={"flex items-center gap-1 font-bold tabular-nums " + timerTextClass}>
              <Clock className="w-3.5 h-3.5" />
              {crisisRemainingSec}s
            </span>
          </div>
        </div>

        <div className="mt-2 h-1.5 w-full rounded-full bg-slate-800/90 overflow-hidden">
          <div
            className={"h-full transition-[width] duration-100 ease-linear " + barColorClass}
            style={{ width: `${clampedPct}%` }}
          />
        </div>

        <h2 className="mt-2.5 text-lg font-bold text-white">{crisis.title}</h2>
        <p className="mt-1 text-sm text-slate-300 leading-relaxed">{crisis.description}</p>

        <div className="mt-4 grid gap-2">
          {(crisis.choices || []).map((c) => (
            <button
              key={c.id}
              type="button"
              disabled={inputsLocked}
              onMouseEnter={() => {
                if (!inputsLocked) playHoverClick();
              }}
              onClick={() => {
                playKeyClick();
                onChoose({ choiceId: c.id, choiceLabel: c.label });
              }}
              className="group flex items-center justify-between gap-3 rounded-xl border border-slate-700/80 bg-slate-900/80 hover:border-cyan-400/70 hover:bg-slate-800/90 disabled:opacity-45 disabled:cursor-not-allowed px-3.5 py-2.5 text-left transition cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-cyan-500/20 font-mono text-xs font-bold text-cyan-300">
                  {c.id}
                </span>
                <span className="text-sm text-slate-100 group-hover:text-white">{c.label}</span>
              </div>
              <span className={"shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] " + (TAG_COLORS[c.tag] || TAG_COLORS.SERVER)}>
                {c.tag}
              </span>
            </button>
          ))}
        </div>

        <form onSubmit={handleCustomSubmit} className="mt-3 flex gap-2">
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
            className="flex-1 rounded-xl border border-slate-700/80 bg-black/40 px-3.5 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-cyan-400 focus:outline-none disabled:opacity-45"
          />
          <button
            type="submit"
            disabled={inputsLocked || !customText.trim()}
            onMouseEnter={() => {
              if (!inputsLocked && customText.trim()) playHoverClick();
            }}
            className="flex items-center gap-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 disabled:cursor-not-allowed px-3.5 py-2 font-mono text-xs font-bold text-slate-950 transition cursor-pointer"
          >
            {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            SEND
          </button>
        </form>
      </div>
    </div>
  );
}
