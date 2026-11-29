import { GoogleGenAI } from "@google/genai";

const client = new GoogleGenAI(); // reads GEMINI_API_KEY from env

const MODELS = [
  "gemini-4-hydrogen",
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
];
const RETRYABLE_STATUSES = new Set([429, 500, 503]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const withTimeout = (promise, ms = 15000) => {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(
      () =>
        reject(
          Object.assign(new Error(`Gemini timeout after ${ms}ms`), {
            status: 503,
          }),
        ),
      ms,
    );
  });
  return Promise.race([promise, timeoutPromise]).finally(() =>
    clearTimeout(timer),
  );
};

export const SYSTEM_RULES = `You are the live AI Game Master & Crisis Evaluator for "100K Overnight", a fast-paced 5-minute adaptive survival simulation about a 0-budget solo indie developer whose game unexpectedly explodes to 100,000+ concurrent players on Steam 30 days before the first Steam payout arrives.

RULES:
1. Never repeat cliché or stock scenarios. Mix crisis categories across "fan" (community feature begs, streamer dares, meme revolts, mod/localization requests), "server" (regional server meltdowns, DDoS waves, matchmaking deadlocks, hotfix bugs), "investor" (predatory VC/publisher buyouts, exclusivity deals, angel terms, co-op sponsorship offers), and occasional "finance" (cloud billing spikes, payment holds, chargeback waves). Favor "fan", "server", and "investor"/opportunity beats; limit major billing/financial cash-drain crises to at most 1–2 across a full 30-day run.
2. Keep ALL text punchy and scannable: crisis title <= 6 words; crisis description <= 35 words; each choice label <= 14 words; each social post <= 18 words.
3. Always return accurate lat (-90 to 90) and lng (-180 to 180) coordinates matching the crisis region.
4. Calibrate crisis timers and globe impact scale:
  - Assign short decision_window_sec (10–14 sec) for low/medium minor "fan" requests, and longer decision_window_sec (20–28 sec) for high/critical infrastructure ("server"), "finance", or "investor" crises.
  - Assign impact_scale between 0.03 and 0.11: 0.03–0.05 for small localized issues, 0.08–0.11 for major regional crashes or scandals (0.05–0.08 for mid-sized events).
5. Multi-platform Live Fan Feed: return 4 to 6 punchy reactions spread across all three parody platforms ("Steem", "Discorn", and "Y") with realistic gamer/creator handles and accurate sentiment ("positive", "negative", or "neutral").
6. Evaluate player moves realistically against current metrics and active memory flags. Reward smart trade-offs; punish broken promises, corporate fluff, or ignoring server burn.
   - Compensation, patches, & goodwill growth: When the player ships rapid hotfixes, free cosmetics/compensation, transparent devlogs, patch updates, or content drops, reward meaningful POSITIVE deltas.player_base growth (+4,000 to +35,000 scaled to grade: B = +4,000..+12,000, A = +12,000..+24,000, S = +24,000..+35,000) rather than only slowing churn.
   - Radio silence / TIMEOUT: If the player misses the decision timer (TIMEOUT / developer radio silence), punish harshly with steeper negative deltas scaled to crisis priority (grade D or F, equity_sold_delta = 0) and angry posts calling out dev silence.
7. Keep emergency bank_balance costs realistic (-$2,500 to -$14,000 for most fixes/scaling; never sudden -$45,000 instant-kill bills in the first half of the run). Bank balance can go negative (debt) from emergency scaling; investor interest rises on viral traction and drops on PR disasters; Steam payout ONLY unlocks after Day 30.
8. Output ONLY valid JSON matching the exact schema.`;

const CRISIS_SCHEMA = {
  type: "object",
  properties: {
    day: { type: "integer" },
    region: { type: "string" },
    lat: { type: "number", minimum: -90, maximum: 90 },
    lng: { type: "number", minimum: -180, maximum: 180 },
    category: {
      type: "string",
      enum: ["fan", "server", "finance", "investor"],
    },
    priority: { type: "string", enum: ["low", "medium", "high", "critical"] },
    decision_window_sec: { type: "integer", minimum: 10, maximum: 28 },
    impact_scale: { type: "number", minimum: 0.03, maximum: 0.11 },
    title: { type: "string" },
    description: { type: "string" },
    choices: {
      type: "array",
      minItems: 3,
      maxItems: 3,
      items: {
        type: "object",
        properties: {
          id: { type: "string", enum: ["A", "B", "C"] },
          label: { type: "string" },
          tag: {
            type: "string",
            enum: ["SERVER", "PR", "FINANCE", "INVESTOR"],
          },
        },
        required: ["id", "label", "tag"],
      },
    },
  },
  required: [
    "day",
    "region",
    "lat",
    "lng",
    "category",
    "priority",
    "decision_window_sec",
    "impact_scale",
    "title",
    "description",
    "choices",
  ],
};

const SOCIAL_POST_SCHEMA = {
  type: "object",
  properties: {
    platform: { type: "string", enum: ["Steem", "Discorn", "Y"] },
    handle: { type: "string" },
    text: { type: "string" },
    sentiment: { type: "string", enum: ["positive", "negative", "neutral"] },
  },
  required: ["platform", "handle", "text", "sentiment"],
};

const EVALUATION_SCHEMA = {
  type: "object",
  properties: {
    outcome_headline: { type: "string" },
    grade: { type: "string", enum: ["S", "A", "B", "C", "D", "F"] },
    deltas: {
      type: "object",
      properties: {
        player_base: { type: "integer" },
        player_mood: { type: "integer" },
        bank_balance: { type: "integer" },
        investor_interest: { type: "integer" },
        equity_sold_delta: { type: "integer" },
      },
      required: [
        "player_base",
        "player_mood",
        "bank_balance",
        "investor_interest",
        "equity_sold_delta",
      ],
    },
    social_reactions: {
      type: "array",
      minItems: 4,
      maxItems: 6,
      items: SOCIAL_POST_SCHEMA,
    },
    new_memory_flag: { type: "string" },
  },
  required: [
    "outcome_headline",
    "grade",
    "deltas",
    "social_reactions",
    "new_memory_flag",
  ],
};

export const SCHEMAS = {
  START: {
    type: "object",
    properties: {
      opening_headline: { type: "string" },
      initial_feed: {
        type: "array",
        minItems: 4,
        maxItems: 6,
        items: SOCIAL_POST_SCHEMA,
      },
      crisis: CRISIS_SCHEMA,
    },
    required: ["opening_headline", "initial_feed", "crisis"],
  },
  TURN_WITH_NEXT: {
    type: "object",
    properties: {
      evaluation: EVALUATION_SCHEMA,
      next_crisis: CRISIS_SCHEMA,
    },
    required: ["evaluation", "next_crisis"],
  },
  TURN_FINAL: {
    type: "object",
    properties: {
      evaluation: EVALUATION_SCHEMA,
    },
    required: ["evaluation"],
  },
  REPORT: {
    type: "object",
    properties: {
      ending_title: { type: "string" },
      archetype: { type: "string" },
      hype_verdict: {
        type: "string",
        enum: [
          "VIRAL_JUGGERNAUT",
          "CULT_HIT",
          "FADING_SPARK",
          "CRASHED_AND_BURNED",
        ],
      },
      player_base_report: { type: "string" },
      financial_verdict: { type: "string" },
      player_response_summary: { type: "string" },
      top_steam_reviews: {
        type: "array",
        items: {
          type: "object",
          properties: {
            user: { type: "string" },
            recommended: { type: "boolean" },
            hours_played: { type: "number" },
            quote: { type: "string" },
          },
          required: ["user", "recommended", "hours_played", "quote"],
        },
      },
    },
    required: [
      "ending_title",
      "archetype",
      "hype_verdict",
      "player_base_report",
      "financial_verdict",
      "player_response_summary",
      "top_steam_reviews",
    ],
  },
};

export async function callGeminiJSON(
  prompt,
  schema,
  { retriesPerModel = 1, baseDelayMs = 800, timeoutMs = 25000 } = {},
) {
  let lastError;

  for (const model of MODELS) {
    for (let attempt = 1; attempt <= retriesPerModel; attempt++) {
      try {
        const start = Date.now();
        const thinkingLevel = model.includes("flash-lite") ? "minimal" : "low";
        const interaction = await withTimeout(
          client.interactions.create({
            model,
            input: SYSTEM_RULES + "\n\n" + prompt,
            generation_config: {
              thinking_level: thinkingLevel,
            },
            response_format: {
              type: "text",
              mime_type: "application/json",
              schema,
            },
          }),
          timeoutMs,
        );

        const latencyMs = Date.now() - start;
        const data = JSON.parse(interaction.output_text);
        const usage = interaction.usage ?? null;
        console.log(
          `[Gemini] ${model} OK in ${latencyMs}ms | tokens:`,
          usage?.total_tokens ?? "n/a",
        );
        return { data, meta: { model, latencyMs, usage } };
      } catch (err) {
        lastError = err;
        const status = err?.status ?? err?.statusCode;
        const isRetryable = RETRYABLE_STATUSES.has(status);
        console.warn(
          `[Gemini] ${model} attempt ${attempt}/${retriesPerModel} failed (status: ${status ?? "unknown"}): ${err.message}`,
        );

        if (!isRetryable) throw err;
        if (attempt < retriesPerModel) {
          const jitter = Math.floor(Math.random() * 250);
          await sleep(baseDelayMs * 2 ** (attempt - 1) + jitter);
        }
      }
    }
    console.warn(`[Gemini] Switching fallback model after ${model} failed...`);
  }

  throw lastError;
}
