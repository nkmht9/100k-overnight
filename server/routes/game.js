import express from "express";
import { callGeminiJSON, SCHEMAS } from "../config/gemini.js";
import {
  applyTurnOutcome,
  computeFinalEarnings,
  createInitialState,
  getNextCrisisDay,
  TOTAL_DAYS,
} from "../engine/stateMath.js";

const router = express.Router();

router.post("/start", async (_req, res) => {
  try {
    const state = createInitialState();
    const prompt = `Mode: START_RUN
Day: 1 / 30
Player Base: ${state.playerBase} (unexpected overnight Steam surge)
Player Mood: ${state.playerMood} / 100
Bank Balance: $${state.bankBalance} (Steam payout locked until Day 30)
Investor Interest: ${state.investorInterest} / 100

Task:
Generate a fresh, high-tension Day 1 opening crisis as servers begin buckling under 100K+ unexpected players.
Include:
- opening_headline (<= 10 words)
- initial_feed: 2 short fan posts reacting to the overnight viral explosion
- crisis: Day 1 regional crisis with realistic lat/lng, severity, title (<= 6 words), description (<= 35 words), and 3 distinct choices (A, B, C) mixing SERVER, PR, FINANCE, or INVESTOR angles.`;

    const { data, meta } = await callGeminiJSON(prompt, SCHEMAS.START);

    const initialState = {
      ...state,
      activePings: [
        {
          id: "ping-d1",
          region: data.crisis.region,
          lat: data.crisis.lat,
          lng: data.crisis.lng,
          severity: data.crisis.severity,
        },
      ],
    };

    res.json({
      state: initialState,
      openingHeadline: data.opening_headline,
      initialFeed: data.initial_feed,
      crisis: { ...data.crisis, day: 1 },
      meta,
    });
  } catch (err) {
    console.error("[/api/game/start] Error:", err);
    res.status(500).json({ error: err.message || "Failed to start game" });
  }
});

router.post("/turn", async (req, res) => {
  try {
    const { state, crisis, choiceId, choiceLabel, customReply } = req.body || {};
    if (!state || !crisis) {
      return res.status(400).json({ error: "Missing state or crisis payload" });
    }

    const playerAction = customReply?.trim()
      ? `Custom dev response: "${customReply.trim().slice(0, 140)}"`
      : `Choice ${choiceId}: "${choiceLabel}"`;

    const nextDay = getNextCrisisDay(state.beatIndex);
    const hasNextCrisis = nextDay !== null;

    const prompt = `Mode: TURN_STEP
Current State:
- Day: ${state.day} / ${TOTAL_DAYS} ${hasNextCrisis ? `(Next crisis occurs on Day ${nextDay})` : "(Final crisis before Day 30 payout!)"}
- Player Base: ${state.playerBase}
- Player Mood: ${state.playerMood} / 100
- Bank Balance: $${state.bankBalance}
- Investor Interest: ${state.investorInterest} / 100 (Equity sold so far: ${state.equitySold}%)
- Active Memory Flags: ${JSON.stringify(state.memoryFlags)}

Active Crisis (Day ${state.day} - ${crisis.region}):
${crisis.title} — ${crisis.description}

Player's Move:
${playerAction}

Task:
1. Evaluate the player's move realistically. Output deltas (equity_sold_delta should be 0 unless the player accepted an investor/funding deal), 2-3 punchy fan reactions directly referencing their move, and a concise snake_case new_memory_flag (or "" if none).
${hasNextCrisis ? `2. Generate a fresh, distinct crisis for Day ${nextDay} in a different region/angle with 3 tactical choices (A, B, C).` : "2. Do NOT generate a next crisis—this was the final decision before Day 30."}`;

    const schema = hasNextCrisis ? SCHEMAS.TURN_WITH_NEXT : SCHEMAS.TURN_FINAL;
    const { data, meta } = await callGeminiJSON(prompt, schema);

    const nextCrisis = hasNextCrisis && data.next_crisis ? { ...data.next_crisis, day: nextDay } : null;
    const { nextState, appliedDeltas, isRunComplete, collapseReason } = applyTurnOutcome(
      state,
      data.evaluation,
      playerAction.slice(0, 60),
      nextCrisis
    );

    res.json({
      state: nextState,
      evaluation: {
        ...data.evaluation,
        appliedDeltas,
      },
      nextCrisis: isRunComplete ? null : nextCrisis,
      isRunComplete,
      collapseReason,
      meta,
    });
  } catch (err) {
    console.error("[/api/game/turn] Error:", err);
    res.status(500).json({ error: err.message || "Failed to process turn" });
  }
});

router.post("/report", async (req, res) => {
  try {
    const { state, collapseReason } = req.body || {};
    if (!state) {
      return res.status(400).json({ error: "Missing state payload" });
    }

    const earnings = computeFinalEarnings(state, collapseReason);

    const prompt = `Mode: FINAL_REPORT
Outcome: ${collapseReason ? `EARLY COLLAPSE on Day ${state.day} (${collapseReason})` : "SURVIVED ALL 30 DAYS — Steam Payout Unlocked!"}
Final Metrics:
- Final Player Base: ${state.playerBase} (Peak: ${state.peakPlayerBase})
- Final Player Mood: ${state.playerMood} / 100
- Pre-Payout Bank Balance: $${state.bankBalance}
- Investor Interest: ${state.investorInterest} / 100 | Equity Sold: ${state.equitySold}%
- Gross Steam Payout: $${earnings.gross_steam_payout}
- Net Dev Take-Home: $${earnings.net_dev_takehome}
- Key Decisions: ${JSON.stringify(state.decisionLog)}
- Memory Flags: ${JSON.stringify(state.memoryFlags)}

Task:
Generate a sharp, memorable 30-Day Post-Mortem Report referencing the player's actual decisions. Include 3 Steam user reviews (mix of funny/honest quotes referencing specific choices).`;

    const { data, meta } = await callGeminiJSON(prompt, SCHEMAS.REPORT);

    res.json({
      report: {
        ...data,
        earnings_breakdown: earnings,
        final_metrics: {
          day: state.day,
          playerBase: state.playerBase,
          peakPlayerBase: state.peakPlayerBase,
          playerMood: state.playerMood,
          investorInterest: state.investorInterest,
          collapseReason: collapseReason || null,
        },
      },
      meta,
    });
  } catch (err) {
    console.error("[/api/game/report] Error:", err);
    res.status(500).json({ error: err.message || "Failed to generate report" });
  }
});

export default router;
