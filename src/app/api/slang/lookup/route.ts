import { NextResponse } from "next/server";
import { z } from "zod";
import { callTaskLlmJson, FreeRouterError } from "@/lib/analysis/openrouter-free";

const slangReqSchema = z.object({
  term: z.string().trim().min(1).max(80),
  contextBar: z.string().max(400).optional().default(""),
  artist: z.string().max(120).optional().default(""),
});

const slangResSchema = z.object({
  term: z.string(),
  meaning: z.string(),
  origin: z.string(),
  example: z.string(),
  category: z
    .enum(["desi_hiphop", "global_rap", "hindi_slang", "pop_culture"])
    .catch("desi_hiphop"),
});

export async function POST(request: Request) {
  try {
    const body = slangReqSchema.parse(await request.json());
    const normalized = body.term
      .toLowerCase()
      .replace(/[^a-z0-9\u0900-\u097f\s]/g, "")
      .trim();

    const result = await callTaskLlmJson({
      task: "slang_lookup",
      cacheKey: `slang:${normalized}`,
      systemPrompt:
        "You are BARCODE's hip-hop slang & cultural reference lexicographer. Explain slang, Desi Hip-Hop words, or pop-culture name-drops concisely in natural Hinglish. Return ONLY valid JSON with keys: term, meaning, origin, example, category (desi_hiphop | global_rap | hindi_slang | pop_culture).",
      userPrompt: JSON.stringify({
        term: body.term,
        contextBar: body.contextBar,
        artist: body.artist,
      }),
      maxTokens: 420,
      temperature: 0.2,
    });

    const parsed = slangResSchema.parse(result.json);
    return NextResponse.json({
      ...parsed,
      normalized,
      source: "ai",
      modelUsed: result.modelUsed,
      addedAt: new Date().toISOString(),
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: "Enter a valid word or slang term." }, { status: 400 });
    }
    if (err instanceof FreeRouterError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Could not look up slang term." }, { status: 500 });
  }
}
