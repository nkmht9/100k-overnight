import { useCallback, useEffect, useRef, useState } from "react";

const TOTAL_RUN_MS = 5 * 60 * 1000; // 300,000 ms = 5 minutes = 30 days (10s/day)
const TICK_MS = 100;

export function useGameTimers({
  isRunning, // true only during active gameplay (not title/report screens)
  isPaused, // true while waiting on /api/game/start, /turn, or /report
  crisisKey, // unique key per crisis (e.g. `${turnCount}-${crisis?.title}`)
  decisionSec, // crisis.decision_window_sec from Gemini (fallback 16s)
  onCrisisTimeout,
  onRunComplete,
}) {
  const [elapsedMs, setElapsedMs] = useState(0);
  const [crisisRemainingMs, setCrisisRemainingMs] = useState(
    (decisionSec || 16) * 1000,
  );

  const lastTickRef = useRef(null);
  const timeoutFiredRef = useRef(false);
  const runEndedRef = useRef(false);

  const onTimeoutRef = useRef(onCrisisTimeout);
  const onCompleteRef = useRef(onRunComplete);
  onTimeoutRef.current = onCrisisTimeout;
  onCompleteRef.current = onRunComplete;

  const crisisDurationMs = Math.max(6, Number(decisionSec) || 16) * 1000;

  // Reset the master 5-min clock when a fresh run begins
  const resetRunClock = useCallback(() => {
    setElapsedMs(0);
    runEndedRef.current = false;
    timeoutFiredRef.current = false;
    lastTickRef.current = Date.now();
  }, []);

  // Reset only the crisis decision window when a new crisis arrives
  useEffect(() => {
    setCrisisRemainingMs(crisisDurationMs);
    timeoutFiredRef.current = false;
  }, [crisisKey, crisisDurationMs]);

  // Unified 100ms ticker for both master run clock and active crisis timer
  useEffect(() => {
    if (!isRunning || isPaused) {
      lastTickRef.current = null;
      return;
    }

    lastTickRef.current = Date.now();

    const id = setInterval(() => {
      const now = Date.now();
      const delta = Math.min(500, now - (lastTickRef.current ?? now));
      lastTickRef.current = now;

      // 1. Advance 5-minute / 30-day master clock
      setElapsedMs((prev) => {
        if (runEndedRef.current) return prev;
        const next = Math.min(TOTAL_RUN_MS, prev + delta);
        if (next >= TOTAL_RUN_MS && !runEndedRef.current) {
          runEndedRef.current = true;
          setTimeout(() => onCompleteRef.current?.(), 0);
        }
        return next;
      });

      // 2. Drain active crisis decision timer
      if (crisisKey && !runEndedRef.current) {
        setCrisisRemainingMs((prev) => {
          if (runEndedRef.current) return prev;
          const next = Math.max(0, prev - delta);
          if (next <= 0 && !timeoutFiredRef.current) {
            timeoutFiredRef.current = true;
            setTimeout(() => onTimeoutRef.current?.(), 0);
          }
          return next;
        });
      }
    }, TICK_MS);

    return () => clearInterval(id);
  }, [isRunning, isPaused, crisisKey]);

  const progressPct = Math.min(100, (elapsedMs / TOTAL_RUN_MS) * 100);
  const currentDay = Math.min(
    30,
    Math.floor((elapsedMs / TOTAL_RUN_MS) * 30) + 1,
  );
  const remainingRunSec = Math.max(
    0,
    Math.ceil((TOTAL_RUN_MS - elapsedMs) / 1000),
  );
  const crisisRemainingSec = Math.max(0, Math.ceil(crisisRemainingMs / 1000));
  const crisisPct = Math.min(
    100,
    Math.max(0, (crisisRemainingMs / crisisDurationMs) * 100),
  );

  return {
    currentDay,
    progressPct,
    remainingRunSec,
    crisisRemainingSec,
    crisisPct,
    resetRunClock,
  };
}
