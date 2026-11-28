import { useEffect, useState } from "react";
import { Loader2, Play } from "lucide-react";
import { startGame, submitTurn, fetchFinalReport } from "./api/gameClient.js";
import OpsGlobe from "./components/OpsGlobe.jsx";
import MetricsPanel from "./components/MetricsPanel.jsx";
import DayClock from "./components/DayClock.jsx";
import CrisisOverlay from "./components/CrisisOverlay.jsx";
import FinalReportModal from "./components/FinalReportModal.jsx";

export default function App() {
  const [phase, setPhase] = useState("title"); // title | playing | timelapse | reporting | done
  const [gameState, setGameState] = useState(null);
  const [displayDay, setDisplayDay] = useState(1);
  const [livePlayers, setLivePlayers] = useState(102400);
  const [crisis, setCrisis] = useState(null);
  const [pendingCrisis, setPendingCrisis] = useState(null);
  const [feed, setFeed] = useState([]);
  const [lastEval, setLastEval] = useState(null);
  const [report, setReport] = useState(null);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState("");

  // Subtle live player jitter while playing
  useEffect(() => {
    if (!gameState || phase === "title" || phase === "done") return;
    setLivePlayers(gameState.playerBase);
    const id = setInterval(() => {
      setLivePlayers((prev) => {
        const jitter = Math.round(gameState.playerBase * (Math.random() * 0.016 - 0.008));
        return Math.max(0, gameState.playerBase + jitter);
      });
    }, 1200);
    return () => clearInterval(id);
  }, [gameState, phase]);

  // Smooth time-lapse day counter between crises
  useEffect(() => {
    if (phase !== "timelapse" || !gameState) return;
    if (displayDay >= gameState.day) {
      setCrisis(pendingCrisis);
      setPendingCrisis(null);
      setPhase("playing");
      return;
    }
    const timer = setTimeout(() => setDisplayDay((d) => d + 1), 650);
    return () => clearTimeout(timer);
  }, [phase, displayDay, gameState, pendingCrisis]);

  const handleLaunch = async () => {
    setIsBusy(true);
    setError("");
    setReport(null);
    setLastEval(null);
    try {
      const res = await startGame();
      setGameState(res.state);
      setDisplayDay(res.state.day);
      setLivePlayers(res.state.playerBase);
      setFeed(res.initialFeed || []);
      setCrisis(res.crisis);
      setPhase("playing");
    } catch (err) {
      setError(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  const handleChoice = async (selection) => {
    setIsBusy(true);
    setError("");
    try {
      const res = await submitTurn({
        state: gameState,
        crisis,
        ...selection,
      });

      setGameState(res.state);
      setLastEval(res.evaluation);
      if (res.evaluation?.social_reactions?.length) {
        setFeed((prev) => [...res.evaluation.social_reactions, ...prev].slice(0, 12));
      }

      if (res.isRunComplete) {
        setCrisis(null);
        setDisplayDay(res.state.day);
        setPhase("reporting");
        const rep = await fetchFinalReport({
          state: res.state,
          collapseReason: res.collapseReason,
        });
        setReport(rep.report);
        setPhase("done");
      } else {
        setCrisis(null);
        setPendingCrisis(res.nextCrisis);
        setPhase("timelapse");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#070D14] text-slate-100">
      <OpsGlobe pings={gameState?.activePings || []} />

      {phase === "title" && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#070D14]/75 backdrop-blur-sm p-6">
          <div className="max-w-lg w-full rounded-2xl border border-cyan-400/30 bg-[#0B1520]/95 p-7 text-center space-y-5 shadow-2xl">
            <div className="font-mono text-xs tracking-[0.25em] text-cyan-400">
              LIVE GEMINI ADAPTIVE SIMULATION
            </div>
            <h1 className="text-4xl font-extrabold tracking-tight text-white">100K OVERNIGHT</h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Your $0-budget indie game just exploded past 100,000 concurrent players on Steam.
              Servers are melting, cloud bills are piling up, and Steam won&apos;t pay out for 30 days.
              Survive the 5-minute time-lapse.
            </p>
            {error && <p className="text-xs font-mono text-rose-400">{error}</p>}
            <button
              onClick={handleLaunch}
              disabled={isBusy}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-50 px-6 py-3 font-mono text-sm font-bold text-slate-950 transition cursor-pointer"
            >
              {isBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              {isBusy ? "CONNECTING TO GEMINI..." : "LAUNCH SERVER OPS"}
            </button>
          </div>
        </div>
      )}

      {gameState && phase !== "title" && (
        <>
          <MetricsPanel
            state={gameState}
            livePlayers={livePlayers}
            feed={feed}
            lastGrade={lastEval?.grade}
          />
          <DayClock
            displayDay={displayDay}
            isPaused={phase === "playing"}
            isBusy={isBusy || phase === "reporting"}
          />
          {phase === "playing" && (
            <CrisisOverlay
              crisis={crisis}
              lastEval={lastEval}
              isBusy={isBusy}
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
