import { NextResponse } from "next/server";
import { z } from "zod";
import yts from "yt-search";
import { detectLanguage } from "@/lib/analysis/language";
import { phonemesToIpa, tokenizeBarPhonetically } from "@/lib/analysis/phonetics";
import { analyzeRhymes } from "@/lib/analysis/rhymes";
import type { BarRhymeConnection, RhymeGroup } from "@/types/analysis";

const loadSchema = z.object({
  title: z.string().trim().min(1).max(200),
  artist: z.string().trim().max(200).optional().default(""),
  album: z.string().trim().max(200).nullable().optional(),
  durationMs: z.number().nullable().optional(),
  youtubeVideoId: z.string().max(40).nullable().optional(),
  customLyrics: z.string().max(16000).optional(),
});

interface LrcLibTrack {
  id: number;
  trackName?: string;
  artistName?: string;
  albumName?: string;
  duration?: number;
  instrumental?: boolean;
  plainLyrics?: string | null;
  syncedLyrics?: string | null;
}

export interface SyncedBarItem {
  barNumber: number;
  index: number;
  text: string;
  startTimeSec: number | null;
  endTimeSec: number | null;
  syllableCount: number;
  wordCount: number;
  phoneticLine: string;
  endRime: string | null;
  endRhymeSchemeLabel: string | null;
  rhymeConnections: BarRhymeConnection[];
}

interface ParsedLrcLine {
  text: string;
  startTimeSec: number | null;
  endTimeSec: number | null;
}

interface FullTrackMatch {
  videoId: string;
  durationSec: number;
  title: string;
  fallbackIds: string[];
}

interface RawYouTubeCandidate {
  videoId: string;
  title: string;
  authorName: string;
  seconds: number;
}

function cleanTrackTitleForSearch(title: string): string {
  return title
    .replace(/\s*\((?:feat\.?|ft\.?|with|from|official|audio|video|explicit|clean|red bull 64 bars|mtv hustle[^)]*|studio version|raw version|legacy[^)]*|prod\.?[^)]*)[^)]*\)/gi, "")
    .replace(/\s*[-–|]\s*(?:red bull 64 bars|mtv hustle.*|legacy.*|official.*|studio version.*|raw version.*)$/gi, "")
    .replace(/\s*\[[^\]]*\]/g, "")
    .trim();
}

function extractPrimaryArtist(artist: string): string {
  return artist.split(/,|&|×|\bx\b|\bfeat\.?\b|\bft\.?\b/i)[0].trim();
}

function normalizeStr(str: string): string {
  return str.toLowerCase().replace(/[^a-z0-9\u0900-\u097f]+/g, " ").trim();
}

function parseSyncedLrc(lrc: string): ParsedLrcLine[] {
  const lines = lrc.split(/\r?\n/);
  const timed: { time: number; text: string }[] = [];
  const timeTagRegex = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;

  for (const raw of lines) {
    const matches = Array.from(raw.matchAll(timeTagRegex));
    if (matches.length === 0) continue;
    const text = raw.replace(timeTagRegex, "").trim();
    if (!text) continue;

    for (const m of matches) {
      const mins = Number(m[1]);
      const secs = Number(m[2]);
      const fracRaw = m[3] ?? "0";
      const frac = Number(fracRaw) / Math.pow(10, fracRaw.length);
      const time = Number((mins * 60 + secs + frac).toFixed(2));
      timed.push({ time, text });
    }
  }

  timed.sort((a, b) => a.time - b.time);

  return timed.slice(0, 140).map((item, idx) => ({
    text: item.text,
    startTimeSec: item.time,
    endTimeSec: timed[idx + 1] ? timed[idx + 1].time : Number((item.time + 3.5).toFixed(2)),
  }));
}

function parsePlainLyrics(plain: string): ParsedLrcLine[] {
  return plain
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !/^\[[^\]]+\]$/.test(l))
    .slice(0, 140)
    .map((text) => ({
      text,
      startTimeSec: null,
      endTimeSec: null,
    }));
}

function scoreLrcCandidate(
  candidate: LrcLibTrack,
  targetTitle: string,
  targetArtist: string,
  targetDurationSec: number | null
): number {
  if (candidate.instrumental) return -1000;
  const cTitle = normalizeStr(candidate.trackName ?? "");
  const cArtist = normalizeStr(candidate.artistName ?? "");
  if (cTitle.includes("instrumental") || cTitle.includes("karaoke")) return -500;

  let score = 0;
  if (candidate.syncedLyrics && candidate.syncedLyrics.trim().length > 20) score += 60;
  else if (candidate.plainLyrics && candidate.plainLyrics.trim().length > 20) score += 30;
  else return -1000;

  const tNorm = normalizeStr(targetTitle);
  const aNorm = normalizeStr(targetArtist);

  if (cTitle === tNorm) score += 40;
  else if (cTitle.includes(tNorm) || tNorm.includes(cTitle)) score += 24;

  if (aNorm) {
    const primaryArtist = aNorm.split(/,|&|feat|ft|x /)[0].trim();
    if (cArtist === aNorm) score += 35;
    else if (
      cArtist.includes(primaryArtist) ||
      primaryArtist.includes(cArtist) ||
      cTitle.includes(primaryArtist)
    ) {
      score += 22;
    }
  }

  if (targetDurationSec && candidate.duration) {
    const diff = Math.abs(targetDurationSec - candidate.duration);
    if (diff <= 4) score += 15;
    else if (diff <= 15) score += 6;
  }

  return score;
}

/**
 * Fetches candidate YouTube videos with automatic fallback retry (avoids occasional empty yts scrapes).
 */
async function fetchYouTubeCandidates(
  title: string,
  artist: string
): Promise<RawYouTubeCandidate[]> {
  const cleanTitle = cleanTrackTitleForSearch(title);
  const primaryArtist = extractPrimaryArtist(artist);
  const queries = Array.from(
    new Set([
      `${cleanTitle} ${primaryArtist} official audio`.trim(),
      `${cleanTitle} ${primaryArtist} audio`.trim(),
      `${cleanTitle} ${primaryArtist}`.trim(),
    ])
  ).filter(Boolean);

  for (const q of queries) {
    try {
      const result = await Promise.race([
        yts(q),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 7000)),
      ]);
      if (result && Array.isArray(result.videos) && result.videos.length > 0) {
        return result.videos
          .slice(0, 10)
          .filter((v) => Boolean(v.videoId))
          .map((v) => ({
            videoId: v.videoId,
            title: v.title || "",
            authorName: v.author?.name || "",
            seconds: Number(v.seconds || 0),
          }));
      }
    } catch {
      // Try next query variant
    }
  }
  return [];
}

/**
 * Picks the YouTube studio audio / topic track whose duration best matches the LRC & studio track
 * (so music-video cinematic intros don't desync lyrics!).
 */
function pickBestYouTubeTrack(
  candidates: RawYouTubeCandidate[],
  title: string,
  artist: string,
  targetDurationSec: number | null
): FullTrackMatch | null {
  if (candidates.length === 0) return null;

  const cleanTitle = cleanTrackTitleForSearch(title);
  const primaryArtist = extractPrimaryArtist(artist);
  const tNorm = normalizeStr(cleanTitle);
  const aNorm = normalizeStr(primaryArtist);
  const queryHasRemix = /\b(remix|mashup|live|acoustic|slowed)\b/i.test(`${title} ${artist}`);

  const scored = candidates
    .map((v) => {
      const vTitle = normalizeStr(v.title);
      const vAuthor = normalizeStr(v.authorName);
      const secs = v.seconds;

      if (secs < 45 || secs > 720) return { v, score: -1000 };

      let score = 0;
      const titleWords = tNorm.split(" ").filter((w) => w.length >= 2);
      const titleHits =
        titleWords.length > 0
          ? titleWords.filter((w) => vTitle.includes(w)).length / titleWords.length
          : 0;

      if (vTitle.includes(tNorm)) score += 60;
      else if (titleHits >= 0.6) score += Math.round(titleHits * 42);
      else score -= 65; // Never pick a completely different track just because artist/duration match!

      if (aNorm && (vTitle.includes(aNorm) || vAuthor.includes(aNorm))) score += 26;
      if (vAuthor.includes("topic") || vTitle.includes("official audio") || vTitle.includes("studio version")) {
        score += 24;
      } else if (vTitle.includes("audio") || vTitle.includes("lyrics")) {
        score += 12;
      }

      // Avoid unwanted edits/covers/reactions/live recordings
      if (
        /\b(slowed|reverb|karaoke|instrumental|reaction|cover|sped up|8d|ringtone|live|hustle|concert|shorts|breakdown|explained)\b/i.test(
          v.title
        )
      ) {
        score -= 60;
      }

      // Avoid remixes/mashups when user asked for the original track
      if (!queryHasRemix && /\b(remix|mashup)\b/i.test(v.title)) {
        score -= 48;
      }

      // Exact duration matching against studio/LRC duration is CRITICAL for 1:1 vocal sync!
      if (targetDurationSec && secs > 0) {
        const diff = Math.abs(secs - targetDurationSec);
        if (diff <= 2) score += 65;
        else if (diff <= 5) score += 42;
        else if (diff <= 10) score += 20;
        else if (diff <= 20) score += 4;
        else score -= 24;

        // Official music videos with extra intros (>4s longer than studio audio) throw off LRC sync
        if (
          diff > 4 &&
          /\b(official\s+(music\s+)?video|music\s+video|full\s+video)\b/i.test(v.title)
        ) {
          score -= 32;
        }
      } else if (/\b(official\s+(music\s+)?video|music\s+video)\b/i.test(v.title)) {
        // Slightly prefer audio/art tracks even when duration is unknown
        score -= 10;
      }

      return { v, score };
    })
    .filter((x) => x.score > -100)
    .sort((a, b) => b.score - a.score);

  const ordered = scored.length > 0 ? scored.map((s) => s.v) : candidates;
  const best = ordered[0];
  if (!best?.videoId) return null;

  return {
    videoId: best.videoId,
    durationSec: best.seconds,
    title: best.title || title,
    fallbackIds: ordered
      .slice(1, 4)
      .map((c) => c.videoId)
      .filter((id) => id && id !== best.videoId),
  };
}

async function fetchLyricsFromPublicApis(
  title: string,
  artist: string,
  durationMs?: number | null
): Promise<{
  synced: boolean;
  lines: ParsedLrcLine[];
  rawLyrics: string;
  source: "lrclib" | "lyrics.ovh" | "none";
  lrcDurationSec: number | null;
}> {
  const cleanTitle = cleanTrackTitleForSearch(title);
  const bareTitle = cleanTitle.replace(/[^\w\s\u0900-\u097f]/g, " ").replace(/\s+/g, " ").trim();
  const primaryArtist = extractPrimaryArtist(artist);
  const durationSec = durationMs ? Math.round(durationMs / 1000) : null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7500);

  try {
    if (primaryArtist) {
      try {
        const getUrl = `https://lrclib.net/api/get?track_name=${encodeURIComponent(
          cleanTitle
        )}&artist_name=${encodeURIComponent(primaryArtist)}`;
        const getRes = await fetch(getUrl, {
          signal: controller.signal,
          headers: { "User-Agent": "BARCODE-Studio/1.0 (https://barcode.local)" },
        });
        if (getRes.ok) {
          const item = (await getRes.json()) as LrcLibTrack;
          if (!item.instrumental && item.syncedLyrics?.trim()) {
            const lines = parseSyncedLrc(item.syncedLyrics);
            if (lines.length > 0) {
              return {
                synced: true,
                lines,
                rawLyrics: lines.map((l) => l.text).join("\n"),
                source: "lrclib",
                lrcDurationSec: item.duration ? Math.round(item.duration) : null,
              };
            }
          }
        }
      } catch {
        // Fall through
      }
    }

    const searchUrls = Array.from(
      new Set([
        primaryArtist
          ? `https://lrclib.net/api/search?track_name=${encodeURIComponent(
              cleanTitle
            )}&artist_name=${encodeURIComponent(primaryArtist)}`
          : "",
        `https://lrclib.net/api/search?q=${encodeURIComponent(
          `${cleanTitle} ${primaryArtist}`.trim()
        )}`,
        bareTitle && bareTitle !== cleanTitle
          ? `https://lrclib.net/api/search?q=${encodeURIComponent(
              `${bareTitle} ${primaryArtist}`.trim()
            )}`
          : "",
        `https://lrclib.net/api/search?q=${encodeURIComponent(cleanTitle)}`,
      ])
    ).filter(Boolean);

    for (const searchUrl of searchUrls) {
      try {
        const res = await fetch(searchUrl, {
          signal: controller.signal,
          headers: { "User-Agent": "BARCODE-Studio/1.0 (https://barcode.local)" },
        });
        if (!res.ok) continue;
        const list = (await res.json()) as LrcLibTrack[];
        if (!Array.isArray(list) || list.length === 0) continue;

        const ranked = list
          .map((item) => ({
            item,
            score: scoreLrcCandidate(item, cleanTitle, primaryArtist, durationSec),
          }))
          // Require genuine title + artist relevance so unrelated tracks never falsely match
          .filter((x) => x.score >= (primaryArtist ? 75 : 55))
          .sort((a, b) => b.score - a.score);

        const best = ranked[0]?.item;
        if (best) {
          if (best.syncedLyrics?.trim()) {
            const lines = parseSyncedLrc(best.syncedLyrics);
            if (lines.length > 0) {
              return {
                synced: true,
                lines,
                rawLyrics: lines.map((l) => l.text).join("\n"),
                source: "lrclib",
                lrcDurationSec: best.duration ? Math.round(best.duration) : null,
              };
            }
          }
          if (best.plainLyrics?.trim()) {
            const lines = parsePlainLyrics(best.plainLyrics);
            if (lines.length > 0) {
              return {
                synced: false,
                lines,
                rawLyrics: lines.map((l) => l.text).join("\n"),
                source: "lrclib",
                lrcDurationSec: best.duration ? Math.round(best.duration) : null,
              };
            }
          }
        }
      } catch {
        // Next query
      }
    }

    if (primaryArtist) {
      try {
        const ovhUrl = `https://api.lyrics.ovh/v1/${encodeURIComponent(
          primaryArtist
        )}/${encodeURIComponent(cleanTitle)}`;
        const ovhRes = await fetch(ovhUrl, { signal: controller.signal });
        if (ovhRes.ok) {
          const ovhData = (await ovhRes.json()) as { lyrics?: string };
          if (ovhData.lyrics?.trim()) {
            const lines = parsePlainLyrics(ovhData.lyrics);
            if (lines.length > 0) {
              return {
                synced: false,
                lines,
                rawLyrics: lines.map((l) => l.text).join("\n"),
                source: "lyrics.ovh",
                lrcDurationSec: null,
              };
            }
          }
        }
      } catch {
        // Ignore
      }
    }

    return { synced: false, lines: [], rawLyrics: "", source: "none", lrcDurationSec: null };
  } finally {
    clearTimeout(timeout);
  }
}

export async function POST(request: Request) {
  try {
    const body = loadSchema.parse(await request.json());
    const targetDurationSec = body.durationMs ? Math.round(body.durationMs / 1000) : null;
    const isCustomOnly = Boolean(body.customLyrics && body.customLyrics.trim().length > 0);

    // Fetch YouTube candidates AND synced lyrics in parallel, then pick the YouTube track matching LRC duration!
    const [ytCandidates, lyricsResult] = await Promise.all([
      body.youtubeVideoId || isCustomOnly
        ? Promise.resolve<RawYouTubeCandidate[]>([])
        : fetchYouTubeCandidates(body.title, body.artist),
      isCustomOnly
        ? Promise.resolve({
            synced: false,
            lines: parsePlainLyrics(body.customLyrics!),
            rawLyrics: parsePlainLyrics(body.customLyrics!).map((l) => l.text).join("\n"),
            source: "custom" as const,
            lrcDurationSec: null,
          })
        : fetchLyricsFromPublicApis(body.title, body.artist, body.durationMs),
    ]);

    const effectiveDurationSec = lyricsResult.lrcDurationSec ?? targetDurationSec;
    const ytMatch: FullTrackMatch | null = body.youtubeVideoId
      ? {
          videoId: body.youtubeVideoId,
          durationSec: effectiveDurationSec ?? 0,
          title: body.title,
          fallbackIds: [],
        }
      : isCustomOnly
      ? null
      : pickBestYouTubeTrack(ytCandidates, body.title, body.artist, effectiveDurationSec);

    const { synced, lines, rawLyrics, source: lyricsSource } = lyricsResult;

    if (lines.length === 0) {
      return NextResponse.json({
        foundLyrics: false,
        synced: false,
        lyricsSource: "none",
        youtubeVideoId: ytMatch?.videoId ?? null,
        youtubeFallbackIds: ytMatch?.fallbackIds ?? [],
        youtubeDurationSec: ytMatch?.durationSec ?? null,
        bars: [],
        rhymeGroups: [],
        metrics: null,
        language: null,
        rawLyrics: "",
      });
    }

    const language = detectLanguage(rawLyrics, "Auto-detect");
    const preferHindi =
      language.detectedLanguage.includes("Hindi") ||
      language.detectedLanguage.includes("Hinglish");

    const tokenizedBars = lines.map((line, idx) => ({
      barIndex: idx,
      text: line.text,
      tokens: tokenizeBarPhonetically(line.text, preferHindi),
    }));

    const rhymeAnalysis = analyzeRhymes(tokenizedBars);

    const bars: SyncedBarItem[] = tokenizedBars.map((tb, idx) => {
      const syllableCount = tb.tokens.reduce((acc, t) => acc + t.syllableCount, 0);
      const endTok = tb.tokens[tb.tokens.length - 1];
      const phoneticLine = tb.tokens
        .map((t) => phonemesToIpa(t.phonetic ? t.phonetic.split(" ") : []))
        .filter(Boolean)
        .join(" ");

      return {
        barNumber: idx + 1,
        index: idx,
        text: tb.text,
        startTimeSec: lines[idx].startTimeSec,
        endTimeSec: lines[idx].endTimeSec,
        syllableCount,
        wordCount: tb.tokens.length,
        phoneticLine: phoneticLine ? `/${phoneticLine}/` : "",
        endRime: endTok?.rime ? `/${phonemesToIpa(endTok.rime.split(" "))}/` : null,
        endRhymeSchemeLabel: rhymeAnalysis.endRhymeSchemeLabels[idx] ?? null,
        rhymeConnections: rhymeAnalysis.barConnections.get(idx) ?? [],
      };
    });

    const totalWords = bars.reduce((sum, b) => sum + b.wordCount, 0);
    const totalSyllables = bars.reduce((sum, b) => sum + b.syllableCount, 0);

    return NextResponse.json({
      foundLyrics: true,
      synced,
      lyricsSource,
      youtubeVideoId: ytMatch?.videoId ?? null,
      youtubeFallbackIds: ytMatch?.fallbackIds ?? [],
      youtubeDurationSec: ytMatch?.durationSec ?? null,
      language,
      bars,
      rhymeGroups: rhymeAnalysis.rhymeGroups as RhymeGroup[],
      detectedHomophones: rhymeAnalysis.detectedHomophones,
      metrics: {
        totalBars: bars.length,
        totalWords,
        totalSyllables,
        rhymeDensity: rhymeAnalysis.rhymeDensity,
        internalRhymeCount: rhymeAnalysis.internalRhymeCount,
        multisyllabicRhymeCount: rhymeAnalysis.multisyllabicRhymeCount,
        compoundRhymeCount: rhymeAnalysis.compoundRhymeCount,
        avgSyllablesPerBar:
          bars.length > 0 ? Number((totalSyllables / bars.length).toFixed(1)) : 0,
        rhymeGroupCount: rhymeAnalysis.rhymeGroups.length,
        endRhymeScheme: rhymeAnalysis.endRhymeSchemeString,
      },
      rawLyrics,
    });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message ?? "Invalid song load request." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Could not load lyrics for this track." },
      { status: 500 }
    );
  }
}
