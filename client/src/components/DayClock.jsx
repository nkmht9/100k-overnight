import { playKeyClick } from "../utils/sfx.js";

export default function DayClock({
  currentDay = 1,
  progressPct = 0,
  remainingRunSec = 300,
  isBusy = false,
  isComplete = false,
  bgmEnabled = true,
  sfxEnabled = true,
  onToggleBgm,
  onToggleSfx,
}) {
  const paddedDay = String(currentDay).padStart(2, "0");
  const mins = String(Math.floor(Math.max(0, remainingRunSec) / 60)).padStart(2, "0");
  const secs = String(Math.max(0, remainingRunSec) % 60).padStart(2, "0");
  const clampedPct = Math.max(0, Math.min(100, progressPct));

  return (
    <div className="fixed top-5 right-5 z-20 flex flex-col items-end gap-2 font-mono">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            playKeyClick();
            onToggleBgm?.();
          }}
          className={
            "rounded-md border px-2 py-1 text-[10px] font-bold tracking-wider backdrop-blur-md transition cursor-pointer " +
            (bgmEnabled
              ? "border-cyan-400/40 bg-[#0B1520]/85 text-cyan-300 hover:border-cyan-300"
              : "border-slate-700/80 bg-[#0B1520]/75 text-slate-500 hover:text-slate-300")
          }
        >
          BGM: {bgmEnabled ? "ON" : "OFF"}
        </button>
        <button
          type="button"
          onClick={() => {
            onToggleSfx?.();
          }}
          className={
            "rounded-md border px-2 py-1 text-[10px] font-bold tracking-wider backdrop-blur-md transition cursor-pointer " +
            (sfxEnabled
              ? "border-emerald-400/40 bg-[#0B1520]/85 text-emerald-300 hover:border-emerald-300"
              : "border-slate-700/80 bg-[#0B1520]/75 text-slate-500 hover:text-slate-300")
          }
        >
          SFX: {sfxEnabled ? "ON" : "OFF"}
        </button>
      </div>

      <div className="w-64 rounded-xl border border-cyan-400/25 bg-[#0B1520]/85 backdrop-blur-md p-3.5 shadow-xl">
        <div className="flex items-center justify-between text-[10px] tracking-widest">
          <span className="flex items-center gap-1.5 text-cyan-300">
            <span
              className={
                "h-2 w-2 rounded-full " +
                (isBusy
                  ? "bg-amber-400 animate-ping"
                  : isComplete
                    ? "bg-emerald-400"
                    : "bg-emerald-400 animate-pulse")
              }
            />
            {isBusy ? "EVALUATING" : isComplete ? "DAY 30 PAYOUT" : "TIME-LAPSE"}
          </span>
          <span className="text-slate-300 tabular-nums font-semibold">
            {mins}:{secs}
          </span>
        </div>

        <div className="mt-1.5 flex items-baseline justify-between">
          <span className="text-xl font-bold text-white tracking-tight">
            DAY {paddedDay} <span className="text-xs font-normal text-slate-400">/ 30</span>
          </span>
          <span className="text-[10px] text-slate-400 tabular-nums">
            {Math.round(clampedPct)}%
          </span>
        </div>

        <div className="mt-2 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-[width] duration-150 ease-linear"
            style={{ width: `${clampedPct}%` }}
          />
        </div>
      </div>
    </div>
  );
}
