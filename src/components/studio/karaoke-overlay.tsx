"use client";

import * as React from "react";
import { ChevronDown, Minus, Pause, Play, Plus } from "lucide-react";
import type { SyncedBarItem } from "@/app/api/songs/load/route";
import type { AlbumVibePalette } from "@/lib/vibe/color-extractor";
import { cn, formatSeconds } from "@/lib/utils";

interface KaraokeOverlayProps {
  open: boolean;
  songTitle: string;
  artist: string;
  artworkUrl?: string | null;
  bars: SyncedBarItem[];
  activeBarNumber: number;
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  offsetSec: number;
  palette: AlbumVibePalette;
  onTogglePlay: () => void;
  onAdjustOffset: (delta: number) => void;
  onSelectBarAndExit: (barNumber: number) => void;
  onClose: () => void;
}

/**
 * Estimates word-by-word highlight progress inside a single LRC bar
 * weighted by word length so words glow kinetically as the rapper delivers them.
 */
function computeWordProgress(
  text: string,
  lineProgress: number
): { word: string; state: "sung" | "active" | "upcoming" }[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const weights = words.map((w) => Math.max(2, w.length));
  const totalWeight = weights.reduce((a, b) => a + b, 0);

  let cumulative = 0;
  return words.map((word, idx) => {
    const startFrac = cumulative / totalWeight;
    cumulative += weights[idx];
    const endFrac = cumulative / totalWeight;

    if (lineProgress >= endFrac) return { word, state: "sung" };
    if (lineProgress >= startFrac) return { word, state: "active" };
    return { word, state: "upcoming" };
  });
}

export function KaraokeOverlay({
  open,
  songTitle,
  artist,
  artworkUrl,
  bars,
  activeBarNumber,
  currentTime,
  duration,
  isPlaying,
  offsetSec,
  palette,
  onTogglePlay,
  onAdjustOffset,
  onSelectBarAndExit,
  onClose,
}: KaraokeOverlayProps) {
  const touchStartYRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || bars.length === 0) return null;

  const activeIdx = Math.max(
    0,
    bars.findIndex((b) => b.barNumber === activeBarNumber)
  );
  const currentBar = bars[activeIdx];
  const prevBar = activeIdx > 0 ? bars[activeIdx - 1] : null;
  const nextBar = activeIdx < bars.length - 1 ? bars[activeIdx + 1] : null;
  const nextBar2 = activeIdx < bars.length - 2 ? bars[activeIdx + 2] : null;

  // Estimate progress inside the current line (0..1); stay dimmed during instrumental intro
  let lineProgress = 0.5;
  if (currentBar.startTimeSec !== null) {
    const start = currentBar.startTimeSec;
    const end =
      currentBar.endTimeSec && currentBar.endTimeSec > start
        ? currentBar.endTimeSec
        : start + 3.2;
    const adjustedTime = currentTime + offsetSec;
    lineProgress =
      adjustedTime < start - 0.1
        ? -0.01
        : Math.max(0, Math.min(1, (adjustedTime - start) / Math.max(0.4, end - start)));
  }

  const wordStates = computeWordProgress(currentBar.text, lineProgress);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-between overflow-hidden animate-fade-in"
      style={{ backgroundColor: palette.bgTint, isolation: "isolate" }}
      onTouchStart={(e) => {
        touchStartYRef.current = e.touches[0]?.clientY ?? null;
      }}
      onTouchEnd={(e) => {
        const startY = touchStartYRef.current;
        const endY = e.changedTouches[0]?.clientY ?? null;
        if (startY !== null && endY !== null && endY - startY > 75) {
          onClose();
        }
        touchStartYRef.current = null;
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Fullscreen Karaoke Mode"
    >
      {/* Beat-pulsing ambient backdrop */}
      {artworkUrl && (
        <div
          aria-hidden="true"
          className={cn(
            "absolute inset-0 scale-125 bg-cover bg-center blur-3xl saturate-[1.9] opacity-42 transition-transform duration-500",
            isPlaying && "animate-pulse"
          )}
          style={{ backgroundImage: `url(${artworkUrl})` }}
        />
      )}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background: `radial-gradient(620px circle at 50% 45%, ${palette.primary}28, transparent 60%), linear-gradient(180deg, rgba(6,4,13,0.72) 0%, rgba(6,4,13,0.58) 50%, rgba(6,4,13,0.92) 100%)`,
        }}
      />

      {/* Top minimal karaoke strip */}
      <div className="relative z-10 px-5 sm:px-8 pt-6 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div
            className="font-mono text-[10px] uppercase tracking-[0.2em]"
            style={{ color: palette.primary }}
          >
            KARAOKE LIVE · TAP ANY LINE TO DECODE
          </div>
          <div className="font-[family-name:var(--font-display)] text-lg sm:text-xl font-extrabold text-white truncate">
            {songTitle} <span className="text-white/55 font-normal">· {artist}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Exit Karaoke Mode"
          className="h-10 px-3.5 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md text-xs font-mono text-white inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <ChevronDown className="h-4 w-4" />
          Exit (F)
        </button>
      </div>

      {/* Center Giant Word-by-Word Kinetic Stage */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 sm:px-12 max-w-5xl mx-auto w-full text-center space-y-6 sm:space-y-8">
        {/* Previous faded line */}
        {prevBar && (
          <button
            type="button"
            onClick={() => onSelectBarAndExit(prevBar.barNumber)}
            className="text-lg sm:text-2xl font-bold text-white/30 hover:text-white/60 transition-colors cursor-pointer max-w-3xl"
          >
            {prevBar.text}
          </button>
        )}

        {/* Current HUGE word-by-word highlighted line */}
        <button
          type="button"
          onClick={() => onSelectBarAndExit(currentBar.barNumber)}
          title="Tap to decode this bar"
          className="cursor-pointer focus:outline-none group"
        >
          <p className="font-[family-name:var(--font-display)] text-3xl sm:text-5xl lg:text-6xl font-extrabold leading-[1.16] tracking-[-0.03em] flex flex-wrap justify-center gap-x-3 gap-y-1.5">
            {wordStates.map((w, i) => (
              <span
                key={`${currentBar.barNumber}-${i}`}
                className={cn(
                  "transition-all duration-150 inline-block",
                  w.state === "active" && "scale-[1.06]"
                )}
                style={{
                  color:
                    w.state === "active"
                      ? palette.primary
                      : w.state === "sung"
                      ? "#FFFFFF"
                      : "rgba(255,255,255,0.42)",
                  textShadow:
                    w.state === "active" ? `0 0 28px ${palette.primary}90` : "none",
                }}
              >
                {w.word}
              </span>
            ))}
          </p>
        </button>

        {/* Upcoming lines */}
        {nextBar && (
          <button
            type="button"
            onClick={() => onSelectBarAndExit(nextBar.barNumber)}
            className="text-xl sm:text-3xl font-bold text-white/45 hover:text-white/80 transition-colors cursor-pointer max-w-3xl"
          >
            {nextBar.text}
          </button>
        )}
        {nextBar2 && (
          <button
            type="button"
            onClick={() => onSelectBarAndExit(nextBar2.barNumber)}
            className="text-base sm:text-xl font-semibold text-white/22 hover:text-white/55 transition-colors cursor-pointer max-w-2xl"
          >
            {nextBar2.text}
          </button>
        )}
      </div>

      {/* Bottom minimalist transport + offset pill */}
      <div className="relative z-10 px-6 pb-8 flex flex-wrap items-center justify-center gap-4">
        <button
          type="button"
          onClick={onTogglePlay}
          className="h-12 px-7 rounded-full font-extrabold text-sm text-[#06040D] inline-flex items-center gap-2 cursor-pointer transition-transform active:scale-95"
          style={{
            backgroundColor: palette.primary,
            boxShadow: `0 0 32px ${palette.primary}55`,
          }}
        >
          {isPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current ml-0.5" />}
          {isPlaying ? "Pause" : "Play"}
        </button>

        <span className="font-mono text-xs text-white/75 tabular-nums">
          {formatSeconds(currentTime)} / {formatSeconds(duration)}
        </span>

        {/* Sync Offset control (+/- 0.5s) */}
        <div className="inline-flex items-center gap-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 px-2 py-1 font-mono text-[11px] text-white">
          <button
            type="button"
            onClick={() => onAdjustOffset(-0.5)}
            aria-label="Delay lyrics by 0.5 seconds"
            className="h-6 w-6 rounded-full hover:bg-white/15 inline-flex items-center justify-center cursor-pointer"
          >
            <Minus className="h-3 w-3" />
          </button>
          <span className="px-1.5 tabular-nums">
            Sync {offsetSec >= 0 ? `+${offsetSec.toFixed(1)}s` : `${offsetSec.toFixed(1)}s`}
          </span>
          <button
            type="button"
            onClick={() => onAdjustOffset(0.5)}
            aria-label="Advance lyrics by 0.5 seconds"
            className="h-6 w-6 rounded-full hover:bg-white/15 inline-flex items-center justify-center cursor-pointer"
          >
            <Plus className="h-3 w-3" />
          </button>
        </div>
      </div>
    </div>
  );
}
