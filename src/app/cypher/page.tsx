"use client";

import * as React from "react";
import Link from "next/link";
import {
  Flame,
  Loader2,
  Mic2,
  Pause,
  Play,
  Share2,
  Sparkles,
  Upload,
} from "lucide-react";
import { BarcodeLogo } from "@/components/brand/barcode-logo";
import { FloatingDock } from "@/components/navigation/floating-dock";
import { VibeBackdrop } from "@/components/studio/vibe-backdrop";
import { BarCardModal, type BarCardPayload } from "@/components/studio/bar-card-modal";
import {
  YouTubeAudioEngine,
  type YouTubePlayerController,
} from "@/components/studio/youtube-audio-engine";
import { DEFAULT_VIBE_PALETTE } from "@/lib/vibe/color-extractor";
import { detectLanguage } from "@/lib/analysis/language";
import {
  evaluatePhoneticRhyme,
  getTokenPhonemes,
  tokenizeBarPhonetically,
} from "@/lib/analysis/phonetics";
import { analyzeRhymes } from "@/lib/analysis/rhymes";
import { getRhymeColorStyle } from "@/lib/rhyme-colors";
import { cn, padBarNumber } from "@/lib/utils";

const LOOP_BEATS = [
  { id: "boom", label: "Boom Bap 90", videoId: "DWcJFNfaw9c", bpm: "90 BPM" },
  { id: "trap", label: "Dark Trap", videoId: "jfKfPfyJRdk", bpm: "136 BPM" },
  { id: "drill", label: "Hard Drill", videoId: "5qap5aO4i9A", bpm: "142 BPM" },
];

// Curated bilingual rap rhyme vocabulary bank for instant client-side rhyme suggestions (<4ms!)
const RHYME_BANK = [
  "raat", "baat", "saath", "haath", "saat", "jazbaat", "halaat", "shuruaat", "mulaqaat",
  "kalakaar", "lagataar", "raftaar", "bazaar", "hazaar", "talwaar", "deewaar", "shikaar", "kirdaar", "auzaar",
  "zamaane", "bahaane", "puraane", "nishaane", "fasaane", "diwaane", "thikaane", "khazaane", "anjaane",
  "saari", "bhaari", "yaari", "baari", "aazaadi", "barbaadi", "kahaani", "nishaani", "toofaani",
  "kalam", "bharam", "marham", "karam", "qadam", "khatam", "sanam", "garam", "naram", "sharam",
  "nastik", "aastik", "darshan", "dhadkan", "bachpan", "darpan", "kafan", "gagan", "watan",
  "awaaz", "andaaz", "raaz", "baaz", "aagaaz", "parwaaz", "naaz", "saaz",
  "shor", "zor", "daur", "aur", "mor", "chor", "kaur",
  "flow", "know", "though", "glow", "slow", "show", "cold", "gold", "soul", "hold", "told", "control",
  "night", "light", "write", "right", "might", "sight", "fight", "flight", "bright", "height", "ignite",
  "time", "rhyme", "climb", "prime", "crime", "mind", "find", "blind", "grind", "behind", "line", "shine",
  "beat", "street", "heat", "elite", "concrete", "complete", "repeat", "defeat", "real", "feel", "steel",
  "game", "name", "flame", "fame", "frame", "same", "pain", "rain", "vein", "brain", "chain", "lane",
  "weight", "fate", "late", "great", "straight", "state", "elevate", "hesitate", "meditate", "celebrate",
  "bars", "stars", "scars", "cars", "heart", "start", "part", "art", "smart", "dark", "spark", "mark",
  "vision", "mission", "precision", "decision", "division", "collision", "lyrical", "miracle", "critical", "subliminal",
  "pressure", "measure", "treasure", "culture", "future", "structure", "scripture", "speaker", "deeper", "reaper",
  "crown", "down", "sound", "ground", "around", "found", "loud", "crowd", "proud", "power", "tower",
];

interface CypherScoreResult {
  punchlineScore: number;
  verdict: string;
  bestBar: string;
  improvementTip: string;
}

export default function CypherModePage() {
  const [verse, setVerse] = React.useState(
    "Raat bhar jagta main, kalam se likhta baat saari\nBheed mein khada alag, har ek line lage dhaar bhaari"
  );
  const [selectedBeatIdx, setSelectedBeatIdx] = React.useState(0);
  const [localBeatUrl, setLocalBeatUrl] = React.useState<string | null>(null);
  const [localBeatName, setLocalBeatName] = React.useState<string | null>(null);
  const [isPlayingBeat, setIsPlayingBeat] = React.useState(false);

  const ytCtrlRef = React.useRef<YouTubePlayerController | null>(null);
  const localAudioRef = React.useRef<HTMLAudioElement | null>(null);
  const fileRef = React.useRef<HTMLInputElement | null>(null);

  const [scoring, setScoring] = React.useState(false);
  const [scoreResult, setScoreResult] = React.useState<CypherScoreResult | null>(null);
  const [scoreError, setScoreError] = React.useState("");
  const [cardPayload, setCardPayload] = React.useState<BarCardPayload | null>(null);

  React.useEffect(() => {
    return () => {
      if (localBeatUrl) URL.revokeObjectURL(localBeatUrl);
    };
  }, [localBeatUrl]);

  // Live instant client-side rhyme highlighting + rhyme suggestions (<4ms!)
  const liveAnalysis = React.useMemo(() => {
    const lines = verse
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 32);

    if (lines.length === 0) {
      return { lines: [], rhymeGroups: [], rhymeDensity: 0, suggestions: [], lastWord: "" };
    }

    const lang = detectLanguage(verse, "Auto-detect");
    const preferHindi =
      lang.detectedLanguage.includes("Hindi") || lang.detectedLanguage.includes("Hinglish");

    const tokenized = lines.map((text, idx) => ({
      barIndex: idx,
      text,
      tokens: tokenizeBarPhonetically(text, preferHindi),
    }));

    const analyzed = analyzeRhymes(tokenized);

    // Live rhyme suggestions for the very last word the user is typing!
    const lastBar = tokenized[tokenized.length - 1];
    const lastTok = lastBar?.tokens[lastBar.tokens.length - 1];
    const suggestions: string[] = [];

    if (lastTok && lastTok.phonetic) {
      const targetPhonemes = lastTok.phonetic.split(" ");
      const scored: { word: string; score: number }[] = [];

      for (const cand of RHYME_BANK) {
        if (cand === lastTok.normalized) continue;
        const { phonemes } = getTokenPhonemes(cand, preferHindi);
        const match = evaluatePhoneticRhyme(targetPhonemes, phonemes, lastTok.normalized, cand);
        if (match && match.score >= 0.8) {
          scored.push({ word: cand, score: match.score + match.syllableSpan * 0.25 });
        }
      }

      scored.sort((a, b) => b.score - a.score);
      for (const item of scored.slice(0, 10)) {
        suggestions.push(item.word);
      }
    }

    return {
      lines: tokenized,
      rhymeGroups: analyzed.rhymeGroups,
      rhymeDensity: analyzed.rhymeDensity,
      suggestions,
      lastWord: lastTok?.text ?? "",
    };
  }, [verse]);

  const toggleBeat = () => {
    if (localBeatUrl && localAudioRef.current) {
      if (localAudioRef.current.paused) {
        localAudioRef.current.play().then(() => setIsPlayingBeat(true)).catch(() => {});
      } else {
        localAudioRef.current.pause();
        setIsPlayingBeat(false);
      }
      return;
    }
    if (ytCtrlRef.current) {
      if (isPlayingBeat) {
        ytCtrlRef.current.pause();
        setIsPlayingBeat(false);
      } else {
        ytCtrlRef.current.play();
        setIsPlayingBeat(true);
      }
    }
  };

  const handleUploadBeat = (file: File) => {
    if (localBeatUrl) URL.revokeObjectURL(localBeatUrl);
    const url = URL.createObjectURL(file);
    ytCtrlRef.current?.pause();
    setLocalBeatUrl(url);
    setLocalBeatName(file.name);
    setIsPlayingBeat(false);
    setTimeout(() => {
      localAudioRef.current?.play().then(() => setIsPlayingBeat(true)).catch(() => {});
    }, 80);
  };

  const handleScoreVerse = async () => {
    if (verse.trim().length < 10) {
      setScoreError("Write at least 2 full bars to get a punchline score.");
      return;
    }
    setScoreError("");
    setScoring(true);
    try {
      const res = await fetch("/api/cypher/score", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ verse }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not score verse.");
      setScoreResult(data as CypherScoreResult);
    } catch (err) {
      setScoreError(err instanceof Error ? err.message : "Could not score right now.");
    } finally {
      setScoring(false);
    }
  };

  const insertSuggestion = (word: string) => {
    setVerse((prev) => `${prev.trimEnd()}\n... ${word}`);
  };

  const activeBeat = LOOP_BEATS[selectedBeatIdx];

  return (
    <div className="relative min-h-screen text-[#F7F6FF] pb-24">
      <VibeBackdrop
        palette={{
          ...DEFAULT_VIBE_PALETTE,
          primary: "#C8FF00",
          secondary: "#FF9500",
          accent: "#FF2E93",
          vibeName: "Cypher Booth",
        }}
        isPlaying={isPlayingBeat}
        energyLevel={Math.min(1, liveAnalysis.rhymeDensity / 60)}
      />

      {localBeatUrl && (
        <audio
          ref={localAudioRef}
          src={localBeatUrl}
          loop
          onPlay={() => setIsPlayingBeat(true)}
          onPause={() => setIsPlayingBeat(false)}
        />
      )}

      <header className="sticky top-0 z-40 px-4 sm:px-6 pt-3 pb-2">
        <div className="max-w-[1200px] mx-auto rounded-full liquid-glass px-4 h-14 flex items-center justify-between gap-3">
          <Link href="/" aria-label="BARCODE Studio">
            <BarcodeLogo animated={isPlayingBeat} />
          </Link>
          <span className="font-mono text-xs text-[#C8FF00] inline-flex items-center gap-1.5">
            <Mic2 className="h-3.5 w-3.5" />
            Cypher Booth · {liveAnalysis.rhymeDensity}% live rhyme density
          </span>
        </div>
      </header>

      <main className="relative z-10 max-w-[1200px] mx-auto px-4 sm:px-6 pt-5 space-y-5">
        {/* Looping Beat Strip */}
        <section className="rounded-3xl liquid-glass p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {!localBeatUrl && (
              <div className="hidden sm:block">
                <YouTubeAudioEngine
                  key={activeBeat.videoId}
                  videoId={activeBeat.videoId}
                  isMuted={false}
                  onReady={(ctrl) => {
                    ytCtrlRef.current = ctrl;
                    // Pause initially until user taps Play Beat
                    ctrl.pause();
                  }}
                  onPlayStateChange={(p) => setIsPlayingBeat(p)}
                  onTimeUpdate={() => {}}
                  onErrorFallback={() => {}}
                />
              </div>
            )}

            <button
              type="button"
              onClick={toggleBeat}
              className="h-11 px-5 rounded-full bg-[#C8FF00] text-[#06040D] font-extrabold text-sm inline-flex items-center gap-2 cursor-pointer acid-shadow active:scale-95"
            >
              {isPlayingBeat ? (
                <>
                  <Pause className="h-4 w-4 fill-current" /> Pause Beat
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 fill-current ml-0.5" /> Loop Beat
                </>
              )}
            </button>

            <div className="flex flex-wrap items-center gap-1.5">
              {LOOP_BEATS.map((beat, idx) => (
                <button
                  key={beat.id}
                  type="button"
                  onClick={() => {
                    setLocalBeatUrl(null);
                    setLocalBeatName(null);
                    setSelectedBeatIdx(idx);
                    setIsPlayingBeat(false);
                  }}
                  className={cn(
                    "px-3 py-1 rounded-full font-mono text-[11px] font-bold border transition-colors cursor-pointer",
                    !localBeatUrl && selectedBeatIdx === idx
                      ? "bg-[#FF2E93] text-white border-[#FF2E93]"
                      : "bg-white/[0.06] text-[#B4ADC9] border-white/12 hover:text-white"
                  )}
                >
                  {beat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleUploadBeat(f);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="h-9 px-3.5 rounded-full bg-white/[0.07] hover:bg-white/[0.14] border border-white/14 font-mono text-xs text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5 text-[#00F0FF]" />
              {localBeatName ? localBeatName.slice(0, 16) : "Upload Beat"}
            </button>
          </div>
        </section>

        {/* Split Writing Pad + Live Rhyme Preview */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT: Writing Pad + Live Phonetic Rhyme Suggestions */}
          <div className="lg:col-span-6 rounded-3xl liquid-glass p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h1 className="font-[family-name:var(--font-display)] text-xl font-extrabold text-white">
                Write Your Verse
              </h1>
              <span className="font-mono text-[11px] text-[#B4ADC9]">
                {liveAnalysis.lines.length} bars
              </span>
            </div>

            <textarea
              value={verse}
              onChange={(e) => setVerse(e.target.value)}
              rows={9}
              placeholder="Spit your Hinglish, Hindi, or English bars here..."
              className="w-full rounded-2xl bg-black/45 border border-white/14 p-4 text-base font-semibold leading-relaxed text-white placeholder:text-[#766F8E] focus:border-[#C8FF00] focus:outline-none resize-y"
            />

            {/* Live Instant Rhyme Suggestions */}
            <div className="space-y-2">
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#00F0FF]">
                {liveAnalysis.lastWord
                  ? `Live Rhymes for “${liveAnalysis.lastWord}” (tap to append)`
                  : "Type a word to see live phonetic rhymes"}
              </div>
              <div className="flex flex-wrap gap-1.5 min-h-[30px]">
                {liveAnalysis.suggestions.length > 0 ? (
                  liveAnalysis.suggestions.map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => insertSuggestion(w)}
                      className="rounded-full bg-[#C8FF00]/15 hover:bg-[#C8FF00] text-[#E4FF7A] hover:text-[#06040D] border border-[#C8FF00]/40 px-3 py-1 font-mono text-xs font-bold transition-colors cursor-pointer"
                    >
                      + {w}
                    </button>
                  ))
                ) : (
                  <span className="font-mono text-xs text-[#766F8E]">
                    End a bar with any Hindi or English word for instant sound matches.
                  </span>
                )}
              </div>
            </div>

            {/* Action Row: AI Punchline Score + Export Bar Card */}
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                disabled={scoring}
                onClick={() => void handleScoreVerse()}
                className="flex-1 h-11 px-5 rounded-full bg-[#FF2E93] hover:bg-[#ff4ba2] text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer pink-shadow disabled:opacity-50"
              >
                {scoring ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Flame className="h-4 w-4" />
                )}
                {scoring ? "Scoring Bars…" : "AI Punchline Score"}
              </button>

              <button
                type="button"
                disabled={liveAnalysis.lines.length === 0}
                onClick={() => {
                  const featured =
                    scoreResult?.bestBar ||
                    liveAnalysis.lines.slice(0, 2).map((l) => l.text).join(" / ");
                  setCardPayload({
                    barNumber: 1,
                    barText: featured,
                    meaningOneLine:
                      scoreResult?.verdict ??
                      `Written live in BARCODE Cypher Mode · ${liveAnalysis.rhymeDensity}% rhyme density.`,
                    songTitle: "BARCODE Cypher Verse",
                    artist: "My Cypher",
                    vibeTag: scoreResult ? `SCORE ${scoreResult.punchlineScore}/10` : "CYPHER",
                  });
                }}
                className="h-11 px-4 rounded-full bg-white/10 hover:bg-white/20 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                <Share2 className="h-3.5 w-3.5 text-[#C8FF00]" />
                Bar Card
              </button>
            </div>

            {scoreError && <p className="font-mono text-xs text-[#FF8AC2]">{scoreError}</p>}
          </div>

          {/* RIGHT: Live Color-Coded Rhyme Preview + AI Punchline Scorecard */}
          <div className="lg:col-span-6 space-y-4">
            {scoreResult && (
              <div className="rounded-3xl liquid-glass p-5 border border-[#C8FF00]/50 space-y-3 animate-fade-in">
                <div className="flex items-center justify-between gap-3">
                  <div className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#C8FF00]">
                    <Sparkles className="h-3.5 w-3.5" />
                    Cypher Coach Verdict
                  </div>
                  <span className="rounded-full bg-[#C8FF00] text-[#06040D] px-3 py-0.5 font-[family-name:var(--font-display)] text-lg font-extrabold">
                    {scoreResult.punchlineScore} / 10
                  </span>
                </div>
                <p className="text-sm font-bold text-white">{scoreResult.verdict}</p>
                <div className="rounded-2xl bg-black/40 border border-white/10 p-3 text-xs">
                  <span className="font-mono text-[9px] uppercase text-[#00F0FF] block mb-0.5">
                    Hardest Bar
                  </span>
                  <span className="text-white font-bold">&ldquo;{scoreResult.bestBar}&rdquo;</span>
                </div>
                <div className="rounded-2xl bg-[#FF2E93]/12 border border-[#FF2E93]/35 p-3 text-xs">
                  <span className="font-mono text-[9px] uppercase text-[#FF8AC2] block mb-0.5">
                    1 Level-Up Tip
                  </span>
                  <span className="text-[#F7F6FF]">{scoreResult.improvementTip}</span>
                </div>
              </div>
            )}

            <div className="rounded-3xl liquid-glass p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#00F0FF]">
                  Live Rhyme Highlight Preview
                </span>
                <span className="font-mono text-[10px] text-[#C8FF00]">
                  {liveAnalysis.rhymeGroups.length} rhyme groups
                </span>
              </div>

              <div className="space-y-2">
                {liveAnalysis.lines.map((line) => {
                  const spans = liveAnalysis.rhymeGroups
                    .flatMap((g) =>
                      g.spans
                        .filter((s) => s.barIndex === line.barIndex)
                        .map((s) => ({ ...s, colorKey: g.colorKey }))
                    )
                    .sort((a, b) => a.startIndex - b.startIndex || b.endIndex - a.endIndex);

                  const nodes: React.ReactNode[] = [];
                  let cursor = 0;
                  for (const sp of spans) {
                    if (sp.startIndex < cursor) continue;
                    if (sp.startIndex > cursor) {
                      nodes.push(
                        <React.Fragment key={`t-${cursor}`}>
                          {line.text.slice(cursor, sp.startIndex)}
                        </React.Fragment>
                      );
                    }
                    const st = getRhymeColorStyle(sp.colorKey);
                    nodes.push(
                      <span
                        key={`h-${sp.startIndex}`}
                        className={cn("rounded px-1 py-0.5 border", st.bg, st.border, st.text)}
                      >
                        {line.text.slice(sp.startIndex, sp.endIndex)}
                      </span>
                    );
                    cursor = sp.endIndex;
                  }
                  if (cursor < line.text.length) {
                    nodes.push(
                      <React.Fragment key={`e-${cursor}`}>
                        {line.text.slice(cursor)}
                      </React.Fragment>
                    );
                  }

                  const syl = line.tokens.reduce((a, t) => a + t.syllableCount, 0);

                  return (
                    <div
                      key={line.barIndex}
                      className="rounded-2xl bg-black/35 border border-white/10 px-4 py-3 flex items-start justify-between gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <span className="font-mono text-[11px] text-[#766F8E] pt-0.5">
                          {padBarNumber(line.barIndex + 1)}
                        </span>
                        <p className="text-base font-bold text-white leading-relaxed break-words">
                          {nodes}
                        </p>
                      </div>
                      <span className="font-mono text-[10px] text-[#B4ADC9] shrink-0 pt-1">
                        {syl}s
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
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
