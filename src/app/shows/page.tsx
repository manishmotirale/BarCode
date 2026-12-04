"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ChevronRight,
  Crown,
  Disc3,
  Flame,
  Loader2,
  Mic2,
  Play,
  Search,
  Sparkles,
  Tv,
  Users,
} from "lucide-react";
import { BarcodeLogo } from "@/components/brand/barcode-logo";
import { FloatingDock } from "@/components/navigation/floating-dock";
import { VibeBackdrop } from "@/components/studio/vibe-backdrop";
import { DEFAULT_VIBE_PALETTE } from "@/lib/vibe/color-extractor";
import {
  INDIAN_RAP_SHOW_SEASONS,
  type RapShowSeason,
  type ShowArtistEntry,
  type ShowFamily,
} from "@/lib/shows/indian-rap-shows";
import type { PlayableSongResult } from "@/app/api/songs/search/route";
import { cn } from "@/lib/utils";

const BADGE_TONE_CLASSES: Record<ShowArtistEntry["badgeTone"], string> = {
  acid: "bg-[#C8FF00] text-[#06040D]",
  pink: "bg-[#FF2E93] text-white",
  cyan: "bg-[#00F0FF] text-[#06040D]",
  violet: "bg-[#A855F7] text-white",
  amber: "bg-[#FF9500] text-[#06040D]",
};

function ShowsHubContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const seasonId = searchParams.get("season");
  const artistSlug = searchParams.get("artist");

  const [familyFilter, setFamilyFilter] = React.useState<"ALL" | ShowFamily>("ALL");
  const [filterText, setFilterText] = React.useState("");

  // Live catalog tracks loaded for Level 3 (when inspecting a specific artist inside a season)
  const [liveTracks, setLiveTracks] = React.useState<PlayableSongResult[]>([]);
  const [loadingLiveTracks, setLoadingLiveTracks] = React.useState(false);

  const selectedSeason: RapShowSeason | null = React.useMemo(
    () => INDIAN_RAP_SHOW_SEASONS.find((s) => s.id === seasonId) ?? null,
    [seasonId]
  );

  const selectedArtist: ShowArtistEntry | null = React.useMemo(() => {
    if (!selectedSeason || !artistSlug) return null;
    return selectedSeason.artists.find((a) => a.slug === artistSlug) ?? null;
  }, [selectedSeason, artistSlug]);

  // Fetch live multi-catalog tracks & albums when an artist album view opens (Level 3)
  React.useEffect(() => {
    if (!selectedArtist) {
      setLiveTracks([]);
      return;
    }
    let active = true;
    setLoadingLiveTracks(true);
    setLiveTracks([]);

    const queryName = selectedArtist.name.replace(/\s*\([^)]*\)/g, "").trim();
    const showHint =
      selectedSeason?.showFamily === "MTV Hustle"
        ? "Hustle"
        : selectedSeason?.showFamily === "Legacy"
        ? "Legacy"
        : "Red Bull 64 Bars";

    Promise.all([
      fetch("/api/songs/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: `${queryName} ${showHint}` }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null),
      fetch("/api/songs/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: queryName }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null),
    ])
      .then(([showData, artistData]) => {
        if (!active) return;
        const seen = new Set<string>();
        const merged: PlayableSongResult[] = [];
        const targetNorm = queryName.toLowerCase().replace(/[^a-z0-9]/g, "");

        const pushAll = (list: PlayableSongResult[], preferIndian: boolean) => {
          for (const s of list) {
            const key = `${s.title.toLowerCase()}::${s.artist.toLowerCase()}`;
            if (seen.has(key)) continue;
            const hay = `${s.title} ${s.artist} ${s.album ?? ""}`.toLowerCase();
            if (
              preferIndian &&
              !hay.includes(targetNorm) &&
              !hay.includes("hustle") &&
              !hay.includes("64 bars") &&
              !hay.includes("legacy")
            ) {
              continue;
            }
            seen.add(key);
            merged.push(s);
          }
        };

        pushAll(Array.isArray(showData?.songs) ? showData.songs : [], false);
        pushAll(Array.isArray(artistData?.songs) ? artistData.songs : [], true);
        setLiveTracks(merged.slice(0, 12));
      })
      .catch(() => {
        // Keep curated season tracks visible even if live catalog fails
      })
      .finally(() => {
        if (active) setLoadingLiveTracks(false);
      });

    return () => {
      active = false;
    };
  }, [selectedArtist, selectedSeason]);

  const openSeason = (id: string | null) => {
    setFilterText("");
    if (!id) router.push("/shows");
    else router.push(`/shows?season=${encodeURIComponent(id)}`);
  };

  const openArtist = (season: string, slug: string) => {
    setFilterText("");
    router.push(`/shows?season=${encodeURIComponent(season)}&artist=${encodeURIComponent(slug)}`);
  };

  const qNorm = filterText.trim().toLowerCase();

  const filteredSeasons = React.useMemo(() => {
    return INDIAN_RAP_SHOW_SEASONS.filter((s) => {
      if (familyFilter !== "ALL" && s.showFamily !== familyFilter) return false;
      if (!qNorm) return true;
      const hay = [
        s.title,
        s.subtitle,
        s.year,
        s.winner ?? "",
        s.runnerUp ?? "",
        ...s.judges,
        ...(s.squadBosses ?? []),
        ...s.artists.map((a) => `${a.name} ${a.city} ${a.tracks.map((t) => t.title).join(" ")}`),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(qNorm);
    });
  }, [familyFilter, qNorm]);

  const filteredSeasonArtists = React.useMemo(() => {
    if (!selectedSeason) return [];
    if (!qNorm) return selectedSeason.artists;
    return selectedSeason.artists.filter((a) => {
      const hay = `${a.name} ${a.badge} ${a.city} ${a.squad ?? ""} ${a.style} ${a.tracks
        .map((t) => t.title)
        .join(" ")}`.toLowerCase();
      return hay.includes(qNorm);
    });
  }, [selectedSeason, qNorm]);

  return (
    <div className="relative min-h-screen text-[#F7F6FF] overflow-x-hidden pb-28">
      <VibeBackdrop palette={DEFAULT_VIBE_PALETTE} isPlaying={false} energyLevel={0.5} />

      {/* FLOATING TOP BAR */}
      <header className="sticky top-0 z-40 px-4 sm:px-6 pt-3 pb-2">
        <div className="max-w-[1220px] mx-auto rounded-full liquid-glass px-4 sm:px-5 h-14 flex items-center justify-between gap-3">
          <Link href="/" aria-label="Back to BARCODE Studio">
            <BarcodeLogo />
          </Link>

          {/* Breadcrumb Trail */}
          <nav
            aria-label="Shows Breadcrumb"
            className="flex items-center gap-1.5 font-mono text-[11px] text-[#B4ADC9] min-w-0"
          >
            <button
              type="button"
              onClick={() => openSeason(null)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 transition-colors cursor-pointer shrink-0",
                !selectedSeason
                  ? "bg-[#C8FF00] text-[#06040D] font-extrabold"
                  : "hover:text-white hover:bg-white/10"
              )}
            >
              <Tv className="h-3.5 w-3.5" />
              <span>Shows</span>
            </button>

            {selectedSeason && (
              <>
                <ChevronRight className="h-3.5 w-3.5 text-[#766F8E] shrink-0" />
                <button
                  type="button"
                  onClick={() => openSeason(selectedSeason.id)}
                  className={cn(
                    "rounded-full px-2.5 py-1 truncate max-w-[150px] sm:max-w-[220px] transition-colors cursor-pointer",
                    !selectedArtist
                      ? "bg-[#FF2E93] text-white font-extrabold"
                      : "hover:text-white hover:bg-white/10"
                  )}
                >
                  {selectedSeason.seasonNumber}
                </button>
              </>
            )}

            {selectedArtist && (
              <>
                <ChevronRight className="h-3.5 w-3.5 text-[#766F8E] shrink-0 hidden sm:inline" />
                <span className="hidden sm:inline rounded-full bg-[#00F0FF] text-[#06040D] font-extrabold px-2.5 py-1 truncate max-w-[160px]">
                  {selectedArtist.name}
                </span>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="relative z-10 max-w-[1220px] mx-auto px-4 sm:px-6 pt-6 sm:pt-10 space-y-8 animate-fade-in">
        {/* ================================================================= */}
        {/* LEVEL 1: ALL INDIAN RAP SHOWS & SEASONS                           */}
        {/* ================================================================= */}
        {!selectedSeason && (
          <>
            <section className="text-center max-w-3xl mx-auto">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#FF2E93] text-white px-4 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.14em] -rotate-1 pink-shadow mb-5">
                <Tv className="h-3.5 w-3.5" />
                Indian Rap Reality Shows · Seasons &amp; Artists
              </div>

              <h1 className="font-[family-name:var(--font-display)] text-4xl sm:text-6xl font-extrabold tracking-[-0.04em] leading-[0.96] text-white">
                SHOWS &amp;{" "}
                <span className="text-[#C8FF00] drop-shadow-[0_0_24px_rgba(200,255,0,0.3)]">
                  SEASONS.
                </span>
              </h1>

              <p className="mt-3 text-sm sm:text-base text-[#B4ADC9] max-w-xl mx-auto">
                Pick a season → explore every contestant&apos;s album → tap any show track to play
                full audio, synced lyrics &amp; Hinglish bar decode.
              </p>

              {/* Show Family Filter + Instant Search */}
              <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
                <div className="inline-flex flex-wrap justify-center rounded-full liquid-glass p-1">
                  {(["ALL", "Legacy", "MTV Hustle", "Red Bull 64 Bars"] as const).map((fam) => (
                    <button
                      key={fam}
                      type="button"
                      onClick={() => setFamilyFilter(fam)}
                      className={cn(
                        "px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer",
                        familyFilter === fam
                          ? "bg-[#C8FF00] text-[#06040D]"
                          : "text-[#B4ADC9] hover:text-white"
                      )}
                    >
                      {fam === "ALL" ? "All Shows" : fam}
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="h-3.5 w-3.5 text-[#766F8E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={filterText}
                    onChange={(e) => setFilterText(e.target.value)}
                    placeholder="Find season, artist, or track..."
                    aria-label="Filter rap show seasons or artists"
                    className="w-full h-9 rounded-full liquid-glass pl-9 pr-4 text-xs text-white placeholder:text-[#766F8E] focus:border-[#C8FF00] focus:outline-none"
                  />
                </div>
              </div>
            </section>

            {/* SEASONS ALBUM GRID */}
            <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredSeasons.map((season) => (
                <button
                  key={season.id}
                  type="button"
                  onClick={() => openSeason(season.id)}
                  className={cn(
                    "group relative rounded-3xl border border-white/14 bg-gradient-to-br p-6 text-left transition-all duration-200 cursor-pointer overflow-hidden backdrop-blur-xl",
                    "hover:-translate-y-1 hover:border-[#C8FF00]/70 active:scale-[0.99]",
                    season.accentGradient
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        "rounded-full px-3 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider -rotate-1 inline-block",
                        season.pillClass
                      )}
                    >
                      {season.seasonNumber} · {season.year}
                    </span>
                    <span className="font-mono text-[10px] text-[#D6D0E8]">
                      {season.artists.length} Artists →
                    </span>
                  </div>

                  <h2 className="mt-4 font-[family-name:var(--font-display)] text-2xl font-extrabold text-white tracking-tight group-hover:text-[#C8FF00] transition-colors">
                    {season.title}
                  </h2>
                  <p className="mt-1.5 text-xs text-[#D6D0E8] leading-relaxed line-clamp-2">
                    {season.subtitle}
                  </p>

                  {/* Winner & Judges strip */}
                  <div className="mt-4 pt-3.5 border-t border-white/12 space-y-2">
                    {season.winner && (
                      <div className="flex items-center gap-2 text-xs">
                        <Crown className="h-3.5 w-3.5 text-[#C8FF00] shrink-0" />
                        <span className="text-[#B4ADC9]">Winner:</span>
                        <span className="font-bold text-white truncate">{season.winner}</span>
                        {season.runnerUp && (
                          <span className="text-[#766F8E] truncate">· 2nd: {season.runnerUp}</span>
                        )}
                      </div>
                    )}
                    <div className="flex items-center gap-2 text-[11px] text-[#B4ADC9]">
                      <Users className="h-3.5 w-3.5 text-[#00F0FF] shrink-0" />
                      <span className="truncate">
                        {season.judges.join(", ")}
                        {season.squadBosses?.length
                          ? ` · Bosses: ${season.squadBosses.join(", ")}`
                          : ""}
                      </span>
                    </div>
                  </div>

                  {/* Artist Preview Chips */}
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {season.artists.slice(0, 5).map((a) => (
                      <span
                        key={a.slug}
                        className="rounded-full bg-black/40 border border-white/12 px-2.5 py-0.5 font-mono text-[10px] text-[#E8E4F8]"
                      >
                        {a.name.split(" (")[0]}
                      </span>
                    ))}
                    {season.artists.length > 5 && (
                      <span className="rounded-full bg-black/30 px-2 py-0.5 font-mono text-[10px] text-[#B4ADC9]">
                        +{season.artists.length - 5}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </section>

            {filteredSeasons.length === 0 && (
              <div className="rounded-3xl liquid-glass p-10 text-center space-y-2">
                <p className="text-sm text-[#B4ADC9]">
                  No show season or artist matched &ldquo;{filterText}&rdquo;.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setFilterText("");
                    setFamilyFilter("ALL");
                  }}
                  className="rounded-full bg-[#C8FF00] text-[#06040D] px-4 py-1.5 font-mono text-xs font-extrabold cursor-pointer"
                >
                  Show All Seasons
                </button>
              </div>
            )}
          </>
        )}

        {/* ================================================================= */}
        {/* LEVEL 2: INSIDE A SEASON — ANTHEMS + EVERY ARTIST IN THIS SEASON  */}
        {/* ================================================================= */}
        {selectedSeason && !selectedArtist && (
          <div className="space-y-7 animate-fade-in">
            <button
              type="button"
              onClick={() => openSeason(null)}
              className="inline-flex items-center gap-1.5 rounded-full liquid-glass px-3.5 py-1.5 font-mono text-xs text-[#D6D0E8] hover:text-[#C8FF00] transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All Shows &amp; Seasons
            </button>

            {/* Season Album Banner */}
            <section
              className={cn(
                "rounded-3xl border border-white/15 bg-gradient-to-br p-6 sm:p-8 backdrop-blur-xl",
                selectedSeason.accentGradient
              )}
            >
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <span
                  className={cn(
                    "rounded-full px-3 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider",
                    selectedSeason.pillClass
                  )}
                >
                  {selectedSeason.seasonNumber} · {selectedSeason.year}
                </span>
                <span className="rounded-full bg-black/40 border border-white/15 px-3 py-0.5 font-mono text-[10px] text-[#D6D0E8]">
                  {selectedSeason.network}
                </span>
              </div>

              <h1 className="font-[family-name:var(--font-display)] text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
                {selectedSeason.title}
              </h1>
              <p className="mt-2.5 text-sm sm:text-base text-[#E8E4F8] max-w-3xl leading-relaxed">
                {selectedSeason.description}
              </p>

              <div className="mt-5 flex flex-wrap gap-3 font-mono text-xs">
                {selectedSeason.winner && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-black/45 border border-[#C8FF00]/45 px-3.5 py-1.5 text-[#C8FF00]">
                    <Crown className="h-3.5 w-3.5" />
                    Winner: {selectedSeason.winner}
                  </span>
                )}
                {selectedSeason.runnerUp && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-black/45 border border-[#FF2E93]/45 px-3.5 py-1.5 text-[#FF8AC2]">
                    Runner-Up: {selectedSeason.runnerUp}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5 rounded-full bg-black/40 border border-white/12 px-3.5 py-1.5 text-[#D6D0E8]">
                  Judges: {selectedSeason.judges.join(", ")}
                </span>
                {selectedSeason.squadBosses && selectedSeason.squadBosses.length > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-black/40 border border-white/12 px-3.5 py-1.5 text-[#7CF7FF]">
                    Squad Bosses: {selectedSeason.squadBosses.join(", ")}
                  </span>
                )}
              </div>

              {/* Season Anthems — Instant 1-Click Play & Decode */}
              <div className="mt-6 pt-5 border-t border-white/12">
                <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#C8FF00] mb-3">
                  <Flame className="h-3.5 w-3.5 text-[#FF2E93]" />
                  Top Season Anthems — Tap to Play &amp; Decode Live
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {selectedSeason.anthems.map((anthem) => (
                    <Link
                      key={anthem.query}
                      href={`/?q=${encodeURIComponent(anthem.query)}`}
                      className="group flex items-center justify-between gap-3 rounded-2xl bg-black/45 hover:bg-black/65 border border-white/12 hover:border-[#C8FF00]/65 px-3.5 py-3 transition-all"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold text-white group-hover:text-[#C8FF00] truncate">
                          {anthem.title}
                        </div>
                        {anthem.tag && (
                          <div className="text-[11px] text-[#B4ADC9] truncate">{anthem.tag}</div>
                        )}
                      </div>
                      <span className="h-8 w-8 rounded-full bg-[#C8FF00]/15 group-hover:bg-[#C8FF00] text-[#C8FF00] group-hover:text-[#06040D] inline-flex items-center justify-center shrink-0 transition-colors">
                        <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            </section>

            {/* EVERY ARTIST IN THIS SEASON */}
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#00F0FF]">
                    In-Season Roster ({filteredSeasonArtists.length} Artists)
                  </div>
                  <h2 className="font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-extrabold text-white mt-0.5">
                    Pick an Artist to Open Their Season Album
                  </h2>
                </div>

                <div className="relative w-full sm:w-64">
                  <Search className="h-3.5 w-3.5 text-[#766F8E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={filterText}
                    onChange={(e) => setFilterText(e.target.value)}
                    placeholder="Filter artists or songs..."
                    aria-label="Filter contestants in season"
                    className="w-full h-9 rounded-full liquid-glass pl-9 pr-4 text-xs text-white placeholder:text-[#766F8E] focus:border-[#00F0FF] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredSeasonArtists.map((artist) => (
                  <button
                    key={artist.slug}
                    type="button"
                    onClick={() => openArtist(selectedSeason.id, artist.slug)}
                    className="group rounded-3xl liquid-glass p-5 text-left border border-white/12 hover:border-[#00F0FF]/65 hover:-translate-y-1 transition-all cursor-pointer flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 font-mono text-[9.5px] font-extrabold uppercase tracking-wider",
                            BADGE_TONE_CLASSES[artist.badgeTone]
                          )}
                        >
                          {artist.badge}
                        </span>
                        <span className="font-mono text-[10px] text-[#B4ADC9]">
                          {artist.tracks.length} Show Tracks →
                        </span>
                      </div>

                      <div className="mt-4 flex items-center gap-3">
                        <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-[#FF2E93]/30 to-[#00F0FF]/25 border border-white/15 flex items-center justify-center shrink-0">
                          <Mic2 className="h-5 w-5 text-[#C8FF00]" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-[family-name:var(--font-display)] text-xl font-extrabold text-white group-hover:text-[#C8FF00] transition-colors truncate">
                            {artist.name}
                          </h3>
                          <div className="text-xs text-[#B4ADC9] truncate">
                            {artist.city}
                            {artist.squad ? ` · ${artist.squad}` : ""}
                          </div>
                        </div>
                      </div>

                      <p className="mt-3 text-xs text-[#D6D0E8]">{artist.style}</p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-white/10 flex flex-wrap gap-1.5">
                      {artist.tracks.slice(0, 3).map((t) => (
                        <span
                          key={t.title}
                          className="rounded-full bg-white/[0.07] border border-white/10 px-2.5 py-0.5 font-mono text-[10px] text-[#E8E4F8] truncate max-w-[160px]"
                        >
                          ♪ {t.title}
                        </span>
                      ))}
                    </div>
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* ================================================================= */}
        {/* LEVEL 3: INSIDE AN ARTIST — SEASON ALBUM + LIVE DISCOGRAPHY       */}
        {/* ================================================================= */}
        {selectedSeason && selectedArtist && (
          <div className="space-y-7 animate-fade-in">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => openSeason(selectedSeason.id)}
                className="inline-flex items-center gap-1.5 rounded-full liquid-glass px-3.5 py-1.5 font-mono text-xs text-[#D6D0E8] hover:text-[#C8FF00] transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to {selectedSeason.title}
              </button>

              <Link
                href={`/artists?artist=${encodeURIComponent(
                  selectedArtist.name.replace(/\s*\([^)]*\)/g, "").trim()
                )}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#00F0FF]/15 hover:bg-[#00F0FF] text-[#7CF7FF] hover:text-[#06040D] border border-[#00F0FF]/50 px-4 py-1.5 font-mono text-xs font-extrabold transition-colors"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Open Artist Stats &amp; Versus →
              </Link>
            </div>

            {/* Artist Season Album Header */}
            <section
              className={cn(
                "rounded-3xl border border-white/15 bg-gradient-to-br p-6 sm:p-8 backdrop-blur-xl",
                selectedSeason.accentGradient
              )}
            >
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <span
                  className={cn(
                    "rounded-full px-3 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider",
                    BADGE_TONE_CLASSES[selectedArtist.badgeTone]
                  )}
                >
                  {selectedArtist.badge}
                </span>
                <span className="rounded-full bg-black/45 border border-white/15 px-3 py-0.5 font-mono text-[10px] text-[#E8E4F8]">
                  {selectedSeason.title} ({selectedSeason.year})
                </span>
              </div>

              <h1 className="font-[family-name:var(--font-display)] text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
                {selectedArtist.name}
              </h1>
              <p className="mt-2 text-sm text-[#E8E4F8]">
                {selectedArtist.style} · {selectedArtist.city}
                {selectedArtist.squad ? ` · ${selectedArtist.squad}` : ""}
              </p>
            </section>

            {/* SECTION A: CURATED SEASON SHOW ALBUM TRACKS */}
            <section className="rounded-3xl liquid-glass p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#C8FF00]">
                    {selectedSeason.seasonNumber} Show Album
                  </div>
                  <h2 className="font-[family-name:var(--font-display)] text-xl sm:text-2xl font-extrabold text-white mt-0.5">
                    Signature Show Tracks — Tap to Play &amp; Decode
                  </h2>
                </div>
                <span className="font-mono text-xs text-[#B4ADC9]">
                  {selectedArtist.tracks.length} Tracks
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {selectedArtist.tracks.map((track, idx) => (
                  <Link
                    key={track.query}
                    href={`/?q=${encodeURIComponent(track.query)}`}
                    className="group flex items-center gap-3.5 rounded-2xl bg-black/40 hover:bg-white/[0.08] border border-white/10 hover:border-[#C8FF00]/65 p-3.5 transition-all"
                  >
                    <span className="font-mono text-xs font-bold text-[#766F8E] w-6 text-center shrink-0">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-[#C8FF00]/20 to-[#FF2E93]/20 border border-white/12 flex items-center justify-center shrink-0">
                      <Disc3 className="h-5 w-5 text-[#C8FF00]" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-base font-extrabold text-white group-hover:text-[#C8FF00] transition-colors truncate">
                        {track.title}
                      </div>
                      <div className="text-xs text-[#B4ADC9] truncate">
                        {selectedArtist.name}
                        {track.tag ? ` · ${track.tag}` : ""}
                      </div>
                    </div>
                    <span className="h-9 w-9 rounded-full bg-[#C8FF00]/15 group-hover:bg-[#C8FF00] text-[#C8FF00] group-hover:text-[#06040D] inline-flex items-center justify-center shrink-0 transition-all">
                      <Play className="h-4 w-4 fill-current ml-0.5" />
                    </span>
                  </Link>
                ))}
              </div>
            </section>

            {/* SECTION B: LIVE MULTI-CATALOG ALBUMS & FULL DISCOGRAPHY */}
            <section className="rounded-3xl liquid-glass p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#00F0FF]">
                    Live Multi-Catalog Feed
                  </div>
                  <h2 className="font-[family-name:var(--font-display)] text-xl sm:text-2xl font-extrabold text-white mt-0.5">
                    More Releases &amp; Synced Albums by {selectedArtist.name.split(" (")[0]}
                  </h2>
                </div>
                {loadingLiveTracks && <Loader2 className="h-4 w-4 text-[#00F0FF] animate-spin" />}
              </div>

              {loadingLiveTracks ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div className="h-16 rounded-2xl shimmer-bar" />
                  <div className="h-16 rounded-2xl shimmer-bar" />
                  <div className="h-16 rounded-2xl shimmer-bar" />
                </div>
              ) : liveTracks.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {liveTracks.map((song) => (
                    <Link
                      key={song.id}
                      href={`/?q=${encodeURIComponent(`${song.title} ${song.artist}`)}`}
                      className="group flex items-center gap-3 rounded-2xl bg-black/40 hover:bg-white/[0.08] border border-white/10 hover:border-[#00F0FF]/60 p-3 transition-all"
                    >
                      {song.artworkUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={song.artworkUrl}
                          alt={song.title}
                          className="h-12 w-12 rounded-xl object-cover shrink-0 border border-white/10"
                        />
                      ) : (
                        <div className="h-12 w-12 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                          <Disc3 className="h-5 w-5 text-[#00F0FF]" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-bold text-white group-hover:text-[#00F0FF] truncate">
                            {song.title}
                          </span>
                          {song.hasSyncedLyrics && (
                            <span className="rounded-full bg-[#00F0FF]/15 border border-[#00F0FF]/40 px-1.5 py-0.2 font-mono text-[8px] font-bold uppercase text-[#00F0FF] shrink-0">
                              Synced
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#B4ADC9] truncate">
                          {song.album || song.artist}
                        </div>
                      </div>
                      <span className="h-8 w-8 rounded-full bg-white/10 group-hover:bg-[#00F0FF] text-white group-hover:text-[#06040D] inline-flex items-center justify-center shrink-0 transition-colors">
                        <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                      </span>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#B4ADC9]">
                  Tap any of the curated show tracks above to play full audio &amp; decode bars
                  live in BARCODE Studio.
                </p>
              )}
            </section>
          </div>
        )}
      </main>

      <FloatingDock />
    </div>
  );
}

export default function ShowsPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen bg-[#06040D] flex items-center justify-center font-mono text-xs text-[#C8FF00]">
          Loading Indian Rap Shows…
        </div>
      }
    >
      <ShowsHubContent />
    </React.Suspense>
  );
}
