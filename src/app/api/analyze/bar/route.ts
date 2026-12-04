import { NextResponse } from "next/server";
import { z } from "zod";
import { callTaskLlmJson, FreeRouterError } from "@/lib/analysis/openrouter-free";

const barRequestSchema = z.object({
  title: z.string().max(200).optional().default(""),
  artist: z.string().max(200).optional().default(""),
  language: z.string().max(80).optional().default("Hinglish"),
  targetLanguage: z
    .enum(["Hinglish", "English", "Hindi", "Marathi"])
    .optional()
    .default("Hinglish"),
  barNumber: z.number().int().min(1),
  barText: z.string().min(1).max(600),
  prevBars: z.array(z.string().max(400)).max(3).optional().default([]),
  nextBars: z.array(z.string().max(400)).max(3).optional().default([]),
  syllableCount: z.number().int().optional().default(0),
  rhymeHints: z.array(z.string().max(180)).max(8).optional().default([]),
});

const singleBarResponseSchema = z.object({
  vibeTag: z.string().catch("Bar Decode"),
  literalMeaning: z.string(),
  deeperMeaning: z.string().nullable().optional().default(null),
  flowAndCraft: z.string().optional().default(""),
  wordplay: z
    .array(
      z.object({
        category: z.string().catch("wordplay"),
        phrase: z.string(),
        meaning1: z.string(),
        meaning2: z.string(),
        explanation: z.string(),
      })
    )
    .optional()
    .default([]),
  references: z
    .array(
      z.object({
        term: z.string(),
        explanation: z.string(),
      })
    )
    .optional()
    .default([]),
  confidence: z.enum(["high", "medium", "low"]).catch("medium"),
  confidenceNote: z.string().optional().default(""),
});

export type SingleBarBreakdown = z.infer<typeof singleBarResponseSchema> & {
  source: "ai" | "phonetic_fallback";
  provider?: string;
  modelUsed?: string;
};

export async function POST(request: Request) {
  try {
    const body = barRequestSchema.parse(await request.json());

    const langInstructionMap: Record<string, string> = {
      Hinglish:
        "Write all explanations in super natural, crisp, conversational Hinglish (Roman Hindi + English) while keeping rap technical terminology in English.",
      English:
        "Write all explanations in sharp, modern, conversational English with clear hip-hop craft terminology.",
      Hindi:
        "Write all explanations in natural, expressive Hindi in Devanagari script (हिन्दी), keeping key hip-hop craft terms readable.",
      Marathi:
        "Write all explanations in natural, conversational Marathi in Devanagari script (मराठी), keeping key hip-hop craft terms clear.",
    };

    const systemPrompt = [
      "You are BARCODE — a Gen-Z hip-hop lyrical intelligence decoder (like Genius Verified meets a technical rap engineer).",
      `LANGUAGE STYLE: ${langInstructionMap[body.targetLanguage] ?? langInstructionMap.Hinglish}`,
      "INTEGRITY: Never invent fake double entendres or subliminals without real textual support from the bar or surrounding lines. If a bar is direct, set deeperMeaning to null and wordplay to [].",
      "Return ONLY valid JSON matching the exact schema requested.",
    ].join("\n");

    const userPrompt = JSON.stringify({
      track: body.title || "Untitled",
      artist: body.artist || "Unknown",
      detectedLanguage: body.language,
      contextBefore: body.prevBars,
      targetBar: {
        barNumber: body.barNumber,
        text: body.barText,
        syllables: body.syllableCount,
        verifiedPhoneticRhymes: body.rhymeHints,
      },
      contextAfter: body.nextBars,
      requiredJsonSchema: {
        vibeTag:
          "Short 2-3 word punchy badge e.g. 'Double Entendre', 'Multisyllabic Pocket', 'Heavy Metaphor', 'Flex Bar', 'Storytelling'",
        literalMeaning: `Clear line-by-line meaning in natural ${body.targetLanguage}`,
        deeperMeaning: `Hidden subtext, emotional weight, or cultural angle in ${body.targetLanguage} (or null if literal)`,
        flowAndCraft: `Sharp ${body.targetLanguage} breakdown of rhyme construction, syllables, internal/multisyllabic pockets, and why this bar sounds tight`,
        wordplay: [
          {
            category:
              "double_entendre | punchline | metaphor | simile | homophone | hindi_english_wordplay | subliminal",
            phrase: "exact phrase from targetBar",
            meaning1: `Literal meaning in ${body.targetLanguage}`,
            meaning2: `Alternative/hidden meaning in ${body.targetLanguage}`,
            explanation: `How the wordplay works in ${body.targetLanguage}`,
          },
        ],
        references: [
          {
            term: "Referenced person, culture, pop-culture, slang, or hip-hop term",
            explanation: `Short ${body.targetLanguage} explanation`,
          },
        ],
        confidence: "high | medium | low",
        confidenceNote: "One short sentence explaining certainty",
      },
    });

    const cacheKey = `bar:${body.targetLanguage}:${body.title.toLowerCase()}:${body.artist.toLowerCase()}:${body.barText.toLowerCase().trim()}`;

    const result = await callTaskLlmJson({
      task: "bar_decode",
      cacheKey,
      systemPrompt,
      userPrompt,
      maxTokens: 900,
      temperature: 0.25,
    });

    const parsed = singleBarResponseSchema.parse(result.json);
    return NextResponse.json({
      ...parsed,
      source: "ai",
      provider: "openrouter",
      modelUsed: result.modelUsed,
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message ?? "Invalid bar decode payload." },
        { status: 400 }
      );
    }
    if (err instanceof FreeRouterError) {
      return NextResponse.json(
        { error: err.message, source: "phonetic_fallback", dailyLimitReached: err.dailyLimitReached },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { error: "Could not decode this bar right now.", source: "phonetic_fallback" },
      { status: 500 }
    );
  }
}
