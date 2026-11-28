import { useState } from "react";
import { AlertTriangle, Send, Loader2 } from "lucide-react";

const TAG_COLORS = {
  SERVER: "bg-cyan-500/20 text-cyan-300 border-cyan-500/30",
  PR: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
  FINANCE: "bg-amber-500/20 text-amber-300 border-amber-500/30",
  INVESTOR: "bg-purple-500/20 text-purple-300 border-purple-500/30",
};

export default function CrisisOverlay({ crisis, lastEval, isBusy, onChoose }) {
  const [customText, setCustomText] = useState("");

  if (!crisis) return null;

  const handleCustomSubmit = (e) => {
    e.preventDefault();
    if (!customText.trim() || isBusy) return;
    onChoose({ customReply: customText.trim() });
    setCustomText("");
  };

  return (
    <div className="fixed bottom-5 left-80 right-5 z-20 flex justify-center pointer-events-none">
      <div className="pointer-events-auto w-full max-w-2xl rounded-2xl border border-amber-400/35 bg-[#0B1520]/92 backdrop-blur-md p-5 shadow-2xl">
        {lastEval && (
          <div className="mb-3 flex items-center justify-between rounded-lg bg-slate-900/90 border border-cyan-500/25 px-3 py-1.5 text-xs font-mono">
            <span className="text-cyan-300 truncate">LAST MOVE: {lastEval.outcome_headline}</span>
            <span className="ml-2 shrink-0 font-bold text-amber-300">GRADE {lastEval.grade}</span>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 font-mono text-xs">
          <span className="flex items-center gap-1.5 font-bold text-rose-400 tracking-wider uppercase">
            <AlertTriangle className="w-4 h-4" />
            {crisis.region} // {crisis.severity}
          </span>
          <span className="text-slate-400">DAY {String(crisis.day).padStart(2, "0")} ALERT</span>
        </div>

        <h2 className="mt-1.5 text-lg font-bold text-white">{crisis.title}</h2>
        <p className="mt-1 text-sm text-slate-300 leading-relaxed">{crisis.description}</p>

        <div className="mt-4 grid gap-2">
          {(crisis.choices || []).map((c) => (
            <button
              key={c.id}
              disabled={isBusy}
              onClick={() => onChoose({ choiceId: c.id, choiceLabel: c.label })}
              className="group flex items-center justify-between gap-3 rounded-xl border border-slate-700/80 bg-slate-900/80 hover:border-cyan-400/70 hover:bg-slate-800/90 disabled:opacity-50 px-3.5 py-2.5 text-left transition cursor-pointer"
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
            type="text"
            maxLength={140}
            disabled={isBusy}
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            placeholder="Or type your own live dev response..."
            className="flex-1 rounded-xl border border-slate-700/80 bg-black/40 px-3.5 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={isBusy || !customText.trim()}
            className="flex items-center gap-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 px-3.5 py-2 font-mono text-xs font-bold text-slate-950 transition cursor-pointer"
          >
            {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            SEND
          </button>
        </form>
      </div>
    </div>
  );
}
