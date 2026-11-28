import { useEffect, useRef, useState } from "react";
import { Users, DollarSign, TrendingUp, Smile, MessageSquare } from "lucide-react";
import { playKeyClick } from "../utils/sfx.js";

const fmtMoney = (n) => (n < 0 ? "-$" + Math.abs(n).toLocaleString() : "$" + n.toLocaleString());

const PLATFORM_TABS = [
  { id: "ALL", label: "ALL" },
  { id: "Steem", label: "STEEM" },
  { id: "Discorn", label: "DISCORN" },
  { id: "Y", label: "Y" },
];

const PLATFORM_BADGE = {
  Steem: "bg-sky-500/15 text-sky-300 border-sky-400/35",
  Discorn: "bg-indigo-500/15 text-indigo-300 border-indigo-400/35",
  Y: "bg-zinc-100/15 text-zinc-100 border-zinc-400/40",
};

const SENTIMENT_ACCENT = {
  positive: "border-l-emerald-400",
  negative: "border-l-rose-500",
  neutral: "border-l-slate-500",
};

function formatRelativeAge(receivedAt, nowMs) {
  const sec = Math.max(0, Math.floor((nowMs - receivedAt) / 1000));
  if (sec < 3) return "just now";
  if (sec < 60) return `${sec}s ago`;
  const mins = Math.floor(sec / 60);
  return `${mins}m ago`;
}

export default function MetricsPanel({ state, livePlayers, feedBatch, lastGrade }) {
  const [activeTab, setActiveTab] = useState("ALL");
  const [visiblePosts, setVisiblePosts] = useState([]);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const queueRef = useRef([]);
  const dripTimerRef = useRef(null);
  const seqRef = useRef(0);

  // Relative timestamp ticker
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // Cleanup drip timer on unmount
  useEffect(() => {
    return () => {
      if (dripTimerRef.current) clearTimeout(dripTimerRef.current);
    };
  }, []);

  // Enqueue incoming reaction batches and drip-feed one post every 2.0–3.2s
  useEffect(() => {
    if (!feedBatch) return;

    if (feedBatch.reset) {
      if (dripTimerRef.current) {
        clearTimeout(dripTimerRef.current);
        dripTimerRef.current = null;
      }
      queueRef.current = [];
      setVisiblePosts([]);
    }

    const incoming = Array.isArray(feedBatch.posts) ? feedBatch.posts : [];
    if (incoming.length === 0) return;

    queueRef.current.push(...incoming);

    const scheduleNext = (delayMs) => {
      if (dripTimerRef.current || queueRef.current.length === 0) return;
      dripTimerRef.current = setTimeout(() => {
        dripTimerRef.current = null;
        const nextPost = queueRef.current.shift();
        if (nextPost) {
          seqRef.current += 1;
          const stamped = {
            ...nextPost,
            _id: `post-${seqRef.current}-${Date.now()}`,
            receivedAt: Date.now(),
          };
          setVisiblePosts((prev) => [stamped, ...prev].slice(0, 24));
        }
        if (queueRef.current.length > 0) {
          scheduleNext(2000 + Math.floor(Math.random() * 1200));
        }
      }, delayMs);
    };

    // Drip the first post quickly so feedback feels immediate, then 2.0–3.2s cadence
    scheduleNext(350);
  }, [feedBatch]);

  const isDebt = state.bankBalance < 0;
  const filteredPosts =
    activeTab === "ALL"
      ? visiblePosts
      : visiblePosts.filter((p) => p.platform === activeTab);

  return (
    <aside className="fixed top-5 left-5 bottom-5 z-20 w-72 flex flex-col gap-3 rounded-xl border border-[#00f0ff]/30 cyber-glass p-4 font-mono shadow-[0_0_28px_rgba(0,240,255,0.09)] overflow-hidden">
      <div className="flex items-center justify-between border-b border-[#00f0ff]/20 pb-2.5">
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

      <div className="space-y-3 text-xs">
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
      </div>

      <div className="flex-1 flex flex-col min-h-0 border-t border-[#00f0ff]/20 pt-2.5">
        <div className="flex items-center justify-between text-[10px] tracking-widest text-slate-300 mb-2">
          <span className="flex items-center gap-1.5 font-semibold">
            <MessageSquare className="w-3 h-3 text-[#00f0ff]" /> COMMUNITY PULSE
          </span>
          <span className="flex items-center gap-1 text-[9px] text-[#00f0ff] font-bold">
            <span className="h-1.5 w-1.5 rounded-full bg-[#00f0ff] animate-pulse" /> LIVE
          </span>
        </div>

        <div className="grid grid-cols-4 gap-1 mb-2">
          {PLATFORM_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  playKeyClick();
                  setActiveTab(tab.id);
                }}
                className={
                  "rounded border py-1 text-[9px] font-bold tracking-wider transition cursor-pointer " +
                  (isActive
                    ? "border-cyan-400/70 bg-cyan-500/20 text-cyan-200"
                    : "border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200 hover:border-slate-700")
                }
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {filteredPosts.length === 0 ? (
            <div className="rounded-lg border border-slate-800/70 bg-slate-900/40 p-2.5 text-[10px] text-slate-500 text-center">
              Listening for {activeTab === "ALL" ? "community" : activeTab} chatter...
            </div>
          ) : (
            filteredPosts.map((post) => {
              const badgeStyle = PLATFORM_BADGE[post.platform] || PLATFORM_BADGE.Steem;
              const accentBorder = SENTIMENT_ACCENT[post.sentiment] || SENTIMENT_ACCENT.neutral;
              return (
                <div
                  key={post._id}
                  className={
                    "animate-feed-slide rounded-lg bg-slate-900/80 border border-slate-800/90 border-l-2 p-2 text-[11px] leading-snug " +
                    accentBorder
                  }
                >
                  <div className="flex items-center justify-between gap-1.5 text-[10px] mb-1">
                    <span className="font-semibold text-cyan-300 truncate">{post.handle}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[9px] text-slate-500 tabular-nums">
                        {formatRelativeAge(post.receivedAt, nowMs)}
                      </span>
                      <span
                        className={
                          "rounded border px-1 py-0.2 text-[9px] font-bold tracking-wider uppercase " +
                          badgeStyle
                        }
                      >
                        {post.platform}
                      </span>
                    </div>
                  </div>
                  <p className="text-slate-200">{post.text}</p>
                </div>
              );
            })
          )}
        </div>
      </div>
    </aside>
  );
}
