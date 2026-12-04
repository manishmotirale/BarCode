"use client";

import * as React from "react";
import Link from "next/link";
import { BookMarked, Loader2, Sparkles, X } from "lucide-react";
import type { SlangDictionaryEntry } from "@/lib/storage/barcode-store";

interface SlangPopoverProps {
  term: string | null;
  entry: SlangDictionaryEntry | null;
  loading: boolean;
  error?: string;
  onClose: () => void;
}

export function SlangPopover({
  term,
  entry,
  loading,
  error,
  onClose,
}: SlangPopoverProps) {
  React.useEffect(() => {
    if (!term) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [term, onClose]);

  if (!term) return null;

  return (
    <div
      className="fixed inset-x-4 bottom-22 sm:bottom-8 sm:left-auto sm:right-8 z-50 sm:w-[360px] rounded-3xl liquid-glass p-5 space-y-3 animate-fade-in border border-[#00F0FF]/45 shadow-[0_24px_70px_rgba(0,0,0,0.65)]"
      role="dialog"
      aria-label={`Slang definition for ${term}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#00F0FF]">
            <Sparkles className="h-3 w-3" />
            Slang &amp; Ref Pop-up
          </div>
          <h3 className="font-[family-name:var(--font-display)] text-xl font-extrabold text-white mt-0.5">
            {entry?.term ?? term}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close slang popover"
          className="h-7 w-7 rounded-full bg-white/10 hover:bg-white/20 inline-flex items-center justify-center text-white cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {loading ? (
        <div className="space-y-2 py-2">
          <div className="inline-flex items-center gap-2 font-mono text-xs text-[#C8FF00]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Looking up &amp; caching in Slang Dictionary…
          </div>
          <div className="h-10 rounded-xl shimmer-bar" />
          <div className="h-8 rounded-xl shimmer-bar" />
        </div>
      ) : entry ? (
        <div className="space-y-3 text-xs">
          <p className="text-[13.5px] leading-relaxed text-[#F7F6FF]">{entry.meaning}</p>

          <div className="rounded-xl bg-black/40 border border-white/10 px-3 py-2">
            <span className="font-mono text-[9px] uppercase tracking-wider text-[#B4ADC9] block">
              Origin
            </span>
            <span className="text-[#00F0FF] font-medium">{entry.origin}</span>
          </div>

          <div className="rounded-xl bg-white/[0.04] border border-white/10 px-3 py-2">
            <span className="font-mono text-[9px] uppercase tracking-wider text-[#B4ADC9] block">
              Example Bar
            </span>
            <span className="text-[#E8E4F8] italic">&ldquo;{entry.example}&rdquo;</span>
          </div>

          <div className="flex items-center justify-between pt-1 font-mono text-[10px] text-[#766F8E]">
            <span>{entry.source === "ai" ? "Cached via AI" : "Local Dictionary"}</span>
            <Link
              href="/slang"
              onClick={onClose}
              className="inline-flex items-center gap-1 text-[#C8FF00] hover:underline"
            >
              <BookMarked className="h-3 w-3" />
              Slang Dictionary
            </Link>
          </div>
        </div>
      ) : (
        <p className="text-xs text-[#FF8AC2]">{error || "Could not load definition right now."}</p>
      )}
    </div>
  );
}
