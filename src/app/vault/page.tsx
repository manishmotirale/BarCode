"use client";

import * as React from "react";
import Link from "next/link";
import { Heart, Search, Share2, Sparkles, Trash2 } from "lucide-react";
import { BarcodeLogo } from "@/components/brand/barcode-logo";
import { FloatingDock } from "@/components/navigation/floating-dock";
import { VibeBackdrop } from "@/components/studio/vibe-backdrop";
import { BarCardModal, type BarCardPayload } from "@/components/studio/bar-card-modal";
import { DEFAULT_VIBE_PALETTE } from "@/lib/vibe/color-extractor";
import {
  loadVaultBars,
  removeVaultBar,
  type SavedVaultBar,
} from "@/lib/storage/barcode-store";
import { cn, padBarNumber } from "@/lib/utils";

export default function VaultPage() {
  const [bars, setBars] = React.useState<SavedVaultBar[]>([]);
  const [hydrated, setHydrated] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const [artistFilter, setArtistFilter] = React.useState("ALL");
  const [wordplayFilter, setWordplayFilter] = React.useState("ALL");
  const [cardPayload, setCardPayload] = React.useState<BarCardPayload | null>(null);

  React.useEffect(() => {
    setBars(loadVaultBars());
    setHydrated(true);
  }, []);

  const artists = React.useMemo(() => {
    return Array.from(new Set(bars.map((b) => b.artist).filter(Boolean)));
  }, [bars]);

  const wordplayTypes = React.useMemo(() => {
    return Array.from(
      new Set(bars.map((b) => b.wordplayType || b.vibeTag).filter(Boolean) as string[])
    );
  }, [bars]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return bars.filter((b) => {
      if (artistFilter !== "ALL" && b.artist !== artistFilter) return false;
      if (
        wordplayFilter !== "ALL" &&
        b.wordplayType !== wordplayFilter &&
        b.vibeTag !== wordplayFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        b.barText.toLowerCase().includes(q) ||
        b.songTitle.toLowerCase().includes(q) ||
        b.artist.toLowerCase().includes(q) ||
        (b.meaning ?? "").toLowerCase().includes(q)
      );
    });
  }, [bars, artistFilter, wordplayFilter, search]);

  return (
    <div className="relative min-h-screen text-[#F7F6FF] pb-24">
      <VibeBackdrop
        palette={{
          ...DEFAULT_VIBE_PALETTE,
          primary: "#FF2E93",
          secondary: "#C8FF00",
          accent: "#A855F7",
          vibeName: "The Vault",
        }}
        isPlaying={false}
      />

      <header className="sticky top-0 z-40 px-4 sm:px-6 pt-3 pb-2">
        <div className="max-w-[1220px] mx-auto rounded-full liquid-glass px-4 h-14 flex items-center justify-between gap-3">
          <Link href="/" aria-label="BARCODE Studio">
            <BarcodeLogo />
          </Link>
          <span className="font-mono text-xs text-[#FF8AC2] inline-flex items-center gap-1.5">
            <Heart className="h-3.5 w-3.5 fill-current" />
            {hydrated ? bars.length : "—"} Saved Bars
          </span>
        </div>
      </header>

      <main className="relative z-10 max-w-[1220px] mx-auto px-4 sm:px-6 pt-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FF2E93] text-white px-3 py-1 font-mono text-[10px] font-extrabold uppercase tracking-widest -rotate-1 mb-3">
              <Heart className="h-3 w-3 fill-current" />
              Personal Stash
            </div>
            <h1 className="font-[family-name:var(--font-display)] text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
              THE VAULT.
            </h1>
            <p className="mt-1.5 text-sm text-[#B4ADC9]">
              Double-tap any bar in the Studio (or press <kbd className="text-[#C8FF00] font-mono">L</kbd>) to pin your hardest lines here.
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="h-4 w-4 text-[#B4ADC9] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter bars, songs, artists..."
              className="w-full h-10 rounded-full bg-white/[0.07] border border-white/15 pl-9 pr-4 text-xs text-white placeholder:text-[#766F8E] focus:border-[#FF2E93] focus:outline-none"
            />
          </div>
        </div>

        {/* Artist & Wordplay Filter Pills */}
        {(artists.length > 0 || wordplayTypes.length > 0) && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setArtistFilter("ALL");
                setWordplayFilter("ALL");
              }}
              className={cn(
                "px-3 py-1 rounded-full font-mono text-[11px] font-bold border transition-colors cursor-pointer",
                artistFilter === "ALL" && wordplayFilter === "ALL"
                  ? "bg-[#C8FF00] text-[#06040D] border-[#C8FF00]"
                  : "bg-white/[0.06] text-[#B4ADC9] border-white/12 hover:text-white"
              )}
            >
              All ({bars.length})
            </button>
            {artists.map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => setArtistFilter((prev) => (prev === a ? "ALL" : a))}
                className={cn(
                  "px-3 py-1 rounded-full font-mono text-[11px] font-bold border transition-colors cursor-pointer",
                  artistFilter === a
                    ? "bg-[#FF2E93] text-white border-[#FF2E93]"
                    : "bg-white/[0.06] text-[#B4ADC9] border-white/12 hover:text-white"
                )}
              >
                {a}
              </button>
            ))}
            {wordplayTypes.map((wt) => (
              <button
                key={wt}
                type="button"
                onClick={() => setWordplayFilter((prev) => (prev === wt ? "ALL" : wt))}
                className={cn(
                  "px-3 py-1 rounded-full font-mono text-[11px] font-bold border transition-colors cursor-pointer",
                  wordplayFilter === wt
                    ? "bg-[#00F0FF] text-[#06040D] border-[#00F0FF]"
                    : "bg-white/[0.06] text-[#7CF7FF] border-[#00F0FF]/30 hover:bg-[#00F0FF]/15"
                )}
              >
                #{wt.replace(/_/g, " ")}
              </button>
            ))}
          </div>
        )}

        {/* Masonry Wall */}
        {hydrated && filtered.length === 0 ? (
          <div className="rounded-3xl liquid-glass p-10 text-center space-y-4 max-w-lg mx-auto mt-10">
            <Heart className="h-10 w-10 text-[#FF2E93] mx-auto opacity-75" />
            <h2 className="font-[family-name:var(--font-display)] text-2xl font-extrabold text-white">
              Your Vault is empty
            </h2>
            <p className="text-sm text-[#B4ADC9]">
              Play any rap track in BARCODE Studio and double-tap your favorite punchline to drop it
              into your masonry wall.
            </p>
            <Link
              href="/"
              className="inline-flex items-center gap-2 h-11 px-6 rounded-full bg-[#C8FF00] text-[#06040D] font-extrabold text-sm acid-shadow"
            >
              <Sparkles className="h-4 w-4" />
              Find Bars to Save
            </Link>
          </div>
        ) : (
          <div className="columns-1 sm:columns-2 lg:columns-3 gap-4 space-y-4">
            {filtered.map((item) => (
              <article
                key={item.id}
                className="break-inside-avoid rounded-3xl liquid-glass p-5 space-y-3.5 border border-white/12 hover:border-[#FF2E93]/55 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-[#C8FF00]/15 border border-[#C8FF00]/40 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#C8FF00]">
                    BAR {padBarNumber(item.barNumber)}
                  </span>
                  {item.vibeTag && (
                    <span className="font-mono text-[10px] uppercase text-[#FF8AC2] truncate">
                      {item.vibeTag}
                    </span>
                  )}
                </div>

                <p className="font-[family-name:var(--font-display)] text-lg font-extrabold text-white leading-snug">
                  &ldquo;{item.barText}&rdquo;
                </p>

                {item.meaning && (
                  <p className="text-xs text-[#D6D0E8] leading-relaxed bg-black/35 rounded-2xl p-3 border border-white/10">
                    {item.meaning}
                  </p>
                )}

                <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
                  <Link
                    href={`/?q=${encodeURIComponent(`${item.songTitle} ${item.artist}`)}`}
                    className="min-w-0 hover:underline"
                  >
                    <div className="text-xs font-bold text-white truncate">{item.songTitle}</div>
                    <div className="font-mono text-[10px] text-[#B4ADC9] truncate">
                      {item.artist}
                    </div>
                  </Link>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setCardPayload({
                          barNumber: item.barNumber,
                          barText: item.barText,
                          meaningOneLine:
                            item.meaning ?? "Decoded & archived in BARCODE Vault.",
                          songTitle: item.songTitle,
                          artist: item.artist,
                          artworkUrl: item.artworkUrl,
                          vibeTag: item.vibeTag ?? "VAULT BAR",
                        })
                      }
                      aria-label="Share as Bar Card"
                      className="h-8 w-8 rounded-full bg-white/[0.08] hover:bg-[#C8FF00] text-white hover:text-[#06040D] inline-flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setBars(removeVaultBar(item.id))}
                      aria-label="Remove from Vault"
                      className="h-8 w-8 rounded-full bg-white/[0.08] hover:bg-[#FF2E93]/25 text-[#B4ADC9] hover:text-[#FF8AC2] inline-flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      <BarCardModal
        open={Boolean(cardPayload)}
        payload={cardPayload}
        palette={DEFAULT_VIBE_PALETTE}
        onClose={() => setCardPayload(null)}
      />

      <FloatingDock />
    </div>
  );
}
