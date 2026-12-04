"use client";

import * as React from "react";
import Link from "next/link";
import { Disc3, Loader2, Play, Search, Share2, Swords, Trophy } from "lucide-react";
import { BarcodeLogo } from "@/components/brand/barcode-logo";
import { FloatingDock } from "@/components/navigation/floating-dock";
import { VibeBackdrop } from "@/components/studio/vibe-backdrop";
import { DEFAULT_VIBE_PALETTE } from "@/lib/vibe/color-extractor";
import type { ArtistProfileData } from "@/app/api/artists/profile/route";
import { cn } from "@/lib/utils";

const HOT_MATCHUPS = [
  { a: "Seedhe Maut", b: "KR$NA", tag: "DHH CLASSIC" },
  { a: "Talha Anjum", b: "DIVINE", tag: "DESI HEAVY" },
  { a: "Hanumankind", b: "Kendrick Lamar", tag: "GLOBAL" },
  { a: "Karan Aujla", b: "Sidhu Moose Wala", tag: "PUNJABI" },
];

export default function ArtistsVersusPage() {
  const [mode, setMode] = React.useState<"versus" | "profile">("versus");

  // Single artist profile state
  const [singleQuery, setSingleQuery] = React.useState("Seedhe Maut");
  const [singleProfile, setSingleProfile] = React.useState<ArtistProfileData | null>(null);
  const [loadingSingle, setLoadingSingle] = React.useState(false);

  // Versus mode state
  const [artistAInput, setArtistAInput] = React.useState("Seedhe Maut");
  const [artistBInput, setArtistBInput] = React.useState("KR$NA");
  const [profileA, setProfileA] = React.useState<ArtistProfileData | null>(null);
  const [profileB, setProfileB] = React.useState<ArtistProfileData | null>(null);
  const [loadingVersus, setLoadingVersus] = React.useState(false);
  const [error, setError] = React.useState("");
  const [shareNote, setShareNote] = React.useState("");

  const fetchProfile = async (name: string): Promise<ArtistProfileData> => {
    const res = await fetch("/api/artists/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ artist: name }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Could not analyze artist.");
    return data as ArtistProfileData;
  };

  const runVersus = React.useCallback(async (aName: string, bName: string) => {
    if (!aName.trim() || !bName.trim()) return;
    setError("");
    setLoadingVersus(true);
    try {
      const [resA, resB] = await Promise.all([
        fetchProfile(aName.trim()),
        fetchProfile(bName.trim()),
      ]);
      setProfileA(resA);
      setProfileB(resB);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Versus comparison failed.");
    } finally {
      setLoadingVersus(false);
    }
  }, []);

  const runSingle = React.useCallback(async (name: string) => {
    if (!name.trim()) return;
    setError("");
    setLoadingSingle(true);
    try {
      const res = await fetchProfile(name.trim());
      setSingleProfile(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load artist.");
    } finally {
      setLoadingSingle(false);
    }
  }, []);

  // Support deep link `/artists?artist=Talha+Anjum` or default Versus on mount
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const artistParam = params.get("artist");
    if (artistParam && artistParam.trim()) {
      setMode("profile");
      setSingleQuery(artistParam.trim());
      void runSingle(artistParam.trim());
    } else {
      void runVersus("Seedhe Maut", "KR$NA");
    }
  }, [runVersus, runSingle]);

  const shareVersus = async () => {
    if (!profileA || !profileB) return;
    const text = [
      `BARCODE VERSUS: ${profileA.artist} vs ${profileB.artist}`,
      `Rhyme Density: ${profileA.stats.avgRhymeDensity}% vs ${profileB.stats.avgRhymeDensity}%`,
      `Multisyllabic Rhymes: ${profileA.stats.multisyllabicRhymes} vs ${profileB.stats.multisyllabicRhymes}`,
      `Wordplay & Internals: ${profileA.stats.wordplaySignals} vs ${profileB.stats.wordplaySignals}`,
      `Avg Syllables/Bar: ${profileA.stats.avgSyllablesPerBar} vs ${profileB.stats.avgSyllablesPerBar}`,
      `Debate it on BARCODE → http://localhost:3000/artists`,
    ].join("\n");

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: `${profileA.artist} vs ${profileB.artist}`, text });
        return;
      } catch {
        // Fallback to copy
      }
    }
    await navigator.clipboard?.writeText(text).catch(() => {});
    setShareNote("Copied Versus scorecard!");
    setTimeout(() => setShareNote(""), 2500);
  };

  return (
    <div className="relative min-h-screen text-[#F7F6FF] pb-24">
      <VibeBackdrop
        palette={{
          ...DEFAULT_VIBE_PALETTE,
          primary: "#C8FF00",
          secondary: "#FF2E93",
          accent: "#00F0FF",
          vibeName: "Versus Arena",
        }}
        isPlaying={false}
      />

      <header className="sticky top-0 z-40 px-4 sm:px-6 pt-3 pb-2">
        <div className="max-w-[1160px] mx-auto rounded-full liquid-glass px-4 h-14 flex items-center justify-between gap-3">
          <Link href="/" aria-label="BARCODE Studio">
            <BarcodeLogo />
          </Link>
          <div className="inline-flex rounded-full bg-black/45 border border-white/12 p-1">
            <button
              type="button"
              onClick={() => setMode("versus")}
              className={cn(
                "px-3.5 py-1 rounded-full text-xs font-bold transition-all cursor-pointer",
                mode === "versus" ? "bg-[#FF2E93] text-white" : "text-[#B4ADC9] hover:text-white"
              )}
            >
              Versus
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("profile");
                if (!singleProfile) void runSingle(singleQuery);
              }}
              className={cn(
                "px-3.5 py-1 rounded-full text-xs font-bold transition-all cursor-pointer",
                mode === "profile"
                  ? "bg-[#C8FF00] text-[#06040D]"
                  : "text-[#B4ADC9] hover:text-white"
              )}
            >
              Artist Stats
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 max-w-[1160px] mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {mode === "versus" ? (
          <>
            <div className="text-center space-y-2">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FF2E93] text-white px-3.5 py-1 font-mono text-[10px] font-extrabold uppercase tracking-widest -rotate-1">
                <Swords className="h-3.5 w-3.5" />
                Live Phonetic Head-to-Head
              </div>
              <h1 className="font-[family-name:var(--font-display)] text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
                ARTIST VERSUS.
              </h1>
              <p className="text-sm text-[#B4ADC9]">
                Real rhyme density, multisyllabic chains, and flow telemetry computed directly from
                each MC&apos;s top tracks.
              </p>
            </div>

            {/* Versus Search Form + Hot Matchup Chips */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runVersus(artistAInput, artistBInput);
              }}
              className="rounded-3xl liquid-glass p-4 sm:p-5 max-w-3xl mx-auto space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-11 gap-2.5 items-center">
                <input
                  type="text"
                  value={artistAInput}
                  onChange={(e) => setArtistAInput(e.target.value)}
                  placeholder="Artist 1 (e.g. Seedhe Maut)"
                  className="sm:col-span-5 h-11 rounded-full bg-black/45 border border-[#C8FF00]/45 px-4 text-sm font-bold text-white focus:border-[#C8FF00] focus:outline-none"
                />
                <div className="sm:col-span-1 text-center font-[family-name:var(--font-display)] font-extrabold text-sm text-[#FF2E93]">
                  VS
                </div>
                <input
                  type="text"
                  value={artistBInput}
                  onChange={(e) => setArtistBInput(e.target.value)}
                  placeholder="Artist 2 (e.g. KR$NA)"
                  className="sm:col-span-5 h-11 rounded-full bg-black/45 border border-[#FF2E93]/45 px-4 text-sm font-bold text-white focus:border-[#FF2E93] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {HOT_MATCHUPS.map((m) => (
                    <button
                      key={`${m.a}-${m.b}`}
                      type="button"
                      onClick={() => {
                        setArtistAInput(m.a);
                        setArtistBInput(m.b);
                        void runVersus(m.a, m.b);
                      }}
                      className="rounded-full bg-white/[0.06] hover:bg-white/[0.14] border border-white/12 px-3 py-1 font-mono text-[10px] text-[#D6D0E8] cursor-pointer"
                    >
                      {m.a} vs {m.b}
                    </button>
                  ))}
                </div>
                <button
                  type="submit"
                  disabled={loadingVersus}
                  className="h-9 px-5 rounded-full bg-[#C8FF00] text-[#06040D] font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {loadingVersus ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Swords className="h-3.5 w-3.5" />
                  )}
                  Compare
                </button>
              </div>
            </form>

            {error && <p className="text-center font-mono text-xs text-[#FF8AC2]">{error}</p>}

            {/* Skeleton or Versus Arena */}
            {loadingVersus ? (
              <div className="rounded-3xl liquid-glass p-6 max-w-4xl mx-auto space-y-4">
                <div className="h-16 rounded-2xl shimmer-bar" />
                <div className="h-12 rounded-2xl shimmer-bar" />
                <div className="h-12 rounded-2xl shimmer-bar" />
                <div className="h-12 rounded-2xl shimmer-bar" />
              </div>
            ) : profileA && profileB ? (
              <section className="rounded-3xl liquid-glass p-5 sm:p-8 max-w-4xl mx-auto space-y-7 animate-fade-in">
                {/* Fighters Header */}
                <div className="grid grid-cols-2 gap-4 items-center">
                  <div className="flex items-center gap-3.5 min-w-0">
                    {profileA.artworkUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={profileA.artworkUrl}
                        alt={profileA.artist}
                        className="h-14 w-14 sm:h-16 sm:w-16 rounded-2xl object-cover border-2 border-[#C8FF00] shrink-0"
                      />
                    ) : (
                      <div className="h-14 w-14 rounded-2xl bg-[#C8FF00]/20 border border-[#C8FF00] flex items-center justify-center shrink-0">
                        <Disc3 className="h-6 w-6 text-[#C8FF00]" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="font-[family-name:var(--font-display)] text-lg sm:text-2xl font-extrabold text-[#C8FF00] truncate">
                        {profileA.artist}
                      </div>
                      <div className="font-mono text-[10px] text-[#B4ADC9]">
                        {profileA.stats.totalBarsAnalyzed} bars · {profileA.stats.analyzedTrackCount} tracks
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-3.5 min-w-0 text-right">
                    <div className="min-w-0">
                      <div className="font-[family-name:var(--font-display)] text-lg sm:text-2xl font-extrabold text-[#FF2E93] truncate">
                        {profileB.artist}
                      </div>
                      <div className="font-mono text-[10px] text-[#B4ADC9]">
                        {profileB.stats.totalBarsAnalyzed} bars · {profileB.stats.analyzedTrackCount} tracks
                      </div>
                    </div>
                    {profileB.artworkUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={profileB.artworkUrl}
                        alt={profileB.artist}
                        className="h-14 w-14 sm:h-16 sm:w-16 rounded-2xl object-cover border-2 border-[#FF2E93] shrink-0"
                      />
                    ) : (
                      <div className="h-14 w-14 rounded-2xl bg-[#FF2E93]/20 border border-[#FF2E93] flex items-center justify-center shrink-0">
                        <Disc3 className="h-6 w-6 text-[#FF2E93]" />
                      </div>
                    )}
                  </div>
                </div>

                {/* Animated Stat Bars */}
                <div className="space-y-5">
                  <VersusBar
                    label="Rhyme Density"
                    valA={profileA.stats.avgRhymeDensity}
                    valB={profileB.stats.avgRhymeDensity}
                    suffix="%"
                  />
                  <VersusBar
                    label="Multisyllabic Chains"
                    valA={profileA.stats.multisyllabicRhymes}
                    valB={profileB.stats.multisyllabicRhymes}
                  />
                  <VersusBar
                    label="Wordplay & Internal Signals"
                    valA={profileA.stats.wordplaySignals}
                    valB={profileB.stats.wordplaySignals}
                  />
                  <VersusBar
                    label="Avg Syllables / Bar"
                    valA={profileA.stats.avgSyllablesPerBar}
                    valB={profileB.stats.avgSyllablesPerBar}
                  />
                </div>

                {/* Signature Vocabulary Comparison */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-white/10">
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[#C8FF00] mb-2">
                      {profileA.artist} Signature Words
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {profileA.stats.mostUsedWords.map((w) => (
                        <span
                          key={w.word}
                          className="rounded-full bg-[#C8FF00]/12 border border-[#C8FF00]/35 px-2.5 py-0.5 font-mono text-[11px] text-[#E4FF7A]"
                        >
                          {w.word} ×{w.count}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-wider text-[#FF8AC2] mb-2">
                      {profileB.artist} Signature Words
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {profileB.stats.mostUsedWords.map((w) => (
                        <span
                          key={w.word}
                          className="rounded-full bg-[#FF2E93]/14 border border-[#FF2E93]/35 px-2.5 py-0.5 font-mono text-[11px] text-[#FF8AC2]"
                        >
                          {w.word} ×{w.count}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <span className="font-mono text-[10px] text-[#766F8E]">
                    Calculated live from top catalog tracks via BARCODE phonetic engine
                  </span>
                  <button
                    type="button"
                    onClick={() => void shareVersus()}
                    className="h-10 px-5 rounded-full bg-white text-[#06040D] font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    Share Debate Card
                  </button>
                </div>
                {shareNote && (
                  <p className="text-right font-mono text-xs text-[#C8FF00]">{shareNote}</p>
                )}
              </section>
            ) : null}
          </>
        ) : (
          /* ============================================================= */
          /* SINGLE ARTIST PROFILE & TOP SONGS                              */
          /* ============================================================= */
          <div className="space-y-6">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runSingle(singleQuery);
              }}
              className="max-w-xl mx-auto spotlight-ring rounded-full flex items-center p-2 pl-5 gap-2"
            >
              <Search className="h-4 w-4 text-[#C8FF00] shrink-0" />
              <input
                type="text"
                value={singleQuery}
                onChange={(e) => setSingleQuery(e.target.value)}
                placeholder="Search any rapper (Seedhe Maut, KR$NA, Kendrick)..."
                className="flex-1 bg-transparent text-sm font-bold text-white placeholder:text-[#766F8E] focus:outline-none"
              />
              <button
                type="submit"
                disabled={loadingSingle}
                className="h-9 px-5 rounded-full bg-[#C8FF00] text-[#06040D] font-extrabold text-xs cursor-pointer"
              >
                {loadingSingle ? "Scanning…" : "Inspect"}
              </button>
            </form>

            {loadingSingle ? (
              <div className="rounded-3xl liquid-glass p-6 space-y-3">
                <div className="h-14 rounded-2xl shimmer-bar" />
                <div className="h-28 rounded-2xl shimmer-bar" />
              </div>
            ) : singleProfile ? (
              <section className="space-y-6 animate-fade-in">
                <div className="rounded-3xl liquid-glass p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                  <div className="flex items-center gap-4">
                    {singleProfile.artworkUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={singleProfile.artworkUrl}
                        alt={singleProfile.artist}
                        className="h-20 w-20 rounded-2xl object-cover border-2 border-[#C8FF00]"
                      />
                    ) : (
                      <div className="h-20 w-20 rounded-2xl bg-[#C8FF00]/15 flex items-center justify-center">
                        <Trophy className="h-8 w-8 text-[#C8FF00]" />
                      </div>
                    )}
                    <div>
                      <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#C8FF00]">
                        Artist Intelligence Profile
                      </div>
                      <h2 className="font-[family-name:var(--font-display)] text-3xl font-extrabold text-white">
                        {singleProfile.artist}
                      </h2>
                      <p className="font-mono text-xs text-[#B4ADC9]">
                        {singleProfile.stats.totalBarsAnalyzed} bars analyzed across{" "}
                        {singleProfile.stats.analyzedTrackCount} tracks
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <MiniStat label="Rhyme %" value={`${singleProfile.stats.avgRhymeDensity}%`} />
                    <MiniStat label="Multis" value={String(singleProfile.stats.multisyllabicRhymes)} />
                    <MiniStat label="Wordplay" value={String(singleProfile.stats.wordplaySignals)} />
                    <MiniStat label="Syl/Bar" value={String(singleProfile.stats.avgSyllablesPerBar)} />
                  </div>
                </div>

                {/* Top Songs Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {singleProfile.topSongs.map((song) => (
                    <Link
                      key={song.id}
                      href={`/?q=${encodeURIComponent(`${song.title} ${song.artist}`)}`}
                      className="group rounded-3xl liquid-glass p-4 flex items-center gap-3.5 hover:border-[#C8FF00]/60 transition-all"
                    >
                      {song.artworkUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={song.artworkUrl}
                          alt={song.title}
                          className="h-14 w-14 rounded-xl object-cover shrink-0"
                        />
                      ) : (
                        <div className="h-14 w-14 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
                          <Disc3 className="h-6 w-6 text-[#C8FF00]" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-extrabold text-white group-hover:text-[#C8FF00] truncate">
                          {song.title}
                        </div>
                        <div className="text-xs text-[#B4ADC9] truncate">
                          {song.album || song.artist}
                        </div>
                      </div>
                      <span className="h-9 w-9 rounded-full bg-[#C8FF00]/15 group-hover:bg-[#C8FF00] text-[#C8FF00] group-hover:text-[#06040D] inline-flex items-center justify-center shrink-0 transition-colors">
                        <Play className="h-3.5 w-3.5 fill-current ml-0.5" />
                      </span>
                    </Link>
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        )}
      </main>

      <FloatingDock />
    </div>
  );
}

function VersusBar({
  label,
  valA,
  valB,
  suffix = "",
}: {
  label: string;
  valA: number;
  valB: number;
  suffix?: string;
}) {
  const total = Math.max(1, valA + valB);
  const pctA = Math.round((valA / total) * 100);
  const pctB = 100 - pctA;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between font-mono text-xs">
        <span className={cn("font-extrabold", valA >= valB ? "text-[#C8FF00]" : "text-white/75")}>
          {valA}
          {suffix}
        </span>
        <span className="uppercase tracking-widest text-[10px] text-[#B4ADC9]">{label}</span>
        <span className={cn("font-extrabold", valB >= valA ? "text-[#FF2E93]" : "text-white/75")}>
          {valB}
          {suffix}
        </span>
      </div>
      <div className="h-3.5 rounded-full bg-black/50 overflow-hidden flex gap-1 p-0.5 border border-white/10">
        <div
          className="h-full rounded-l-full bg-[#C8FF00] transition-all duration-700"
          style={{ width: `${Math.max(8, pctA)}%` }}
        />
        <div
          className="h-full rounded-r-full bg-[#FF2E93] transition-all duration-700"
          style={{ width: `${Math.max(8, pctB)}%` }}
        />
      </div>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-black/40 border border-white/10 px-3.5 py-2.5 text-center">
      <div className="font-mono text-[9px] uppercase text-[#766F8E]">{label}</div>
      <div className="font-[family-name:var(--font-display)] text-lg font-extrabold text-[#C8FF00]">
        {value}
      </div>
    </div>
  );
}
