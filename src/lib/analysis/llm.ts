import { z } from "zod";
import type {
  AnalysisDepth,
  BarAnalysis,
  CulturalReference,
  LanguageDetectionResult,
  RhymeGroup,
  WordplayCategory,
  WordplayInstance,
} from "@/types/analysis";

const referenceSchema = z.object({
  term: z.string(),
  explanation: z.string(),
  category: z
    .enum(["cultural", "historical", "hiphop", "pop_culture", "linguistic", "literary"])
    .catch("cultural"),
  confidence: z.enum(["high", "medium", "low"]).catch("medium"),
});

const llmBarSchema = z.object({
  barNumber: z.number().int().min(1),
  meaning: z.string(),
  deeperMeaning: z.string().nullable().optional().default(null),
  technicalNote: z.string().optional().default(""),
  devices: z.array(z.string()).optional().default([]),
  references: z.array(referenceSchema).optional().default([]),
  confidence: z.enum(["high", "medium", "low"]).catch("medium"),
  confidenceNote: z.string().optional().default(""),
});

const llmWordplaySchema = z.object({
  category: z
    .enum([
      "double_entendre",
      "triple_entendre",
      "punchline",
      "metaphor",
      "simile",
      "homophone",
      "reference",
      "subliminal",
      "hindi_english_wordplay",
    ])
    .catch("punchline"),
  barNumber: z.number().int().min(1),
  phrase: z.string(),
  meaning1: z.string(),
  meaning2: z.string(),
  meaning3: z.string().optional(),
  technicalExplanation: z.string(),
  context: z.string(),
  confidence: z.enum(["high", "medium", "low"]).catch("medium"),
  confidenceNote: z.string().optional(),
});

const llmResponseSchema = z.object({
  overview: z.object({
    mainTheme: z.string(),
    narrative: z.string(),
    writingStyle: z.string(),
    technicalHighlights: z.array(z.string()).default([]),
    prominentTechniques: z.array(z.string()).default([]),
  }),
  bars: z.array(llmBarSchema),
  wordplay: z.array(llmWordplaySchema).default([]),
});

export type SemanticLlmResult = z.infer<typeof llmResponseSchema>;

export interface LlmConfig {
  configured: boolean;
  provider: "openrouter" | "openai" | "gemini" | "anthropic" | "openai-compatible";
  apiKey: string;
  model: string;
  baseUrl?: string;
}

export function getLlmConfig(): LlmConfig {
  const rawKey =
    process.env.OPENROUTER_API_KEY?.trim() ||
    process.env.LLM_API_KEY?.trim() ||
    process.env.OPENAI_API_KEY?.trim() ||
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.ANTHROPIC_API_KEY?.trim() ||
    "";

  const envProvider = (process.env.LLM_PROVIDER?.trim().toLowerCase() ?? "") as string;
  let provider: LlmConfig["provider"] = "openai";

  if (
    envProvider === "openrouter" ||
    envProvider === "openai" ||
    envProvider === "gemini" ||
    envProvider === "anthropic" ||
    envProvider === "openai-compatible"
  ) {
    provider = envProvider;
  } else if (rawKey.startsWith("sk-or-") || process.env.OPENROUTER_API_KEY?.trim()) {
    provider = "openrouter";
  } else if (process.env.GEMINI_API_KEY?.trim()) {
    provider = "gemini";
  } else if (process.env.ANTHROPIC_API_KEY?.trim()) {
    provider = "anthropic";
  }

  const defaultModels: Record<LlmConfig["provider"], string> = {
    openrouter: "nvidia/nemotron-3.5-lightning:free",
    openai: "gpt-4o-mini",
    "openai-compatible": "gpt-4o-mini",
    gemini: "gemini-3.5-flash-lite",
    anthropic: "claude-3-5-sonnet-latest",
  };

  return {
    configured: rawKey.length > 0,
    provider,
    apiKey: rawKey,
    model: process.env.LLM_MODEL?.trim() || defaultModels[provider],
    baseUrl:
      process.env.LLM_BASE_URL?.trim() ||
      (provider === "openrouter" ? "https://openrouter.ai/api/v1" : undefined),
  };
}

function buildSystemPrompt(depth: AnalysisDepth): string {
  const depthInstruction =
    depth === "deep"
      ? "Perform an exhaustive, bar-by-bar studio breakdown covering subtle wordplay, bilingual pivots, storytelling progression, and cultural context."
      : depth === "quick"
      ? "Keep each bar's literal meaning concise and focus only on the clearest, highest-confidence technical devices and wordplay."
      : "Provide a thorough, balanced line-by-line studio breakdown with clear literal and deeper interpretations.";

  return [
    "You are BARCODE's senior lyrical intelligence analyst specializing in hip-hop craft across English, Hindi (Devanagari & Roman), and Hinglish.",
    "LANGUAGE RULE: Write all explanations in natural, conversational Hinglish while keeping rap technical terminology in English (e.g., multisyllabic rhyme, internal rhyme, slant rhyme, double entendre, homophone, simile, cadence, punchline).",
    'Example tone: "Yahan rapper ne multisyllabic rhyme use kiya hai. Sirf final words rhyme nahi kar rahe, balki multiple syllables ka sound pattern match ho raha hai."',
    "INTEGRITY RULES:",
    "1. Never invent hidden meanings, double entendres, or subliminal disses without clear textual evidence in the provided bars.",
    "2. If a bar is straightforward, set deeperMeaning to null and do not force a stretch.",
    "3. When an interpretation is speculative or context-dependent, set confidence to 'low' or 'medium' and state why in confidenceNote.",
    "4. Respect the verified phonetic rhyme groups supplied in the user prompt; do not contradict verified phonetic alignments.",
    depthInstruction,
    "Return ONLY valid JSON matching the exact schema requested.",
  ].join("\n");
}

function buildUserPrompt(params: {
  title: string;
  artist: string;
  language: LanguageDetectionResult;
  bars: BarAnalysis[];
  rhymeGroups: RhymeGroup[];
}): string {
  const barsPayload = params.bars.map((b) => ({
    barNumber: b.barNumber,
    text: b.text,
    syllables: b.syllableCount,
    rhymeGroups: b.rhymeConnections.map((c) => `${c.groupLabel} (${c.phrase} ${c.phoneticPattern})`),
  }));

  const rhymeSummary = params.rhymeGroups.map((g) => ({
    group: g.label,
    pattern: g.phoneticPattern,
    categories: g.categories,
    phrases: g.spans.map((s) => `BAR ${s.barIndex + 1}: "${s.phrase}"`),
  }));

  return JSON.stringify(
    {
      task: "Analyze these rap lyrics bar-by-bar in natural Hinglish and return strict JSON.",
      track: {
        title: params.title,
        artist: params.artist || "Unknown / User-submitted",
        detectedLanguage: params.language.detectedLanguage,
      },
      verifiedPhoneticRhymes: rhymeSummary,
      bars: barsPayload,
      outputSchema: {
        overview: {
          mainTheme: "string (Hinglish)",
          narrative: "string (Hinglish)",
          writingStyle: "string (Hinglish)",
          technicalHighlights: ["string (Hinglish)"],
          prominentTechniques: ["string (English technical terms)"],
        },
        bars: [
          {
            barNumber: 1,
            meaning: "string (literal meaning in Hinglish)",
            deeperMeaning: "string | null (subtext in Hinglish, or null if direct)",
            technicalNote: "string (Hinglish explanation of devices in this bar)",
            devices: ["string"],
            references: [
              {
                term: "string",
                explanation: "string (Hinglish)",
                category: "cultural | historical | hiphop | pop_culture | linguistic | literary",
                confidence: "high | medium | low",
              },
            ],
            confidence: "high | medium | low",
            confidenceNote: "string",
          },
        ],
        wordplay: [
          {
            category:
              "double_entendre | triple_entendre | punchline | metaphor | simile | homophone | reference | subliminal | hindi_english_wordplay",
            barNumber: 1,
            phrase: "exact substring from bar",
            meaning1: "literal interpretation in Hinglish",
            meaning2: "alternative/deeper interpretation in Hinglish",
            meaning3: "optional third layer for triple entendre",
            technicalExplanation: "how the wordplay works in Hinglish",
            context: "how surrounding bars support this interpretation",
            confidence: "high | medium | low",
            confidenceNote: "string",
          },
        ],
      },
    },
    null,
    2
  );
}

function extractJsonObject(rawText: string): unknown {
  const withoutThink = rawText.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const fenced = withoutThink.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : withoutThink;
  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error("LLM response did not contain a valid JSON object.");
  }
  return JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
}

export async function runSemanticLlmAnalysis(params: {
  title: string;
  artist: string;
  depth: AnalysisDepth;
  language: LanguageDetectionResult;
  bars: BarAnalysis[];
  rhymeGroups: RhymeGroup[];
}): Promise<SemanticLlmResult> {
  const config = getLlmConfig();
  if (!config.configured) {
    throw new Error("LLM provider not configured.");
  }

  const systemPrompt = buildSystemPrompt(params.depth);
  const userPrompt = buildUserPrompt(params);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);

  try {
    let rawContent = "";

    if (
      config.provider === "openrouter" ||
      config.provider === "openai" ||
      config.provider === "openai-compatible"
    ) {
      const base = (
        config.baseUrl ??
        (config.provider === "openrouter"
          ? "https://openrouter.ai/api/v1"
          : "https://api.openai.com/v1")
      ).replace(/\/+$/, "");

      const candidateModels =
        config.provider === "openrouter"
          ? Array.from(
              new Set([
                config.model,
                "nvidia/nemotron-3.5-lightning:free",
                "openrouter/free",
                "baidu/ernie-5.5-flash-preview:free",
                "google/gemma-4-26b-a4b-it:free",
                "google/gemma-4-31b-it:free",
              ])
            )
          : [config.model];

      let lastErr = "LLM request failed.";
      let succeeded = false;

      for (const modelName of candidateModels) {
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
          Authorization: `Bearer ${config.apiKey}`,
        };
        if (config.provider === "openrouter") {
          headers["HTTP-Referer"] = "http://localhost:3000";
          headers["X-Title"] = "BARCODE Lyrical Intelligence";
        }

        const isFreeModel = modelName.endsWith(":free") || modelName === "openrouter/free";
        const requestBody: Record<string, unknown> = {
          model: modelName,
          temperature: 0.25,
          max_tokens: 2200,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        };
        if (config.provider === "openrouter") {
          requestBody.reasoning = { enabled: false };
        }
        if (!isFreeModel) {
          requestBody.response_format = { type: "json_object" };
        }

        const res = await fetch(`${base}/chat/completions`, {
          method: "POST",
          headers,
          body: JSON.stringify(requestBody),
          signal: controller.signal,
        });

        if (res.ok) {
          const json = (await res.json()) as {
            choices?: { message?: { content?: string } }[];
          };
          const content = json.choices?.[0]?.message?.content ?? "";
          if (content.trim()) {
            rawContent = content;
            succeeded = true;
            break;
          }
          lastErr = `Model ${modelName} returned empty output; retrying next model.`;
          continue;
        }

        const errText = await res.text().catch(() => "");
        lastErr = `LLM request failed (${res.status}): ${errText.slice(0, 180)}`;
        // Retry next fallback model on OpenRouter transient 400/402/404/429/502/503
        if (
          config.provider !== "openrouter" ||
          ![400, 402, 404, 429, 502, 503].includes(res.status)
        ) {
          throw new Error(lastErr);
        }
      }

      if (!succeeded) {
        throw new Error(lastErr);
      }
    } else if (config.provider === "gemini") {
      const candidateModels = Array.from(
        new Set([
          config.model,
          "gemini-3.5-flash-lite",
          "gemini-2.5-flash",
          "gemini-2.0-flash",
        ])
      );

      let lastErr = "Gemini request failed.";
      let succeeded = false;

      for (const modelName of candidateModels) {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          modelName
        )}:generateContent?key=${encodeURIComponent(config.apiKey)}`;
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: "user", parts: [{ text: userPrompt }] }],
            generationConfig: {
              temperature: 0.25,
              responseMimeType: "application/json",
            },
          }),
          signal: controller.signal,
        });

        if (res.ok) {
          const json = (await res.json()) as {
            candidates?: { content?: { parts?: { text?: string }[] } }[];
          };
          rawContent = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
          succeeded = true;
          break;
        }

        const errText = await res.text().catch(() => "");
        lastErr = `Gemini request failed (${res.status}): ${errText.slice(0, 180)}`;
        // Only try next fallback model when current model ID is unavailable (404)
        if (res.status !== 404) {
          throw new Error(lastErr);
        }
      }

      if (!succeeded) {
        throw new Error(lastErr);
      }
    } else if (config.provider === "anthropic") {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": config.apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: config.model,
          max_tokens: 4096,
          temperature: 0.25,
          system: systemPrompt,
          messages: [{ role: "user", content: userPrompt }],
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        throw new Error(`Anthropic request failed (${res.status}): ${errText.slice(0, 180)}`);
      }
      const json = (await res.json()) as {
        content?: { type: string; text?: string }[];
      };
      rawContent = json.content?.find((c) => c.type === "text")?.text ?? "";
    }

    const parsed = extractJsonObject(rawContent);
    return llmResponseSchema.parse(parsed);
  } finally {
    clearTimeout(timeout);
  }
}

export function mapLlmWordplay(
  items: SemanticLlmResult["wordplay"],
  barCount: number
): WordplayInstance[] {
  return items
    .filter((w) => w.barNumber >= 1 && w.barNumber <= barCount)
    .map((w, idx) => ({
      id: `wp-llm-${w.barNumber}-${idx + 1}`,
      category: w.category as WordplayCategory,
      barIndex: w.barNumber - 1,
      barNumber: w.barNumber,
      phrase: w.phrase,
      meaning1: w.meaning1,
      meaning2: w.meaning2,
      meaning3: w.meaning3,
      technicalExplanation: w.technicalExplanation,
      context: w.context,
      confidence: w.confidence,
      confidenceNote: w.confidenceNote,
      source: "llm" as const,
    }));
}

export function mapLlmReferences(refs: z.infer<typeof referenceSchema>[]): CulturalReference[] {
  return refs.map((r) => ({
    term: r.term,
    explanation: r.explanation,
    category: r.category,
    confidence: r.confidence,
  }));
}
