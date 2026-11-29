import { Users, DollarSign, TrendingUp, Smile, Cpu } from "lucide-react";

const fmtMoney = (n) => (n < 0 ? "-$" + Math.abs(n).toLocaleString() : "$" + n.toLocaleString());

export default function MetricsPanel({ state, livePlayers, lastGrade }) {
  const isDebt = state.bankBalance < 0;
  const flags = Array.isArray(state.memoryFlags) ? state.memoryFlags.slice(-3) : [];

  return (
    <aside className="fixed top-4 left-4 z-20 w-64 xl:w-72 flex flex-col gap-2.5 rounded-xl border border-[#00f0ff]/30 cyber-glass p-3.5 font-mono shadow-[0_0_28px_rgba(0,240,255,0.1)]">
      <div className="flex items-center justify-between border-b border-[#00f0ff]/20 pb-2">
        <div>
          <div className="text-[10px] tracking-[0.22em] text-[#00f0ff] font-semibold">LIVE TELEMETRY</div>
          <div className="text-sm font-extrabold text-white tracking-wide">100K OVERNIGHT</div>
        </div>
        {lastGrade && (
          <span className="px-2 py-0.5 rounded bg-[#ff2a85]/15 border border-[#ff2a85]/50 text-xs font-bold text-[#ff2a85] shadow-[0_0_10px_rgba(255,42,133,0.25)]">
            LAST: {lastGrade}
          </span>
        )}
      </div>

      <div className="space-y-2.5 text-xs">
        <div className="rounded-lg bg-slate-950/75 border border-[#00f0ff]/20 p-2.5">
          <div className="flex items-center justify-between text-slate-300">
            <span className="flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[#00f0ff]" /> PLAYER BASE
            </span>
            <span className="text-[10px] text-slate-400">
              PEAK {(state.peakPlayerBase / 1000).toFixed(1)}K
            </span>
          </div>
          <div className="mt-1 text-xl font-extrabold text-white tabular-nums">
            ~{livePlayers.toLocaleString()}
          </div>
        </div>

        <div
          className={
            "rounded-lg border p-2.5 " +
            (isDebt
              ? "bg-[#1a0612]/80 border-[#ff2a85]/55 shadow-[0_0_14px_rgba(255,42,133,0.16)]"
              : "bg-slate-950/75 border-[#ffb800]/25")
          }
        >
          <div className="flex items-center justify-between text-slate-300">
            <span className="flex items-center gap-1.5">
              <DollarSign className="w-3.5 h-3.5 text-[#ffb800]" /> BANK BALANCE
            </span>
            {isDebt && <span className="text-[10px] font-bold text-[#ff2a85]">IN DEBT</span>}
          </div>
          <div className={"mt-1 text-xl font-extrabold tabular-nums " + (isDebt ? "text-[#ff2a85]" : "text-emerald-300")}>
            {fmtMoney(state.bankBalance)}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">Steam payout locked until Day 30</div>
        </div>

        <div className="space-y-2 rounded-lg bg-slate-950/75 border border-slate-800/90 p-2.5">
          <div>
            <div className="flex justify-between text-[11px] text-slate-200 mb-1">
              <span className="flex items-center gap-1">
                <Smile className="w-3.5 h-3.5 text-emerald-400" /> PLAYER MOOD
              </span>
              <span className="font-semibold tabular-nums">{state.playerMood}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
              <div
                className={
                  "h-full transition-all duration-500 " +
                  (state.playerMood < 35
                    ? "bg-[#ff2a85]"
                    : state.playerMood < 60
                      ? "bg-[#ffb800]"
                      : "bg-emerald-400")
                }
                style={{ width: state.playerMood + "%" }}
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-[11px] text-slate-200 mb-1">
              <span className="flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5 text-[#00f0ff]" /> INVESTOR HEAT
              </span>
              <span className="font-semibold tabular-nums">
                {state.investorInterest}% {state.equitySold > 0 ? "(" + state.equitySold + "% SOLD)" : ""}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
              <div
                className="h-full bg-[#00f0ff] transition-all duration-500"
                style={{ width: state.investorInterest + "%" }}
              />
            </div>
          </div>
        </div>

        <div className="rounded-lg bg-slate-950/75 border border-slate-800/90 p-2.5">
          <div className="flex items-center gap-1.5 text-[10px] tracking-widest text-slate-400 mb-1.5">
            <Cpu className="w-3 h-3 text-[#4ADE80]" /> OPS MEMORY
          </div>
          {flags.length === 0 ? (
            <div className="text-[10px] text-slate-500">NO ACTIVE FLAGS — LAUNCH STABLE</div>
          ) : (
            <div className="flex flex-wrap gap-1">
              {flags.map((f) => (
                <span
                  key={f}
                  className="rounded border border-[#4ADE80]/30 bg-[#4ADE80]/10 px-1.5 py-0.5 text-[9px] text-[#4ADE80] truncate max-w-full"
                >
                  {f}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
