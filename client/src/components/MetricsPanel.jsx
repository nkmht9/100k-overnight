import { Users, DollarSign, TrendingUp, Smile, MessageSquare } from "lucide-react";

const fmtMoney = (n) => (n < 0 ? "-$" + Math.abs(n).toLocaleString() : "$" + n.toLocaleString());

export default function MetricsPanel({ state, livePlayers, feed = [], lastGrade }) {
  const isDebt = state.bankBalance < 0;

  return (
    <aside className="fixed top-5 left-5 bottom-5 z-20 w-72 flex flex-col gap-3 rounded-xl border border-cyan-400/20 bg-[#0B1520]/85 backdrop-blur-md p-4 font-mono shadow-xl overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
        <div>
          <div className="text-[10px] tracking-widest text-cyan-400">LIVE TELEMETRY</div>
          <div className="text-sm font-bold text-white">100K OVERNIGHT</div>
        </div>
        {lastGrade && (
          <span className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/40 text-xs font-bold text-cyan-300">
            LAST: {lastGrade}
          </span>
        )}
      </div>

      <div className="space-y-3 text-xs">
        <div className="rounded-lg bg-slate-900/70 border border-slate-800 p-2.5">
          <div className="flex items-center justify-between text-slate-400">
            <span className="flex items-center gap-1.5"><Users className="w-3.5 h-3.5 text-cyan-400" /> PLAYER BASE</span>
            <span className="text-[10px] text-slate-500">PEAK {(state.peakPlayerBase / 1000).toFixed(1)}K</span>
          </div>
          <div className="mt-1 text-xl font-bold text-white">~{livePlayers.toLocaleString()}</div>
        </div>

        <div className={"rounded-lg border p-2.5 " + (isDebt ? "bg-rose-950/35 border-rose-500/40" : "bg-slate-900/70 border-slate-800")}>
          <div className="flex items-center justify-between text-slate-400">
            <span className="flex items-center gap-1.5"><DollarSign className="w-3.5 h-3.5 text-amber-400" /> BANK BALANCE</span>
            {isDebt && <span className="text-[10px] font-bold text-rose-400">IN DEBT</span>}
          </div>
          <div className={"mt-1 text-xl font-bold " + (isDebt ? "text-rose-400" : "text-emerald-300")}>
            {fmtMoney(state.bankBalance)}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Steam payout locked until Day 30</div>
        </div>

        <div className="space-y-2 rounded-lg bg-slate-900/70 border border-slate-800 p-2.5">
          <div>
            <div className="flex justify-between text-[11px] text-slate-300 mb-1">
              <span className="flex items-center gap-1"><Smile className="w-3.5 h-3.5 text-emerald-400" /> PLAYER MOOD</span>
              <span>{state.playerMood}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className={"h-full transition-all duration-500 " + (state.playerMood < 35 ? "bg-rose-500" : state.playerMood < 60 ? "bg-amber-400" : "bg-emerald-400")}
                style={{ width: state.playerMood + "%" }}
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-[11px] text-slate-300 mb-1">
              <span className="flex items-center gap-1"><TrendingUp className="w-3.5 h-3.5 text-cyan-400" /> INVESTOR HEAT</span>
              <span>{state.investorInterest}% {state.equitySold > 0 ? "(" + state.equitySold + "% SOLD)" : ""}</span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div className="h-full bg-cyan-400 transition-all duration-500" style={{ width: state.investorInterest + "%" }} />
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 flex flex-col min-h-0 border-t border-slate-800 pt-2.5">
        <div className="flex items-center gap-1.5 text-[10px] tracking-widest text-slate-400 mb-2">
          <MessageSquare className="w-3 h-3 text-cyan-400" /> LIVE FAN FEED
        </div>
        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {feed.map((post, i) => (
            <div key={i} className="rounded-lg bg-slate-900/80 border border-slate-800/90 p-2 text-[11px] leading-snug">
              <div className="flex items-center justify-between text-[10px] text-cyan-300 mb-0.5">
                <span className="font-semibold truncate">{post.handle}</span>
                <span className="text-slate-500">{post.platform}</span>
              </div>
              <p className="text-slate-200">{post.text}</p>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
