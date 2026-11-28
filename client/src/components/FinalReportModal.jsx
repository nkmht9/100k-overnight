import { RotateCcw, ThumbsUp, ThumbsDown } from "lucide-react";

const fmtMoney = (n) => (n < 0 ? "-$" + Math.abs(n).toLocaleString() : "$" + n.toLocaleString());

export default function FinalReportModal({ report, onRestart }) {
  if (!report) return null;
  const e = report.earnings_breakdown || {};
  const m = report.final_metrics || {};

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 overflow-y-auto">
      <div className="w-full max-w-3xl rounded-2xl border border-[#00f0ff]/45 bg-[#050A12]/95 p-6 shadow-[0_0_40px_rgba(0,240,255,0.18)] space-y-5 my-auto">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#00f0ff]/20 pb-4">
          <div>
            <div className="font-mono text-xs tracking-widest text-[#00f0ff] font-semibold">
              {m.collapseReason ? "EARLY COLLAPSE // DAY " + m.day : "DAY 30 POST-MORTEM // STEAM PAYOUT UNLOCKED"}
            </div>
            <h1 className="mt-1 text-2xl font-extrabold text-white">{report.ending_title}</h1>
            <div className="mt-1 font-mono text-xs text-[#ffb800] font-semibold">
              {report.archetype} • {report.hype_verdict}
            </div>
          </div>
          <button
            onClick={onRestart}
            className="flex items-center gap-2 rounded-xl bg-[#00f0ff] hover:bg-cyan-300 shadow-[0_0_16px_rgba(0,240,255,0.35)] px-4 py-2 font-mono text-xs font-bold text-slate-950 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> PLAY AGAIN
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-2">
            <div className="font-mono text-xs text-cyan-400">PLAYER BASE REPORT</div>
            <div className="font-mono text-lg font-bold text-white">
              {m.playerBase?.toLocaleString()} Active <span className="text-xs text-slate-400">(Peak {m.peakPlayerBase?.toLocaleString()})</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">{report.player_base_report}</p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-2">
            <div className="font-mono text-xs text-amber-400">DEV FINAL EARNINGS</div>
            <div className={"font-mono text-2xl font-bold " + ((e.net_dev_takehome ?? 0) >= 0 ? "text-emerald-400" : "text-rose-400")}>
              {fmtMoney(e.net_dev_takehome ?? 0)}
            </div>
            <div className="grid grid-cols-2 gap-1 font-mono text-[11px] text-slate-400">
              <span>Steam Payout: {fmtMoney(e.gross_steam_payout ?? 0)}</span>
              <span>Ops Debt: -{fmtMoney(e.server_and_ops_debt ?? 0)}</span>
              <span>Investor Cut ({e.investor_equity_percent ?? 0}%): -{fmtMoney(e.investor_cut ?? 0)}</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">{report.financial_verdict}</p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3">
          <div className="font-mono text-xs text-emerald-400">COMMUNITY VERDICT & STEAM REVIEWS</div>
          <p className="text-xs text-slate-300">{report.player_response_summary}</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {(report.top_steam_reviews || []).map((r, idx) => (
              <div key={idx} className="rounded-lg border border-slate-800 bg-black/40 p-3 text-xs space-y-1.5">
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <span className="text-white font-semibold truncate">{r.user}</span>
                  {r.recommended ? (
                    <ThumbsUp className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <ThumbsDown className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  )}
                </div>
                <div className="font-mono text-[10px] text-slate-500">{r.hours_played} hrs on record</div>
                <p className="text-slate-300 leading-snug">"{r.quote}"</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
