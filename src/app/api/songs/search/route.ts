import { NextResponse } from "next/server";
import { z } from "zod";
import yts from "yt-search";

const schema = z.object({
  query: z.string().trim().min(1, "Type a song or artist name.").max(160),
});

interface ITunesItem {
  wrapperType?: string;
  artistId?: number;
  trackId?: number;
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  releaseDate?: string;
  trackTimeMillis?: number;
  primaryGenreName?: string;
  artworkUrl100?: string;
  previewUrl?: string;
}

interface LrcLibItem {
  id: number;
  trackName?: string;
  artistName?: string;
  albumName?: string;
  duration?: number;
  instrumental?: boolean;
  syncedLyrics?: string | null;
  plainLyrics?: string | null;
}

export interface ArtistMatchResult {
  id: string;
  name: string;
  genre: string | null;
}

export interface PlayableSongResult {
  id: string;
  title: string;
  artist: string;
  album: string | null;
  releaseYear: number | null;
  durationMs: number | null;
  genre: string | null;
  artworkUrl: string | null;
  previewUrl: string | null;
  hasSyncedLyrics?: boolean;
  youtubeVideoId?: string | null;
}

function upscaleArtwork(url?: string): string | null {
  if (!url) return null;
  return url.replace(/100x100bb\.(jpg|png|webp)$/i, "600x600bb.$1");
}

function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/\$/g, "s")
    .replace(/[^a-z0-9\u0900-\u097f]+/g, " ")
    .trim();
}

function cleanTrackName(raw: string): string {
  return raw
    .replace(/\s*\((?:official|audio|video|lyric|lyrics|explicit|clean|prod\.?[^)]*)\)/gi, "")
    .replace(/\s*\|.*$/g, "")
    .trim();
}

function isUnwantedEdit(title: string, query: string): boolean {
  const lt = title.toLowerCase();
  const lq = query.toLowerCase();
  if (!lq.includes("instrumental") && lt.includes("instrumental")) return true;
  if (!lq.includes("karaoke") && lt.includes("karaoke")) return true;
  if (!lq.includes("slowed") && lt.includes("slowed")) return true;
  if (!lq.includes("reverb") && lt.includes("reverb")) return true;
  if (!lq.includes("remix") && /\bx\b.*(remix|mashup|edit)/i.test(lt)) return true;
  if (!lq.includes("reaction") && lt.includes("reaction")) return true;
  return false;
}

function scoreSongRelevance(
  song: PlayableSongResult,
  rawQuery: string,
  sourceBoost: number
): number {
  const qNorm = norm(rawQuery);
  const tNorm = norm(song.title);
  const aNorm = norm(song.artist);
  const qTokens = qNorm.split(" ").filter((t) => t.length >= 2);

  let score = sourceBoost;

  // Exact or strong artist/title match
  if (tNorm === qNorm) score += 70;
  else if (aNorm === qNorm) score += 62;
  else if (tNorm.startsWith(qNorm)) score += 45;
  else if (aNorm.startsWith(qNorm)) score += 44;
  else if (tNorm.includes(qNorm)) score += 32;
  else if (aNorm.includes(qNorm)) score += 34;

  // Token overlap across combined title + artist
  const combined = `${tNorm} ${aNorm}`;
  if (qTokens.length > 0) {
    let hits = 0;
    for (const tok of qTokens) {
      if (combined.includes(tok)) hits += 1;
    }
    score += (hits / qTokens.length) * 35;
  }

  // Prefer songs with official cover art and synced lyrics
  if (song.artworkUrl) score += 10;
  if (song.hasSyncedLyrics) score += 14;

  // Demote obvious mashups/knockoff beatmakers when original wasn't asked for
  if (
    /\b(mashup|type beat|beats|musick|lofi|8d|ringtone|tribute|karaoke|slowed|reverb|cover)\b/i.test(
      `${song.title} ${song.artist}`
    ) &&
    !/(mashup|remix|beat|lofi|slowed|cover)/i.test(rawQuery)
  ) {
    score -= 32;
  }

  return score;
}

async function fetchJsonWithTimeout<T>(url: string, ms: number, headers?: Record<string, string>): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const res = await fetch(url, { signal: controller.signal, headers });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function POST(request: Request) {
  try {
    const { query } = schema.parse(await request.json());
    const encoded = encodeURIComponent(query);
    const lrcHeaders = { "User-Agent": "BARCODE-Studio/1.0 (https://barcode.local)" };

    // Query ALL catalogs in parallel: iTunes India + iTunes US + Artist entities + LRCLIB synced catalog
    const [inSongs, usSongs, inArtists, usArtists, lrcResults] = await Promise.all([
      fetchJsonWithTimeout<{ results?: ITunesItem[] }>(
        `https://itunes.apple.com/search?term=${encoded}&country=IN&entity=song&limit=15`,
        4500
      ),
      fetchJsonWithTimeout<{ results?: ITunesItem[] }>(
        `https://itunes.apple.com/search?term=${encoded}&country=US&entity=song&limit=15`,
        4500
      ),
      fetchJsonWithTimeout<{ results?: ITunesItem[] }>(
        `https://itunes.apple.com/search?term=${encoded}&country=IN&entity=musicArtist&limit=4`,
        3500
      ),
      fetchJsonWithTimeout<{ results?: ITunesItem[] }>(
        `https://itunes.apple.com/search?term=${encoded}&country=US&entity=musicArtist&limit=4`,
        3500
      ),
      fetchJsonWithTimeout<LrcLibItem[]>(
        `https://lrclib.net/api/search?q=${encoded}`,
        4500,
        lrcHeaders
      ),
    ]);

    // 1. Collect matching Artists (deduped & relevance-filtered)
    const artistMap = new Map<string, { artist: ArtistMatchResult; score: number }>();
    const artistIdsToLookup: { id: number; country: string }[] = [];
    const qNorm = norm(query);
    const qTokens = qNorm.split(" ").filter((t) => t.length >= 2);

    const scoreArtistMatch = (name: string): number => {
      const aKey = norm(name);
      if (!aKey) return 0;
      if (aKey === qNorm) return 100;
      if (aKey.startsWith(qNorm) || qNorm.startsWith(aKey)) return 82;
      if (aKey.includes(qNorm) || qNorm.includes(aKey)) return 68;
      if (qTokens.length > 0) {
        const hits = qTokens.filter((t) => aKey.includes(t)).length;
        if (hits > 0) return Math.round((hits / qTokens.length) * 55);
      }
      return 0;
    };

    for (const [list, country] of [
      [inArtists?.results ?? [], "IN"],
      [usArtists?.results ?? [], "US"],
    ] as const) {
      for (const a of list) {
        if (!a.artistName || !a.artistId) continue;
        const aKey = norm(a.artistName);
        if (!aKey) continue;
        const aScore = scoreArtistMatch(a.artistName);
        if (aScore < 40) continue;
        if (!artistMap.has(aKey)) {
          artistMap.set(aKey, {
            artist: {
              id: String(a.artistId),
              name: a.artistName,
              genre: a.primaryGenreName ?? null,
            },
            score: aScore,
          });
          // If query strongly matches this artist name, also fetch their top catalog songs via iTunes lookup!
          if (artistIdsToLookup.length < 2 && aScore >= 65) {
            artistIdsToLookup.push({ id: a.artistId, country });
          }
        }
      }
    }

    // Fetch exact artist catalog songs if an artist matched directly (fixes missing artist discographies!)
    const artistCatalogSongs: ITunesItem[] = [];
    if (artistIdsToLookup.length > 0) {
      const lookups = await Promise.all(
        artistIdsToLookup.map((a) =>
          fetchJsonWithTimeout<{ results?: ITunesItem[] }>(
            `https://itunes.apple.com/lookup?id=${a.id}&country=${a.country}&entity=song&limit=12`,
            3500
          )
        )
      );
      for (const l of lookups) {
        for (const item of l?.results ?? []) {
          if (item.wrapperType === "track" && item.trackName && item.artistName) {
            artistCatalogSongs.push(item);
          }
        }
      }
    }

    // 2. Merge & rank songs across iTunes IN, iTunes US, Artist Lookup, and LRCLIB
    const candidates = new Map<string, { song: PlayableSongResult; score: number }>();

    const addCandidate = (song: PlayableSongResult, sourceBoost: number) => {
      if (!song.title.trim() || !song.artist.trim()) return;
      if (isUnwantedEdit(song.title, query)) return;

      const primaryArtist = norm(song.artist.split(/,|&|feat\.?|ft\.?/i)[0] ?? song.artist);
      const dedupeKey = `${norm(cleanTrackName(song.title))}::${primaryArtist}`;
      const score = scoreSongRelevance(song, query, sourceBoost);

      const existing = candidates.get(dedupeKey);
      if (!existing) {
        candidates.set(dedupeKey, { song, score });
      } else {
        // Merge best fields (keep iTunes artwork/preview + LRCLIB synced flag!)
        const merged: PlayableSongResult = {
          ...existing.song,
          artworkUrl: existing.song.artworkUrl ?? song.artworkUrl,
          previewUrl: existing.song.previewUrl ?? song.previewUrl,
          album: existing.song.album ?? song.album,
          releaseYear: existing.song.releaseYear ?? song.releaseYear,
          durationMs: existing.song.durationMs ?? song.durationMs,
          hasSyncedLyrics: Boolean(existing.song.hasSyncedLyrics || song.hasSyncedLyrics),
          youtubeVideoId: existing.song.youtubeVideoId ?? song.youtubeVideoId,
        };
        candidates.set(dedupeKey, {
          song: merged,
          score: Math.max(existing.score, score) + (song.hasSyncedLyrics ? 8 : 0),
        });
      }
    };

    const ingestItunesList = (list: ITunesItem[], boost: number) => {
      for (const item of list) {
        if (!item.trackName || !item.artistName) continue;
        addCandidate(
          {
            id: String(item.trackId ?? `${item.trackName}-${item.artistName}`),
            title: item.trackName,
            artist: item.artistName,
            album: item.collectionName ?? null,
            releaseYear: item.releaseDate
              ? new Date(item.releaseDate).getUTCFullYear()
              : null,
            durationMs: item.trackTimeMillis ?? null,
            genre: item.primaryGenreName ?? null,
            artworkUrl: upscaleArtwork(item.artworkUrl100),
            previewUrl: item.previewUrl ?? null,
          },
          boost
        );
      }
    };

    ingestItunesList(artistCatalogSongs, 26);
    ingestItunesList(inSongs?.results ?? [], 22);
    ingestItunesList(usSongs?.results ?? [], 18);

    // Ingest LRCLIB tracks (catches songs missing from Apple Music like Khatta Flow - Seedhe Maut!)
    for (const lrc of (lrcResults ?? []).slice(0, 12)) {
      if (lrc.instrumental || !lrc.trackName || !lrc.artistName) continue;
      if (!lrc.syncedLyrics && !lrc.plainLyrics) continue;
      const cleanedTitle = cleanTrackName(lrc.trackName);
      // Strip redundant "Artist - Title" prefix common in LRCLIB entries
      const artistPrefix = `${lrc.artistName.toLowerCase()} - `;
      const displayTitle = cleanedTitle.toLowerCase().startsWith(artistPrefix)
        ? cleanedTitle.slice(artistPrefix.length).trim()
        : cleanedTitle;

      addCandidate(
        {
          id: `lrc-${lrc.id}`,
          title: displayTitle || lrc.trackName,
          artist: lrc.artistName,
          album: lrc.albumName ?? null,
          releaseYear: null,
          durationMs: lrc.duration ? Math.round(lrc.duration * 1000) : null,
          genre: null,
          artworkUrl: null,
          previewUrl: null,
          hasSyncedLyrics: Boolean(lrc.syncedLyrics),
        },
        lrc.syncedLyrics ? 20 : 10
      );
    }

    // 3. YouTube fallback when catalog matches are sparse or for underground/YouTube-only tracks
    let rankedSongs = Array.from(candidates.values()).sort((a, b) => b.score - a.score);
    const hasStrongMatch = rankedSongs.some((r) => r.score >= 55);

    if (rankedSongs.length < 6 || !hasStrongMatch) {
      try {
        const ytRes = await Promise.race([
          yts(`${query} official song`),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 3500)),
        ]);
        for (const v of ytRes?.videos?.slice(0, 5) ?? []) {
          if (!v.videoId || !v.title || v.seconds < 60 || v.seconds > 600) continue;
          if (isUnwantedEdit(v.title, query)) continue;
          const parts = v.title.split(/\s+[-–|:]\s+/).map((p) => p.trim()).filter(Boolean);
          // Handle Indian label/show titles like "SLANG BADSHA (STUDIO VERSION) | PRATHAMESH | LEGACY"
          const looksLikeTitleFirst =
            parts.length >= 2 &&
            (/\((?:studio version|raw version|official|red bull 64 bars|mtv hustle)/i.test(parts[0]) ||
              parts.length >= 3);
          const ytTitle =
            parts.length >= 2
              ? cleanTrackName(looksLikeTitleFirst ? parts[0] : parts[1])
              : cleanTrackName(v.title);
          const ytArtist =
            parts.length >= 2
              ? (looksLikeTitleFirst ? parts[1] : parts[0])
              : v.author?.name || "YouTube Track";
          addCandidate(
            {
              id: `yt-${v.videoId}`,
              title: ytTitle || v.title,
              artist: ytArtist,
              album: null,
              releaseYear: null,
              durationMs: v.seconds * 1000,
              genre: null,
              artworkUrl: `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`,
              previewUrl: null,
              youtubeVideoId: v.videoId,
            },
            14
          );
        }
        rankedSongs = Array.from(candidates.values()).sort((a, b) => b.score - a.score);
      } catch {
        // Ignore YouTube fallback error cleanly
      }
    }

    // Also derive artist pills from top songs if iTunes artist entity returned empty or missed collaborators
    for (const r of rankedSongs.slice(0, 10)) {
      const splitArtists = r.song.artist
        .split(/,|&|\bfeat\.?\b|\bft\.?\b|×/i)
        .map((s) => s.trim())
        .filter(Boolean);
      for (const primary of splitArtists) {
        const pKey = norm(primary);
        if (!pKey || artistMap.has(pKey)) continue;
        const pScore = scoreArtistMatch(primary);
        if (pScore >= 45) {
          artistMap.set(pKey, {
            artist: { id: `a-${pKey}`, name: primary, genre: r.song.genre },
            score: pScore,
          });
        }
      }
    }

    const artists = Array.from(artistMap.values())
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map((entry) => entry.artist);
    const songs = rankedSongs.slice(0, 16).map((r) => r.song);

    return NextResponse.json({ songs, artists });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: err.issues[0]?.message ?? "Enter a song or artist name." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Song catalog search is temporarily unavailable.", songs: [], artists: [] },
      { status: 502 }
    );
  }
}
