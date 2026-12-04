import { NextResponse } from "next/server";
import { getFreeRouterStatus } from "@/lib/analysis/openrouter-free";

export async function GET() {
  const aiRouter = await getFreeRouterStatus();

  return NextResponse.json({
    status: "ok",
    app: "BARCODE",
    phoneticEngine: {
      available: true,
      supportedScripts: [
        "English (G2P + Phonetic Lexicon)",
        "Hindi (Devanagari Unicode)",
        "Hindi (Romanized)",
        "Hinglish / Code-switched",
      ],
    },
    semanticEngine: aiRouter,
    catalogs: {
      itunesMultiRegion: true,
      lrclibSyncedLyrics: true,
      youtubeFullAudio: true,
      indianRapShows: true,
    },
  });
}
