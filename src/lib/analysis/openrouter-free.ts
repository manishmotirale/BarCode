import { getLlmConfig } from "@/lib/analysis/llm";

export type BarcodeAiTask = "bar_decode" | "slang_lookup" | "cypher_score";

export interface DiscoveredFreeModel {
  id: string;
  name: string;
  contextLength: number;
  mandatoryReasoning: boolean;
}

interface OpenRouterModelApiEntry {
  id?: string;
  name?: string;
  context_length?: number;
  pricing?: {
    prompt?: string | number;
    completion?: string | number;
  };
  architecture?: {
    modality?: string;
    output_modalities?: string[];
  };
}

/**
 * Curated task-specialized priority lists across OpenRouter's free model families.
 * Live discovery dynamically filters & extends these with every currently active `:free`
 * text-chat model returned by OpenRouter's `/api/v1/models` endpoint so each task
 * uses the strongest model for its job while spreading load across the full free pool.
 */
const TASK_MODEL_PRIORITIES: Record<BarcodeAiTask, string[]> = {
  // Deep Hinglish / Hindi / Marathi / English lyrical breakdown & double entendres
  bar_decode: [
    "google/gemma-4-31b-it:free",
    "nvidia/nemotron-3-ultra-550b-a55b:free",
    "google/gemma-4-26b-a4b-it:free",
    "nvidia/nemotron-3.5-lightning:free",
    "baidu/ernie-5.5-flash-preview:free",
    "nvidia/nemotron-3.5-super-vl:free",
    "particle-ai/particle-1:free",
    "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
  ],
  // Ultra-fast 1-word rap slang & pop-culture pop-over definitions
  slang_lookup: [
    "google/gemma-4-26b-a4b-it:free",
    "baidu/ernie-5.5-flash-preview:free",
    "nvidia/nemotron-3.5-lightning:free",
    "particle-ai/particle-1:free",
    "google/gemma-4-31b-it:free",
    "nvidia/nemotron-3.5-super-vl:free",
    "nvidia/nemotron-3-ultra-550b-a55b:free",
  ],
  // Freestyle Cypher punchline creativity, rhyme craft & scoring rubric
  cypher_score: [
    "nvidia/nemotron-3-ultra-550b-a55b:free",
    "nvidia/nemotron-3.5-lightning:free",
    "google/gemma-4-31b-it:free",
    "nvidia/nemotron-3.5-super-vl:free",
    "google/gemma-4-26b-a4b-it:free",
    "baidu/ernie-5.5-flash-preview:free",
    "particle-ai/particle-1:free",
  ],
};

// Models known to reject `reasoning: { enabled: false }` with HTTP 400
const MANDATORY_REASONING_PATTERNS = [
  /liquid\/lfm/i,
  /recursive\/flint/i,
  /-reasoning/i,
];

// Exclude non-text-chat models (audio generators, image models, toolcall-only routers, broken aliases)
const EXCLUDED_MODEL_PATTERNS = [
  /^~/,
  /lyria/i,
  /whisper/i,
  /tts/i,
  /image/i,
  /dall/i,
  /embed/i,
  /scaledown\/toolcall/i,
];

// Server-side in-memory caches (survive across requests in the same Node process)
let cachedFreeModels: { models: DiscoveredFreeModel[]; fetchedAt: number } | null = null;
const DISCOVERY_TTL_MS = 30 * 60 * 1000; // 30 minutes

const modelCooldownUntil = new Map<string, number>();
let dailyFreeLimitUntil = 0;

const responseCache = new Map<string, { value: unknown; modelUsed: string; cachedAt: number }>();
const MAX_CACHE_ENTRIES = 600;

function isValidTextChatFreeModel(m: OpenRouterModelApiEntry): boolean {
  const id = String(m.id ?? "").trim();
  if (!id) return false;
  if (EXCLUDED_MODEL_PATTERNS.some((re) => re.test(id))) return false;

  const promptPrice = Number(m.pricing?.prompt ?? 1);
  const compPrice = Number(m.pricing?.completion ?? 1);
  const isFree = (promptPrice === 0 && compPrice === 0) || id.endsWith(":free");
  if (!isFree) return false;

  // Reject pure audio/image output modalities when advertised
  const outputs = m.architecture?.output_modalities;
  if (Array.isArray(outputs) && outputs.length > 0 && !outputs.includes("text")) {
    return false;
  }
  const modality = String(m.architecture?.modality ?? "").toLowerCase();
  if (modality.includes("->audio") || modality.includes("->image")) {
    return false;
  }

  return true;
}

/**
 * Fetches and caches all currently active 100%-free text-chat models from OpenRouter's live catalog.
 */
export async function discoverFreeOpenRouterModels(
  apiKey?: string
): Promise<DiscoveredFreeModel[]> {
  if (cachedFreeModels && Date.now() - cachedFreeModels.fetchedAt < DISCOVERY_TTL_MS) {
    return cachedFreeModels.models;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch("https://openrouter.ai/api/v1/models", {
      signal: controller.signal,
      headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : undefined,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const json = (await res.json()) as { data?: OpenRouterModelApiEntry[] };
    const models: DiscoveredFreeModel[] = (json.data ?? [])
      .filter(isValidTextChatFreeModel)
      .map((m) => {
        const id = String(m.id);
        return {
          id,
          name: String(m.name ?? id),
          contextLength: Number(m.context_length ?? 128000),
          mandatoryReasoning: MANDATORY_REASONING_PATTERNS.some((re) => re.test(id)),
        };
      });

    if (models.length > 0) {
      cachedFreeModels = { models, fetchedAt: Date.now() };
      return models;
    }
  } catch {
    // Fall back to curated defaults if catalog endpoint is momentarily unreachable
  } finally {
    clearTimeout(timer);
  }

  return Array.from(new Set(Object.values(TASK_MODEL_PRIORITIES).flat()))
    .concat("openrouter/free")
    .map((id) => ({
      id,
      name: id,
      contextLength: 128000,
      mandatoryReasoning: MANDATORY_REASONING_PATTERNS.some((re) => re.test(id)),
    }));
}

/**
 * Returns the live-sorted free model queue tailored specifically to `task`,
 * placing non-cooled-down models first and appending any newly discovered free models.
 */
export async function getTaskFreeModelQueue(
  task: BarcodeAiTask,
  apiKey?: string
): Promise<DiscoveredFreeModel[]> {
  const live = await discoverFreeOpenRouterModels(apiKey);
  const liveMap = new Map(live.map((m) => [m.id, m]));

  const orderedIds: string[] = [];
  const seen = new Set<string>();

  // 1. Add task-specialized curated priorities that exist in OpenRouter's live free catalog
  for (const preferred of TASK_MODEL_PRIORITIES[task]) {
    if (liveMap.has(preferred) && !seen.has(preferred)) {
      orderedIds.push(preferred);
      seen.add(preferred);
    }
  }

  // 2. Append any other newly discovered live `:free` chat models (excluding meta-router until last)
  for (const m of live) {
    if (m.id === "openrouter/free" || seen.has(m.id)) continue;
    orderedIds.push(m.id);
    seen.add(m.id);
  }

  // 3. Always keep `openrouter/free` as the ultimate automatic free fallback
  if (!seen.has("openrouter/free")) {
    orderedIds.push("openrouter/free");
    seen.add("openrouter/free");
  }

  const now = Date.now();
  const ready: DiscoveredFreeModel[] = [];
  const cooled: DiscoveredFreeModel[] = [];

  for (const id of orderedIds) {
    const model = liveMap.get(id) ?? {
      id,
      name: id,
      contextLength: 128000,
      mandatoryReasoning: MANDATORY_REASONING_PATTERNS.some((re) => re.test(id)),
    };
    const until = modelCooldownUntil.get(id) ?? 0;
    if (until > now) cooled.push(model);
    else ready.push(model);
  }

  return [...ready, ...cooled];
}

export function extractJsonObject(raw: string): Record<string, unknown> | null {
  const withoutThink = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const fenced = withoutThink.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const cleaned = (fenced ? fenced[1] : withoutThink).trim();

  try {
    const parsed = JSON.parse(cleaned);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    const first = cleaned.indexOf("{");
    const last = cleaned.lastIndexOf("}");
    if (first !== -1 && last > first) {
      try {
        const parsed = JSON.parse(cleaned.slice(first, last + 1));
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          return parsed as Record<string, unknown>;
        }
      } catch {
        return null;
      }
    }
  }
  return null;
}

export interface TaskJsonCallOptions {
  task: BarcodeAiTask;
  cacheKey: string;
  systemPrompt: string;
  userPrompt: string;
  maxTokens: number;
  temperature?: number;
}

export interface TaskJsonCallResult {
  json: Record<string, unknown>;
  modelUsed: string;
  cached: boolean;
}

export class FreeRouterError extends Error {
  status: number;
  dailyLimitReached: boolean;

  constructor(message: string, status = 502, dailyLimitReached = false) {
    super(message);
    this.status = status;
    this.dailyLimitReached = dailyLimitReached;
  }
}

function setResponseCache(key: string, value: unknown, modelUsed: string) {
  if (responseCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey) responseCache.delete(oldestKey);
  }
  responseCache.set(key, { value, modelUsed, cachedAt: Date.now() });
}

/**
 * Executes a JSON-producing LLM task using OpenRouter's live-sorted free models
 * (or configured provider if non-OpenRouter), with server-side caching, per-model
 * cooldown failover, mandatory-reasoning adaptation, and zero credit waste.
 */
export async function callTaskLlmJson(
  opts: TaskJsonCallOptions
): Promise<TaskJsonCallResult> {
  // 1. Instant server-side cache hit (saves free OpenRouter quota!)
  const hit = responseCache.get(opts.cacheKey);
  if (hit) {
    return {
      json: hit.value as Record<string, unknown>,
      modelUsed: hit.modelUsed,
      cached: true,
    };
  }

  const config = getLlmConfig();
  if (!config.configured) {
    throw new FreeRouterError(
      "Add LLM_API_KEY in .env.local to unlock AI breakdowns.",
      503
    );
  }

  // Non-OpenRouter providers (OpenAI / Gemini / Anthropic / custom gateway)
  if (config.provider !== "openrouter") {
    const baseUrl = (config.baseUrl || "https://api.openai.com/v1").replace(/\/$/, "");
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        temperature: opts.temperature ?? 0.3,
        max_tokens: opts.maxTokens,
        messages: [
          { role: "system", content: opts.systemPrompt },
          { role: "user", content: opts.userPrompt },
        ],
      }),
    });
    if (!res.ok) {
      throw new FreeRouterError(`AI provider returned HTTP ${res.status}.`, res.status);
    }
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const parsed = extractJsonObject(data.choices?.[0]?.message?.content ?? "");
    if (!parsed) {
      throw new FreeRouterError("AI returned malformed JSON.", 502);
    }
    setResponseCache(opts.cacheKey, parsed, config.model);
    return { json: parsed, modelUsed: config.model, cached: false };
  }

  // OpenRouter account-wide daily free cap active? Avoid hammering endpoints needlessly.
  if (dailyFreeLimitUntil > Date.now()) {
    throw new FreeRouterError(
      "OpenRouter's daily free-model request cap is reached on this key (resets daily, or add credits for 1,000 free calls/day). Cached bars still open instantly.",
      429,
      true
    );
  }

  const baseUrl = (config.baseUrl || "https://openrouter.ai/api/v1").replace(/\/$/, "");
  const queue = await getTaskFreeModelQueue(opts.task, config.apiKey);

  // Try up to 5 distinct live free models in task-priority order
  const maxAttempts = Math.min(5, queue.length);
  let lastError = "Free AI models are momentarily busy — tap Retry in a few seconds.";
  let lastStatus = 502;

  for (let i = 0; i < maxAttempts; i++) {
    const candidate = queue[i];
    const sendRequest = async (disableReasoning: boolean) => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 16000);
      try {
        const body: Record<string, unknown> = {
          model: candidate.id,
          temperature: opts.temperature ?? 0.3,
          max_tokens: opts.maxTokens,
          messages: [
            { role: "system", content: opts.systemPrompt },
            { role: "user", content: opts.userPrompt },
          ],
        };
        if (disableReasoning) {
          body.reasoning = { enabled: false };
        }
        return await fetch(`${baseUrl}/chat/completions`, {
          method: "POST",
          signal: controller.signal,
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${config.apiKey}`,
            "HTTP-Referer": "http://localhost:3000",
            "X-Title": "BARCODE Studio",
          },
          body: JSON.stringify(body),
        });
      } finally {
        clearTimeout(timeout);
      }
    };

    try {
      let res = await sendRequest(!candidate.mandatoryReasoning);

      // Adapt gracefully if a newly discovered model enforces mandatory reasoning
      if (res.status === 400 && !candidate.mandatoryReasoning) {
        const errBody = await res.text();
        if (/reasoning is mandatory/i.test(errBody)) {
          candidate.mandatoryReasoning = true;
          res = await sendRequest(false);
        } else {
          lastStatus = 400;
          lastError = errBody.slice(0, 180);
          modelCooldownUntil.set(candidate.id, Date.now() + 5 * 60 * 1000);
          continue;
        }
      }

      if (!res.ok) {
        const errText = await res.text();
        lastStatus = res.status;

        // Detect OpenRouter account-wide daily free quota exhaustion immediately!
        if (res.status === 429 && /free-models-per-day/i.test(errText)) {
          dailyFreeLimitUntil = Date.now() + 2 * 60 * 1000;
          throw new FreeRouterError(
            "OpenRouter daily free-model quota reached for today on this API key (resets daily, or top up credits on OpenRouter for 1,000 free calls/day). Cached bars & phonetic analysis remain instant.",
            429,
            true
          );
        }

        // Upstream rate limit / credit / temporary outage -> cool down THIS model and fail over to next!
        if (res.status === 429 || res.status === 402 || res.status >= 500 || res.status === 404) {
          modelCooldownUntil.set(candidate.id, Date.now() + 3 * 60 * 1000);
          lastError = `Model ${candidate.id} busy (${res.status})`;
          continue;
        }

        lastError = `AI request failed (${res.status})`;
        continue;
      }

      const data = (await res.json()) as {
        model?: string;
        choices?: Array<{ message?: { content?: string | null } }>;
      };
      const rawContent = data.choices?.[0]?.message?.content ?? "";
      const parsed = extractJsonObject(rawContent);
      if (!parsed) {
        modelCooldownUntil.set(candidate.id, Date.now() + 90 * 1000);
        lastError = `Model ${candidate.id} returned non-JSON output`;
        continue;
      }

      const modelUsed = data.model || candidate.id;
      setResponseCache(opts.cacheKey, parsed, modelUsed);
      return { json: parsed, modelUsed, cached: false };
    } catch (err) {
      if (err instanceof FreeRouterError) throw err;
      modelCooldownUntil.set(candidate.id, Date.now() + 2 * 60 * 1000);
      lastError = err instanceof Error ? err.message : "Network timeout";
    }
  }

  throw new FreeRouterError(lastError, lastStatus);
}

/**
 * Returns a safe, secret-free telemetry summary of discovered free models & per-task routing.
 */
export async function getFreeRouterStatus() {
  const config = getLlmConfig();
  if (config.provider !== "openrouter") {
    return {
      provider: config.provider,
      configured: config.configured,
      liveFreeModelCount: 0,
      taskRouting: {
        bar_decode: [config.model],
        slang_lookup: [config.model],
        cypher_score: [config.model],
      },
    };
  }

  const [barQueue, slangQueue, cypherQueue, allFree] = await Promise.all([
    getTaskFreeModelQueue("bar_decode", config.apiKey),
    getTaskFreeModelQueue("slang_lookup", config.apiKey),
    getTaskFreeModelQueue("cypher_score", config.apiKey),
    discoverFreeOpenRouterModels(config.apiKey),
  ]);

  return {
    provider: "openrouter",
    configured: config.configured,
    liveFreeModelCount: allFree.length,
    liveFreeModels: allFree.map((m) => m.id),
    dailyLimitCooldownActive: dailyFreeLimitUntil > Date.now(),
    taskRouting: {
      bar_decode: barQueue.slice(0, 4).map((m) => m.id),
      slang_lookup: slangQueue.slice(0, 4).map((m) => m.id),
      cypher_score: cypherQueue.slice(0, 4).map((m) => m.id),
    },
  };
}
