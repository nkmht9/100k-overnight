import { useEffect, useRef, useState } from "react";
import { MessageSquare, X } from "lucide-react";
import { playKeyClick } from "../utils/sfx.js";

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

export default function CommunityPulse({
  feedBatch,
  isOpen = false,
  onClose,
  onUnreadChange,
}) {
  const [activeTab, setActiveTab] = useState("ALL");
  const [visiblePosts, setVisiblePosts] = useState([]);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const queueRef = useRef([]);
  const dripTimerRef = useRef(null);
  const seqRef = useRef(0);
  const isOpenRef = useRef(isOpen);
  const unreadRef = useRef(0);
  const onUnreadChangeRef = useRef(onUnreadChange);

  isOpenRef.current = isOpen;
  onUnreadChangeRef.current = onUnreadChange;

  // Reset unread count immediately when drawer opens
  useEffect(() => {
    if (isOpen) {
      unreadRef.current = 0;
      onUnreadChangeRef.current?.(0);
    }
  }, [isOpen]);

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
      unreadRef.current = 0;
      onUnreadChangeRef.current?.(0);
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
          if (!isOpenRef.current) {
            unreadRef.current += 1;
            onUnreadChangeRef.current?.(unreadRef.current);
          }
        }
        if (queueRef.current.length > 0) {
          scheduleNext(2000 + Math.floor(Math.random() * 1200));
        }
      }, delayMs);
    };

    scheduleNext(350);
  }, [feedBatch]);

  const filteredPosts =
    activeTab === "ALL"
      ? visiblePosts
      : visiblePosts.filter((p) => p.platform === activeTab);

  return (
    <aside
      aria-hidden={!isOpen}
      className={
        "fixed top-14 bottom-4 right-4 z-30 w-72 flex flex-col rounded-xl border border-[#00f0ff]/35 cyber-glass p-3.5 font-mono shadow-[0_0_32px_rgba(0,240,255,0.16)] overflow-hidden transition-transform duration-300 ease-out " +
        (isOpen ? "translate-x-0 pointer-events-auto" : "translate-x-[calc(100%+2rem)] pointer-events-none")
      }
    >
      <div className="flex items-center justify-between text-[10px] tracking-widest text-slate-300 border-b border-[#00f0ff]/20 pb-2 mb-2.5">
        <span className="flex items-center gap-1.5 font-semibold">
          <MessageSquare className="w-3.5 h-3.5 text-[#00f0ff]" /> COMMUNITY PULSE
        </span>
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1 text-[9px] text-[#4ADE80] font-bold">
            <span className="h-1.5 w-1.5 rounded-full bg-[#4ADE80] animate-pulse" /> LIVE
          </span>
          <button
            type="button"
            onClick={() => {
              playKeyClick();
              onClose?.();
            }}
            title="Collapse Community Pulse"
            className="rounded border border-slate-700/80 bg-slate-900/80 p-0.5 text-slate-400 hover:border-[#00f0ff]/60 hover:text-white transition cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-1 mb-2.5">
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
    </aside>
  );
}
