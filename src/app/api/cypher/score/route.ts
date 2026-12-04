import { NextResponse } from "next/server";
import { z } from "zod";
import { callTaskLlmJson, FreeRouterError } from "@/lib/analysis/openrouter-free";

const cypherReqSchema = z.object({
  verse: z.string().trim().min(10, "Write at least 2 bars to score.").max(4000),
});

const cypherResSchema = z.object({
  punchlineScore: z.number().min(1).max(10),
  verdict: z.string(),
  bestBar: z.string(),
  improvementTip: z.string(),
});

export async function POST(request: Request) {
  try {
    const { verse } = cypherReqSchema.parse(await request.json());

    const result = await callTaskLlmJson({
      task: "cypher_score",
      cacheKey: `cypher:${verse.toLowerCase().replace(/\s+/g, " ").trim().slice(0, 320)}`,
      systemPrompt:
        "You are a sharp Desi Hip-Hop cypher coach. Rate the user's rap verse honestly in natural Hinglish. Return ONLY valid JSON with keys: punchlineScore (number 1-10 with 1 decimal), verdict (short punchy Hinglish reaction), bestBar (exact strongest line from the verse), improvementTip (ONE specific actionable Hinglish tip to level up rhyme/wordplay/flow).",
      userPrompt: verse,
      maxTokens: 450,
      temperature: 0.3,
    });

    const parsed = cypherResSchema.parse(result.json);
    return NextResponse.json({
      ...parsed,
      modelUsed: result.modelUsed,
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message ?? "Write at least 2 bars." },
        { status: 400 }
      );
    }
    if (err instanceof FreeRouterError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Could not score verse." }, { status: 500 });
  }
}
