import { GoogleGenAI } from "@google/genai";

const client = new GoogleGenAI(); // reads GEMINI_API_KEY from env

const MODELS = ["gemini-4-hydrogen", "gemini-3.8-flash"];
const RETRYABLE_STATUSES = new Set([429, 500, 503]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const SYSTEM_RULES = `You are the live AI Game Master & Crisis Evaluator for "100K Overnight", a fast-paced 5-minute adaptive survival simulation about a 0-budget solo indie developer whose game unexpectedly explodes to 100,000+ concurrent players on Steam 30 days before the first Steam payout arrives.

RULES:
1. Never repeat cliché or stock scenarios. Generate fresh, grounded indie-dev crises (regional server meltdowns, DDoS waves, streamer surges, predatory VC/publisher offers, cloud billing alerts, Discord meme revolts, Steam review bombs, sleep-deprived hotfix bugs).
2. Keep ALL text punchy and scannable: crisis description <= 35 words; each choice label <= 14 words; each social post <= 18 words.
3. Evaluate player moves realistically against current metrics and active memory flags. Reward smart trade-offs; punish broken promises, corporate fluff, or ignoring server burn.
4. Bank balance can go negative (debt) from emergency scaling; investor interest rises on viral traction and drops on PR disasters; Steam payout ONLY unlocks after Day 30.
5. Output ONLY valid JSON matching the exact schema.`;

const CRISIS_SCHEMA = {
  type: "object",
  properties: {
    day: { type: "integer" },
    region: { type: "string" },
    lat: { type: "number" },
    lng: { type: "number" },
    severity: { type: "string", enum: ["low", "medium", "high", "critical"] },
    title: { type: "string" },
    description: { type: "string" },
    choices: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string", enum: ["A", "B", "C"] },
          label: { type: "string" },
          tag: { type: "string", enum: ["SERVER", "PR", "FINANCE", "INVESTOR"] },
        },
        required: ["id", "label", "tag"],
      },
    },
  },
  required: ["day", "region", "lat", "lng", "severity", "title", "description", "choices"],
};

const SOCIAL_POST_SCHEMA = {
  type: "object",
  properties: {
    handle: { type: "string" },
    platform: { type: "string", enum: ["Steam", "Discord", "X"] },
    text: { type: "string" },
  },
  required: ["handle", "platform", "text"],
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
      required: ["player_base", "player_mood", "bank_balance", "investor_interest", "equity_sold_delta"],
    },
    social_reactions: { type: "array", items: SOCIAL_POST_SCHEMA },
    new_memory_flag: { type: "string" },
  },
  required: ["outcome_headline", "grade", "deltas", "social_reactions", "new_memory_flag"],
};

export const SCHEMAS = {
  START: {
    type: "object",
    properties: {
      opening_headline: { type: "string" },
      initial_feed: { type: "array", items: SOCIAL_POST_SCHEMA },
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
        enum: ["VIRAL_JUGGERNAUT", "CULT_HIT", "FADING_SPARK", "CRASHED_AND_BURNED"],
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

export async function callGeminiJSON(prompt, schema, { retriesPerModel = 3, baseDelayMs = 900 } = {}) {
  let lastError;

  for (const model of MODELS) {
    for (let attempt = 1; attempt <= retriesPerModel; attempt++) {
      try {
        const start = Date.now();
        const interaction = await client.interactions.create({
          model,
          input: SYSTEM_RULES + "\n\n" + prompt,
          generation_config: {
            thinking_level: "low",
          },
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema,
          },
        });

        const latencyMs = Date.now() - start;
        const data = JSON.parse(interaction.output_text);
        const usage = interaction.usage ?? null;
        console.log(`[Gemini] ${model} OK in ${latencyMs}ms | tokens:`, usage?.total_tokens ?? "n/a");
        return { data, meta: { model, latencyMs, usage } };
      } catch (err) {
        lastError = err;
        const status = err?.status ?? err?.statusCode;
        const isRetryable = RETRYABLE_STATUSES.has(status);
        console.warn(`[Gemini] ${model} attempt ${attempt}/${retriesPerModel} failed (status: ${status ?? "unknown"}): ${err.message}`);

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
