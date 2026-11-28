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
    <>
      {/*Centered above the globe (respecting left w-72 sidebar offset via left-80 right-5)*/}
      <div className="fixed top-5 left-80 right-5 z-20 flex justify-center pointer-events-none font-mono">
        <div className="pointer-events-auto w-80 rounded-xl border border-[#00f0ff]/35 cyber-glass px-4 py-3 shadow-[0_0_24px_rgba(0,240,255,0.12)]">
          <div className="flex items-center justify-between text-[10px] tracking-[0.2em]">
            <span className="flex items-center gap-1.5 text-[#00f0ff] font-semibold">
              <span
                className={
                  "h-2 w-2 rounded-full " +
                  (isBusy
                    ? "bg-[#ffb800] animate-ping"
                    : isComplete
                      ? "bg-emerald-400 shadow-[0_0_8px_#4ade80]"
                      : "bg-[#00f0ff] animate-pulse shadow-[0_0_8px_#00f0ff]")
                }
              />
              {isBusy ? "EVALUATING" : isComplete ? "DAY 30 PAYOUT" : "TIME-LAPSE"}
            </span>
            <span className="text-white tabular-nums font-bold tracking-wider">
              {mins}:{secs}
            </span>
          </div>

          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-xl font-extrabold text-white tracking-tight">
              DAY {paddedDay} <span className="text-xs font-normal text-slate-300">/ 30</span>
            </span>
            <span className="text-[10px] text-[#ffb800] font-semibold tabular-nums">
              {Math.round(clampedPct)}%
            </span>
          </div>

          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-900/95 border border-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#00f0ff] via-cyan-300 to-[#ff2a85] shadow-[0_0_10px_rgba(0,240,255,0.6)] transition-[width] duration-150 ease-linear"
              style={{ width: `${clampedPct}%` }}
            />
          </div>
        </div>
      </div>

      {/*Audio toggle pills docked cleanly in the top-right corner*/}
      <div className="fixed top-5 right-5 z-30 flex items-center gap-2 font-mono">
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
