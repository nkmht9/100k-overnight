export const CRISIS_DAYS = [1, 4, 7, 11, 15, 19, 23, 26, 29];
export const TOTAL_DAYS = 30;

const VALID_CATEGORIES = new Set(["fan", "server", "finance", "investor"]);
const VALID_PRIORITIES = new Set(["low", "medium", "high", "critical"]);
const VALID_PLATFORMS = ["Steem", "Discorn", "Y"];
const PLATFORM_ALIAS = {
  Steem: "Steem",
  Steam: "Steem",
  Discorn: "Discorn",
  Discord: "Discorn",
  Y: "Y",
  X: "Y",
};
const VALID_SENTIMENTS = new Set(["positive", "negative", "neutral"]);

const PRIORITY_MISS_FLOORS = {
  low: { playerBase: -3000, playerMood: -6 },
  medium: { playerBase: -8000, playerMood: -12 },
  high: { playerBase: -16000, playerMood: -18 },
  critical: { playerBase: -26000, playerMood: -25 },
};

const toFinite = (val, fallback = 0) => {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
};

const clamp = (val, min, max) => Math.max(min, Math.min(max, Math.round(toFinite(val, 0))));

const clampFloat = (val, min, max, decimals = 3) => {
  const factor = 10 ** decimals;
  const bounded = Math.max(min, Math.min(max, toFinite(val, min)));
  return Math.round(bounded * factor) / factor;
};

export function normalizeCrisis(raw = {}, dayOverride) {
  const category = VALID_CATEGORIES.has(raw.category) ? raw.category : "server";
  const rawPriority = VALID_PRIORITIES.has(raw.priority)
    ? raw.priority
    : VALID_PRIORITIES.has(raw.severity)
      ? raw.severity
      : "medium";

  const isMajor = rawPriority === "high" || rawPriority === "critical" || category !== "fan";
  const defaultWindow = isMajor ? 24 : 12;
  const defaultScale =
    rawPriority === "critical"
      ? 0.1
      : rawPriority === "high"
        ? 0.085
        : rawPriority === "medium"
          ? 0.055
          : 0.04;

  const day = dayOverride ?? clamp(toFinite(raw.day, 1), 1, TOTAL_DAYS);
  const lat = clampFloat(toFinite(raw.lat, 0), -90, 90, 4);
  const lng = clampFloat(toFinite(raw.lng, 0), -180, 180, 4);
  const decision_window_sec = clamp(toFinite(raw.decision_window_sec, defaultWindow), 10, 28);
  const impact_scale = clampFloat(toFinite(raw.impact_scale, defaultScale), 0.03, 0.11, 3);

  return {
    ...raw,
    day,
    region: String(raw.region || "Global"),
    lat,
    lng,
    category,
    priority: rawPriority,
    severity: rawPriority, // kept alongside priority for existing frontend compatibility
    decision_window_sec,
    impact_scale,
    title: String(raw.title || "Regional Alert"),
    description: String(raw.description || ""),
    choices: Array.isArray(raw.choices) ? raw.choices : [],
  };
}

export function normalizeSocialReactions(list = []) {
  if (!Array.isArray(list)) return [];
  return list.slice(0, 6).map((item, idx) => {
    const mappedPlatform = PLATFORM_ALIAS[item?.platform] || VALID_PLATFORMS[idx % VALID_PLATFORMS.length];
    const sentiment = VALID_SENTIMENTS.has(item?.sentiment) ? item.sentiment : "neutral";
    return {
      platform: mappedPlatform,
      handle: String(item?.handle || `@player_${idx + 1}`).trim(),
      text: String(item?.text || "").trim(),
      sentiment,
    };
  });
}

export function toGlobePing(crisis) {
  return {
    id: `ping-d${crisis.day}`,
    region: crisis.region,
    lat: crisis.lat,
    lng: crisis.lng,
    category: crisis.category,
    priority: crisis.priority,
    severity: crisis.severity,
    impact_scale: crisis.impact_scale,
  };
}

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

export function applyTurnOutcome(
  state,
  evaluation,
  actionSummary,
  nextCrisis,
  { isMissed = false, crisisPriority = "medium" } = {}
) {
  const nextBeatIndex = state.beatIndex + 1;
  const targetDay = nextBeatIndex < CRISIS_DAYS.length ? CRISIS_DAYS[nextBeatIndex] : TOTAL_DAYS;
  const elapsedDays = Math.max(1, targetDay - state.day);

  const d = evaluation.deltas || {};
  let playerDelta;
  let moodDelta;
  let bankDelta;
  let investorDelta;
  let equityDelta;

  const minBankDelta = toFinite(state.day, 1) < 15 ? -18000 : -28000;

  if (isMissed) {
    const floor = PRIORITY_MISS_FLOORS[crisisPriority] || PRIORITY_MISS_FLOORS.medium;
    playerDelta = clamp(Math.min(toFinite(d.player_base, floor.playerBase), floor.playerBase), -45000, 0);
    moodDelta = clamp(Math.min(toFinite(d.player_mood, floor.playerMood), floor.playerMood), -35, 0);
    bankDelta = clamp(Math.min(toFinite(d.bank_balance, 0), 0), minBankDelta, 0);
    investorDelta = clamp(Math.min(toFinite(d.investor_interest, 0), 0), -30, 0);
    equityDelta = 0;
  } else {
    playerDelta = clamp(d.player_base ?? 0, -35000, 45000);
    moodDelta = clamp(d.player_mood ?? 0, -30, 30);
    bankDelta = clamp(d.bank_balance ?? 0, minBankDelta, 75000);
    investorDelta = clamp(d.investor_interest ?? 0, -25, 25);
    equityDelta = clamp(d.equity_sold_delta ?? 0, 0, 25);
  }

  const playerBase = Math.max(0, Math.round(toFinite(state.playerBase, 0) + playerDelta));
  const peakPlayerBase = Math.max(Math.round(toFinite(state.peakPlayerBase, playerBase)), playerBase);
  const playerMood = clamp(toFinite(state.playerMood, 0) + moodDelta, 0, 100);
  const investorInterest = clamp(toFinite(state.investorInterest, 0) + investorDelta, 0, 100);
  const equitySold = clamp(toFinite(state.equitySold, 0) + equityDelta, 0, 49);

  // Deterministic server burn (softened ~37.5% to avoid premature forced bankruptcy) + hidden Steam vault accrual
  const dailyBurn = Math.round(playerBase * 0.0075);
  const periodBurn = dailyBurn * elapsedDays;
  const bankBalance = Math.round(toFinite(state.bankBalance, 0) + bankDelta - periodBurn);

  const dailySteamAccrual = Math.round(playerBase * (0.06 + (playerMood / 100) * 0.1));
  const accruedSteamNet = Math.round(toFinite(state.accruedSteamNet, 0) + dailySteamAccrual * elapsedDays);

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

  const resolutionOutcome = isMissed ? "missed" : "resolved";
  const prevPings = Array.isArray(state.activePings)
    ? state.activePings.map((p, idx, arr) =>
        idx === arr.length - 1 ? { ...p, resolution_outcome: resolutionOutcome } : p
      )
    : [];

  const activePings = nextCrisis
    ? [...prevPings.slice(-3), toGlobePing(nextCrisis)]
    : prevPings;

  let collapseReason = null;
  if (playerBase < 1500) collapseReason = "SERVER_GHOST_TOWN";
  else if (playerMood <= 0) collapseReason = "STEAM_REVIEW_BOMB_DELISTING";
  else if (bankBalance <= -95000) collapseReason = "CLOUD_BANKRUPTCY";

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
