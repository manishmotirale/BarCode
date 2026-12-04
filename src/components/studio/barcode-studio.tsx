"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  ChevronUp,
  Disc3,
  Flame,
  GitBranch,
  Heart,
  Layers,
  Loader2,
  Mic2,
  Minus,
  Pause,
  PenLine,
  Play,
  Plus,
  Radio,
  Search,
  Share2,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import { BarcodeLogo } from "@/components/brand/barcode-logo";
import { FloatingDock } from "@/components/navigation/floating-dock";
import { VibeBackdrop } from "@/components/studio/vibe-backdrop";
import { BarCardModal, type BarCardPayload } from "@/components/studio/bar-card-modal";
import { KaraokeOverlay } from "@/components/studio/karaoke-overlay";
import { SlangPopover } from "@/components/studio/slang-popover";
import { FlowMapStrip } from "@/components/studio/flow-map-strip";
import {
  YouTubeAudioEngine,
  type YouTubePlayerController,
} from "@/components/studio/youtube-audio-engine";
import {
  DEFAULT_VIBE_PALETTE,
  extractAlbumPalette,
  type AlbumVibePalette,
} from "@/lib/vibe/color-extractor";
import {
  cacheAnalyzedSong,
  getBarOfTheDay,
  loadBarDecodeCache,
  loadCustomTrackLyrics,
  loadSlangDictionary,
  loadSongOffset,
  loadVaultBars,
  lookupLocalSlang,
  saveBarDecodeToCache,
  saveCustomTrackLyrics,
  saveSlangEntry,
  saveSongOffset,
  toggleVaultBar,
  type BarOfTheDayItem,
  type DecodeLanguage,
  type SlangDictionaryEntry,
} from "@/lib/storage/barcode-store";
import { getRhymeColorStyle } from "@/lib/rhyme-colors";
import { cn, formatSeconds, padBarNumber } from "@/lib/utils";
import type {
  ArtistMatchResult,
  PlayableSongResult,
} from "@/app/api/songs/search/route";
import type { SyncedBarItem } from "@/app/api/songs/load/route";
import type { SingleBarBreakdown } from "@/app/api/analyze/bar/route";
import type { LanguageDetectionResult, RhymeGroup } from "@/types/analysis";

interface LoadedSongSession {
  song: PlayableSongResult;
  foundLyrics: boolean;
  synced: boolean;
  lyricsSource: string;
  youtubeVideoId: string | null;
  youtubeFallbackIds: string[];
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
}

const HOT_DROPS = [
  {
    query: "Big Dawgs Hanumankind",
    title: "Big Dawgs",
    artist: "Hanumankind & Kalmi",
    tag: "ANTHEM",
    accent: "from-[#C8FF00]/25 to-[#00F0FF]/15",
    pill: "bg-[#C8FF00] text-[#06040D]",
  },
  {
    query: "Khatta Flow Seedhe Maut",
    title: "Khatta Flow",
    artist: "Seedhe Maut × KR$NA",
    tag: "DHH COLLAB",
    accent: "from-[#FF2E93]/25 to-[#A855F7]/15",
    pill: "bg-[#FF2E93] text-white",
  },
  {
    query: "Departure Lane Talha Anjum",
    title: "Departure Lane",
    artist: "Talha Anjum & Umair",
    tag: "POETIC",
    accent: "from-[#00F0FF]/25 to-[#A855F7]/15",
    pill: "bg-[#00F0FF] text-[#06040D]",
  },
  {
    query: "Makasam KR$NA",
    title: "Makasam",
    artist: "KR$NA",
    tag: "DISS GOAT",
    accent: "from-[#FF9500]/25 to-[#FF2E93]/15",
    pill: "bg-[#FF9500] text-[#06040D]",
  },
  {
    query: "Winning Speech Karan Aujla",
    title: "Winning Speech",
    artist: "Karan Aujla",
    tag: "PUNJABI",
    accent: "from-[#A855F7]/25 to-[#C8FF00]/15",
    pill: "bg-[#A855F7] text-white",
  },
  {
    query: "tv off Kendrick Lamar",
    title: "tv off",
    artist: "Kendrick Lamar",
    tag: "GLOBAL",
    accent: "from-[#34D399]/25 to-[#00F0FF]/15",
    pill: "bg-[#34D399] text-[#06040D]",
  },
];

const DECODE_LANGUAGES: { id: DecodeLanguage; short: string }[] = [
  { id: "Hinglish", short: "Hinglish" },
  { id: "English", short: "EN" },
  { id: "Hindi", short: "हिन्दी" },
  { id: "Marathi", short: "मराठी" },
];

function renderInteractiveBarTokens(
  bar: SyncedBarItem,
  rhymeGroups: RhymeGroup[],
  rhymeEnabled: boolean,
  slangSet: Set<string>,
  onTapSlang: (term: string, barText: string) => void
) {
  // Build color highlight lookup by character offset
  const spans = rhymeEnabled
    ? rhymeGroups
        .flatMap((g) =>
          g.spans
            .filter((s) => s.barIndex === bar.index)
            .map((s) => ({ ...s, colorKey: g.colorKey }))
        )
        .sort((a, b) => a.startIndex - b.startIndex || b.endIndex - a.endIndex)
    : [];

  // Tokenize preserving whitespace so individual words can carry dotted slang underlines cleanly
  const regex = /(\S+|\s+)/g;
  const tokens: { text: string; start: number; end: number }[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(bar.text)) !== null) {
    tokens.push({
      text: match[0],
      start: match.index,
      end: match.index + match[0].length,
    });
  }

  return tokens.map((tok, i) => {
    if (/^\s+$/.test(tok.text)) {
      return <React.Fragment key={i}>{tok.text}</React.Fragment>;
    }

    const cleanWord = tok.text
      .toLowerCase()
      .replace(/^[^a-z0-9\u0900-\u097f]+|[^a-z0-9\u0900-\u097f]+$/gi, "");
    const isSlang = cleanWord.length >= 2 && slangSet.has(cleanWord);

    const matchingSpan = spans.find(
      (sp) => !(tok.end <= sp.startIndex || sp.endIndex <= tok.start)
    );
    const rhymeStyle = matchingSpan ? getRhymeColorStyle(matchingSpan.colorKey) : null;

    if (isSlang) {
      return (
        <span
          key={i}
          role="button"
          tabIndex={0}
          title={`Tap to decode slang: ${cleanWord}`}
          onClick={(e) => {
            e.stopPropagation();
            onTapSlang(cleanWord, bar.text);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.stopPropagation();
              onTapSlang(cleanWord, bar.text);
            }
          }}
          className={cn(
            "inline underline decoration-dotted decoration-2 underline-offset-4 decoration-[#00F0FF] hover:text-[#00F0FF] transition-colors cursor-help",
            rhymeStyle && cn("rounded-md px-1 py-0.5 border", rhymeStyle.bg, rhymeStyle.border, rhymeStyle.text)
          )}
        >
          {tok.text}
        </span>
      );
    }

    if (rhymeStyle) {
      return (
        <span
          key={i}
          className={cn(
            "rounded-md px-1 py-0.5 border transition-colors",
            rhymeStyle.bg,
            rhymeStyle.border,
            rhymeStyle.text
          )}
        >
          {tok.text}
        </span>
      );
    }

    return <React.Fragment key={i}>{tok.text}</React.Fragment>;
  });
}

export function BarcodeStudio({ initialQuery }: { initialQuery?: string }) {
  const prevInitialQueryRef = React.useRef<string | undefined>(initialQuery);

  // Search state
  const [query, setQuery] = React.useState("");
  const [searching, setSearching] = React.useState(false);
  const [searchResults, setSearchResults] = React.useState<PlayableSongResult[]>([]);
  const [artistResults, setArtistResults] = React.useState<ArtistMatchResult[]>([]);
  const [searchDropdownOpen, setSearchDropdownOpen] = React.useState(false);
  const [searchError, setSearchError] = React.useState("");

  // Active song & theme session
  const [loadingSongTitle, setLoadingSongTitle] = React.useState<string | null>(null);
  const [session, setSession] = React.useState<LoadedSongSession | null>(null);
  const [palette, setPalette] = React.useState<AlbumVibePalette>(DEFAULT_VIBE_PALETTE);
  const [stageMode, setStageMode] = React.useState<"decode" | "rhymes" | "flow">("decode");
  const [rhymeGlow, setRhymeGlow] = React.useState(true);
  const [selectedRhymeGroupId, setSelectedRhymeGroupId] = React.useState<string | null>(null);

  // Selected bar, decode language, & persistent bar decode cache
  const [activeBarNumber, setActiveBarNumber] = React.useState<number>(1);
  const [decodeLang, setDecodeLang] = React.useState<DecodeLanguage>("Hinglish");
  const [autoSync, setAutoSync] = React.useState<boolean>(true);
  const [offsetSec, setOffsetSec] = React.useState<number>(0);
  const [barCache, setBarCache] = React.useState<Record<string, SingleBarBreakdown>>({});
  const [decodingBarKey, setDecodingBarKey] = React.useState<string | null>(null);
  const [barDecodeError, setBarDecodeError] = React.useState<string>("");

  // Audio playback state (Full YouTube Track primary, 30s preview fallback)
  const audioRef = React.useRef<HTMLAudioElement | null>(null);
  const ytControllerRef = React.useRef<YouTubePlayerController | null>(null);
  const [ytFailed, setYtFailed] = React.useState(false);
  const [isPlaying, setIsPlaying] = React.useState(false);
  const [isMuted, setIsMuted] = React.useState(false);
  const [currentTime, setCurrentTime] = React.useState(0);
  const [duration, setDuration] = React.useState(0);
  const [autoplayBlocked, setAutoplayBlocked] = React.useState(false);

  // Feature 1: Bar Card modal
  const [barCardPayload, setBarCardPayload] = React.useState<BarCardPayload | null>(null);

  // Feature 2: Fullscreen Karaoke overlay
  const [karaokeOpen, setKaraokeOpen] = React.useState(false);
  const playerSwipeStartYRef = React.useRef<number | null>(null);

  // Feature 4: Vault saved bar IDs & heart burst animation + Bar of the Day
  const [vaultKeys, setVaultKeys] = React.useState<Set<string>>(() => new Set());
  const [heartBurstBar, setHeartBurstBar] = React.useState<number | null>(null);
  const [barOfTheDay, setBarOfTheDay] = React.useState<BarOfTheDayItem | null>(null);

  // Feature 5: Slang dictionary & contextual pop-over
  const [slangSet, setSlangSet] = React.useState<Set<string>>(() => new Set());
  const [activeSlangTerm, setActiveSlangTerm] = React.useState<string | null>(null);
  const [activeSlangEntry, setActiveSlangEntry] = React.useState<SlangDictionaryEntry | null>(null);
  const [slangLoading, setSlangLoading] = React.useState(false);
  const [slangError, setSlangError] = React.useState("");

  // Subtle toast notification (e.g. "Saved to Vault", "Offset +0.5s", shortcuts hint)
  const [toastMsg, setToastMsg] = React.useState<string | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = React.useState(false);

  // Optional minimal "Paste Custom Lyrics" modal
  const [pasteModalOpen, setPasteModalOpen] = React.useState(false);
  const [customTitle, setCustomTitle] = React.useState("");
  const [customArtist, setCustomArtist] = React.useState("");
  const [customLyrics, setCustomLyrics] = React.useState("");
  const [fallbackLyrics, setFallbackLyrics] = React.useState("");

  // Gesture refs (long-press for Bar Card, double-tap for Vault Heart, tap-seek lock)
  const longPressTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTriggeredRef = React.useRef(false);
  const lastTapRef = React.useRef<{ barNumber: number; time: number } | null>(null);
  const manualTapLockUntilRef = React.useRef<number>(0);

  const searchContainerRef = React.useRef<HTMLDivElement | null>(null);
  const lyricRefs = React.useRef<Record<number, HTMLButtonElement | null>>({});

  const showToast = React.useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 2200);
  }, []);

  // Hydrate persistent caches, Vault, Slang Dictionary, & Bar of the Day on client
  React.useEffect(() => {
    setBarCache(loadBarDecodeCache());
    const vault = loadVaultBars();
    setVaultKeys(new Set(vault.map((v) => `${v.songId}:${v.barNumber}`)));
    const dict = loadSlangDictionary();
    setSlangSet(new Set(dict.map((d) => d.normalized)));
    setBarOfTheDay(getBarOfTheDay());
  }, []);

  // Extract 3 dominant album colors whenever active song artwork changes! (Feature 9)
  React.useEffect(() => {
    let active = true;
    if (!session?.song.artworkUrl) {
      setPalette(DEFAULT_VIBE_PALETTE);
      return;
    }
    extractAlbumPalette(session.song.artworkUrl).then((pal) => {
      if (active) setPalette(pal);
    });
    return () => {
      active = false;
    };
  }, [session?.song.artworkUrl]);

  // Close search dropdown on outside click
  React.useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setSearchDropdownOpen(false);
      }
    };
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, []);

  // Debounced live song & artist search
  React.useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setSearchResults([]);
      setArtistResults([]);
      setSearchError("");
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      setSearchError("");
      try {
        const res = await fetch("/api/songs/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: q }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Search failed");
        const nextSongs: PlayableSongResult[] = Array.isArray(data.songs) ? data.songs : [];
        const nextArtists: ArtistMatchResult[] = Array.isArray(data.artists) ? data.artists : [];
        setSearchResults(nextSongs);
        setArtistResults(nextArtists);
        if (nextSongs.length > 0 || nextArtists.length > 0) {
          setSearchDropdownOpen(true);
        } else {
          setSearchError(`No tracks or artists found for "${q}". Try another spelling or Paste Bars.`);
        }
      } catch (err) {
        setSearchError(err instanceof Error ? err.message : "Could not search songs.");
      } finally {
        setSearching(false);
      }
    }, 320);

    return () => clearTimeout(timer);
  }, [query]);

  // Decode a specific bar in the active decodeLanguage (with persistent localStorage cache!)
  const decodeBar = React.useCallback(
    async (sess: LoadedSongSession, barNumber: number, lang: DecodeLanguage) => {
      const bar = sess.bars.find((b) => b.barNumber === barNumber);
      if (!bar) return;
      const cacheKey = `${sess.song.id}:${barNumber}:${lang}`;
      if (barCache[cacheKey]) {
        setBarDecodeError("");
        return;
      }

      setDecodingBarKey(cacheKey);
      setBarDecodeError("");

      const prevBars = sess.bars
        .slice(Math.max(0, bar.index - 2), bar.index)
        .map((b) => b.text);
      const nextBars = sess.bars
        .slice(bar.index + 1, bar.index + 3)
        .map((b) => b.text);
      const rhymeHints = bar.rhymeConnections.map(
        (c) => `Group ${c.groupLabel}: "${c.phrase}" ${c.phoneticPattern} (${c.categories.join(", ")})`
      );

      try {
        const res = await fetch("/api/analyze/bar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: sess.song.title,
            artist: sess.song.artist,
            language: sess.language?.detectedLanguage ?? "Hinglish",
            targetLanguage: lang,
            barNumber: bar.barNumber,
            barText: bar.text,
            prevBars,
            nextBars,
            syllableCount: bar.syllableCount,
            rhymeHints,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Free AI model momentarily busy — tap Retry.");
        }
        const decoded = data as SingleBarBreakdown;
        saveBarDecodeToCache(cacheKey, decoded);
        setBarCache((prev) => ({ ...prev, [cacheKey]: decoded }));
      } catch (err) {
        setBarDecodeError(
          err instanceof Error
            ? err.message
            : "AI free-model limit reached momentarily — tap Retry to try the next fallback."
        );
      } finally {
        setDecodingBarKey((curr) => (curr === cacheKey ? null : curr));
      }
    },
    [barCache]
  );

  // Trigger AI decode ONLY on explicit bar selection / language change / initial Bar 01
  React.useEffect(() => {
    if (!session || !session.foundLyrics || session.bars.length === 0) return;
    if (autoSync && activeBarNumber !== 1) return;
    void decodeBar(session, activeBarNumber, decodeLang);
  }, [session, activeBarNumber, autoSync, decodeLang, decodeBar]);

  // Open a song: load synced lyrics + full YouTube video + cache for Guess the Bar & Artist Stats
  const openSong = React.useCallback(
    async (song: PlayableSongResult, pastedLyrics?: string) => {
      setSearchDropdownOpen(false);
      setLoadingSongTitle(`${song.title} — ${song.artist}`);
      setSearchError("");
      setBarDecodeError("");
      setFallbackLyrics("");
      setStageMode("decode");
      setSelectedRhymeGroupId(null);
      setActiveBarNumber(1);
      setAutoSync(true);
      setCurrentTime(0);
      setDuration(0);
      setAutoplayBlocked(false);
      setYtFailed(false);
      setOffsetSec(loadSongOffset(song.id));
      ytControllerRef.current = null;

      const customKey = `${song.title.toLowerCase().trim()}::${song.artist
        .toLowerCase()
        .split(/,|&|×|\bx\b/i)[0]
        .trim()}`;
      if (pastedLyrics && pastedLyrics.trim()) {
        saveCustomTrackLyrics(customKey, pastedLyrics);
      }
      const effectiveCustomLyrics =
        pastedLyrics?.trim() || loadCustomTrackLyrics(customKey) || undefined;

      try {
        const res = await fetch("/api/songs/load", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: song.title,
            artist: song.artist,
            album: song.album,
            durationMs: song.durationMs,
            youtubeVideoId: song.youtubeVideoId ?? null,
            customLyrics: effectiveCustomLyrics,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not load track.");

        const resolvedArtwork =
          song.artworkUrl ??
          (data.youtubeVideoId
            ? `https://i.ytimg.com/vi/${data.youtubeVideoId}/hqdefault.jpg`
            : null);

        const nextSession: LoadedSongSession = {
          song: { ...song, artworkUrl: resolvedArtwork },
          foundLyrics: Boolean(data.foundLyrics),
          synced: Boolean(data.synced),
          lyricsSource: data.lyricsSource ?? "none",
          youtubeVideoId: data.youtubeVideoId ?? null,
          youtubeFallbackIds: Array.isArray(data.youtubeFallbackIds) ? data.youtubeFallbackIds : [],
          youtubeDurationSec: data.youtubeDurationSec ?? null,
          language: data.language ?? null,
          bars: Array.isArray(data.bars) ? data.bars : [],
          rhymeGroups: Array.isArray(data.rhymeGroups) ? data.rhymeGroups : [],
          metrics: data.metrics ?? null,
        };

        setSession(nextSession);
        if (nextSession.foundLyrics) {
          cacheAnalyzedSong(nextSession);
          setBarOfTheDay(getBarOfTheDay());
        }
        if (nextSession.youtubeDurationSec) {
          setDuration(nextSession.youtubeDurationSec);
        }

        if (!nextSession.youtubeVideoId && song.previewUrl) {
          setTimeout(() => {
            const el = audioRef.current;
            if (!el) return;
            el.currentTime = 0;
            el.volume = 0.75;
            el.play()
              .then(() => {
                setIsPlaying(true);
                setAutoplayBlocked(false);
              })
              .catch(() => {
                setIsPlaying(false);
                setAutoplayBlocked(true);
              });
          }, 60);
        }
      } catch (err) {
        setSearchError(err instanceof Error ? err.message : "Could not load this song.");
      } finally {
        setLoadingSongTitle(null);
      }
    },
    []
  );

  // Quick-launch helper
  const launchByQuery = React.useCallback(
    async (dropQuery: string, fallbackTitle?: string, fallbackArtist?: string) => {
      setLoadingSongTitle(
        fallbackTitle ? `${fallbackTitle}${fallbackArtist ? ` — ${fallbackArtist}` : ""}` : dropQuery
      );
      setSearchError("");
      try {
        const res = await fetch("/api/songs/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: dropQuery }),
        });
        const data = await res.json();
        const first: PlayableSongResult | undefined = data.songs?.[0];
        if (first) {
          await openSong(first);
        } else if (fallbackTitle) {
          await openSong({
            id: `manual-${Date.now()}`,
            title: fallbackTitle,
            artist: fallbackArtist || "",
            album: null,
            releaseYear: null,
            durationMs: null,
            genre: "Hip-Hop/Rap",
            artworkUrl: null,
            previewUrl: null,
          });
        } else {
          setLoadingSongTitle(null);
        }
      } catch {
        setSearchError("Could not reach song catalog right now.");
        setLoadingSongTitle(null);
      }
    },
    [openSong]
  );

  const goHome = React.useCallback(() => {
    try {
      ytControllerRef.current?.pause();
    } catch {
      // Ignore player cleanup errors
    }
    ytControllerRef.current = null;
    try {
      audioRef.current?.pause();
    } catch {
      // Ignore
    }
    prevInitialQueryRef.current = undefined;
    setIsPlaying(false);
    setSession(null);
    setQuery("");
    setSearchResults([]);
    setArtistResults([]);
    setSearchDropdownOpen(false);
    setSearchError("");
    if (typeof window !== "undefined") {
      if (window.location.search) {
        window.history.replaceState(null, "", "/");
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  // Auto-open track if navigated via `?q=...` — and reset to Home when `?q` clears!
  React.useEffect(() => {
    const prev = prevInitialQueryRef.current;
    prevInitialQueryRef.current = initialQuery;
    if (!initialQuery) {
      if (prev) {
        ytControllerRef.current?.pause();
        audioRef.current?.pause();
        setIsPlaying(false);
        setSession(null);
        setQuery("");
        setSearchResults([]);
        setArtistResults([]);
      }
      return;
    }
    void launchByQuery(initialQuery);
  }, [initialQuery, launchByQuery]);

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    if (searchResults.length > 0 || artistResults.length > 0) {
      if (!searchDropdownOpen) {
        setSearchDropdownOpen(true);
        return;
      }
      if (searchResults.length > 0) {
        await openSong(searchResults[0]);
        return;
      }
    }
    setSearching(true);
    setSearchError("");
    try {
      const res = await fetch("/api/songs/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: q }),
      });
      const data = await res.json();
      const songs: PlayableSongResult[] = Array.isArray(data.songs) ? data.songs : [];
      const artists: ArtistMatchResult[] = Array.isArray(data.artists) ? data.artists : [];
      setSearchResults(songs);
      setArtistResults(artists);
      if (songs.length > 0 || artists.length > 0) {
        setSearchDropdownOpen(true);
      } else {
        setSearchError(`No tracks or artists found for "${q}". Try adding song or artist name.`);
      }
    } catch {
      setSearchError("Song search unavailable right now.");
    } finally {
      setSearching(false);
    }
  };

  const useFullYouTube = Boolean(session?.youtubeVideoId && !ytFailed);

  // Compute exact vocal start time & whether we are currently in an instrumental intro (no vocals yet!)
  const firstTimedSec = React.useMemo(() => {
    if (!session?.synced) return 0;
    return session.bars.find((b) => b.startTimeSec !== null)?.startTimeSec ?? 0;
  }, [session]);

  const previewOffsetSec = !useFullYouTube && firstTimedSec > 8 ? firstTimedSec - 1.5 : 0;
  const effectiveAudioTime = currentTime + previewOffsetSec + offsetSec;
  const isBeforeVocals = Boolean(
    session?.synced &&
      autoSync &&
      firstTimedSec > 0.6 &&
      effectiveAudioTime < firstTimedSec - 0.08
  );

  const findBarForTime = React.useCallback(
    (sess: LoadedSongSession, timeSec: number, durSec: number): number | null => {
      const bars = sess.bars;
      if (bars.length === 0) return null;
      if (sess.synced) {
        let matched: number | null = null;
        for (const b of bars) {
          if (b.startTimeSec !== null && b.startTimeSec <= timeSec + 0.08) {
            matched = b.barNumber;
          }
        }
        return matched;
      }
      if (durSec > 0) {
        const ratio = Math.min(0.999, Math.max(0, timeSec / durSec));
        return Math.floor(ratio * bars.length) + 1;
      }
      return bars[0].barNumber;
    },
    []
  );

  // 1:1 LRC Lyric Sync Engine — waits through instrumental intros & stays locked to vocals!
  React.useEffect(() => {
    if (!session || !autoSync || session.bars.length === 0) return;
    if (!isPlaying && currentTime <= 0.05) return;
    if (Date.now() < manualTapLockUntilRef.current) return;

    const matchedBarNum = findBarForTime(session, effectiveAudioTime, duration);
    // Still in instrumental intro before first vocal arrives — don't jump ahead!
    if (matchedBarNum === null) return;

    if (matchedBarNum !== activeBarNumber) {
      setActiveBarNumber(matchedBarNum);
      if (!karaokeOpen) {
        lyricRefs.current[matchedBarNum]?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
      }
    }
  }, [
    currentTime,
    effectiveAudioTime,
    duration,
    isPlaying,
    autoSync,
    session,
    activeBarNumber,
    karaokeOpen,
    findBarForTime,
  ]);

  const togglePlayPause = React.useCallback(() => {
    if (useFullYouTube && ytControllerRef.current) {
      if (isPlaying) {
        ytControllerRef.current.pause();
        setIsPlaying(false);
      } else {
        ytControllerRef.current.play();
        setIsPlaying(true);
        setAutoplayBlocked(false);
      }
      return;
    }

    const el = audioRef.current;
    if (!el || !session?.song.previewUrl) return;
    if (el.paused) {
      el.play()
        .then(() => {
          setIsPlaying(true);
          setAutoplayBlocked(false);
        })
        .catch(() => setIsPlaying(false));
    } else {
      el.pause();
      setIsPlaying(false);
    }
  }, [session, useFullYouTube, isPlaying]);

  const seekToSeconds = React.useCallback(
    (sec: number) => {
      const clamped = Math.max(0, duration > 0 ? Math.min(duration, sec) : sec);
      if (useFullYouTube && ytControllerRef.current) {
        ytControllerRef.current.seekTo(clamped);
        setCurrentTime(clamped);
        return;
      }
      if (audioRef.current) {
        audioRef.current.currentTime = clamped;
        setCurrentTime(clamped);
      }
    },
    [duration, useFullYouTube]
  );

  const adjustOffset = React.useCallback(
    (delta: number) => {
      if (!session) return;
      setOffsetSec((prev) => {
        const next = Number(Math.max(-10, Math.min(10, prev + delta)).toFixed(1));
        saveSongOffset(session.song.id, next);
        showToast(`Lyric sync offset ${next >= 0 ? `+${next}s` : `${next}s`}`);
        return next;
      });
    },
    [session, showToast]
  );

  // Feature 4: Save / unsave a bar to The Vault with neon heart burst
  const handleSaveBarToVault = React.useCallback(
    (bar: SyncedBarItem) => {
      if (!session) return;
      const cacheKey = `${session.song.id}:${bar.barNumber}:${decodeLang}`;
      const decoded =
        barCache[cacheKey] ?? barCache[`${session.song.id}:${bar.barNumber}:Hinglish`];

      const { saved, items } = toggleVaultBar({
        songId: session.song.id,
        songTitle: session.song.title,
        artist: session.song.artist,
        artworkUrl: session.song.artworkUrl,
        barNumber: bar.barNumber,
        barText: bar.text,
        meaning: decoded?.literalMeaning,
        deeperMeaning: decoded?.deeperMeaning,
        vibeTag: decoded?.vibeTag,
        wordplayType: decoded?.wordplay?.[0]?.category,
        rhymeDensity: session.metrics?.rhymeDensity,
      });

      setVaultKeys(new Set(items.map((v) => `${v.songId}:${v.barNumber}`)));
      if (saved) {
        setHeartBurstBar(bar.barNumber);
        setTimeout(() => setHeartBurstBar((c) => (c === bar.barNumber ? null : c)), 700);
        showToast(`Saved Bar ${padBarNumber(bar.barNumber)} to Vault`);
      } else {
        showToast(`Removed Bar ${padBarNumber(bar.barNumber)} from Vault`);
      }
    },
    [session, decodeLang, barCache, showToast]
  );

  // Feature 1: Open 1080x1920 Bar Card Studio for a specific bar
  const openBarCardForBar = React.useCallback(
    (bar: SyncedBarItem) => {
      if (!session) return;
      const decoded =
        barCache[`${session.song.id}:${bar.barNumber}:${decodeLang}`] ??
        barCache[`${session.song.id}:${bar.barNumber}:Hinglish`];

      setBarCardPayload({
        barNumber: bar.barNumber,
        barText: bar.text,
        meaningOneLine:
          decoded?.literalMeaning ??
          `${bar.syllableCount} syllables · ${bar.rhymeConnections.length} phonetic rhyme links — decoded on BARCODE.`,
        songTitle: session.song.title,
        artist: session.song.artist,
        artworkUrl: session.song.artworkUrl,
        vibeTag: decoded?.vibeTag ?? "BARCODE",
      });
    },
    [session, decodeLang, barCache]
  );

  // Feature 5: Slang & Reference Pop-up lookup (checks local cache first, AI only once!)
  const handleTapSlang = React.useCallback(
    async (term: string, contextBar: string) => {
      setActiveSlangTerm(term);
      setSlangError("");
      const local = lookupLocalSlang(term);
      if (local) {
        setActiveSlangEntry(local);
        setSlangLoading(false);
        return;
      }

      setActiveSlangEntry(null);
      setSlangLoading(true);
      try {
        const res = await fetch("/api/slang/lookup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            term,
            contextBar,
            artist: session?.song.artist ?? "",
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not look up term.");
        const entry = data as SlangDictionaryEntry;
        const updatedDict = saveSlangEntry(entry);
        setSlangSet(new Set(updatedDict.map((d) => d.normalized)));
        setActiveSlangEntry(entry);
      } catch (err) {
        setSlangError(err instanceof Error ? err.message : "Lookup unavailable.");
      } finally {
        setSlangLoading(false);
      }
    },
    [session?.song.artist]
  );

  const activeBar =
    session?.bars.find((b) => b.barNumber === activeBarNumber) ?? session?.bars[0] ?? null;

  // Feature 11: Full Keyboard Shortcuts
  // Space = play/pause, J/K = next/prev bar, L = save bar, F = karaoke, S = share card, [/] = offset
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea") return;

      if (e.key === "?") {
        e.preventDefault();
        setShortcutsOpen((p) => !p);
        return;
      }
      if (!session) return;

      const lower = e.key.toLowerCase();
      if (e.code === "Space" && (useFullYouTube || session.song.previewUrl)) {
        e.preventDefault();
        togglePlayPause();
      } else if (e.key === "ArrowDown" || lower === "j") {
        e.preventDefault();
        setAutoSync(false);
        setActiveBarNumber((prev) => Math.min(session.bars.length, prev + 1));
      } else if (e.key === "ArrowUp" || lower === "k") {
        e.preventDefault();
        setAutoSync(false);
        setActiveBarNumber((prev) => Math.max(1, prev - 1));
      } else if (lower === "f" && session.foundLyrics) {
        e.preventDefault();
        setKaraokeOpen((p) => !p);
      } else if (lower === "l" && activeBar) {
        e.preventDefault();
        handleSaveBarToVault(activeBar);
      } else if (lower === "s" && activeBar && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        openBarCardForBar(activeBar);
      } else if (e.key === "[") {
        e.preventDefault();
        adjustOffset(-0.5);
      } else if (e.key === "]") {
        e.preventDefault();
        adjustOffset(0.5);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    session,
    togglePlayPause,
    useFullYouTube,
    activeBar,
    handleSaveBarToVault,
    openBarCardForBar,
    adjustOffset,
  ]);

  // Unified lyric interaction: Tap = Select/Decode, Double-Tap = Save to Vault, Long-Press = Bar Card!
  const handleLyricPointerDown = (bar: SyncedBarItem) => {
    longPressTriggeredRef.current = false;
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = setTimeout(() => {
      longPressTriggeredRef.current = true;
      openBarCardForBar(bar);
    }, 480);
  };

  const cancelLongPress = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const toggleAutoSync = React.useCallback(() => {
    if (!session) return;
    setAutoSync((prev) => {
      const next = !prev;
      if (next) {
        manualTapLockUntilRef.current = 0;
        const matched = findBarForTime(session, effectiveAudioTime, duration);
        if (matched !== null) {
          setActiveBarNumber(matched);
          setTimeout(() => {
            lyricRefs.current[matched]?.scrollIntoView({
              behavior: "smooth",
              block: "center",
            });
          }, 40);
        }
        showToast("Lyric Sync ON — locked to song");
      } else {
        showToast("Lyric Sync OFF — tap any bar to jump song");
      }
      return next;
    });
  }, [session, findBarForTime, effectiveAudioTime, duration, showToast]);

  const jumpToBar = React.useCallback(
    (bar: SyncedBarItem, shouldDecode = true) => {
      if (!session) return;
      manualTapLockUntilRef.current = Date.now() + 750;
      setActiveBarNumber(bar.barNumber);

      // Always seek the song to that lyric's exact duration (works both playing & paused, Sync ON or OFF!)
      const hasAudio = Boolean(useFullYouTube || session.song.previewUrl);
      if (hasAudio) {
        let targetSec: number | null = null;
        if (bar.startTimeSec !== null) {
          targetSec = Math.max(0, bar.startTimeSec - previewOffsetSec - offsetSec);
        } else if (duration > 0 && session.bars.length > 0) {
          targetSec = Math.max(0, (bar.index / session.bars.length) * duration);
        }
        if (targetSec !== null) {
          seekToSeconds(targetSec);
          showToast(`Synced to ${formatSeconds(targetSec)} · Bar ${padBarNumber(bar.barNumber)}`);
        }
      }

      if (shouldDecode) {
        void decodeBar(session, bar.barNumber, decodeLang);
      }
    },
    [
      session,
      useFullYouTube,
      previewOffsetSec,
      offsetSec,
      duration,
      seekToSeconds,
      showToast,
      decodeBar,
      decodeLang,
    ]
  );

  const handleLyricClick = (bar: SyncedBarItem) => {
    cancelLongPress();
    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      return;
    }

    const now = Date.now();
    if (
      lastTapRef.current &&
      lastTapRef.current.barNumber === bar.barNumber &&
      now - lastTapRef.current.time < 320
    ) {
      // Double-tap -> Save to Vault with neon heart burst!
      lastTapRef.current = null;
      handleSaveBarToVault(bar);
      return;
    }

    lastTapRef.current = { barNumber: bar.barNumber, time: now };
    jumpToBar(bar, true);
  };

  const handleOpenCustomPaste = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customLyrics.trim()) return;
    setPasteModalOpen(false);
    await openSong(
      {
        id: `custom-${Date.now()}`,
        title: customTitle.trim() || "Custom Verse",
        artist: customArtist.trim() || "Your Bars",
        album: null,
        releaseYear: null,
        durationMs: null,
        genre: "Custom",
        artworkUrl: null,
        previewUrl: null,
      },
      customLyrics
    );
  };

  const activeCacheKey =
    session && activeBar ? `${session.song.id}:${activeBar.barNumber}:${decodeLang}` : "";
  const activeBreakdown = activeCacheKey ? barCache[activeCacheKey] : undefined;
  const isDecodingCurrent = activeCacheKey !== "" && decodingBarKey === activeCacheKey;
  const isCurrentBarSaved =
    session && activeBar ? vaultKeys.has(`${session.song.id}:${activeBar.barNumber}`) : false;
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="relative min-h-screen text-[#F7F6FF] overflow-x-hidden pb-24">
      {/* FUNKY DYNAMIC MUSIC-VIBE BACKGROUND (Extracts 3 Album Colors + Live Soundwave Canvas!) */}
      <VibeBackdrop
        palette={palette}
        artworkUrl={session?.song.artworkUrl}
        isPlaying={isPlaying}
        energyLevel={
          session?.metrics ? Math.min(1, session.metrics.rhymeDensity / 70) : 0.45
        }
      />

      {/* Fallback HTML5 Audio Element (used ONLY when YouTube full track isn't available) */}
      {!useFullYouTube && session?.song.previewUrl && (
        <audio
          ref={audioRef}
          src={session.song.previewUrl}
          muted={isMuted}
          loop
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 30)}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        />
      )}

      {/* MINIMAL FLOATING TOP DOCK */}
      <header className="sticky top-0 z-40 px-4 sm:px-6 pt-3 pb-2">
        <div className="max-w-[1320px] mx-auto rounded-full liquid-glass px-3.5 sm:px-5 h-14 flex items-center justify-between gap-3">
          <Link
            href="/"
            onClick={(e) => {
              e.preventDefault();
              goHome();
            }}
            className="cursor-pointer focus:outline-none shrink-0"
            aria-label="BARCODE Home"
          >
            <BarcodeLogo animated={isPlaying} />
          </Link>

          {session && (
            <div ref={searchContainerRef} className="relative flex-1 max-w-md mx-auto">
              <form onSubmit={handleSearchSubmit} className="relative flex items-center">
                <Search className="h-4 w-4 text-[#B4ADC9] absolute left-3.5 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onFocus={() =>
                    (searchResults.length > 0 || artistResults.length > 0) &&
                    setSearchDropdownOpen(true)
                  }
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Switch song or artist..."
                  aria-label="Search another rap song"
                  className="w-full h-9 rounded-full bg-white/[0.06] border border-white/12 pl-9 pr-8 text-xs sm:text-sm text-[#F7F6FF] placeholder:text-[#766F8E] focus:border-[var(--vibe-1,#C8FF00)] focus:outline-none transition-colors"
                />
                {searching ? (
                  <Loader2 className="h-3.5 w-3.5 text-[#C8FF00] animate-spin absolute right-3" />
                ) : (
                  query && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery("");
                        setSearchResults([]);
                        setArtistResults([]);
                      }}
                      className="absolute right-2.5 text-[#766F8E] hover:text-white cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )
                )}
              </form>

              {searchDropdownOpen && (searchResults.length > 0 || artistResults.length > 0) && (
                <div className="absolute left-0 right-0 mt-2 rounded-2xl liquid-glass p-2 z-50 max-h-96 overflow-y-auto animate-fade-in">
                  {artistResults.length > 0 && (
                    <div className="px-2 pt-1 pb-2 mb-1.5 border-b border-white/10">
                      <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#00F0FF] mb-1.5">
                        Artists
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {artistResults.map((a) => (
                          <Link
                            key={a.id}
                            href={`/artists?artist=${encodeURIComponent(a.name)}`}
                            onClick={() => setSearchDropdownOpen(false)}
                            className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.07] hover:bg-[#00F0FF]/20 border border-white/12 hover:border-[#00F0FF]/50 px-2.5 py-1 text-xs font-bold text-[#F7F6FF] hover:text-[#00F0FF] transition-colors"
                          >
                            <Mic2 className="h-3 w-3 text-[#00F0FF]" />
                            {a.name}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                  {searchResults.map((song) => (
                    <button
                      key={song.id}
                      type="button"
                      onClick={() => void openSong(song)}
                      className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-white/[0.08] transition-colors text-left cursor-pointer"
                    >
                      {song.artworkUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={song.artworkUrl}
                          alt={song.title}
                          className="h-10 w-10 rounded-lg object-cover shrink-0"
                        />
                      ) : (
                        <div className="h-10 w-10 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                          <Disc3 className="h-5 w-5 text-[#C8FF00]" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-bold text-[#F7F6FF] truncate">
                            {song.title}
                          </span>
                          {song.hasSyncedLyrics && (
                            <span className="rounded-full bg-[#00F0FF]/15 border border-[#00F0FF]/40 px-1.5 py-0.2 font-mono text-[8px] font-bold uppercase text-[#00F0FF] shrink-0">
                              Synced
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#B4ADC9] truncate">{song.artist}</div>
                      </div>
                      <span className="h-7 w-7 rounded-full bg-[#C8FF00] text-[#06040D] inline-flex items-center justify-center shrink-0">
                        <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setPasteModalOpen(true)}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-white/14 bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-[#F7F6FF] transition-all cursor-pointer shrink-0 active:scale-95"
          >
            <PenLine className="h-3.5 w-3.5" style={{ color: palette.primary }} />
            <span className="hidden sm:inline">Paste Bars</span>
          </button>
        </div>
      </header>

      {/* SKELETON LOADING OVERLAY WHEN SWITCHING TRACKS (No blank screen!) */}
      {loadingSongTitle && (
        <div className="fixed inset-0 z-50 bg-[#06040D]/82 backdrop-blur-xl flex flex-col items-center justify-center gap-5 px-6 text-center animate-fade-in">
          <div className="h-16 w-16 rounded-full bg-[#C8FF00]/15 border border-[#C8FF00]/50 flex items-center justify-center acid-shadow">
            <Disc3 className="h-8 w-8 text-[#C8FF00] vinyl-spin" />
          </div>
          <div className="space-y-2 w-full max-w-sm">
            <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#C8FF00]">
              Loading Full Track + Synced LRC
            </div>
            <div className="font-[family-name:var(--font-display)] text-xl sm:text-2xl font-extrabold text-white">
              {loadingSongTitle}
            </div>
            <div className="h-2.5 w-full rounded-full shimmer-bar mt-3" />
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* STATE 1: SPOTLIGHT HOME + BAR OF THE DAY + HOT DROPS                */}
      {/* =================================================================== */}
      {!session && (
        <main className="relative z-10 max-w-[1060px] mx-auto px-4 sm:px-6 pt-10 sm:pt-16 pb-10">
          <div className="text-center max-w-3xl mx-auto">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#C8FF00] text-[#06040D] px-4 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.14em] -rotate-1 acid-shadow mb-6">
              <Zap className="h-3.5 w-3.5 fill-current" />
              Full Song · Synced Lyrics · Hinglish Decode
            </div>

            <h1 className="font-[family-name:var(--font-display)] text-[42px] sm:text-[66px] lg:text-[78px] font-extrabold tracking-[-0.04em] leading-[0.95] text-[#F7F6FF]">
              DROP A SONG.
              <br />
              DECODE THE{" "}
              <span className="text-[#C8FF00] drop-shadow-[0_0_28px_rgba(200,255,0,0.35)]">
                BARS.
              </span>
            </h1>

            <p className="mt-4 text-sm sm:text-lg text-[#B4ADC9] max-w-xl mx-auto leading-relaxed">
              Koi bhi rap song search karo — full song bajega, lyrics live sync honge, double-tap
              pe Vault, long-press pe Story Card.
            </p>
          </div>

          {/* GIANT SPOTLIGHT SEARCH BAR */}
          <div ref={searchContainerRef} className="relative max-w-2xl mx-auto mt-8">
            <form onSubmit={handleSearchSubmit}>
              <div className="spotlight-ring rounded-full flex items-center p-2 pl-5 sm:pl-6 gap-3">
                <Search className="h-5 w-5 text-[#C8FF00] shrink-0" />
                <input
                  type="text"
                  value={query}
                  onFocus={() =>
                    (searchResults.length > 0 || artistResults.length > 0) &&
                    setSearchDropdownOpen(true)
                  }
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search KR$NA, Talha Anjum, Hanumankind, Khatta Flow, Kendrick..."
                  aria-label="Search any rap song or artist"
                  className="flex-1 bg-transparent text-base sm:text-lg font-medium text-[#F7F6FF] placeholder:text-[#766F8E] focus:outline-none min-w-0"
                />
                {query && !searching && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setSearchResults([]);
                      setArtistResults([]);
                    }}
                    className="h-8 w-8 rounded-full hover:bg-white/10 inline-flex items-center justify-center text-[#B4ADC9] cursor-pointer"
                    aria-label="Clear search"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="submit"
                  disabled={searching}
                  className="h-11 px-5 sm:px-6 rounded-full bg-[#C8FF00] hover:bg-[#d8ff42] text-[#06040D] font-extrabold text-sm tracking-tight inline-flex items-center gap-2 cursor-pointer transition-transform active:scale-95 shrink-0 acid-shadow"
                >
                  {searching ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Play className="h-4 w-4 fill-current" />
                  )}
                  <span className="hidden sm:inline">Play</span>
                </button>
              </div>
            </form>

            {searchError && (
              <p className="mt-3 text-center text-xs text-[#FF8AC2] font-mono">{searchError}</p>
            )}

            {/* Instant Search Results or Skeletons */}
            {searching && searchResults.length === 0 && artistResults.length === 0 && (
              <div className="mt-3 rounded-3xl liquid-glass p-3 space-y-2">
                <div className="h-14 rounded-2xl shimmer-bar" />
                <div className="h-14 rounded-2xl shimmer-bar" />
              </div>
            )}

            {searchDropdownOpen && (searchResults.length > 0 || artistResults.length > 0) && (
              <div className="mt-3 rounded-3xl liquid-glass p-2.5 space-y-1 max-h-[440px] overflow-y-auto animate-fade-in">
                {artistResults.length > 0 && (
                  <div className="px-3 pt-1.5 pb-2.5 mb-1 border-b border-white/10">
                    <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#00F0FF] mb-2">
                      Artists — Open Stats &amp; Top Bars
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {artistResults.map((a) => (
                        <Link
                          key={a.id}
                          href={`/artists?artist=${encodeURIComponent(a.name)}`}
                          onClick={() => setSearchDropdownOpen(false)}
                          className="group inline-flex items-center gap-2 rounded-full bg-white/[0.07] hover:bg-[#00F0FF]/20 border border-white/14 hover:border-[#00F0FF]/60 px-3.5 py-1.5 text-sm font-bold text-[#F7F6FF] hover:text-[#00F0FF] transition-all"
                        >
                          <Mic2 className="h-3.5 w-3.5 text-[#00F0FF]" />
                          <span>{a.name}</span>
                          <span className="font-mono text-[10px] text-[#B4ADC9] group-hover:text-[#00F0FF]">
                            Profile →
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                {searchResults.length > 0 && (
                  <div className="px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#C8FF00]">
                    Tracks ({searchResults.length}) — Tap to play full song &amp; decode
                  </div>
                )}
                {searchResults.map((song) => (
                  <button
                    key={song.id}
                    type="button"
                    onClick={() => void openSong(song)}
                    className="group w-full flex items-center gap-3.5 p-2.5 rounded-2xl hover:bg-white/[0.09] transition-all text-left cursor-pointer"
                  >
                    <div className="h-13 w-13 rounded-xl overflow-hidden bg-white/10 border border-white/10 shrink-0 flex items-center justify-center">
                      {song.artworkUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={song.artworkUrl}
                          alt={song.title}
                          className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                        />
                      ) : (
                        <Disc3 className="h-6 w-6 text-[#C8FF00]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-base font-bold text-[#F7F6FF] group-hover:text-[#C8FF00] transition-colors truncate">
                          {song.title}
                        </span>
                        {song.hasSyncedLyrics && (
                          <span className="rounded-full bg-[#00F0FF]/15 border border-[#00F0FF]/40 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-[#00F0FF] shrink-0">
                            Synced
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#B4ADC9] truncate mt-0.5">
                        {song.artist}
                        {song.album ? ` · ${song.album}` : ""}
                      </div>
                    </div>
                    <span className="h-10 w-10 rounded-full bg-[#C8FF00]/15 group-hover:bg-[#C8FF00] text-[#C8FF00] group-hover:text-[#06040D] inline-flex items-center justify-center transition-all shrink-0">
                      <Play className="h-4 w-4 fill-current ml-0.5" />
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* FEATURE 4: BAR OF THE DAY SPOTLIGHT */}
          {barOfTheDay && (
            <section className="mt-10 max-w-3xl mx-auto">
              <button
                type="button"
                onClick={() =>
                  void launchByQuery(
                    barOfTheDay.query,
                    barOfTheDay.songTitle,
                    barOfTheDay.artist
                  )
                }
                className="group w-full text-left rounded-3xl liquid-glass p-5 sm:p-6 border border-[#C8FF00]/30 hover:border-[#C8FF00]/70 transition-all cursor-pointer active:scale-[0.99]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-[#FF2E93] text-white px-2.5 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider -rotate-1">
                      Bar of the Day
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#00F0FF]">
                      {barOfTheDay.techniqueTag}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-[#C8FF00]">
                    {barOfTheDay.rhymeDensityLabel} →
                  </span>
                </div>
                <p className="font-[family-name:var(--font-display)] text-lg sm:text-2xl font-extrabold text-white leading-snug group-hover:text-[#C8FF00] transition-colors">
                  &ldquo;{barOfTheDay.barText}&rdquo;
                </p>
                <p className="mt-2 text-xs sm:text-sm text-[#D6D0E8] leading-relaxed">
                  {barOfTheDay.meaningHinglish}
                </p>
                <div className="mt-3 font-mono text-[11px] text-[#B4ADC9]">
                  {barOfTheDay.songTitle} · <span className="text-white">{barOfTheDay.artist}</span>
                </div>
              </button>
            </section>
          )}

          {/* HOT DROPS GRID */}
          <section className="mt-12">
            <div className="flex items-center justify-between gap-2 mb-4 px-1">
              <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.16em] text-[#B4ADC9]">
                <Flame className="h-4 w-4 text-[#FF2E93]" />
                Hot Drops — Tap to Vibe &amp; Decode
              </div>
              <Link
                href="/shows"
                className="font-mono text-[11px] text-[#00F0FF] hover:text-[#C8FF00] transition-colors"
              >
                Legacy · MTV Hustle S1–S5 · 64 Bars →
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {HOT_DROPS.map((drop) => (
                <button
                  key={drop.query}
                  type="button"
                  onClick={() => void launchByQuery(drop.query, drop.title, drop.artist)}
                  className={cn(
                    "group relative rounded-3xl border border-white/12 bg-gradient-to-br p-5 text-left transition-all duration-200 cursor-pointer overflow-hidden",
                    "hover:-translate-y-1 hover:border-[#C8FF00]/60 active:scale-[0.98]",
                    drop.accent
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 font-mono text-[10px] font-extrabold tracking-wider -rotate-2 inline-block",
                        drop.pill
                      )}
                    >
                      {drop.tag}
                    </span>
                    <span className="h-10 w-10 rounded-full bg-black/35 border border-white/15 inline-flex items-center justify-center text-white group-hover:bg-[#C8FF00] group-hover:text-[#06040D] group-hover:border-[#C8FF00] transition-all">
                      <Play className="h-4 w-4 fill-current ml-0.5" />
                    </span>
                  </div>

                  <div className="mt-6">
                    <div className="font-[family-name:var(--font-display)] text-xl font-extrabold text-white tracking-tight truncate">
                      {drop.title}
                    </div>
                    <div className="mt-1 text-sm text-[#D6D0E8] truncate">{drop.artist}</div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        </main>
      )}

      {/* =================================================================== */}
      {/* STATE 2: ACTIVE SONG STAGE (SWIPE UP = KARAOKE · GESTURE POWERED!)  */}
      {/* =================================================================== */}
      {session && (
        <main className="relative z-10 max-w-[1320px] mx-auto px-4 sm:px-6 pt-3 pb-12 space-y-5 animate-fade-in">
          {/* FLOATING AUTO-THEMED NOW-PLAYING BAR (Swipe up for Karaoke!) */}
          <section
            onTouchStart={(e) => {
              playerSwipeStartYRef.current = e.touches[0]?.clientY ?? null;
            }}
            onTouchEnd={(e) => {
              const startY = playerSwipeStartYRef.current;
              const endY = e.changedTouches[0]?.clientY ?? null;
              if (startY !== null && endY !== null && startY - endY > 45 && session.foundLyrics) {
                setKaraokeOpen(true);
              }
              playerSwipeStartYRef.current = null;
            }}
            className="rounded-3xl liquid-glass p-4 sm:p-5 transition-colors duration-500"
            style={{ borderColor: `${palette.primary}38` }}
          >
            {/* Subtle swipe-up Karaoke pull handle (gesture affordance, zero clutter) */}
            {session.foundLyrics && (
              <button
                type="button"
                onClick={() => setKaraokeOpen(true)}
                title="Swipe up or press F for Fullscreen Karaoke"
                className="mx-auto mb-2.5 flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.2em] text-white/45 hover:text-white/85 transition-colors cursor-pointer"
              >
                <ChevronUp className="h-3 w-3" />
                Swipe up or press F for Karaoke · {palette.vibeName}
              </button>
            )}

            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              {/* Track Identity + Official Full-Song YouTube Mini Monitor */}
              <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                {useFullYouTube && session.youtubeVideoId ? (
                  <YouTubeAudioEngine
                    key={session.youtubeVideoId}
                    videoId={session.youtubeVideoId}
                    fallbackVideoIds={session.youtubeFallbackIds}
                    isMuted={isMuted}
                    onReady={(ctrl, dur) => {
                      ytControllerRef.current = ctrl;
                      if (dur > 0) setDuration(dur);
                    }}
                    onPlayStateChange={(playing) => {
                      setIsPlaying(playing);
                      if (playing) setAutoplayBlocked(false);
                    }}
                    onTimeUpdate={(t, d) => {
                      setCurrentTime(t);
                      if (d > 0) setDuration(d);
                    }}
                    onErrorFallback={() => {
                      setYtFailed(true);
                      setIsPlaying(false);
                      if (session.song.previewUrl) {
                        setTimeout(() => {
                          audioRef.current?.play().catch(() => setAutoplayBlocked(true));
                        }, 120);
                      }
                    }}
                  />
                ) : (
                  <div className="relative h-14 w-14 sm:h-16 sm:w-16 rounded-2xl overflow-hidden border border-white/15 bg-white/10 shrink-0 shadow-xl">
                    {session.song.artworkUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={session.song.artworkUrl}
                        alt={session.song.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="h-full w-full flex items-center justify-center bg-gradient-to-br from-[#FF2E93]/30 to-[#A855F7]/30">
                        <Disc3 className={cn("h-8 w-8 text-[#C8FF00]", isPlaying && "vinyl-spin")} />
                      </div>
                    )}
                  </div>
                )}

                <div className="min-w-0">
                  <h1 className="font-[family-name:var(--font-display)] text-xl sm:text-2xl font-extrabold text-white tracking-tight truncate">
                    {session.song.title}
                  </h1>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[#B4ADC9]">
                    <Link
                      href={`/artists?artist=${encodeURIComponent(
                        session.song.artist.split(/[,&×]|feat\.?|ft\.?/i)[0]?.trim() ||
                          session.song.artist
                      )}`}
                      className="font-semibold text-[#E8E4F8] hover:text-[#C8FF00] transition-colors truncate"
                      title="Open Artist Intelligence Profile"
                    >
                      {session.song.artist}
                    </Link>
                    {useFullYouTube && (
                      <span
                        className="rounded-full px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider border"
                        style={{
                          backgroundColor: `${palette.secondary}28`,
                          borderColor: `${palette.secondary}66`,
                          color: "#FFF",
                        }}
                      >
                        Full Song
                      </span>
                    )}
                    {session.metrics && (
                      <span className="font-mono text-[11px]" style={{ color: palette.primary }}>
                        {session.metrics.rhymeDensity}% density
                      </span>
                    )}
                    {session.synced && (
                      <span className="rounded-full bg-white/10 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-white/80">
                        Synced LRC
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* PLAY / PAUSE + AUTO-THEMED PROGRESS BAR + 3-WAY PILL (DECODE | RHYMES | FLOW) */}
              <div className="flex flex-wrap items-center gap-3">
                {useFullYouTube || session.song.previewUrl ? (
                  <div className="flex items-center gap-3 flex-1 sm:flex-initial min-w-[230px]">
                    <button
                      type="button"
                      onClick={togglePlayPause}
                      aria-label={isPlaying ? "Pause song" : "Play song"}
                      className="h-12 px-5 rounded-full text-[#06040D] font-extrabold text-sm inline-flex items-center gap-2 cursor-pointer transition-transform active:scale-95 shrink-0"
                      style={{
                        backgroundColor: palette.primary,
                        boxShadow: `0 0 28px ${palette.primary}55`,
                      }}
                    >
                      {isPlaying ? (
                        <>
                          <Pause className="h-4 w-4 fill-current" />
                          Pause
                        </>
                      ) : (
                        <>
                          <Play className="h-4 w-4 fill-current ml-0.5" />
                          Play
                        </>
                      )}
                    </button>

                    <div className="flex-1 sm:w-36 md:w-44 space-y-1">
                      <div
                        onClick={(e) => {
                          if (!duration) return;
                          const rect = e.currentTarget.getBoundingClientRect();
                          const ratio = Math.max(
                            0,
                            Math.min(1, (e.clientX - rect.left) / rect.width)
                          );
                          seekToSeconds(ratio * duration);
                        }}
                        className="h-2 rounded-full bg-white/15 overflow-hidden cursor-pointer"
                        role="slider"
                        aria-label="Full song audio progress"
                        aria-valuemin={0}
                        aria-valuemax={Math.round(duration)}
                        aria-valuenow={Math.round(currentTime)}
                        tabIndex={0}
                      >
                        <div
                          className="h-full rounded-full transition-all duration-150"
                          style={{
                            width: `${progressPct}%`,
                            background: `linear-gradient(90deg, ${palette.primary}, ${palette.accent}, ${palette.secondary})`,
                          }}
                        />
                      </div>
                      <div className="flex justify-between font-mono text-[10px] text-[#B4ADC9] tabular-nums">
                        <span>{formatSeconds(currentTime)}</span>
                        <span>{formatSeconds(duration || session.youtubeDurationSec || 30)}</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsMuted((m) => !m)}
                      aria-label={isMuted ? "Unmute" : "Mute"}
                      className="h-10 w-10 rounded-full border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] inline-flex items-center justify-center text-[#F7F6FF] cursor-pointer shrink-0"
                    >
                      {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                    </button>

                    {session.foundLyrics && (
                      <button
                        type="button"
                        onClick={toggleAutoSync}
                        aria-pressed={autoSync}
                        title={
                          autoSync
                            ? "Sync ON: lyrics follow the song. Click to turn Sync OFF."
                            : "Sync OFF: tap to lock lyrics back to the playing song."
                        }
                        className={cn(
                          "h-10 px-3.5 rounded-full border font-mono text-[11px] font-extrabold uppercase tracking-wider inline-flex items-center gap-1.5 transition-all cursor-pointer shrink-0 active:scale-95",
                          autoSync
                            ? "text-[#06040D] border-transparent"
                            : "border-white/15 bg-white/[0.06] text-[#B4ADC9] hover:text-white hover:bg-white/[0.12]"
                        )}
                        style={
                          autoSync
                            ? {
                                backgroundColor: palette.accent,
                                boxShadow: `0 0 20px ${palette.accent}55`,
                              }
                            : undefined
                        }
                      >
                        <Radio className={cn("h-3.5 w-3.5", autoSync && isPlaying && "animate-pulse")} />
                        <span>{autoSync ? "Sync ON" : "Sync OFF"}</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <span className="font-mono text-[11px] text-[#B4ADC9] px-3 py-1.5 rounded-full bg-white/[0.06] border border-white/10">
                    Lyrics-only session
                  </span>
                )}

                {/* Existing Segmented Pill cleanly hosts Decode | Rhymes | Flow (Feature 8 — no new button clutter!) */}
                {session.foundLyrics && (
                  <div className="inline-flex rounded-full bg-black/40 border border-white/12 p-1 shrink-0">
                    {(
                      [
                        { id: "decode", label: "Decode" },
                        { id: "rhymes", label: `Rhymes` },
                        { id: "flow", label: "Flow" },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setStageMode(m.id)}
                        className={cn(
                          "px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer",
                          stageMode === m.id
                            ? "text-[#06040D]"
                            : "text-[#B4ADC9] hover:text-white"
                        )}
                        style={
                          stageMode === m.id
                            ? {
                                backgroundColor:
                                  m.id === "decode"
                                    ? palette.secondary
                                    : m.id === "rhymes"
                                    ? palette.accent
                                    : palette.primary,
                                color: m.id === "decode" ? "#FFFFFF" : "#06040D",
                              }
                            : undefined
                        }
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {autoplayBlocked && !isPlaying && (useFullYouTube || session.song.previewUrl) && (
              <p className="mt-2.5 font-mono text-[11px]" style={{ color: palette.primary }}>
                Browser paused autoplay — tap Play above to start synced track audio.
              </p>
            )}
          </section>

          {/* FALLBACK IF NO PUBLIC LYRICS */}
          {!session.foundLyrics ? (
            <section className="rounded-3xl liquid-glass p-6 sm:p-8 max-w-2xl mx-auto space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-[family-name:var(--font-display)] text-xl font-extrabold text-white">
                    Public lyrics aren&apos;t indexed for this release yet.
                  </h2>
                  <p className="mt-1 text-sm text-[#B4ADC9]">
                    Full song audio still plays above — grab the lyrics once and paste below.
                    BARCODE saves them locally so this song unlocks automatically next time!
                  </p>
                </div>
                <a
                  href={`https://www.google.com/search?q=${encodeURIComponent(
                    `${session.song.title} ${session.song.artist} lyrics`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full bg-[#00F0FF]/15 hover:bg-[#00F0FF] text-[#7CF7FF] hover:text-[#06040D] border border-[#00F0FF]/50 px-3.5 py-1.5 font-mono text-xs font-extrabold transition-colors shrink-0"
                >
                  Find Lyrics ↗
                </a>
              </div>
              <textarea
                value={fallbackLyrics}
                onChange={(e) => setFallbackLyrics(e.target.value)}
                rows={7}
                placeholder="Paste the lyrics for this song here (saved automatically for future plays)..."
                className="w-full rounded-2xl bg-black/45 border border-white/15 p-4 text-sm text-white placeholder:text-[#766F8E] focus:border-[#C8FF00] focus:outline-none"
              />
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={!fallbackLyrics.trim()}
                  onClick={() => void openSong(session.song, fallbackLyrics)}
                  className="h-11 px-6 rounded-full bg-[#C8FF00] text-[#06040D] font-extrabold text-sm cursor-pointer disabled:opacity-40"
                >
                  Load Lyrics &amp; Decode
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const clip = await navigator.clipboard.readText();
                      if (clip.trim()) {
                        setFallbackLyrics(clip);
                        showToast("Pasted lyrics from clipboard");
                      }
                    } catch {
                      showToast("Press Ctrl+V inside the box to paste");
                    }
                  }}
                  className="h-11 px-4 rounded-full border border-white/15 bg-white/[0.06] hover:bg-white/[0.12] text-xs font-bold text-[#E8E4F8] cursor-pointer"
                >
                  Paste from Clipboard
                </button>
              </div>
            </section>
          ) : stageMode === "decode" ? (
            /* ============================================================= */
            /* SPLIT STAGE: LEFT = BREAKDOWN + LANG SWITCH + FLOW STRIP      */
            /*              RIGHT = LIVE SYNCED LYRICS + GESTURES + SLANG    */
            /* ============================================================= */
            <section className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
              {/* LEFT PANE: STICKY BAR BREAKDOWN CARD */}
              <div className="md:col-span-5 md:sticky md:top-20 order-2 md:order-1">
                {activeBar && (
                  <div
                    key={`${activeBar.barNumber}-${decodeLang}`}
                    className="rounded-3xl liquid-glass overflow-hidden animate-fade-in"
                  >
                    {/* Header with Vibe Tag + Tiny Contextual Vault/Share icons + Prev/Next */}
                    <div className="px-4 sm:px-5 py-3.5 border-b border-white/10 bg-white/[0.03] flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="rounded-full px-2.5 py-0.5 font-mono text-[11px] font-extrabold text-[#06040D] shrink-0"
                          style={{ backgroundColor: palette.primary }}
                        >
                          BAR {padBarNumber(activeBar.barNumber)}
                        </span>
                        {activeBreakdown?.vibeTag && (
                          <span className="rounded-full bg-[#FF2E93]/20 border border-[#FF2E93]/50 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#FF8AC2] truncate">
                            {activeBreakdown.vibeTag}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleSaveBarToVault(activeBar)}
                          title="Save to Vault (L or double-tap bar)"
                          aria-label="Save bar to Vault"
                          className={cn(
                            "h-8 w-8 rounded-full inline-flex items-center justify-center cursor-pointer transition-colors",
                            isCurrentBarSaved
                              ? "bg-[#FF2E93]/25 text-[#FF2E93]"
                              : "bg-white/[0.06] hover:bg-white/[0.14] text-[#B4ADC9] hover:text-white"
                          )}
                        >
                          <Heart className={cn("h-3.5 w-3.5", isCurrentBarSaved && "fill-current")} />
                        </button>
                        <button
                          type="button"
                          onClick={() => openBarCardForBar(activeBar)}
                          title="Create 1080×1920 Bar Card (S or long-press bar)"
                          aria-label="Share Bar Card"
                          className="h-8 w-8 rounded-full bg-white/[0.06] hover:bg-white/[0.14] text-[#B4ADC9] hover:text-white inline-flex items-center justify-center cursor-pointer"
                        >
                          <Share2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={activeBar.barNumber <= 1}
                          onClick={() => {
                            setAutoSync(false);
                            setActiveBarNumber((n) => Math.max(1, n - 1));
                          }}
                          aria-label="Previous bar (K)"
                          className="h-8 w-8 rounded-full bg-white/[0.06] hover:bg-white/[0.14] inline-flex items-center justify-center disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={activeBar.barNumber >= session.bars.length}
                          onClick={() => {
                            setAutoSync(false);
                            setActiveBarNumber((n) => Math.min(session.bars.length, n + 1));
                          }}
                          aria-label="Next bar (J)"
                          className="h-8 w-8 rounded-full bg-white/[0.06] hover:bg-white/[0.14] inline-flex items-center justify-center disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="p-4 sm:p-5 space-y-4">
                      {/* Quoted Active Line + Feature 6 Tiny Language Switch */}
                      <div
                        className="border-l-4 pl-3.5 py-0.5"
                        style={{ borderColor: palette.primary }}
                      >
                        <p className="text-base sm:text-lg font-extrabold text-white leading-snug">
                          {renderInteractiveBarTokens(
                            activeBar,
                            session.rhymeGroups,
                            rhymeGlow,
                            slangSet,
                            handleTapSlang
                          )}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-[#B4ADC9]">
                            <span>{activeBar.syllableCount} syl</span>
                            {activeBar.endRime && (
                              <span style={{ color: palette.accent }}>{activeBar.endRime}</span>
                            )}
                            {activeBar.startTimeSec !== null && (
                              <button
                                type="button"
                                onClick={() => seekToSeconds(activeBar.startTimeSec!)}
                                className="hover:underline cursor-pointer"
                                style={{ color: palette.primary }}
                              >
                                ▶ @{formatSeconds(activeBar.startTimeSec)}
                              </button>
                            )}
                          </div>

                          {/* FEATURE 6: TINY LANGUAGE SWITCH INSIDE BREAKDOWN CARD */}
                          <div
                            className="inline-flex items-center rounded-full bg-black/45 border border-white/10 p-0.5"
                            role="group"
                            aria-label="Decode language"
                          >
                            {DECODE_LANGUAGES.map((l) => (
                              <button
                                key={l.id}
                                type="button"
                                onClick={() => {
                                  setDecodeLang(l.id);
                                  if (activeBar) {
                                    void decodeBar(session, activeBar.barNumber, l.id);
                                  }
                                }}
                                className={cn(
                                  "px-2 py-0.5 rounded-full font-mono text-[9.5px] font-bold transition-colors cursor-pointer",
                                  decodeLang === l.id
                                    ? "bg-white text-[#06040D]"
                                    : "text-[#B4ADC9] hover:text-white"
                                )}
                              >
                                {l.short}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* AI Breakdown Body */}
                      {isDecodingCurrent ? (
                        <div className="space-y-2.5 py-1">
                          <div
                            className="flex items-center gap-2 font-mono text-[11px]"
                            style={{ color: palette.primary }}
                          >
                            <Sparkles className="h-3.5 w-3.5 animate-pulse" />
                            Decoding in {decodeLang}…
                          </div>
                          <div className="h-14 rounded-2xl shimmer-bar" />
                          <div className="h-16 rounded-2xl shimmer-bar" />
                        </div>
                      ) : activeBreakdown ? (
                        <div className="space-y-3">
                          <div className="rounded-2xl bg-black/40 border border-white/10 p-3.5">
                            <div
                              className="font-mono text-[10px] uppercase tracking-[0.16em] mb-1"
                              style={{ color: palette.accent }}
                            >
                              Meaning ({decodeLang})
                            </div>
                            <p className="text-[14px] leading-relaxed text-[#F7F6FF]">
                              {activeBreakdown.literalMeaning}
                            </p>
                          </div>

                          {activeBreakdown.deeperMeaning && (
                            <div className="rounded-2xl bg-gradient-to-br from-[#FF2E93]/14 to-[#A855F7]/14 border border-[#FF2E93]/35 p-3.5">
                              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#FF8AC2] mb-1">
                                Asli Matlab (Deep Layer)
                              </div>
                              <p className="text-[13.5px] leading-relaxed text-[#F7F6FF]">
                                {activeBreakdown.deeperMeaning}
                              </p>
                            </div>
                          )}

                          {activeBreakdown.wordplay.length > 0 && (
                            <div className="space-y-2">
                              <div
                                className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em]"
                                style={{ color: palette.primary }}
                              >
                                <GitBranch className="h-3.5 w-3.5" />
                                Wordplay Hit
                              </div>
                              {activeBreakdown.wordplay.map((wp, idx) => (
                                <div
                                  key={idx}
                                  className="rounded-2xl bg-white/[0.05] border border-white/15 p-3.5 space-y-2"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-extrabold text-white">
                                      &ldquo;{wp.phrase}&rdquo;
                                    </span>
                                    <span
                                      className="rounded-full px-2 py-0.5 font-mono text-[9px] font-extrabold uppercase text-[#06040D]"
                                      style={{ backgroundColor: palette.primary }}
                                    >
                                      {wp.category.replace(/_/g, " ")}
                                    </span>
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                                    <div className="rounded-xl bg-black/45 p-2 border border-white/10">
                                      <span className="font-mono text-[9px] uppercase text-[#00F0FF] block">
                                        Layer 1
                                      </span>
                                      <span className="text-[#F7F6FF]">{wp.meaning1}</span>
                                    </div>
                                    <div className="rounded-xl bg-black/45 p-2 border border-[#FF2E93]/35">
                                      <span className="font-mono text-[9px] uppercase text-[#FF8AC2] block">
                                        Layer 2
                                      </span>
                                      <span className="text-[#F7F6FF]">{wp.meaning2}</span>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          {activeBreakdown.flowAndCraft && (
                            <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3.5">
                              <div className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#D8B4FE] mb-1">
                                <Layers className="h-3.5 w-3.5" />
                                Flow &amp; Rhyme Craft
                              </div>
                              <p className="text-xs text-[#D6D0E8] leading-relaxed">
                                {activeBreakdown.flowAndCraft}
                              </p>
                            </div>
                          )}

                          {activeBreakdown.references.length > 0 && (
                            <div className="space-y-1.5">
                              {activeBreakdown.references.map((r, i) => (
                                <div
                                  key={i}
                                  className="rounded-xl bg-black/35 border border-white/10 px-3 py-2 text-xs"
                                >
                                  <strong style={{ color: palette.primary }}>{r.term}:</strong>{" "}
                                  <span className="text-[#D6D0E8]">{r.explanation}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : barDecodeError ? (
                        <div className="rounded-2xl bg-[#FF2E93]/10 border border-[#FF2E93]/35 p-3.5 text-xs text-[#FF8AC2] space-y-2">
                          <p>Free AI models are momentarily busy ({barDecodeError}).</p>
                          <button
                            type="button"
                            onClick={() => void decodeBar(session, activeBar.barNumber, decodeLang)}
                            className="rounded-full bg-white/15 hover:bg-white/25 px-3 py-1 font-mono text-[11px] text-white cursor-pointer"
                          >
                            Retry Next Model
                          </button>
                        </div>
                      ) : (
                        <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3.5 flex items-center justify-between gap-3">
                          <p className="text-xs text-[#B4ADC9] leading-relaxed">
                            Syncing live. Tap any bar on the right to decode in {decodeLang}.
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setAutoSync(false);
                              void decodeBar(session, activeBar.barNumber, decodeLang);
                            }}
                            className="rounded-full px-3 py-1.5 font-mono text-[11px] font-extrabold text-[#06040D] cursor-pointer shrink-0"
                            style={{ backgroundColor: palette.primary }}
                          >
                            Decode
                          </button>
                        </div>
                      )}

                      {/* FEATURE 8: COMPACT FLOW MAP STRIP RIGHT UNDER ACTIVE BAR */}
                      <FlowMapStrip
                        bars={session.bars}
                        activeBarNumber={activeBar.barNumber}
                        rhymeGroups={session.rhymeGroups}
                        compact
                        onSelectBar={(num) => {
                          const found = session.bars.find((b) => b.barNumber === num);
                          if (found) jumpToBar(found, true);
                        }}
                      />

                      {/* Connected Rhyme Pockets */}
                      {activeBar.rhymeConnections.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {activeBar.rhymeConnections.map((conn, idx) => {
                            const style = getRhymeColorStyle(conn.colorKey);
                            return (
                              <button
                                key={`${conn.groupId}-${idx}`}
                                type="button"
                                onClick={() => {
                                  setSelectedRhymeGroupId(conn.groupId);
                                  setStageMode("rhymes");
                                }}
                                className={cn(
                                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold cursor-pointer",
                                  style.bg,
                                  style.border,
                                  style.text
                                )}
                              >
                                <span className={cn("h-2 w-2 rounded-full", style.dot)} />
                                <span>&ldquo;{conn.phrase}&rdquo;</span>
                                <span className="font-mono text-[10px] opacity-80">
                                  {conn.phoneticPattern}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* RIGHT PANE: LIVE AUTO-SYNCED KINETIC LYRICS SHEET */}
              <div className="md:col-span-7 order-1 md:order-2 rounded-3xl liquid-glass overflow-hidden">
                {/* Minimal Offset + Rhyme Glow Header */}
                <div className="sticky top-0 z-10 px-4 sm:px-5 py-3 border-b border-white/10 bg-[#0D091A]/90 backdrop-blur-xl flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {/* Feature 11: Compact Lyric Offset (+/- 0.5s, also [ / ] shortcuts) */}
                    {session.synced ? (
                      <div
                        className="inline-flex items-center gap-0.5 rounded-full bg-white/[0.06] border border-white/10 px-1.5 py-0.5 font-mono text-[10px] text-[#B4ADC9]"
                        title="Adjust lyric timing offset (shortcuts: [ and ])"
                      >
                        <button
                          type="button"
                          onClick={() => adjustOffset(-0.5)}
                          aria-label="Delay lyrics by 0.5s"
                          className="h-5 w-5 rounded-full hover:bg-white/15 inline-flex items-center justify-center cursor-pointer"
                        >
                          <Minus className="h-2.5 w-2.5" />
                        </button>
                        <span className="px-1 tabular-nums">
                          {offsetSec === 0
                            ? "0.0s"
                            : offsetSec > 0
                            ? `+${offsetSec.toFixed(1)}s`
                            : `${offsetSec.toFixed(1)}s`}
                        </span>
                        <button
                          type="button"
                          onClick={() => adjustOffset(0.5)}
                          aria-label="Advance lyrics by 0.5s"
                          className="h-5 w-5 rounded-full hover:bg-white/15 inline-flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="h-2.5 w-2.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#B4ADC9]">
                        Lyrics · Tap any bar to jump
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="hidden xl:inline font-mono text-[10px] text-[#766F8E]">
                      2× tap = save · hold = card
                    </span>
                    <button
                      type="button"
                      onClick={() => setRhymeGlow((g) => !g)}
                      className={cn(
                        "rounded-full px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider border transition-colors cursor-pointer",
                        rhymeGlow
                          ? "bg-[#00F0FF]/15 border-[#00F0FF]/50 text-[#7CF7FF]"
                          : "bg-white/[0.05] border-white/12 text-[#B4ADC9]"
                      )}
                    >
                      Rhyme {rhymeGlow ? "ON" : "OFF"}
                    </button>
                  </div>
                </div>

                {/* Scrollable Kinetic Lyrics Stream (Single-tap = Seek + Decode · Double-tap = Vault · Long-press = Bar Card) */}
                <div className="p-3 sm:p-4 space-y-1.5 max-h-[70vh] overflow-y-auto select-none">
                  {/* Instrumental Intro Indicator — prevents Bar 01 glowing before vocals actually begin! */}
                  {isBeforeVocals && (
                    <div
                      className="mb-2 rounded-2xl border px-4 py-3 flex items-center justify-between gap-3 animate-fade-in"
                      style={{
                        backgroundColor: `${palette.primary}14`,
                        borderColor: `${palette.primary}45`,
                      }}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="h-2.5 w-2.5 rounded-full animate-ping shrink-0"
                          style={{ backgroundColor: palette.primary }}
                        />
                        <span className="font-mono text-xs font-bold uppercase tracking-wider text-white truncate">
                          Instrumental Intro · Vocals in{" "}
                          {Math.max(0.1, firstTimedSec - effectiveAudioTime).toFixed(1)}s
                        </span>
                      </div>
                      <div className="w-20 sm:w-28 h-1.5 rounded-full bg-white/15 overflow-hidden shrink-0">
                        <div
                          className="h-full rounded-full transition-all duration-150"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.max(0, (effectiveAudioTime / Math.max(0.5, firstTimedSec)) * 100)
                            )}%`,
                            backgroundColor: palette.primary,
                          }}
                        />
                      </div>
                    </div>
                  )}

                  {session.bars.map((bar) => {
                    const isSelected = !isBeforeVocals && bar.barNumber === activeBarNumber;
                    const isDecoded = Boolean(
                      barCache[`${session.song.id}:${bar.barNumber}:${decodeLang}`]
                    );
                    const isSaved = vaultKeys.has(`${session.song.id}:${bar.barNumber}`);
                    const isBursting = heartBurstBar === bar.barNumber;

                    return (
                      <button
                        key={bar.barNumber}
                        ref={(el) => {
                          lyricRefs.current[bar.barNumber] = el;
                        }}
                        type="button"
                        onPointerDown={() => handleLyricPointerDown(bar)}
                        onPointerUp={cancelLongPress}
                        onPointerLeave={cancelLongPress}
                        onPointerCancel={cancelLongPress}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          openBarCardForBar(bar);
                        }}
                        onClick={() => handleLyricClick(bar)}
                        aria-current={isSelected ? "true" : undefined}
                        className={cn(
                          "group relative w-full text-left rounded-2xl px-4 py-3.5 border transition-all duration-200 cursor-pointer flex items-start gap-3.5",
                          isSelected
                            ? "scale-[1.005]"
                            : "border-transparent hover:bg-white/[0.06]"
                        )}
                        style={
                          isSelected
                            ? {
                                background: `linear-gradient(95deg, ${palette.primary}26 0%, ${palette.secondary}18 65%, transparent 100%)`,
                                borderColor: `${palette.primary}75`,
                                boxShadow: `inset 4px 0 0 ${palette.primary}, 0 10px 28px rgba(0,0,0,0.35)`,
                              }
                            : undefined
                        }
                      >
                        {/* Floating Neon Heart Burst Animation on Double-Tap Save! */}
                        {isBursting && (
                          <span className="pointer-events-none absolute right-5 top-1/2 -translate-y-1/2 z-20 animate-ping">
                            <Heart className="h-8 w-8 text-[#FF2E93] fill-[#FF2E93]" />
                          </span>
                        )}

                        <div className="w-9 shrink-0 pt-1 flex flex-col items-start gap-1">
                          <span
                            className="font-mono text-[11px] font-bold"
                            style={{ color: isSelected ? palette.primary : "#766F8E" }}
                          >
                            {padBarNumber(bar.barNumber)}
                          </span>
                          {bar.startTimeSec !== null && (
                            <span className="font-mono text-[9px] text-[#766F8E]">
                              {formatSeconds(bar.startTimeSec)}
                            </span>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p
                            className={cn(
                              "text-lg sm:text-[21px] leading-snug tracking-[-0.015em] transition-colors break-words",
                              isSelected
                                ? "font-extrabold text-white"
                                : "font-bold text-white/60 group-hover:text-white/95"
                            )}
                          >
                            {renderInteractiveBarTokens(
                              bar,
                              session.rhymeGroups,
                              rhymeGlow,
                              slangSet,
                              handleTapSlang
                            )}
                          </p>
                        </div>

                        <div className="shrink-0 pt-1.5 flex items-center gap-1.5">
                          {isSaved && (
                            <Heart
                              aria-label="Saved in Vault"
                              className="h-3.5 w-3.5 text-[#FF2E93] fill-[#FF2E93]"
                            />
                          )}
                          {isDecoded && (
                            <span
                              title="Decoded"
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: palette.primary }}
                            />
                          )}
                          {bar.endRhymeSchemeLabel && (
                            <span
                              className="font-mono text-[10px] px-1.5 py-0.5 rounded-md border"
                              style={
                                isSelected
                                  ? {
                                      borderColor: `${palette.primary}88`,
                                      backgroundColor: `${palette.primary}20`,
                                      color: palette.primary,
                                    }
                                  : {
                                      borderColor: "rgba(255,255,255,0.1)",
                                      backgroundColor: "rgba(0,0,0,0.3)",
                                      color: "#766F8E",
                                    }
                              }
                            >
                              {bar.endRhymeSchemeLabel}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          ) : stageMode === "rhymes" ? (
            /* ============================================================= */
            /* MODE 2: NEON RHYME MAP                                         */
            /* ============================================================= */
            <section className="rounded-3xl liquid-glass p-5 sm:p-6 space-y-5 animate-fade-in">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#00F0FF]">
                    Phonetic Rhyme Architecture
                  </div>
                  <h2 className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-white mt-0.5">
                    {session.rhymeGroups.length} Rhyme Groups · {session.metrics?.rhymeDensity ?? 0}% Density
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedRhymeGroupId(null)}
                  className="rounded-full px-3.5 py-1.5 bg-white/10 hover:bg-white/15 font-mono text-xs text-white cursor-pointer"
                >
                  Show All Groups
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {session.rhymeGroups.map((group) => {
                  const style = getRhymeColorStyle(group.colorKey);
                  const isSel = selectedRhymeGroupId === group.id;
                  return (
                    <button
                      key={group.id}
                      type="button"
                      onClick={() =>
                        setSelectedRhymeGroupId((curr) => (curr === group.id ? null : group.id))
                      }
                      className={cn(
                        "inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer",
                        isSel
                          ? cn(style.bgActive, style.border, style.text, "scale-105")
                          : "bg-black/35 border-white/12 text-[#D6D0E8] hover:border-white/30"
                      )}
                    >
                      <span className={cn("h-2.5 w-2.5 rounded-full", style.dot)} />
                      <span>Group {group.label}</span>
                      <span className="font-mono text-[11px] opacity-85">
                        {group.phoneticPattern}
                      </span>
                    </button>
                  );
                })}
              </div>

              {selectedRhymeGroupId && (() => {
                const grp = session.rhymeGroups.find((g) => g.id === selectedRhymeGroupId);
                if (!grp) return null;
                return (
                  <div className="rounded-2xl bg-black/45 border border-[#C8FF00]/35 p-4 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#C8FF00]">
                        GROUP {grp.label} · {grp.phoneticPattern}
                      </span>
                      {grp.categories.map((cat) => (
                        <span
                          key={cat}
                          className="rounded-full bg-white/10 px-2 py-0.5 font-mono text-[10px] uppercase text-[#F7F6FF]"
                        >
                          {cat}
                        </span>
                      ))}
                    </div>
                    <p className="text-sm text-[#E8E4F8] leading-relaxed">
                      {grp.explanationHinglish}
                    </p>
                  </div>
                );
              })()}

              <div className="space-y-1.5 max-h-[60vh] overflow-y-auto pr-1">
                {session.bars.map((bar) => {
                  const visibleGroups = selectedRhymeGroupId
                    ? session.rhymeGroups.filter((g) => g.id === selectedRhymeGroupId)
                    : session.rhymeGroups;
                  const belongs =
                    !selectedRhymeGroupId ||
                    visibleGroups.some((g) => g.spans.some((s) => s.barIndex === bar.index));

                  return (
                    <button
                      key={bar.barNumber}
                      type="button"
                      onClick={() => {
                        setStageMode("decode");
                        jumpToBar(bar, true);
                      }}
                      className={cn(
                        "w-full text-left rounded-xl px-4 py-3 transition-all flex items-start gap-3 cursor-pointer hover:bg-white/[0.06]",
                        !belongs && "opacity-30"
                      )}
                    >
                      <span className="font-mono text-xs text-[#766F8E] pt-1 w-7 shrink-0">
                        {padBarNumber(bar.barNumber)}
                      </span>
                      <p className="text-base sm:text-lg font-bold text-white leading-relaxed">
                        {renderInteractiveBarTokens(
                          bar,
                          visibleGroups,
                          true,
                          slangSet,
                          handleTapSlang
                        )}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>
          ) : (
            /* ============================================================= */
            /* MODE 3: FEATURE 8 — FULL FLOW MAP VISUALIZER                   */
            /* ============================================================= */
            <section className="rounded-3xl liquid-glass p-5 sm:p-6 space-y-4 animate-fade-in">
              <div>
                <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#C8FF00]">
                  Cadence &amp; Rhyme Arc Map
                </div>
                <h2 className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-white mt-0.5">
                  Flow Visualizer · Avg {session.metrics?.avgSyllablesPerBar ?? 0} Syllables / Bar
                </h2>
              </div>
              <FlowMapStrip
                bars={session.bars}
                activeBarNumber={activeBarNumber}
                rhymeGroups={session.rhymeGroups}
                onSelectBar={(num) => {
                  setStageMode("decode");
                  const found = session.bars.find((b) => b.barNumber === num);
                  if (found) jumpToBar(found, true);
                }}
              />
            </section>
          )}
        </main>
      )}

      {/* FEATURE 1: 1080×1920 SHAREABLE BAR CARD MODAL */}
      <BarCardModal
        open={Boolean(barCardPayload)}
        payload={barCardPayload}
        palette={palette}
        onClose={() => setBarCardPayload(null)}
      />

      {/* FEATURE 2: FULLSCREEN KARAOKE OVERLAY */}
      {session && (
        <KaraokeOverlay
          open={karaokeOpen}
          songTitle={session.song.title}
          artist={session.song.artist}
          artworkUrl={session.song.artworkUrl}
          bars={session.bars}
          activeBarNumber={activeBarNumber}
          currentTime={currentTime}
          duration={duration || session.youtubeDurationSec || 30}
          isPlaying={isPlaying}
          offsetSec={offsetSec}
          palette={palette}
          onTogglePlay={togglePlayPause}
          onAdjustOffset={adjustOffset}
          onSelectBarAndExit={(barNum) => {
            setKaraokeOpen(false);
            const found = session.bars.find((b) => b.barNumber === barNum);
            if (found) jumpToBar(found, true);
          }}
          onClose={() => setKaraokeOpen(false)}
        />
      )}

      {/* FEATURE 5: CONTEXTUAL SLANG POP-OVER */}
      <SlangPopover
        term={activeSlangTerm}
        entry={activeSlangEntry}
        loading={slangLoading}
        error={slangError}
        onClose={() => setActiveSlangTerm(null)}
      />

      {/* KEYBOARD SHORTCUT CHEAT SHEET (Press ?) */}
      {shortcutsOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setShortcutsOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl liquid-glass p-6 space-y-3 animate-fade-in"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-[family-name:var(--font-display)] text-lg font-extrabold text-white">
                Shortcuts &amp; Gestures
              </h3>
              <button
                type="button"
                onClick={() => setShortcutsOpen(false)}
                className="h-7 w-7 rounded-full bg-white/10 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="space-y-2 font-mono text-xs text-[#D6D0E8]">
              <div className="flex justify-between"><span>Play / Pause</span><kbd className="text-[#C8FF00]">Space</kbd></div>
              <div className="flex justify-between"><span>Next / Prev Bar</span><kbd className="text-[#C8FF00]">J / K</kbd></div>
              <div className="flex justify-between"><span>Save Bar to Vault</span><kbd className="text-[#FF2E93]">L or 2× Tap</kbd></div>
              <div className="flex justify-between"><span>Share Bar Card</span><kbd className="text-[#00F0FF]">S or Long-Press</kbd></div>
              <div className="flex justify-between"><span>Fullscreen Karaoke</span><kbd className="text-[#C8FF00]">F or Swipe Up</kbd></div>
              <div className="flex justify-between"><span>Lyric Offset ±0.5s</span><kbd className="text-[#00F0FF]">[ / ]</kbd></div>
            </div>
          </div>
        </div>
      )}

      {/* PASTE CUSTOM LYRICS MODAL */}
      {pasteModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setPasteModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Paste custom lyrics"
        >
          <form
            onSubmit={handleOpenCustomPaste}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl liquid-glass p-6 space-y-4 animate-fade-in"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-[family-name:var(--font-display)] text-xl font-extrabold text-white">
                Paste Your Own Bars
              </h2>
              <button
                type="button"
                onClick={() => setPasteModalOpen(false)}
                className="h-8 w-8 rounded-full bg-white/10 inline-flex items-center justify-center text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="Track title (optional)"
                className="h-10 rounded-xl bg-black/45 border border-white/15 px-3.5 text-sm text-white placeholder:text-[#766F8E] focus:border-[#C8FF00] focus:outline-none"
              />
              <input
                type="text"
                value={customArtist}
                onChange={(e) => setCustomArtist(e.target.value)}
                placeholder="Artist (optional)"
                className="h-10 rounded-xl bg-black/45 border border-white/15 px-3.5 text-sm text-white placeholder:text-[#766F8E] focus:border-[#C8FF00] focus:outline-none"
              />
            </div>

            <textarea
              value={customLyrics}
              onChange={(e) => setCustomLyrics(e.target.value)}
              rows={8}
              placeholder="Paste Hindi, Hinglish, or English bars here..."
              className="w-full rounded-2xl bg-black/45 border border-white/15 p-4 text-sm text-white placeholder:text-[#766F8E] focus:border-[#C8FF00] focus:outline-none"
            />

            <button
              type="submit"
              disabled={!customLyrics.trim()}
              className="w-full h-11 rounded-full bg-[#C8FF00] hover:bg-[#d8ff42] text-[#06040D] font-extrabold text-sm cursor-pointer disabled:opacity-40 acid-shadow"
            >
              Decode Bars
            </button>
          </form>
        </div>
      )}

      {/* SUBTLE CONTEXTUAL TOAST */}
      {toastMsg && (
        <div
          role="status"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-50 rounded-full bg-[#06040D]/90 border border-[#C8FF00]/55 px-4 py-2 font-mono text-xs text-[#C8FF00] shadow-2xl animate-fade-in"
        >
          {toastMsg}
        </div>
      )}

      {/* MINIMAL FLOATING BOTTOM DOCK */}
      <FloatingDock hidden={karaokeOpen} />
    </div>
  );
}
