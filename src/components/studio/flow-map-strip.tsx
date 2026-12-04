"use client";

import * as React from "react";
import type { SyncedBarItem } from "@/app/api/songs/load/route";
import type { RhymeGroup } from "@/types/analysis";
import { padBarNumber } from "@/lib/utils";

const ARC_HEX_MAP: Record<string, string> = {
  violet: "#C8FF00",
  blue: "#FF2E93",
  cyan: "#00F0FF",
  indigo: "#A855F7",
  teal: "#34D399",
  amber: "#FF9500",
  rose: "#F43F5E",
  emerald: "#60A5FA",
};

interface FlowMapStripProps {
  bars: SyncedBarItem[];
  activeBarNumber: number;
  rhymeGroups: RhymeGroup[];
  compact?: boolean;
  onSelectBar?: (barNumber: number) => void;
}

/**
 * Visualizes syllable rhythm as kinetic dots & proportional bars
 * and connects rhyming bar endings with glowing colored Bezier arcs.
 */
export function FlowMapStrip({
  bars,
  activeBarNumber,
  rhymeGroups,
  compact = false,
  onSelectBar,
}: FlowMapStripProps) {
  const activeIdx = Math.max(
    0,
    bars.findIndex((b) => b.barNumber === activeBarNumber)
  );

  // Compact mode shows a focused 4-bar window around active bar; full mode shows up to 16 bars
  const windowSize = compact ? 4 : 16;
  const startIdx = compact
    ? Math.max(0, Math.min(bars.length - windowSize, activeIdx - 1))
    : Math.max(0, Math.min(bars.length - windowSize, activeIdx - 4));
  const visibleBars = bars.slice(startIdx, startIdx + windowSize);

  const rowHeight = compact ? 34 : 44;
  const svgHeight = visibleBars.length * rowHeight + 16;
  const maxSyl = Math.max(...visibleBars.map((b) => b.syllableCount), 10);

  // Build rhyme arcs between visible bar endings sharing the same rhyme group
  const arcs: { fromRow: number; toRow: number; color: string; label: string }[] = [];
  const barIndexToRow = new Map<number, number>();
  visibleBars.forEach((b, row) => barIndexToRow.set(b.index, row));

  for (const grp of rhymeGroups) {
    const endRows = Array.from(
      new Set(
        grp.spans
          .filter((s) => s.positionType === "end" && barIndexToRow.has(s.barIndex))
          .map((s) => barIndexToRow.get(s.barIndex)!)
      )
    ).sort((a, b) => a - b);

    for (let i = 0; i < endRows.length - 1; i++) {
      arcs.push({
        fromRow: endRows[i],
        toRow: endRows[i + 1],
        color: ARC_HEX_MAP[grp.colorKey] ?? "#C8FF00",
        label: grp.label,
      });
    }
  }

  return (
    <div className="rounded-2xl bg-black/40 border border-white/10 p-3.5 sm:p-4 space-y-2.5 overflow-hidden">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#00F0FF]">
          {compact ? "Flow Map · Syllable Rhythm & Rhyme Arcs" : "Full Flow & Rhyme Arc Visualizer"}
        </span>
        <span className="font-mono text-[10px] text-[#766F8E]">
          dots = syllables · arcs = rhyme links
        </span>
      </div>

      <div className="relative flex items-stretch gap-2">
        {/* Left: Syllable Rhythm Rows */}
        <div className="flex-1 min-w-0 space-y-1.5">
          {visibleBars.map((bar) => {
            const isCurrent = bar.barNumber === activeBarNumber;
            const words = bar.text.split(/\s+/).filter(Boolean);
            const endGroup = bar.rhymeConnections.find((c) => c.positionType === "end");
            const endHex = endGroup ? ARC_HEX_MAP[endGroup.colorKey] ?? "#C8FF00" : "#766F8E";

            return (
              <button
                key={bar.barNumber}
                type="button"
                onClick={() => onSelectBar?.(bar.barNumber)}
                className="w-full flex items-center gap-2.5 rounded-xl px-2 py-1 text-left transition-colors hover:bg-white/[0.06] cursor-pointer"
                style={{
                  height: rowHeight - 6,
                  backgroundColor: isCurrent ? "rgba(255,255,255,0.08)" : "transparent",
                }}
              >
                <span
                  className="font-mono text-[10px] w-6 shrink-0"
                  style={{ color: isCurrent ? "var(--vibe-1, #C8FF00)" : "#766F8E" }}
                >
                  {padBarNumber(bar.barNumber)}
                </span>

                {/* Proportional syllable dots & cadence bars */}
                <div className="flex-1 min-w-0 flex items-center gap-[3px] overflow-hidden">
                  {words.slice(0, 14).map((w, wIdx) => {
                    const isLastWord = wIdx === words.length - 1;
                    const sylEstimate = Math.max(1, Math.min(4, Math.ceil(w.length / 3.2)));
                    const widthPct = Math.max(4, Math.min(18, (sylEstimate / maxSyl) * 100));
                    return (
                      <span
                        key={wIdx}
                        title={w}
                        className="inline-flex items-center gap-[2px] shrink-0"
                        style={{ minWidth: `${Math.max(10, widthPct * 1.4)}px` }}
                      >
                        {sylEstimate === 1 ? (
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{
                              backgroundColor: isLastWord
                                ? endHex
                                : isCurrent
                                ? "var(--vibe-1, #C8FF00)"
                                : "rgba(255,255,255,0.36)",
                            }}
                          />
                        ) : (
                          <span
                            className="h-2 rounded-full"
                            style={{
                              width: `${sylEstimate * 8}px`,
                              backgroundColor: isLastWord
                                ? endHex
                                : isCurrent
                                ? "var(--vibe-3, #00F0FF)"
                                : "rgba(255,255,255,0.28)",
                            }}
                          />
                        )}
                      </span>
                    );
                  })}
                </div>

                <span
                  className="font-mono text-[10px] shrink-0 px-1.5 py-0.5 rounded"
                  style={{
                    color: endGroup ? endHex : "#766F8E",
                    backgroundColor: endGroup ? `${endHex}1A` : "transparent",
                  }}
                >
                  {bar.syllableCount}s{endGroup ? ` · ${endGroup.groupLabel}` : ""}
                </span>
              </button>
            );
          })}
        </div>

        {/* Right: SVG Glowing Bezier Rhyme Arcs */}
        <svg
          width="56"
          height={svgHeight}
          viewBox={`0 0 56 ${svgHeight}`}
          className="shrink-0 overflow-visible"
          aria-hidden="true"
        >
          {arcs.map((arc, i) => {
            const y1 = arc.fromRow * rowHeight + rowHeight / 2;
            const y2 = arc.toRow * rowHeight + rowHeight / 2;
            const span = Math.abs(arc.toRow - arc.fromRow);
            const curveX = Math.min(52, 16 + span * 10 + (i % 2) * 5);
            return (
              <g key={`${arc.fromRow}-${arc.toRow}-${i}`}>
                <path
                  d={`M 2 ${y1} C ${curveX} ${y1}, ${curveX} ${y2}, 2 ${y2}`}
                  fill="none"
                  stroke={arc.color}
                  strokeWidth="2.2"
                  strokeOpacity="0.85"
                />
                <circle cx="2" cy={y1} r="3" fill={arc.color} />
                <circle cx="2" cy={y2} r="3" fill={arc.color} />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
