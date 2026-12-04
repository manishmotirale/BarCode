"use client";

import * as React from "react";
import Link from "next/link";
import { BookMarked, Loader2, Plus, Search, Sparkles } from "lucide-react";
import { BarcodeLogo } from "@/components/brand/barcode-logo";
import { FloatingDock } from "@/components/navigation/floating-dock";
import { VibeBackdrop } from "@/components/studio/vibe-backdrop";
import { DEFAULT_VIBE_PALETTE } from "@/lib/vibe/color-extractor";
import {
  loadSlangDictionary,
  lookupLocalSlang,
  saveSlangEntry,
  type SlangDictionaryEntry,
} from "@/lib/storage/barcode-store";
import { cn } from "@/lib/utils";

const CATEGORIES: { id: "all" | SlangDictionaryEntry["category"]; label: string }[] = [
  { id: "all", label: "All Terms" },
  { id: "desi_hiphop", label: "Desi Hip-Hop" },
  { id: "hindi_slang", label: "Hindi / Urdu" },
  { id: "global_rap", label: "Global Rap" },
  { id: "pop_culture", label: "Pop Culture" },
];

export default function SlangDictionaryPage() {
  const [entries, setEntries] = React.useState<SlangDictionaryEntry[]>([]);
  const [search, setSearch] = React.useState("");
  const [cat, setCat] = React.useState<"all" | SlangDictionaryEntry["category"]>("all");
  const [newTerm, setNewTerm] = React.useState("");
  const [lookingUp, setLookingUp] = React.useState(false);
  const [lookupError, setLookupError] = React.useState("");

  React.useEffect(() => {
    setEntries(loadSlangDictionary());
  }, []);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (cat !== "all" && e.category !== cat) return false;
      if (!q) return true;
      return (
        e.term.toLowerCase().includes(q) ||
        e.meaning.toLowerCase().includes(q) ||
        e.origin.toLowerCase().includes(q)
      );
    });
  }, [entries, cat, search]);

  const handleLookupNewTerm = async (e: React.FormEvent) => {
    e.preventDefault();
    const term = newTerm.trim();
    if (!term) return;
    setLookupError("");

    const existing = lookupLocalSlang(term);
    if (existing) {
      setSearch(existing.term);
      setNewTerm("");
      return;
    }

    setLookingUp(true);
    try {
      const res = await fetch("/api/slang/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ term }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lookup unavailable.");
      const updated = saveSlangEntry(data as SlangDictionaryEntry);
      setEntries(updated);
      setSearch(term);
      setNewTerm("");
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : "Could not decode term right now.");
    } finally {
      setLookingUp(false);
    }
  };

  return (
    <div className="relative min-h-screen text-[#F7F6FF] pb-24">
      <VibeBackdrop
        palette={{
          ...DEFAULT_VIBE_PALETTE,
          primary: "#00F0FF",
          secondary: "#A855F7",
          accent: "#C8FF00",
          vibeName: "Slang Lexicon",
        }}
        isPlaying={false}
      />

      <header className="sticky top-0 z-40 px-4 sm:px-6 pt-3 pb-2">
        <div className="max-w-[1200px] mx-auto rounded-full liquid-glass px-4 h-14 flex items-center justify-between gap-3">
          <Link href="/" aria-label="BARCODE Studio">
            <BarcodeLogo />
          </Link>
          <span className="font-mono text-xs text-[#00F0FF] inline-flex items-center gap-1.5">
            <BookMarked className="h-3.5 w-3.5" />
            {entries.length} Terms Cached
          </span>
        </div>
      </header>

      <main className="relative z-10 max-w-[1200px] mx-auto px-4 sm:px-6 pt-6 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#00F0FF] text-[#06040D] px-3 py-1 font-mono text-[10px] font-extrabold uppercase tracking-widest -rotate-1 mb-3">
              <Sparkles className="h-3 w-3" />
              Growing Rap Lexicon
            </div>
            <h1 className="font-[family-name:var(--font-display)] text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
              SLANG DICTIONARY.
            </h1>
            <p className="mt-1.5 text-sm text-[#B4ADC9] max-w-xl">
              Every dotted-underlined word in BARCODE lyrics pulls from this cached dictionary —
              ask AI once and it stays instant forever.
            </p>
          </div>

          {/* Ask AI to add & cache any new slang term */}
          <form onSubmit={handleLookupNewTerm} className="flex items-center gap-2 w-full lg:w-auto">
            <input
              type="text"
              value={newTerm}
              onChange={(e) => setNewTerm(e.target.value)}
              placeholder="Decode & cache new slang (e.g. 'killa', 'bantai')..."
              className="flex-1 lg:w-72 h-10 rounded-full bg-white/[0.08] border border-white/15 px-4 text-xs text-white placeholder:text-[#766F8E] focus:border-[#00F0FF] focus:outline-none"
            />
            <button
              type="submit"
              disabled={lookingUp || !newTerm.trim()}
              className="h-10 px-4 rounded-full bg-[#00F0FF] text-[#06040D] font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 shrink-0"
            >
              {lookingUp ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              Decode
            </button>
          </form>
        </div>

        {lookupError && (
          <p className="font-mono text-xs text-[#FF8AC2]">{lookupError}</p>
        )}

        {/* Filter Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCat(c.id)}
                className={cn(
                  "px-3 py-1 rounded-full font-mono text-[11px] font-bold border transition-colors cursor-pointer",
                  cat === c.id
                    ? "bg-[#C8FF00] text-[#06040D] border-[#C8FF00]"
                    : "bg-white/[0.06] text-[#B4ADC9] border-white/12 hover:text-white"
                )}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="h-4 w-4 text-[#B4ADC9] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search dictionary..."
              className="w-full h-9 rounded-full bg-white/[0.06] border border-white/12 pl-9 pr-4 text-xs text-white placeholder:text-[#766F8E] focus:border-[#C8FF00] focus:outline-none"
            />
          </div>
        </div>

        {/* Dictionary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((item) => (
            <article
              key={item.normalized}
              className="rounded-3xl liquid-glass p-5 flex flex-col justify-between gap-3.5 border border-white/10 hover:border-[#00F0FF]/45 transition-colors"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-[family-name:var(--font-display)] text-xl font-extrabold text-white">
                    {item.term}
                  </h2>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 font-mono text-[9px] font-bold uppercase",
                      item.source === "ai"
                        ? "bg-[#C8FF00]/20 text-[#C8FF00]"
                        : "bg-white/10 text-[#B4ADC9]"
                    )}
                  >
                    {item.source === "ai" ? "AI Learned" : item.category.replace("_", " ")}
                  </span>
                </div>
                <p className="text-[13.5px] leading-relaxed text-[#E8E4F8]">{item.meaning}</p>
              </div>

              <div className="space-y-2 pt-2 border-t border-white/10 text-xs">
                <div>
                  <span className="font-mono text-[9px] uppercase text-[#766F8E] mr-1.5">
                    Origin:
                  </span>
                  <span className="text-[#00F0FF]">{item.origin}</span>
                </div>
                <div className="italic text-[#B4ADC9]">&ldquo;{item.example}&rdquo;</div>
              </div>
            </article>
          ))}
        </div>
      </main>

      <FloatingDock />
    </div>
  );
}
