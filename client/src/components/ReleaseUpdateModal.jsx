import { Rocket, Sparkles, Radio, FastForward, AlertCircle } from "lucide-react";

export default function ReleaseUpdateModal({
  offer,
  remainingRunSec = 0,
  isBusy = false,
  onSelect,
}) {
  if (!offer) return null;

  const { major, minor, updateNumber } = offer;
  const canMajor = remainingRunSec > major.skipSec;
  const canMinor = remainingRunSec > minor.skipSec;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 font-mono">
      <div className="w-full max-w-2xl rounded-2xl border border-[#00f0ff]/55 cyber-glass p-6 shadow-[0_0_45px_rgba(0,240,255,0.2)] animate-feed-slide">
        <div className="flex items-center justify-between gap-2 text-[11px] tracking-[0.22em] border-b border-[#00f0ff]/20 pb-3">
          <span className="flex items-center gap-2 font-extrabold text-[#00f0ff]">
            <Rocket className="w-4 h-4" />
            RELEASE UPDATE WINDOW #{updateNumber}
          </span>
          <span className="text-[#ffb800] font-bold tabular-nums">
            {remainingRunSec}s LEFT ({Math.floor(remainingRunSec / 10)} DAYS)
          </span>
        </div>

        <h2 className="mt-3 font-sans text-xl font-extrabold text-white tracking-tight">
          Servers Stabilized — Ship a Live Update?
        </h2>
        <p className="mt-1 font-sans text-xs text-slate-300 leading-relaxed">
          Your build pipeline is green. Shipping an update surges concurrent players and fast-forwards
          calm days toward the Day 30 Steam payout, at immediate ops cost.
        </p>

        <div className="mt-4 grid gap-2.5">
          {/* Option 1: Major Content Update (70-120s) */}
          <button
            type="button"
            disabled={!canMajor || isBusy}
            onClick={() => onSelect({ type: "major", ...major })}
            className={
              "group flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border p-3.5 text-left transition " +
              (canMajor
                ? "border-[#ff2a85]/55 bg-[#130714]/85 hover:border-[#ff2a85] hover:shadow-[0_0_20px_rgba(255,42,133,0.25)] cursor-pointer"
                : "border-slate-800 bg-slate-950/60 opacity-45 cursor-not-allowed")
            }
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-sm font-extrabold text-white">
                  Major Content Update (New Mechanic / Map)
                </span>
                <span className="inline-flex items-center gap-1 rounded border border-[#ff2a85]/50 bg-[#ff2a85]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#ff2a85]">
                  <FastForward className="w-3 h-3" />
                  -{major.skipSec}s ({Math.round(major.skipSec / 10)}d)
                </span>
              </div>
              <div className="text-[11px] text-slate-300">
                {canMajor ? (
                  <>
                    <span className="text-emerald-300 font-bold">
                      +{major.playerGain.toLocaleString()} players
                    </span>
                    {" • "}
                    <span className="text-[#00f0ff]">+{major.moodGain}% mood</span>
                    {" • "}
                    <span className="text-[#ffb800]">
                      -${Math.abs(major.cost).toLocaleString()} ops spend
                    </span>
                  </>
                ) : (
                  <span className="inline-flex items-center gap-1 text-rose-400 font-semibold">
                    <AlertCircle className="w-3.5 h-3.5" />
                    Not enough days left
                  </span>
                )}
              </div>
            </div>
            <span className="shrink-0 rounded-lg border border-[#ff2a85]/40 bg-[#ff2a85]/15 px-2.5 py-1 text-[10px] font-bold text-[#ff2a85]">
              {canMajor ? "SHIP MAJOR" : "LOCKED"}
            </span>
          </button>

          {/* Option 2: Minor Update (30-50s) */}
          <button
            type="button"
            disabled={!canMinor || isBusy}
            onClick={() => onSelect({ type: "minor", ...minor })}
            className={
              "group flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border p-3.5 text-left transition " +
              (canMinor
                ? "border-[#00f0ff]/45 bg-slate-950/85 hover:border-[#00f0ff] hover:shadow-[0_0_20px_rgba(0,240,255,0.2)] cursor-pointer"
                : "border-slate-800 bg-slate-950/60 opacity-45 cursor-not-allowed")
            }
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-sm font-extrabold text-white flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#00f0ff]" />
                  Minor Update (Cosmetics / QoL Patch)
                </span>
                <span className="inline-flex items-center gap-1 rounded border border-[#00f0ff]/45 bg-[#00f0ff]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#00f0ff]">
                  <FastForward className="w-3 h-3" />
                  -{minor.skipSec}s ({Math.round(minor.skipSec / 10)}d)
                </span>
              </div>
              <div className="text-[11px] text-slate-300">
                {canMinor ? (
                  <>
                    <span className="text-emerald-300 font-bold">
                      +{minor.playerGain.toLocaleString()} players
                    </span>
                    {" • "}
                    <span className="text-[#00f0ff]">+{minor.moodGain}% mood</span>
                    {" • "}
                    <span className="text-[#ffb800]">
                      -${Math.abs(minor.cost).toLocaleString()} ops spend
                    </span>
                  </>
                ) : (
                  <span className="inline-flex items-center gap-1 text-rose-400 font-semibold">
                    <AlertCircle className="w-3.5 h-3.5" />
                    Not enough days left
                  </span>
                )}
              </div>
            </div>
            <span className="shrink-0 rounded-lg border border-[#00f0ff]/40 bg-[#00f0ff]/15 px-2.5 py-1 text-[10px] font-bold text-[#00f0ff]">
              {canMinor ? "SHIP MINOR" : "LOCKED"}
            </span>
          </button>

          {/* Option 3: Hold Update & Stay Live (0s) */}
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onSelect({ type: "hold", skipSec: 0 })}
            className="flex items-center justify-between gap-2 rounded-xl border border-slate-700/80 bg-slate-900/75 hover:border-[#ffb800]/70 hover:bg-slate-900 px-3.5 py-3 text-left transition cursor-pointer"
          >
            <div>
              <div className="text-sm font-bold text-slate-100 flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5 text-[#ffb800]" />
                Hold Update &amp; Stay Live
              </div>
              <div className="text-[11px] text-slate-400">
                Skip 0s • Keep $0 extra spend • Continue live crisis stream
              </div>
            </div>
            <span className="shrink-0 rounded-lg border border-slate-600/80 px-2.5 py-1 text-[10px] font-bold text-slate-300">
              SKIP 0s
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
