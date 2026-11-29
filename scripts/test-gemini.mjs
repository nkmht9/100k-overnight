import { GoogleGenAI } from "@google/genai";

const client = new GoogleGenAI(); // automatically reads GEMINI_API_KEY from .env

const MODELS = ["gemini-3.8-flash", "gemini-4-hydrogen"];
const RETRYABLE_STATUSES = new Set([429, 500, 503]);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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

async function createInteractionWithRetry(
  request,
  { retriesPerModel = 2, baseDelayMs = 1000, timeoutMs = 15000 } = {},
) {
  let lastError;

  for (const model of MODELS) {
    for (let attempt = 1; attempt <= retriesPerModel; attempt++) {
      try {
        const start = Date.now();
        const interaction = await withTimeout(
          client.interactions.create({
            ...request,
            model,
          }),
          timeoutMs,
        );
        return { interaction, model, latencyMs: Date.now() - start };
      } catch (err) {
        lastError = err;
        const status = err?.status ?? err?.statusCode;
        const isRetryable = RETRYABLE_STATUSES.has(status);

        console.warn(
          `[${model}] Attempt ${attempt}/${retriesPerModel} failed (status: ${status ?? "unknown"}): ${err.message}`,
        );

        if (!isRetryable) throw err; // Fail fast on 400/401/403 (bad key or bad schema)

        if (attempt < retriesPerModel) {
          const jitter = Math.floor(Math.random() * 300);
          await sleep(baseDelayMs * 2 ** (attempt - 1) + jitter);
        }
      }
    }
    console.warn(`Switching fallback model after ${model} failed...`);
  }

  throw lastError;
}

const prompt = `You are the Crowd & Crisis Evaluator for the indie dev survival game "100K Overnight: Crisis Dispatch".
Crisis: US-East servers crashed 12 mins ago. 4,000 players are dropping off and Discord is rioting over dev silence.
Player typed reply: "Server hamsters died—spinning up backup shards in 15 mins + free cosmetic skin for everyone tonight!"
Grade the reply and generate 3 short fan reactions.`;

const { interaction, model, latencyMs } = await createInteractionWithRetry({
  input: prompt,
  generation_config: {
    thinking_level: "low",
  },
  response_format: {
    type: "text",
    mime_type: "application/json",
    schema: {
      type: "object",
      properties: {
        appeal_grade: { type: "string", enum: ["S", "A", "B", "C", "D", "F"] },
        appeal_score: { type: "integer" },
        severity_delta: { type: "integer" },
        fan_replies: { type: "array", items: { type: "string" } },
        promise_flag: { type: "string" },
      },
      required: [
        "appeal_grade",
        "appeal_score",
        "severity_delta",
        "fan_replies",
        "promise_flag",
      ],
    },
  },
});

const result = JSON.parse(interaction.output_text);

console.log(`\n✅ Success via ${model} in ${latencyMs}ms`);
console.log("Interaction ID:", interaction.id);
if (interaction.usage) console.log("Token Usage:", interaction.usage);
console.log("\nStructured Evaluator Output:\n", result);
