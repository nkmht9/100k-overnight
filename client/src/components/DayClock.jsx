import { Pause, Play, MessageSquare } from "lucide-react";

export default function DayClock({
  currentDay = 1,
  progressPct = 0,
  remainingRunSec = 300,
  isBusy = false,
  isFastForwarding = false,
  isUserPaused = false,
  canPause = false,
  isComplete = false,
  bgmEnabled = true,
  sfxEnabled = true,
  isPulseOpen = false,
  unreadPulseCount = 0,
  onTogglePause,
  onTogglePulse,
  onToggleBgm,
  onToggleSfx,
}) {
  const paddedDay = String(currentDay).padStart(2, "0");
  const mins = String(Math.floor(Math.max(0, remainingRunSec) / 60)).padStart(2, "0");
  const secs = String(Math.max(0, remainingRunSec) % 60).padStart(2, "0");
  const clampedPct = Math.max(0, Math.min(100, progressPct));

  return (
    <>
      {/*Centered at top HUD edge above the CRT monitor bezel*/}
      <div className="fixed top-3 left-72 right-72 xl:left-80 xl:right-80 z-20 flex items-center justify-center gap-2.5 pointer-events-none font-mono">
        <div
          className={
            "pointer-events-auto w-72 sm:w-80 rounded-xl border cyber-glass px-4 py-2.5 transition-shadow " +
            (isFastForwarding
              ? "border-[#ff2a85]/80 shadow-[0_0_28px_rgba(255,42,133,0.35)]"
              : isUserPaused
                ? "border-[#ffb800]/75 shadow-[0_0_24px_rgba(255,184,0,0.22)]"
                : "border-[#00f0ff]/35 shadow-[0_0_24px_rgba(0,240,255,0.12)]")
          }
        >
          <div className="flex items-center justify-between text-[10px] tracking-[0.2em]">
            <span
              className={
                "flex items-center gap-1.5 font-semibold " +
                (isFastForwarding
                  ? "text-[#ff2a85]"
                  : isUserPaused
                    ? "text-[#ffb800]"
                    : "text-[#00f0ff]")
              }
            >
              <span
                className={
                  "h-2 w-2 rounded-full " +
                  (isFastForwarding
                    ? "bg-[#ff2a85] animate-ping"
                    : isUserPaused
                      ? "bg-[#ffb800]"
                      : isBusy
                        ? "bg-[#ffb800] animate-ping"
                        : isComplete
                          ? "bg-emerald-400 shadow-[0_0_8px_#4ade80]"
                          : "bg-[#00f0ff] animate-pulse shadow-[0_0_8px_#00f0ff]")
                }
              />
              {isFastForwarding
                ? "FAST-FORWARD >>"
                : isUserPaused
                  ? "PAUSED"
                  : isBusy
                    ? "EVALUATING"
                    : isComplete
                      ? "DAY 30 PAYOUT"
                      : "TIME-LAPSE"}
            </span>
            <span className="text-white tabular-nums font-bold tracking-wider">
              {mins}:{secs}
            </span>
          </div>

          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-lg sm:text-xl font-extrabold text-white tracking-tight">
              DAY {paddedDay} <span className="text-xs font-normal text-slate-300">/ 30</span>
            </span>
            <span className="text-[10px] text-[#ffb800] font-semibold tabular-nums">
              {Math.round(clampedPct)}%
            </span>
          </div>

          <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-900/95 border border-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#00f0ff] via-cyan-300 to-[#ff2a85] shadow-[0_0_10px_rgba(0,240,255,0.6)] transition-[width] duration-150 ease-linear"
              style={{ width: `${clampedPct}%` }}
            />
          </div>
        </div>

        {canPause && (
          <button
            type="button"
            disabled={isBusy || isFastForwarding}
            onClick={() => onTogglePause?.()}
            title="Pause / Resume simulation [P]"
            className={
              "pointer-events-auto flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[11px] font-bold tracking-wider cyber-glass transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed " +
              (isUserPaused
                ? "border-[#4ADE80]/75 text-[#4ADE80] shadow-[0_0_16px_rgba(74,222,128,0.28)] hover:border-[#4ADE80]"
                : "border-[#00f0ff]/45 text-slate-100 hover:border-[#00f0ff] hover:text-[#00f0ff]")
            }
          >
            {isUserPaused ? (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                RESUME
              </>
            ) : (
              <>
                <Pause className="w-3.5 h-3.5" />
                PAUSE
              </>
            )}
          </button>
        )}
      </div>

      {/*Top-right HUD controls: Pulse drawer toggle + BGM + SFX*/}
      <div className="fixed top-4 right-4 z-30 flex items-center gap-2 font-mono">
        <button
          type="button"
          onClick={() => onTogglePulse?.()}
          title="Toggle Community Pulse Live Feed"
          className={
            "flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[10px] font-bold tracking-widest cyber-glass transition cursor-pointer " +
            (isPulseOpen
              ? "border-[#00f0ff]/75 text-[#00f0ff] shadow-[0_0_14px_rgba(0,240,255,0.28)]"
              : unreadPulseCount > 0
                ? "border-[#4ADE80]/70 text-[#4ADE80] shadow-[0_0_14px_rgba(74,222,128,0.25)] hover:border-[#4ADE80]"
                : "border-slate-700/80 text-slate-300 hover:border-[#00f0ff]/50 hover:text-[#00f0ff]")
          }
        >
          <MessageSquare className="w-3 h-3" />
          <span>PULSE</span>
          {!isPulseOpen && unreadPulseCount > 0 && (
            <span className="rounded bg-[#4ADE80]/20 px-1 py-0.2 text-[9px] font-extrabold text-[#4ADE80] tabular-nums">
              • {unreadPulseCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => onToggleBgm?.()}
          className={
            "rounded-lg border px-2.5 py-1.5 text-[10px] font-bold tracking-widest cyber-glass transition cursor-pointer " +
            (bgmEnabled
              ? "border-[#00f0ff]/55 text-[#00f0ff] shadow-[0_0_12px_rgba(0,240,255,0.2)] hover:border-[#00f0ff]"
              : "border-slate-700/80 text-slate-400 hover:text-slate-200 hover:border-slate-600")
          }
        >
          BGM: {bgmEnabled ? "ON" : "OFF"}
        </button>
        <button
          type="button"
          onClick={() => onToggleSfx?.()}
          className={
            "rounded-lg border px-2.5 py-1.5 text-[10px] font-bold tracking-widest cyber-glass transition cursor-pointer " +
            (sfxEnabled
              ? "border-[#ff2a85]/55 text-[#ff2a85] shadow-[0_0_12px_rgba(255,42,133,0.2)] hover:border-[#ff2a85]"
              : "border-slate-700/80 text-slate-400 hover:text-slate-200 hover:border-slate-600")
          }
        >
          SFX: {sfxEnabled ? "ON" : "OFF"}
        </button>
      </div>
    </>
  );
}
