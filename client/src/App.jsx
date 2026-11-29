import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Play, Sparkles, FastForward } from "lucide-react";
import { startGame, submitTurn, fetchFinalReport } from "./api/gameClient.js";
import { useGameTimers } from "./hooks/useGameTimers.js";
import {
  attachGlobalThockListener,
  playCountdownTick,
  playCrisisPing,
  playFastForward,
  playKeyClick,
  playMiss,
  playQteAlert,
  playResolve,
  setBgmEnabled as applyBgmEnabled,
  setSfxEnabled as applySfxEnabled,
  startMusic,
  stopMusic,
  unlockAudio,
} from "./utils/sfx.js";
import OpsGlobe from "./components/OpsGlobe.jsx";
import MetricsPanel from "./components/MetricsPanel.jsx";
import CommunityPulse from "./components/CommunityPulse.jsx";
import DayClock from "./components/DayClock.jsx";
import CrisisOverlay from "./components/CrisisOverlay.jsx";
import FlashQteModal, { QTE_POOL } from "./components/FlashQteModal.jsx";
import ReleaseUpdateModal from "./components/ReleaseUpdateModal.jsx";
import FinalReportModal from "./components/FinalReportModal.jsx";

const CRT_DESK_LOCAL = "/crt-desk.jpg";
const CRT_DESK_FALLBACK =
  "https://i.pinimg.com/1200x/a4/e7/e1/a4e7e15335dd18e370b934305c1801b9.jpg";

function createReleaseOffer(updateNumber) {
  const majorSkipSec = (7 + Math.floor(Math.random() * 6)) * 10; // 70..120s (7..12 days)
  const majorPlayerGain = 25000 + Math.floor(Math.random() * 41) * 1000; // 25K..65K
  const minorSkipSec = (3 + Math.floor(Math.random() * 3)) * 10; // 30..50s (3..5 days)
  const minorPlayerGain = 8000 + Math.floor(Math.random() * 13) * 1000; // 8K..20K

  return {
    updateNumber,
    major: {
      skipSec: majorSkipSec,
      playerGain: majorPlayerGain,
      moodGain: 14,
      investorGain: 8,
      cost: -12000,
    },
    minor: {
      skipSec: minorSkipSec,
      playerGain: minorPlayerGain,
      moodGain: 8,
      investorGain: 3,
      cost: -3500,
    },
  };
}

function appendMemoryFlag(existing = [], flag) {
  const clean = String(flag || "").trim();
  if (!clean || existing.includes(clean)) return existing;
  const next = [...existing, clean];
  return next.length > 6 ? next.slice(-6) : next;
}

export default function App() {
  const [phase, setPhase] = useState("title"); // title | playing | reporting | done
  const [gameState, setGameState] = useState(null);
  const [livePlayers, setLivePlayers] = useState(102400);
  const [crisis, setCrisis] = useState(null);
  const [turnCount, setTurnCount] = useState(0);
  const [globeEvents, setGlobeEvents] = useState([]);
  const [feedBatch, setFeedBatch] = useState(null);
  const [lastEval, setLastEval] = useState(null);
  const [report, setReport] = useState(null);
  const [isBusy, setIsBusy] = useState(false);
  const [timeoutFlash, setTimeoutFlash] = useState(false);
  const [isRunEnding, setIsRunEnding] = useState(false);
  const [crisisHighlighted, setCrisisHighlighted] = useState(false);
  const [qteActive, setQteActive] = useState(null);
  const [deltaToast, setDeltaToast] = useState(null);
  const [releaseUpdateOffer, setReleaseUpdateOffer] = useState(null);
  const [isUserPaused, setIsUserPaused] = useState(false);
  const [isPulseOpen, setIsPulseOpen] = useState(false);
  const [unreadPulseCount, setUnreadPulseCount] = useState(0);
  const [bgmEnabled, setBgmEnabled] = useState(true);
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [deskImgSrc, setDeskImgSrc] = useState(CRT_DESK_LOCAL);
  const [error, setError] = useState("");

  const inFlightRef = useRef(false);
  const reportStartedRef = useRef(false);
  const timeoutDelayRef = useRef(null);
  const highlightTimerRef = useRef(null);
  const toastTimerRef = useRef(null);
  const lastCountdownTickRef = useRef(null);
  const batchSeqRef = useRef(0);
  const resolvedCountRef = useRef(0);
  const updatesOfferedRef = useRef(0);
  const qteCooldownMsRef = useRef(40000);
  const lastQteIdRef = useRef(null);
  const gameStateRef = useRef(gameState);
  const crisisRef = useRef(crisis);
  const currentDayRef = useRef(1);
  const remainingRunSecRef = useRef(300);

  gameStateRef.current = gameState;
  crisisRef.current = crisis;

  useEffect(() => {
    const detachThock = attachGlobalThockListener();
    return () => {
      detachThock();
      if (timeoutDelayRef.current) clearTimeout(timeoutDelayRef.current);
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      stopMusic();
    };
  }, []);

  const showToast = useCallback((text, tone = "cyan") => {
    setDeltaToast({ id: Date.now(), text, tone });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setDeltaToast(null);
    }, 2800);
  }, []);

  const handleToggleBgm = useCallback(() => {
    unlockAudio();
    setBgmEnabled((prev) => {
      const next = !prev;
      applyBgmEnabled(next);
      return next;
    });
  }, []);

  const handleToggleSfx = useCallback(() => {
    unlockAudio();
    setSfxEnabled((prev) => {
      const next = !prev;
      applySfxEnabled(next);
      return next;
    });
  }, []);

  const handleTogglePause = useCallback(() => {
    if (phase !== "playing" || isRunEnding || isBusy) return;
    playKeyClick();
    setIsUserPaused((prev) => !prev);
  }, [phase, isRunEnding, isBusy]);

  const handleTogglePulse = useCallback(() => {
    playKeyClick();
    setIsPulseOpen((prev) => {
      const next = !prev;
      if (next) setUnreadPulseCount(0);
      return next;
    });
  }, []);

  const handleCrisisPinClick = useCallback(() => {
    setCrisisHighlighted(true);
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = setTimeout(() => {
      setCrisisHighlighted(false);
    }, 900);
  }, []);

  const triggerFinalReport = useCallback(async (finalState, collapseReason = null) => {
    if (reportStartedRef.current || !finalState) return;
    reportStartedRef.current = true;
    setIsRunEnding(true);
    setIsUserPaused(false);
    setCrisis(null);
    setQteActive(null);
    setReleaseUpdateOffer(null);
    setTimeoutFlash(false);
    setPhase("reporting");
    setIsBusy(true);
    setError("");
    try {
      const rep = await fetchFinalReport({
        state: { ...finalState, day: collapseReason ? currentDayRef.current : 30 },
        collapseReason,
      });
      setReport(rep.report);
      setPhase("done");
    } catch (err) {
      reportStartedRef.current = false;
      setError(err.message);
    } finally {
      setIsBusy(false);
    }
  }, []);

  const handleChoice = useCallback(
    async (selection) => {
      if (inFlightRef.current || reportStartedRef.current) return;
      const activeState = gameStateRef.current;
      const prevCrisis = crisisRef.current;
      if (!activeState || !prevCrisis) return;

      const wasTimeout = Boolean(selection.missed) || selection.choiceId === "TIMEOUT";
      const liveDay = currentDayRef.current;

      inFlightRef.current = true;
      setIsBusy(true);
      setError("");

      try {
        const res = await submitTurn({
          state: { ...activeState, day: liveDay },
          crisis: prevCrisis,
          ...selection,
        });

        const outcome = res.resolution_outcome || (wasTimeout ? "missed" : "resolved");
        if (outcome === "missed") {
          playMiss();
        } else {
          playResolve();
          resolvedCountRef.current += 1;
        }

        setTimeoutFlash(false);
        setGlobeEvents((prev) => [
          ...prev,
          {
            id: `evt-${Date.now()}-${prev.length + 1}`,
            lat: prevCrisis.lat,
            lng: prevCrisis.lng,
            outcome,
            impactScale: prevCrisis.impact_scale || 0.05,
            category: prevCrisis.category || "server",
          },
        ]);

        const syncedNextState = { ...res.state, day: liveDay };
        setGameState(syncedNextState);
        setLastEval(res.evaluation);
        if (res.evaluation?.social_reactions?.length) {
          batchSeqRef.current += 1;
          setFeedBatch({
            id: batchSeqRef.current,
            posts: res.evaluation.social_reactions,
            reset: false,
          });
        }

        if (res.collapseReason) {
          inFlightRef.current = false;
          setIsBusy(false);
          await triggerFinalReport(syncedNextState, res.collapseReason);
          return;
        }

        const remSec = remainingRunSecRef.current;
        const shouldOfferFirst =
          updatesOfferedRef.current === 0 &&
          (resolvedCountRef.current >= 3 || liveDay >= 15) &&
          remSec > 35;
        const shouldOfferSecond =
          updatesOfferedRef.current === 1 &&
          (resolvedCountRef.current >= 6 || liveDay >= 22 || res.isRunComplete) &&
          remSec > 35;

        if ((shouldOfferFirst || shouldOfferSecond) && !reportStartedRef.current) {
          updatesOfferedRef.current += 1;
          setQteActive(null);
          setCrisis(null);
          setReleaseUpdateOffer({
            ...createReleaseOffer(updatesOfferedRef.current),
            pendingNextCrisis: res.nextCrisis,
            pendingRunComplete: res.isRunComplete,
          });
          return;
        }

        if (res.isRunComplete || reportStartedRef.current) {
          inFlightRef.current = false;
          setIsBusy(false);
          await triggerFinalReport(syncedNextState, null);
          return;
        }

        setCrisis(res.nextCrisis);
        setTurnCount((n) => n + 1);
        lastCountdownTickRef.current = null;
        if (res.nextCrisis) {
          setTimeout(() => playCrisisPing(), 240);
        }
      } catch (err) {
        setTimeoutFlash(false);
        setError(err.message);
      } finally {
        inFlightRef.current = false;
        setIsBusy(false);
      }
    },
    [triggerFinalReport],
  );

  const handleCrisisTimeout = useCallback(() => {
    if (inFlightRef.current || reportStartedRef.current || !crisisRef.current) return;
    playMiss();
    setTimeoutFlash(true);
    timeoutDelayRef.current = setTimeout(() => {
      handleChoice({ choiceId: "TIMEOUT", missed: true });
    }, 650);
  }, [handleChoice]);

  const handleRunComplete = useCallback(() => {
    if (reportStartedRef.current) return;
    setIsRunEnding(true);
    if (timeoutDelayRef.current) {
      clearTimeout(timeoutDelayRef.current);
      timeoutDelayRef.current = null;
    }
    const latestState = gameStateRef.current;
    if (latestState) {
      triggerFinalReport({ ...latestState, day: 30 }, null);
    }
  }, [triggerFinalReport]);

  const crisisKey = crisis ? `${turnCount}-${crisis.title}` : null;

  const {
    currentDay,
    progressPct,
    remainingRunSec,
    crisisRemainingSec,
    crisisPct,
    isFastForwarding,
    resetRunClock,
    fastForwardSeconds,
  } = useGameTimers({
    isRunning: phase === "playing" && !isRunEnding && !releaseUpdateOffer,
    isPaused: isBusy || timeoutFlash || isUserPaused,
    crisisKey,
    decisionSec: crisis?.decision_window_sec,
    onCrisisTimeout: handleCrisisTimeout,
    onRunComplete: handleRunComplete,
  });

  currentDayRef.current = currentDay;
  remainingRunSecRef.current = remainingRunSec;

  // Keyboard shortcut [P] for Pause / Resume (ignored inside inputs/textareas)
  useEffect(() => {
    if (phase !== "playing" || isRunEnding || releaseUpdateOffer) return;
    const onKeyDown = (e) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = e.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || e.target?.isContentEditable) return;
      if (e.key.toLowerCase() === "p" && !inFlightRef.current) {
        e.preventDefault();
        playKeyClick();
        setIsUserPaused((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, isRunEnding, releaseUpdateOffer]);

  const handleAcceptQte = useCallback(
    (qte) => {
      setQteActive(null);
      if (!qte || !gameStateRef.current || reportStartedRef.current) return;
      playResolve();
      showToast(`${qte.tag}: ${qte.summary}`, "amber");

      const d = qte.deltas || {};
      setGameState((prev) => {
        if (!prev) return prev;
        const playerBase = Math.max(0, Math.round(prev.playerBase + (d.playerBase || 0)));
        const peakPlayerBase = Math.max(prev.peakPlayerBase || 0, playerBase);
        const playerMood = Math.max(0, Math.min(100, Math.round(prev.playerMood + (d.playerMood || 0))));
        const bankBalance = Math.round(prev.bankBalance + (d.bankBalance || 0));
        const investorInterest = Math.max(
          0,
          Math.min(100, Math.round(prev.investorInterest + (d.investorInterest || 0))),
        );
        const equitySold = Math.max(
          0,
          Math.min(49, Math.round(prev.equitySold + (d.equitySold || 0))),
        );
        const memoryFlags = appendMemoryFlag(prev.memoryFlags, qte.memoryFlag);
        const decisionLog = [
          ...(prev.decisionLog || []),
          `D${currentDayRef.current}: FLASH QTE (${qte.tag}) -> ${qte.summary}`,
        ].slice(-9);

        return {
          ...prev,
          playerBase,
          peakPlayerBase,
          playerMood,
          bankBalance,
          investorInterest,
          equitySold,
          memoryFlags,
          decisionLog,
        };
      });
    },
    [showToast],
  );

  const handleDismissQte = useCallback((isExpired) => {
    setQteActive(null);
    if (!isExpired) {
      playKeyClick({ soft: true });
    }
  }, []);

  const handleReleaseUpdateSelect = useCallback(
    async (choice) => {
      const offer = releaseUpdateOffer;
      setReleaseUpdateOffer(null);
      if (!offer || reportStartedRef.current) return;

      const liveDay = currentDayRef.current;

      if (choice.type === "major" || choice.type === "minor") {
        playFastForward();
        playResolve();
        const isMajor = choice.type === "major";
        const skipDays = Math.max(1, Math.round(choice.skipSec / 10));
        const label = isMajor ? "Major Content Update" : "Minor QoL Patch";
        const flag = isMajor
          ? `shipped_major_content_update_d${liveDay}`
          : `shipped_minor_qol_patch_d${liveDay}`;

        showToast(
          `${label.toUpperCase()}: +${choice.playerGain.toLocaleString()} PLAYERS • -${choice.skipSec}s`,
          isMajor ? "magenta" : "cyan",
        );

        setGameState((prev) => {
          if (!prev) return prev;
          const playerBase = Math.max(0, Math.round(prev.playerBase + choice.playerGain));
          const peakPlayerBase = Math.max(prev.peakPlayerBase || 0, playerBase);
          const playerMood = Math.max(0, Math.min(100, Math.round(prev.playerMood + choice.moodGain)));
          const bankBalance = Math.round(prev.bankBalance + choice.cost);
          const investorInterest = Math.max(
            0,
            Math.min(100, Math.round(prev.investorInterest + (choice.investorGain || 0))),
          );
          const accruedSteamNet = Math.round(
            (prev.accruedSteamNet || 0) + playerBase * 0.08 * skipDays,
          );
          const memoryFlags = appendMemoryFlag(prev.memoryFlags, flag);
          const decisionLog = [
            ...(prev.decisionLog || []),
            `D${liveDay}: Shipped ${label} (+${choice.playerGain.toLocaleString()} players, -$${Math.abs(choice.cost).toLocaleString()}, skipped ${skipDays}d)`,
          ].slice(-9);

          return {
            ...prev,
            playerBase,
            peakPlayerBase,
            playerMood,
            bankBalance,
            investorInterest,
            accruedSteamNet,
            memoryFlags,
            decisionLog,
          };
        });

        batchSeqRef.current += 1;
        setFeedBatch({
          id: batchSeqRef.current,
          posts: [
            {
              platform: "Steem",
              handle: "patch_hound",
              text: isMajor
                ? "NEW MAP & MECHANIC DROPPED!! Queue times vanished and servers are packed!"
                : "QoL patch + free cosmetics just hit live. Dev actually listens!",
              sentiment: "positive",
            },
            {
              platform: "Discorn",
              handle: "mod_kuro",
              text: isMajor
                ? "Patch notes are insane, concurrent count is spiking hard right now."
                : "Cleanest hotfix + cosmetic drop all week. Lobby vibe restored.",
              sentiment: "positive",
            },
            {
              platform: "Y",
              handle: "@indie_radar",
              text: `${label} shipped live on Day ${liveDay} — players flooding back in.`,
              sentiment: "positive",
            },
          ],
          reset: false,
        });

        await fastForwardSeconds(choice.skipSec, 1200);
      } else {
        playKeyClick();
      }

      if (reportStartedRef.current) return;

      if (offer.pendingNextCrisis) {
        setCrisis(offer.pendingNextCrisis);
        setTurnCount((n) => n + 1);
        lastCountdownTickRef.current = null;
        setTimeout(() => playCrisisPing(), 220);
      } else if (offer.pendingRunComplete) {
        // All 9 crises resolved; if substantial clock remains and update #2 wasn't offered yet, allow coasting/QTEs or finish cleanly if near Day 30
        if (remainingRunSecRef.current <= 12) {
          const latest = gameStateRef.current;
          if (latest) triggerFinalReport({ ...latest, day: 30 }, null);
        } else {
          setCrisis(null);
        }
      }
    },
    [fastForwardSeconds, releaseUpdateOffer, showToast, triggerFinalReport],
  );

  // Random 35-55s Flash QTE spawner (paused during API loads, user pause, modals, or report)
  useEffect(() => {
    const canTickQte =
      phase === "playing" &&
      !isBusy &&
      !isUserPaused &&
      !isRunEnding &&
      !releaseUpdateOffer &&
      !qteActive &&
      !isFastForwarding &&
      !timeoutFlash;
    if (!canTickQte) return;

    const id = setInterval(() => {
      if (remainingRunSecRef.current <= 6) return;
      qteCooldownMsRef.current -= 250;
      if (qteCooldownMsRef.current <= 0) {
        const candidates = QTE_POOL.filter((item) => item.id !== lastQteIdRef.current);
        const picked = candidates[Math.floor(Math.random() * candidates.length)] || QTE_POOL[0];
        lastQteIdRef.current = picked.id;
        qteCooldownMsRef.current = 35000 + Math.floor(Math.random() * 20001);
        setQteActive(picked);
        playQteAlert();
      }
    }, 250);

    return () => clearInterval(id);
  }, [phase, isBusy, isUserPaused, isRunEnding, releaseUpdateOffer, qteActive, isFastForwarding, timeoutFlash]);

  // Crisp countdown tick during final 5 seconds of active crisis timer
  useEffect(() => {
    if (phase !== "playing" || isBusy || isUserPaused || timeoutFlash || isRunEnding || !crisis) return;
    if (crisisRemainingSec > 0 && crisisRemainingSec <= 5) {
      const tickId = `${crisisKey}:${crisisRemainingSec}`;
      if (lastCountdownTickRef.current !== tickId) {
        lastCountdownTickRef.current = tickId;
        playCountdownTick();
      }
    }
  }, [phase, isBusy, timeoutFlash, isRunEnding, crisis, crisisKey, crisisRemainingSec]);

  // Subtle live player jitter while playing
  useEffect(() => {
    if (!gameState || phase === "title" || phase === "done") return;
    setLivePlayers(gameState.playerBase);
    const id = setInterval(() => {
      setLivePlayers(() => {
        const jitter = Math.round(gameState.playerBase * (Math.random() * 0.016 - 0.008));
        return Math.max(0, gameState.playerBase + jitter);
      });
    }, 1200);
    return () => clearInterval(id);
  }, [gameState, phase]);

  const handleLaunch = async () => {
    unlockAudio();
    if (bgmEnabled) startMusic();

    if (timeoutDelayRef.current) {
      clearTimeout(timeoutDelayRef.current);
      timeoutDelayRef.current = null;
    }
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    inFlightRef.current = false;
    reportStartedRef.current = false;
    lastCountdownTickRef.current = null;
    resolvedCountRef.current = 0;
    updatesOfferedRef.current = 0;
    qteCooldownMsRef.current = 35000 + Math.floor(Math.random() * 20001);
    lastQteIdRef.current = null;
    setIsBusy(true);
    setError("");
    setReport(null);
    setLastEval(null);
    setTimeoutFlash(false);
    setIsRunEnding(false);
    setCrisisHighlighted(false);
    setQteActive(null);
    setDeltaToast(null);
    setReleaseUpdateOffer(null);
    setIsUserPaused(false);
    setIsPulseOpen(false);
    setUnreadPulseCount(0);
    setGlobeEvents([]);
    setTurnCount(0);
    try {
      const res = await startGame();
      resetRunClock();
      setGameState(res.state);
      setLivePlayers(res.state.playerBase);
      batchSeqRef.current += 1;
      setFeedBatch({
        id: batchSeqRef.current,
        posts: res.initialFeed || [],
        reset: true,
      });
      setCrisis(res.crisis);
      setTurnCount(1);
      setPhase("playing");
      playCrisisPing();
    } catch (err) {
      setError(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  const showHud = Boolean(gameState && phase !== "title");

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#060908] text-slate-100">
      {/* Ambient wide poster-wall extension behind the 1:1 desk stage */}
      <div aria-hidden="true" className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
        <img
          src={deskImgSrc}
          alt=""
          onError={() => {
            if (deskImgSrc !== CRT_DESK_FALLBACK) setDeskImgSrc(CRT_DESK_FALLBACK);
          }}
          className="w-full h-full object-cover opacity-30 blur-2xl scale-110 select-none"
        />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(6,9,8,0.2)_15%,rgba(6,9,8,0.88)_80%,#060908_100%)]" />
      </div>

      {/* Aspect-locked 2000s Dev-Desk CRT POV stage (keeps monitor glass aligned across 16:9 screens) */}
      <div className="fixed inset-0 z-10 flex items-center justify-center pointer-events-none">
        <div className="relative w-[min(110vh,100vw)] h-[min(110vh,100vw)] shrink-0">
          <img
            src={deskImgSrc}
            alt="Retro 2000s indie developer desk with CRT monitor"
            onError={() => {
              if (deskImgSrc !== CRT_DESK_FALLBACK) setDeskImgSrc(CRT_DESK_FALLBACK);
            }}
            className="w-full h-full object-fill select-none pointer-events-none [mask-image:linear-gradient(to_right,transparent,black_7%,black_93%,transparent)]"
          />

          {/* Dedicated CRT Monitor Screen Viewport aligned over the monitor glass */}
          <div
            style={{ left: "25.05%", top: "28.95%", width: "48.25%", height: "33.15%" }}
            className="pointer-events-auto absolute z-10 rounded-[14px] bg-[#040a0c] overflow-hidden"
          >
            <OpsGlobe
              globeEvents={globeEvents}
              activeCrisis={phase === "playing" && !isRunEnding ? crisis : null}
              onCrisisPinClick={handleCrisisPinClick}
              inCrtViewport
            />

            {/* Dynamic CRT scanlines + scrolling VHS static noise bands + curved glass vignette */}
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-30">
              <div className="absolute inset-0 crt-scanlines" />
              <div className="crt-vhs-band-1" />
              <div className="crt-vhs-band-2" />
              <div className="absolute inset-0 crt-glass-vignette" />
            </div>
          </div>
        </div>
      </div>

      {/* Ultra-subtle global room vignette / scanline texture */}
      <div aria-hidden="true" className="fixed inset-0 z-[60] pointer-events-none cyber-crt-overlay" />

      {phase === "title" && (
        <div className="fixed bottom-5 left-4 right-4 z-30 flex justify-center pointer-events-none">
          <div className="pointer-events-auto max-w-xl w-full rounded-2xl border border-[#00f0ff]/45 cyber-glass p-5 text-center space-y-3 shadow-[0_0_40px_rgba(0,240,255,0.18)]">
            <div className="font-mono text-[11px] font-semibold tracking-[0.28em] text-[#00f0ff]">
              LIVE GEMINI ADAPTIVE SIMULATION
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-white drop-shadow-[0_0_16px_rgba(0,240,255,0.25)]">
              100K OVERNIGHT
            </h1>
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              Your $0-budget indie game just exploded past 100,000 concurrent players on Steam.
              Servers are melting, cloud bills are piling up, and Steam won&apos;t pay out for 30 days.
              Survive the 5-minute time-lapse.
            </p>
            {error && <p className="text-xs font-mono text-[#ff2a85]">{error}</p>}
            <button
              onClick={handleLaunch}
              disabled={isBusy}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00f0ff] hover:bg-cyan-300 shadow-[0_0_20px_rgba(0,240,255,0.4)] disabled:opacity-50 px-6 py-2.5 font-mono text-sm font-bold text-slate-950 transition cursor-pointer"
            >
              {isBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              {isBusy ? "CONNECTING TO GEMINI..." : "LAUNCH SERVER OPS"}
            </button>
          </div>
        </div>
      )}

      {showHud && (
        <>
          <MetricsPanel
            state={gameState}
            livePlayers={livePlayers}
            lastGrade={lastEval?.grade}
          />
          <CommunityPulse
            feedBatch={feedBatch}
            isOpen={isPulseOpen}
            onClose={() => setIsPulseOpen(false)}
            onUnreadChange={setUnreadPulseCount}
          />
          <DayClock
            currentDay={currentDay}
            progressPct={progressPct}
            remainingRunSec={remainingRunSec}
            isBusy={isBusy || phase === "reporting"}
            isFastForwarding={isFastForwarding}
            isUserPaused={isUserPaused}
            canPause={phase === "playing" && !isRunEnding}
            isComplete={isRunEnding || phase === "done"}
            bgmEnabled={bgmEnabled}
            sfxEnabled={sfxEnabled}
            isPulseOpen={isPulseOpen}
            unreadPulseCount={unreadPulseCount}
            onTogglePause={handleTogglePause}
            onTogglePulse={handleTogglePulse}
            onToggleBgm={handleToggleBgm}
            onToggleSfx={handleToggleSfx}
          />
          {deltaToast && (
            <div
              key={deltaToast.id}
              className="fixed top-[92px] left-72 right-72 xl:left-80 xl:right-80 z-40 flex justify-center pointer-events-none font-mono animate-feed-slide"
            >
              <div
                className={
                  "flex items-center gap-2 rounded-lg border px-3.5 py-1.5 text-xs font-bold tracking-wider cyber-glass shadow-lg " +
                  (deltaToast.tone === "amber"
                    ? "border-[#ffb800]/70 text-[#ffb800] shadow-[0_0_20px_rgba(255,184,0,0.28)]"
                    : deltaToast.tone === "magenta"
                      ? "border-[#ff2a85]/70 text-[#ff2a85] shadow-[0_0_20px_rgba(255,42,133,0.28)]"
                      : "border-[#00f0ff]/70 text-[#00f0ff] shadow-[0_0_20px_rgba(0,240,255,0.28)]")
                }
              >
                <Sparkles className="w-3.5 h-3.5" />
                {deltaToast.text}
              </div>
            </div>
          )}
          {phase === "playing" && crisis && (
            <CrisisOverlay
              crisis={crisis}
              currentDay={currentDay}
              lastEval={lastEval}
              isBusy={isBusy}
              isTimedOut={timeoutFlash}
              isDisabled={isRunEnding || Boolean(releaseUpdateOffer) || isFastForwarding}
              isPaused={isUserPaused}
              isHighlighted={crisisHighlighted}
              crisisRemainingSec={crisisRemainingSec}
              crisisPct={crisisPct}
              onChoose={handleChoice}
            />
          )}
          {phase === "playing" && !crisis && !releaseUpdateOffer && !isRunEnding && (
            <div className="fixed bottom-4 left-72 right-72 xl:left-80 xl:right-80 z-20 flex justify-center pointer-events-none font-mono">
              <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-[#00f0ff]/45 cyber-glass px-4 py-2.5 text-xs text-slate-200 shadow-[0_0_24px_rgba(0,240,255,0.16)]">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>ALL CRITICAL CRISES HANDLED — CRUISING TO DAY 30 PAYOUT</span>
                <button
                  type="button"
                  disabled={isUserPaused}
                  onClick={async () => {
                    playFastForward();
                    await fastForwardSeconds(remainingRunSec, 1200);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#00f0ff] hover:bg-cyan-300 disabled:opacity-45 px-2.5 py-1 text-[10px] font-bold text-slate-950 transition cursor-pointer"
                >
                  <FastForward className="w-3 h-3" /> SKIP TO DAY 30
                </button>
              </div>
            </div>
          )}
          <FlashQteModal
            qte={phase === "playing" && !isRunEnding && !releaseUpdateOffer ? qteActive : null}
            isPaused={isBusy || isFastForwarding}
            isUserPaused={isUserPaused}
            onAccept={handleAcceptQte}
            onDismiss={handleDismissQte}
          />
          <ReleaseUpdateModal
            offer={phase === "playing" && !isRunEnding ? releaseUpdateOffer : null}
            remainingRunSec={remainingRunSec}
            isBusy={isBusy || isFastForwarding}
            onSelect={handleReleaseUpdateSelect}
          />
          {phase === "reporting" && (
            <div className="fixed bottom-10 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2.5 rounded-xl border border-cyan-400/40 bg-[#0B1520]/95 px-5 py-3 font-mono text-xs text-cyan-300 shadow-xl">
              <Loader2 className="w-4 h-4 animate-spin" />
              GENERATING 30-DAY STEAM POST-MORTEM...
            </div>
          )}
        </>
      )}

      {error && phase !== "title" && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 rounded-lg border border-rose-500/50 bg-rose-950/90 px-4 py-2 font-mono text-xs text-rose-200">
          {error}
        </div>
      )}

      <FinalReportModal report={report} onRestart={handleLaunch} />
    </main>
  );
}
