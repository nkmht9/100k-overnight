export const CRISIS_DAYS = [1, 4, 7, 11, 15, 19, 23, 26, 29];
export const TOTAL_DAYS = 30;

const clamp = (val, min, max) => Math.max(min, Math.min(max, Math.round(val)));

export function createInitialState() {
  return {
    day: 1,
    beatIndex: 0,
    playerBase: 102400,
    peakPlayerBase: 102400,
    playerMood: 68,
    bankBalance: 120,
    investorInterest: 15,
    equitySold: 0,
    accruedSteamNet: 0,
    memoryFlags: [],
    decisionLog: [],
    activePings: [],
  };
}

export function getNextCrisisDay(beatIndex) {
  return beatIndex + 1 < CRISIS_DAYS.length ? CRISIS_DAYS[beatIndex + 1] : null;
}

export function applyTurnOutcome(state, evaluation, actionSummary, nextCrisis) {
  const nextBeatIndex = state.beatIndex + 1;
  const targetDay = nextBeatIndex < CRISIS_DAYS.length ? CRISIS_DAYS[nextBeatIndex] : TOTAL_DAYS;
  const elapsedDays = Math.max(1, targetDay - state.day);

  const d = evaluation.deltas || {};
  const playerDelta = clamp(d.player_base ?? 0, -35000, 45000);
  const moodDelta = clamp(d.player_mood ?? 0, -30, 30);
  const bankDelta = clamp(d.bank_balance ?? 0, -45000, 75000);
  const investorDelta = clamp(d.investor_interest ?? 0, -25, 25);
  const equityDelta = clamp(d.equity_sold_delta ?? 0, 0, 25);

  const playerBase = Math.max(0, state.playerBase + playerDelta);
  const peakPlayerBase = Math.max(state.peakPlayerBase, playerBase);
  const playerMood = clamp(state.playerMood + moodDelta, 0, 100);
  const investorInterest = clamp(state.investorInterest + investorDelta, 0, 100);
  const equitySold = clamp(state.equitySold + equityDelta, 0, 49);

  // Deterministic server burn + hidden Steam vault accrual across elapsed days
  const dailyBurn = Math.round(playerBase * 0.012);
  const periodBurn = dailyBurn * elapsedDays;
  const bankBalance = Math.round(state.bankBalance + bankDelta - periodBurn);

  const dailySteamAccrual = Math.round(playerBase * (0.06 + (playerMood / 100) * 0.1));
  const accruedSteamNet = Math.round(state.accruedSteamNet + dailySteamAccrual * elapsedDays);

  // Keep memory flags compact (max 6) to protect token budget
  const memoryFlags = [...state.memoryFlags];
  const flag = (evaluation.new_memory_flag || "").trim();
  if (flag && flag.toLowerCase() !== "none" && flag.toLowerCase() !== "null" && !memoryFlags.includes(flag)) {
    memoryFlags.push(flag);
    if (memoryFlags.length > 6) memoryFlags.shift();
  }

  const decisionLog = [
    ...state.decisionLog,
    `D${state.day}: ${actionSummary} -> ${evaluation.grade} (${evaluation.outcome_headline})`,
  ].slice(-9);

  const activePings = nextCrisis
    ? [
        ...state.activePings.slice(-3),
        {
          id: `ping-d${nextCrisis.day}`,
          region: nextCrisis.region,
          lat: nextCrisis.lat,
          lng: nextCrisis.lng,
          severity: nextCrisis.severity,
        },
      ]
    : state.activePings;

  let collapseReason = null;
  if (playerBase < 1500) collapseReason = "SERVER_GHOST_TOWN";
  else if (playerMood <= 0) collapseReason = "STEAM_REVIEW_BOMB_DELISTING";
  else if (bankBalance <= -60000) collapseReason = "CLOUD_BANKRUPTCY";

  const isRunComplete = Boolean(collapseReason) || nextBeatIndex >= CRISIS_DAYS.length;

  return {
    nextState: {
      day: targetDay,
      beatIndex: nextBeatIndex,
      playerBase,
      peakPlayerBase,
      playerMood,
      bankBalance,
      investorInterest,
      equitySold,
      accruedSteamNet,
      memoryFlags,
      decisionLog,
      activePings,
    },
    appliedDeltas: {
      playerBase: playerDelta,
      playerMood: moodDelta,
      bankBalance: bankDelta - periodBurn,
      periodBurn,
      investorInterest: investorDelta,
      equitySold: equityDelta,
    },
    isRunComplete,
    collapseReason,
  };
}

export function computeFinalEarnings(state, collapseReason) {
  const payoutUnlocked = !collapseReason;
  const grossSteamPayout = payoutUnlocked ? Math.max(25000, state.accruedSteamNet) : 0;
  const serverAndOpsDebt = state.bankBalance < 0 ? Math.abs(state.bankBalance) : 0;
  const cashOnHand = state.bankBalance > 0 ? state.bankBalance : 0;
  const investorCut = Math.round(grossSteamPayout * (state.equitySold / 100));
  const netDevTakehome = grossSteamPayout - investorCut + cashOnHand - serverAndOpsDebt;

  return {
    payout_unlocked: payoutUnlocked,
    gross_steam_payout: grossSteamPayout,
    server_and_ops_debt: serverAndOpsDebt,
    investor_equity_percent: state.equitySold,
    investor_cut: investorCut,
    net_dev_takehome: netDevTakehome,
  };
}
