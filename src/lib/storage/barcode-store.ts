import type { SyncedBarItem } from "@/app/api/songs/load/route";
import type { SingleBarBreakdown } from "@/app/api/analyze/bar/route";
import type { PlayableSongResult } from "@/app/api/songs/search/route";
import type { LanguageDetectionResult, RhymeGroup } from "@/types/analysis";

export type DecodeLanguage = "Hinglish" | "English" | "Hindi" | "Marathi";

export interface SavedVaultBar {
  id: string;
  songId: string;
  songTitle: string;
  artist: string;
  artworkUrl: string | null;
  barNumber: number;
  barText: string;
  meaning?: string;
  deeperMeaning?: string | null;
  vibeTag?: string;
  wordplayType?: string;
  rhymeDensity?: number;
  savedAt: string;
}

export interface SlangDictionaryEntry {
  term: string;
  normalized: string;
  meaning: string;
  origin: string;
  example: string;
  category: "desi_hiphop" | "global_rap" | "hindi_slang" | "pop_culture";
  source: "seed" | "ai";
  addedAt: string;
}

export interface CachedAnalyzedSong {
  song: PlayableSongResult;
  foundLyrics: boolean;
  synced: boolean;
  lyricsSource: string;
  youtubeVideoId: string | null;
  youtubeDurationSec: number | null;
  language: LanguageDetectionResult | null;
  bars: SyncedBarItem[];
  rhymeGroups: RhymeGroup[];
  metrics: {
    totalBars: number;
    rhymeDensity: number;
    internalRhymeCount: number;
    multisyllabicRhymeCount: number;
    avgSyllablesPerBar: number;
    rhymeGroupCount: number;
    endRhymeScheme: string;
  } | null;
  cachedAt: string;
}

export interface DailyGameState {
  lastPlayedDate: string | null;
  streak: number;
  bestStreak: number;
  todayCompleted: boolean;
  todayAnswers: ("correct" | "wrong" | "pending")[];
  todayDateKey: string;
}

const VAULT_KEY = "barcode_vault_bars_v1";
const SLANG_KEY = "barcode_slang_dict_v1";
const BAR_DECODE_CACHE_KEY = "barcode_bar_decodes_v2";
const SONGS_CACHE_KEY = "barcode_analyzed_songs_v1";
const OFFSETS_KEY = "barcode_lrc_offsets_v1";
const GAME_KEY = "barcode_daily_game_v1";

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function safeRead<T>(key: string, fallback: T): T {
  if (!isBrowser()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

// ---------- SEEDED DESI & GLOBAL HIP-HOP SLANG DICTIONARY ----------
export const SEED_SLANG_DICTIONARY: SlangDictionaryEntry[] = [
  {
    term: "Namastute",
    normalized: "namastute",
    meaning: "Sanskrit respectful bow/salutation ('I bow to you'); flipped by Seedhe Maut as a deadly flex forcing rivals to bow to death/their pen.",
    origin: "Sanskrit (नमस्तुते) · Desi Hip-Hop",
    example: "Aur shradhdha se bole Seedhe Maut namastute.",
    category: "desi_hiphop",
    source: "seed",
    addedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    term: "Kalam",
    normalized: "kalam",
    meaning: "Pen — in Desi Hip-Hop, represents a rapper's lyrical weapon, writing skill, and craft.",
    origin: "Urdu / Hindi (कलम)",
    example: "Kalam jale, dard dukhe.",
    category: "desi_hiphop",
    source: "seed",
    addedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    term: "Marham",
    normalized: "marham",
    meaning: "Healing balm or ointment; metaphorically used for music/lyrics that heal street or emotional scars.",
    origin: "Urdu / Persian (मरहम)",
    example: "Marham bane aashvaasan, andhvishwasi bharam toote.",
    category: "hindi_slang",
    source: "seed",
    addedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    term: "Bharam",
    normalized: "bharam",
    meaning: "Illusion, delusion, or false ego/reputation that a rapper shatters with truth.",
    origin: "Hindi / Sanskrit (भ्रम)",
    example: "Andhvishwasi bharam toote.",
    category: "hindi_slang",
    source: "seed",
    addedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    term: "Nastik",
    normalized: "nastik",
    meaning: "Atheist / non-believer; used in rap wordplay to say even doubters start believing once they witness the rapper's craft.",
    origin: "Sanskrit / Hindi (नास्तिक)",
    example: "Karam jale nastik, de tera bhai darshan, banadu aastik.",
    category: "hindi_slang",
    source: "seed",
    addedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    term: "Aastik",
    normalized: "aastik",
    meaning: "Believer / devotee; paired with 'nastik' to show converting skeptics into fans.",
    origin: "Sanskrit / Hindi (आस्तिक)",
    example: "De tera bhai darshan, banadu aastik.",
    category: "hindi_slang",
    source: "seed",
    addedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    term: "Nanchaku",
    normalized: "nanchaku",
    meaning: "Nunchucks — martial arts weapon symbolizing rapid, lethal back-and-forth flow switches.",
    origin: "Japanese (Nunchaku) · DHH",
    example: "Nanchaku ghumata mic pe jaise Bruce Lee.",
    category: "desi_hiphop",
    source: "seed",
    addedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    term: "Beef",
    normalized: "beef",
    meaning: "Public lyrical rivalry or feud between two rappers played out through diss tracks.",
    origin: "US Hip-Hop (1980s NYC)",
    example: "Bolre hai KR$NA ki hype toh bas beef se aayi thi.",
    category: "global_rap",
    source: "seed",
    addedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    term: "Hype",
    normalized: "hype",
    meaning: "Buzz, momentum, or public attention around an artist — often contrasted against real skill.",
    origin: "Global Hip-Hop",
    example: "Bolre hai hype khatam hori hai bro.",
    category: "global_rap",
    source: "seed",
    addedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    term: "Bars",
    normalized: "bars",
    meaning: "Lines of rap lyrics (literally musical measures), especially clever punchlines or wordplay-heavy lines.",
    origin: "Hip-Hop Craft",
    example: "Har bar mein triple entendre, koi match nahi.",
    category: "global_rap",
    source: "seed",
    addedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    term: "Bantai",
    normalized: "bantai",
    meaning: "Mumbai street slang for 'bro', 'homie', or 'buddy', popularized across India by Gully rap.",
    origin: "Mumbai Bambaiya Slang",
    example: "Machayenge bantai, gully se seedha top pe.",
    category: "desi_hiphop",
    source: "seed",
    addedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    term: "Gully",
    normalized: "gully",
    meaning: "Narrow street / neighborhood alley — represents authentic underground street roots in Indian hip-hop.",
    origin: "Hindi (गली) · Mumbai Hip-Hop",
    example: "3:59 AM, gully se aaya main bahar.",
    category: "desi_hiphop",
    source: "seed",
    addedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    term: "Subliminal",
    normalized: "subliminal",
    meaning: "An indirect diss aimed at another rapper without naming them explicitly, using coded references.",
    origin: "Hip-Hop Diss Culture",
    example: "Subliminal shots chhode bina naam liye.",
    category: "global_rap",
    source: "seed",
    addedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    term: "Cypher",
    normalized: "cypher",
    meaning: "A circle of MCs taking turns freestyling or spitting verses over a looping beat.",
    origin: "Five-Percent Nation / NYC Hip-Hop",
    example: "Delhi ke cypher mein kalam ki dhaar test hoti hai.",
    category: "global_rap",
    source: "seed",
    addedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    term: "DHH",
    normalized: "dhh",
    meaning: "Desi Hip-Hop — the South Asian rap scene spanning India, Pakistan, Nepal, and the diaspora.",
    origin: "South Asian Hip-Hop Community",
    example: "DHH mein lyricism ka bar sky-high hai.",
    category: "desi_hiphop",
    source: "seed",
    addedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    term: "Cap",
    normalized: "cap",
    meaning: "Lying, exaggerating, or faking clout ('no cap' means 100% honest, no lie).",
    origin: "Atlanta / AAVE Slang",
    example: "No cap, har verse studio mein ek take mein.",
    category: "global_rap",
    source: "seed",
    addedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    term: "Flex",
    normalized: "flex",
    meaning: "Showing off wealth, skill, achievements, or lyrical dominance.",
    origin: "Hip-Hop / AAVE",
    example: "Ye flex nahi, bas facts hai mere catalog ke.",
    category: "global_rap",
    source: "seed",
    addedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    term: "GOAT",
    normalized: "goat",
    meaning: "Greatest Of All Time — coined in hip-hop by LL Cool J and used for top-tier MCs.",
    origin: "Hip-Hop / Muhammad Ali & LL Cool J",
    example: "GOAT debate mein naam bina puche aata hai.",
    category: "global_rap",
    source: "seed",
    addedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    term: "Aashvaasan",
    normalized: "aashvaasan",
    meaning: "Assurance or consolation; used ironically or emotionally when words act as comfort.",
    origin: "Sanskrit / Hindi (आश्वासन)",
    example: "Marham bane aashvaasan, andhvishwasi bharam toote.",
    category: "hindi_slang",
    source: "seed",
    addedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    term: "Darshan",
    normalized: "darshan",
    meaning: "Auspicious sight/appearance of a deity — flipped as a god-tier rap flex when stepping on the mic.",
    origin: "Sanskrit / Hindi (दर्शन)",
    example: "De tera bhai darshan, banadu aastik.",
    category: "desi_hiphop",
    source: "seed",
    addedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    term: "Tera Bhai",
    normalized: "tera bhai",
    meaning: "Signature Delhi / Seedhe Maut self-referential catchphrase ('your brother' — confident big-brother swagger).",
    origin: "Delhi Slang · Seedhe Maut",
    example: "Tera bhai Seedhe Maut!",
    category: "desi_hiphop",
    source: "seed",
    addedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    term: "Ghostwriter",
    normalized: "ghostwriter",
    meaning: "Someone secretly hired to write lyrics for another rapper — a major taboo in pure hip-hop.",
    origin: "Hip-Hop Culture",
    example: "Khud likhta hun har line, koi ghostwriter nahi.",
    category: "global_rap",
    source: "seed",
    addedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    term: "808",
    normalized: "808",
    meaning: "The iconic booming Roland TR-808 sub-bass drum that defines modern trap and hip-hop production.",
    origin: "Roland TR-808 Drum Machine (1980)",
    example: "808s rattle the trunk when the hook drops.",
    category: "global_rap",
    source: "seed",
    addedAt: "2026-01-01T00:00:00.000Z",
  },
  {
    term: "Moshpit",
    normalized: "moshpit",
    meaning: "High-energy chaotic crowd pit at live hip-hop shows — signature of Seedhe Maut and Travis Scott gigs.",
    origin: "Punk / Live Rap Culture",
    example: "Beat drop hote hi poora venue moshpit ban gaya.",
    category: "pop_culture",
    source: "seed",
    addedAt: "2026-01-01T00:00:00.000Z",
  },
];

// ---------- VAULT STORAGE ----------
export function loadVaultBars(): SavedVaultBar[] {
  return safeRead<SavedVaultBar[]>(VAULT_KEY, []);
}

export function isBarInVault(songId: string, barNumber: number): boolean {
  return loadVaultBars().some((b) => b.songId === songId && b.barNumber === barNumber);
}

export function toggleVaultBar(item: Omit<SavedVaultBar, "id" | "savedAt">): {
  saved: boolean;
  items: SavedVaultBar[];
} {
  const existing = loadVaultBars();
  const idx = existing.findIndex(
    (b) => b.songId === item.songId && b.barNumber === item.barNumber
  );
  if (idx >= 0) {
    const next = existing.filter((_, i) => i !== idx);
    safeWrite(VAULT_KEY, next);
    return { saved: false, items: next };
  }
  const entry: SavedVaultBar = {
    ...item,
    id: `vlt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    savedAt: new Date().toISOString(),
  };
  const next = [entry, ...existing].slice(0, 120);
  safeWrite(VAULT_KEY, next);
  return { saved: true, items: next };
}

export function removeVaultBar(id: string): SavedVaultBar[] {
  const next = loadVaultBars().filter((b) => b.id !== id);
  safeWrite(VAULT_KEY, next);
  return next;
}

// ---------- SLANG DICTIONARY STORAGE ----------
export function loadSlangDictionary(): SlangDictionaryEntry[] {
  const stored = safeRead<SlangDictionaryEntry[]>(SLANG_KEY, []);
  const map = new Map<string, SlangDictionaryEntry>();
  for (const s of SEED_SLANG_DICTIONARY) {
    map.set(s.normalized, s);
  }
  for (const s of stored) {
    map.set(s.normalized, s);
  }
  return Array.from(map.values());
}

export function lookupLocalSlang(term: string): SlangDictionaryEntry | null {
  const norm = term.toLowerCase().replace(/[^a-z0-9\u0900-\u097f\s]/g, "").trim();
  if (!norm) return null;
  const dict = loadSlangDictionary();
  return dict.find((d) => d.normalized === norm) ?? null;
}

export function saveSlangEntry(entry: SlangDictionaryEntry): SlangDictionaryEntry[] {
  const stored = safeRead<SlangDictionaryEntry[]>(SLANG_KEY, []);
  const filtered = stored.filter((s) => s.normalized !== entry.normalized);
  const nextStored = [entry, ...filtered].slice(0, 200);
  safeWrite(SLANG_KEY, nextStored);
  return loadSlangDictionary();
}

// ---------- PERSISTENT PER-LANGUAGE BAR DECODE CACHE ----------
export function loadBarDecodeCache(): Record<string, SingleBarBreakdown> {
  return safeRead<Record<string, SingleBarBreakdown>>(BAR_DECODE_CACHE_KEY, {});
}

export function saveBarDecodeToCache(
  cacheKey: string,
  breakdown: SingleBarBreakdown
): void {
  const current = loadBarDecodeCache();
  const keys = Object.keys(current);
  // Cap cache at 160 bar decodes to keep localStorage lightweight
  if (keys.length >= 160) {
    delete current[keys[0]];
  }
  current[cacheKey] = breakdown;
  safeWrite(BAR_DECODE_CACHE_KEY, current);
}

// ---------- ANALYZED SONGS CACHE (Powers Guess the Bar, Bar of the Day, Artist Stats) ----------
export function loadAnalyzedSongs(): CachedAnalyzedSong[] {
  return safeRead<CachedAnalyzedSong[]>(SONGS_CACHE_KEY, []);
}

export function cacheAnalyzedSong(songSession: Omit<CachedAnalyzedSong, "cachedAt">): void {
  const existing = loadAnalyzedSongs().filter((s) => s.song.id !== songSession.song.id);
  const next: CachedAnalyzedSong[] = [
    { ...songSession, cachedAt: new Date().toISOString() },
    ...existing,
  ].slice(0, 25);
  safeWrite(SONGS_CACHE_KEY, next);
}

// ---------- PER-SONG LYRIC OFFSET ----------
export function loadSongOffset(songId: string): number {
  const map = safeRead<Record<string, number>>(OFFSETS_KEY, {});
  return typeof map[songId] === "number" ? map[songId] : 0;
}

export function saveSongOffset(songId: string, offsetSec: number): void {
  const map = safeRead<Record<string, number>>(OFFSETS_KEY, {});
  map[songId] = Number(offsetSec.toFixed(1));
  safeWrite(OFFSETS_KEY, map);
}

// ---------- DAILY GUESS THE BAR STATE ----------
export function getTodayDateKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

export function loadDailyGameState(): DailyGameState {
  const today = getTodayDateKey();
  const stored = safeRead<DailyGameState | null>(GAME_KEY, null);
  if (!stored) {
    return {
      lastPlayedDate: null,
      streak: 0,
      bestStreak: 0,
      todayCompleted: false,
      todayAnswers: ["pending", "pending", "pending"],
      todayDateKey: today,
    };
  }
  if (stored.todayDateKey !== today) {
    // Check if yesterday was played to preserve streak
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yKey = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(
      2,
      "0"
    )}-${String(yesterday.getDate()).padStart(2, "0")}`;
    const keepStreak = stored.lastPlayedDate === yKey;
    return {
      lastPlayedDate: stored.lastPlayedDate,
      streak: keepStreak ? stored.streak : 0,
      bestStreak: stored.bestStreak,
      todayCompleted: false,
      todayAnswers: ["pending", "pending", "pending"],
      todayDateKey: today,
    };
  }
  return stored;
}

export function saveDailyGameState(state: DailyGameState): void {
  safeWrite(GAME_KEY, state);
}

// ---------- CURATED BAR OF THE DAY SEED ----------
export interface BarOfTheDayItem {
  barText: string;
  songTitle: string;
  artist: string;
  query: string;
  meaningHinglish: string;
  techniqueTag: string;
  rhymeDensityLabel: string;
}

const CURATED_TRENDING_BARS: BarOfTheDayItem[] = [
  {
    barText: "Marham bane aashvaasan, andhvishwasi bharam toote",
    songTitle: "Namastute",
    artist: "Seedhe Maut",
    query: "Namastute Seedhe Maut",
    meaningHinglish:
      "Mere shabd marham aur aashvaasan bante hain, aur logon ke andhvishwas aur jhoothe bharam toot jaate hain.",
    techniqueTag: "4-Syl Multisyllabic + Metaphor",
    rhymeDensityLabel: "52% Verse Density",
  },
  {
    barText: "Karam jale nastik, de tera bhai darshan, banadu aastik",
    songTitle: "Namastute",
    artist: "Seedhe Maut",
    query: "Namastute Seedhe Maut",
    meaningHinglish:
      "Jo non-believers (nastik) doubt kar rahe the, unhe apne craft ka darshan dekar believers (aastik) bana deta hun.",
    techniqueTag: "Antithesis + Internal Rhyme",
    rhymeDensityLabel: "High Wordplay",
  },
  {
    barText: "They think about the fall off, bolre hai KR$NA ki hype khatam hori hai bro",
    songTitle: "Fall Off",
    artist: "KR$NA",
    query: "Fall Off KR$NA",
    meaningHinglish:
      "Critics wait kar rahe hain downfall ka aur bol rahe hain ki hype khatam ho rahi hai — lekin ye setup hai comeback flex ke liye.",
    techniqueTag: "Meta Commentary + Setup Bar",
    rhymeDensityLabel: "Signature DHH",
  },
  {
    barText: "Tryna strike a chord and it's probably A-Minor",
    songTitle: "Not Like Us",
    artist: "Kendrick Lamar",
    query: "Not Like Us Kendrick Lamar",
    meaningHinglish:
      "Music theory chord ('A-Minor') aur direct age-related allegation dono ko ek hi sharp double entendre mein lock kar diya.",
    techniqueTag: "Double Entendre Punchline",
    rhymeDensityLabel: "Iconic Diss",
  },
];

export function getBarOfTheDay(): BarOfTheDayItem {
  const analyzed = loadAnalyzedSongs();
  // Prefer highest rhyme-density bar from cached analyzed songs if user has explored tracks
  const cachedCandidates = analyzed
    .filter((s) => s.metrics && s.bars.length > 3)
    .sort((a, b) => (b.metrics?.rhymeDensity ?? 0) - (a.metrics?.rhymeDensity ?? 0));

  const dayIndex = Math.floor(Date.now() / (1000 * 60 * 60 * 24));

  if (cachedCandidates.length > 0) {
    const topSong = cachedCandidates[0];
    const richestBar = [...topSong.bars]
      .filter((b) => b.wordCount >= 5)
      .sort((a, b) => b.rhymeConnections.length - a.rhymeConnections.length)[0];
    if (richestBar && richestBar.rhymeConnections.length >= 2) {
      const decodes = loadBarDecodeCache();
      const cachedDecode =
        decodes[`${topSong.song.id}:${richestBar.barNumber}:Hinglish`] ??
        decodes[`${topSong.song.id}:${richestBar.barNumber}`];
      return {
        barText: richestBar.text,
        songTitle: topSong.song.title,
        artist: topSong.song.artist,
        query: `${topSong.song.title} ${topSong.song.artist}`,
        meaningHinglish:
          cachedDecode?.literalMeaning ??
          `${richestBar.rhymeConnections.length} verified phonetic rhyme links · tap to open full Hinglish breakdown.`,
        techniqueTag:
          cachedDecode?.vibeTag ??
          `${richestBar.rhymeConnections.length} Rhyme Links · ${richestBar.syllableCount} Syl`,
        rhymeDensityLabel: `${topSong.metrics?.rhymeDensity ?? 0}% Song Density`,
      };
    }
  }

  return CURATED_TRENDING_BARS[dayIndex % CURATED_TRENDING_BARS.length];
}

const CUSTOM_TRACK_LYRICS_KEY = "barcode_custom_track_lyrics_v1";

export function loadCustomTrackLyrics(songKey: string): string | null {
  const map = safeRead<Record<string, string>>(CUSTOM_TRACK_LYRICS_KEY, {});
  const val = map[songKey];
  return typeof val === "string" && val.trim().length > 0 ? val : null;
}

export function saveCustomTrackLyrics(songKey: string, lyrics: string): void {
  const cleaned = lyrics.trim();
  if (!cleaned) return;
  const map = safeRead<Record<string, string>>(CUSTOM_TRACK_LYRICS_KEY, {});
  map[songKey] = cleaned;
  const keys = Object.keys(map);
  if (keys.length > 100) {
    delete map[keys[0]];
  }
  safeWrite(CUSTOM_TRACK_LYRICS_KEY, map);
}
