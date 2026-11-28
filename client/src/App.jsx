import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Play } from "lucide-react";
import { startGame, submitTurn, fetchFinalReport } from "./api/gameClient.js";
import { useGameTimers } from "./hooks/useGameTimers.js";
import {
  attachGlobalThockListener,
  playCountdownTick,
  playCrisisPing,
  playMiss,
  playResolve,
  setBgmEnabled as applyBgmEnabled,
  setSfxEnabled as applySfxEnabled,
  startMusic,
  stopMusic,
  unlockAudio,
} from "./utils/sfx.js";
import SpaceBackdrop from "./components/SpaceBackdrop.jsx";
import OpsGlobe from "./components/OpsGlobe.jsx";
import MetricsPanel from "./components/MetricsPanel.jsx";
import DayClock from "./components/DayClock.jsx";
import CrisisOverlay from "./components/CrisisOverlay.jsx";
import FinalReportModal from "./components/FinalReportModal.jsx";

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
  const [bgmEnabled, setBgmEnabled] = useState(true);
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [error, setError] = useState("");

  const inFlightRef = useRef(false);
  const reportStartedRef = useRef(false);
  const timeoutDelayRef = useRef(null);
  const highlightTimerRef = useRef(null);
  const lastCountdownTickRef = useRef(null);
  const batchSeqRef = useRef(0);
  const gameStateRef = useRef(gameState);
  const crisisRef = useRef(crisis);
  const currentDayRef = useRef(1);
  const globeRotationRef = useRef({ phi: 0.4, theta: 0.25 });

  gameStateRef.current = gameState;
  crisisRef.current = crisis;

  useEffect(() => {
    const detachThock = attachGlobalThockListener();
    return () => {
      detachThock();
      if (timeoutDelayRef.current) clearTimeout(timeoutDelayRef.current);
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
      stopMusic();
    };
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
    setCrisis(null);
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

        if (res.isRunComplete || reportStartedRef.current) {
          inFlightRef.current = false;
          setIsBusy(false);
          await triggerFinalReport(syncedNextState, res.collapseReason);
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
    resetRunClock,
  } = useGameTimers({
    isRunning: phase === "playing" && !isRunEnding,
    isPaused: isBusy || timeoutFlash,
    crisisKey,
    decisionSec: crisis?.decision_window_sec,
    onCrisisTimeout: handleCrisisTimeout,
    onRunComplete: handleRunComplete,
  });

  currentDayRef.current = currentDay;

  // Crisp countdown tick during final 5 seconds of active crisis timer
  useEffect(() => {
    if (phase !== "playing" || isBusy || timeoutFlash || isRunEnding || !crisis) return;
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
    inFlightRef.current = false;
    reportStartedRef.current = false;
    lastCountdownTickRef.current = null;
    setIsBusy(true);
    setError("");
    setReport(null);
    setLastEval(null);
    setTimeoutFlash(false);
    setIsRunEnding(false);
    setCrisisHighlighted(false);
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
    <main className="relative h-screen w-screen overflow-hidden bg-[#020409] text-slate-100">
      <SpaceBackdrop rotationRef={globeRotationRef} />

      <OpsGlobe
        globeEvents={globeEvents}
        activeCrisis={phase === "playing" && !isRunEnding ? crisis : null}
        onCrisisPinClick={handleCrisisPinClick}
        rotationRef={globeRotationRef}
        withSidebarOffset={showHud}
      />

      {/* Ultra-subtle CRT scanline + dark vignette overlay */}
      <div aria-hidden="true" className="fixed inset-0 z-50 pointer-events-none cyber-crt-overlay" />

      {phase === "title" && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#020409]/55 backdrop-blur-sm p-6">
          <div className="max-w-lg w-full rounded-2xl border border-[#00f0ff]/40 cyber-glass p-7 text-center space-y-5 shadow-[0_0_40px_rgba(0,240,255,0.16)]">
            <div className="font-mono text-xs font-semibold tracking-[0.28em] text-[#00f0ff]">
              LIVE GEMINI ADAPTIVE SIMULATION
            </div>
            <h1 className="text-4xl font-extrabold tracking-tight text-white drop-shadow-[0_0_16px_rgba(0,240,255,0.25)]">
              100K OVERNIGHT
            </h1>
            <p className="text-sm text-slate-200 leading-relaxed">
              Your $0-budget indie game just exploded past 100,000 concurrent players on Steam.
              Servers are melting, cloud bills are piling up, and Steam won&apos;t pay out for 30 days.
              Survive the 5-minute time-lapse.
            </p>
            {error && <p className="text-xs font-mono text-[#ff2a85]">{error}</p>}
            <button
              onClick={handleLaunch}
              disabled={isBusy}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00f0ff] hover:bg-cyan-300 shadow-[0_0_20px_rgba(0,240,255,0.4)] disabled:opacity-50 px-6 py-3 font-mono text-sm font-bold text-slate-950 transition cursor-pointer"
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
            feedBatch={feedBatch}
            lastGrade={lastEval?.grade}
          />
          <DayClock
            currentDay={currentDay}
            progressPct={progressPct}
            remainingRunSec={remainingRunSec}
            isBusy={isBusy || phase === "reporting"}
            isComplete={isRunEnding || phase === "done"}
            bgmEnabled={bgmEnabled}
            sfxEnabled={sfxEnabled}
            onToggleBgm={handleToggleBgm}
            onToggleSfx={handleToggleSfx}
          />
          {phase === "playing" && (
            <CrisisOverlay
              crisis={crisis}
              currentDay={currentDay}
              lastEval={lastEval}
              isBusy={isBusy}
              isTimedOut={timeoutFlash}
              isDisabled={isRunEnding}
              isHighlighted={crisisHighlighted}
              crisisRemainingSec={crisisRemainingSec}
              crisisPct={crisisPct}
              onChoose={handleChoice}
            />
          )}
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
