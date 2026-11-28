export default function DayClock({ displayDay, isPaused, isBusy }) {
  const pct = Math.min(100, Math.round((displayDay / 30) * 100));
  const padded = String(displayDay).padStart(2, "0");

  return (
    <div className="fixed top-5 right-5 z-20 w-56 rounded-xl border border-cyan-400/25 bg-[#0B1520]/85 backdrop-blur-md p-3.5 font-mono shadow-xl">
      <div className="flex items-center justify-between text-[11px] tracking-widest">
        <span className="flex items-center gap-1.5 text-cyan-300">
          <span
            className={
              "h-2 w-2 rounded-full " +
              (isBusy
                ? "bg-amber-400 animate-ping"
                : isPaused
                  ? "bg-rose-500 animate-pulse"
                  : "bg-emerald-400 animate-pulse")
            }
          />
          {isBusy ? "EVALUATING" : isPaused ? "CRISIS PAUSE" : "TIME-LAPSE"}
        </span>
        <span className="text-slate-400">PAYOUT D30</span>
      </div>

      <div className="mt-1.5 flex items-baseline justify-between">
        <span className="text-2xl font-bold text-white">DAY {padded}</span>
        <span className="text-xs text-slate-400">/ 30</span>
      </div>

      <div className="mt-2 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-500"
          style={{ width: pct + "%" }}
        />
      </div>
    </div>
  );
}
