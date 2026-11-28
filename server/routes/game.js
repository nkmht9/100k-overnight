import express from "express";
import { callGeminiJSON, SCHEMAS } from "../config/gemini.js";
import {
  applyTurnOutcome,
  computeFinalEarnings,
  createInitialState,
  getNextCrisisDay,
  normalizeCrisis,
  normalizeSocialReactions,
  toGlobePing,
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
- initial_feed: 4 to 6 punchy fan posts spread across "Steem", "Discorn", and "Y" (with handle, text, and sentiment) reacting to the overnight viral explosion
- crisis: Day 1 regional crisis with accurate lat/lng coordinates, category ("fan" | "server" | "finance" | "investor"), priority ("low" | "medium" | "high" | "critical"), decision_window_sec (10–14 sec for low/medium minor fan requests; 20–28 sec for high/critical infrastructure, finance, or investor crises), impact_scale (0.03–0.05 for small localized issues; 0.08–0.11 for major regional crashes/scandals), title (<= 6 words), description (<= 35 words), and 3 distinct choices (A, B, C) mixing SERVER, PR, FINANCE, or INVESTOR angles.`;

    const { data, meta } = await callGeminiJSON(prompt, SCHEMAS.START);
    const crisis = normalizeCrisis(data.crisis, 1);
    const initialFeed = normalizeSocialReactions(data.initial_feed);

    const initialState = {
      ...state,
      activePings: [toGlobePing(crisis)],
    };

    res.json({
      state: initialState,
      openingHeadline: data.opening_headline,
      initialFeed,
      crisis,
      meta,
    });
  } catch (err) {
    console.error("[/api/game/start] Error:", err);
    res.status(500).json({ error: err.message || "Failed to start game" });
  }
});

router.post("/turn", async (req, res) => {
  try {
    const { state, crisis, choiceId, choiceLabel, customReply, missed } = req.body || {};
    if (!state || !crisis) {
      return res.status(400).json({ error: "Missing state or crisis payload" });
    }

    const isMissed = missed === true || String(choiceId || "").toUpperCase() === "TIMEOUT";
    const resolutionOutcome = isMissed ? "missed" : "resolved";
    const crisisCategory = crisis.category || "server";
    const crisisPriority = crisis.priority || crisis.severity || "medium";

    const playerAction = isMissed
      ? `TIMEOUT / DEVELOPER RADIO SILENCE — Developer failed to respond before the ${crisis.decision_window_sec ?? "decision"}s timer expired.`
      : customReply?.trim()
        ? `Custom dev response: "${customReply.trim().slice(0, 140)}"`
        : `Choice ${choiceId}: "${choiceLabel || ""}"`;

    const actionLogSummary = isMissed
      ? `TIMEOUT (${crisisPriority.toUpperCase()} radio silence)`
      : playerAction.slice(0, 60);

    const nextDay = getNextCrisisDay(state.beatIndex);
    const hasNextCrisis = nextDay !== null;

    const evalInstruction = isMissed
      ? `1. Evaluate developer radio silence / failing to respond before the timer expired on this "${crisisPriority}" priority "${crisisCategory}" crisis. Assign grade "D" or "F", apply steeper negative deltas to player_base, player_mood, and/or bank_balance scaled to the "${crisisPriority}" priority (and negative investor_interest for high/critical misses; equity_sold_delta MUST be 0), generate 4 to 6 angry/frustrated social_reactions spread across "Steem", "Discorn", and "Y" calling out the ignored issue and dev silence, and set a concise snake_case new_memory_flag recording the ignored crisis.`
      : `1. Evaluate the player's move realistically. Output deltas (equity_sold_delta should be 0 unless the player accepted an investor/funding deal), 4 to 6 punchy social_reactions spread across "Steem", "Discorn", and "Y" directly referencing their move (with accurate sentiment), and a concise snake_case new_memory_flag (or "" if none).`;

    const nextCrisisInstruction = hasNextCrisis
      ? `2. Generate a fresh, distinct crisis for Day ${nextDay} in a different region/category ("fan" | "server" | "finance" | "investor") with accurate lat/lng coordinates, priority ("low" | "medium" | "high" | "critical"), decision_window_sec (10–14 sec for low/medium minor fan requests; 20–28 sec for high/critical server, finance, or investor crises), impact_scale (0.03–0.05 for small localized issues; 0.08–0.11 for major regional crashes/scandals), and 3 tactical choices (A, B, C).`
      : "2. Do NOT generate a next crisis—this was the final decision before Day 30.";

    const prompt = `Mode: TURN_STEP
Current State:
- Day: ${state.day} / ${TOTAL_DAYS} ${hasNextCrisis ? `(Next crisis occurs on Day ${nextDay})` : "(Final crisis before Day 30 payout!)"}
- Player Base: ${state.playerBase}
- Player Mood: ${state.playerMood} / 100
- Bank Balance: $${state.bankBalance}
- Investor Interest: ${state.investorInterest} / 100 (Equity sold so far: ${state.equitySold}%)
- Active Memory Flags: ${JSON.stringify(state.memoryFlags)}

Active Crisis (Day ${state.day} - ${crisis.region} | Category: ${crisisCategory} | Priority: ${crisisPriority}):
${crisis.title} — ${crisis.description}

Player's Move:
${playerAction}

Task:
${evalInstruction}
${nextCrisisInstruction}`;

    const schema = hasNextCrisis ? SCHEMAS.TURN_WITH_NEXT : SCHEMAS.TURN_FINAL;
    const { data, meta } = await callGeminiJSON(prompt, schema);

    const nextCrisis = hasNextCrisis && data.next_crisis ? normalizeCrisis(data.next_crisis, nextDay) : null;
    const normalizedEvaluation = {
      ...data.evaluation,
      grade:
        isMissed && !["D", "F"].includes(data.evaluation?.grade)
          ? crisisPriority === "high" || crisisPriority === "critical"
            ? "F"
            : "D"
          : data.evaluation?.grade,
      social_reactions: normalizeSocialReactions(data.evaluation?.social_reactions),
    };

    const { nextState, appliedDeltas, isRunComplete, collapseReason } = applyTurnOutcome(
      state,
      normalizedEvaluation,
      actionLogSummary,
      nextCrisis,
      { isMissed, crisisPriority }
    );

    res.json({
      state: nextState,
      evaluation: {
        ...normalizedEvaluation,
        appliedDeltas,
        resolution_outcome: resolutionOutcome,
      },
      resolution_outcome: resolutionOutcome,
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
