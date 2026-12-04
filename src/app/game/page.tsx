"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Flame, Gamepad2, RotateCcw, Share2, Trophy, X } from "lucide-react";
import { BarcodeLogo } from "@/components/brand/barcode-logo";
import { FloatingDock } from "@/components/navigation/floating-dock";
import { VibeBackdrop } from "@/components/studio/vibe-backdrop";
import { DEFAULT_VIBE_PALETTE } from "@/lib/vibe/color-extractor";
import {
  getTodayDateKey,
  loadAnalyzedSongs,
  loadDailyGameState,
  saveDailyGameState,
  type DailyGameState,
} from "@/lib/storage/barcode-store";
import { cn } from "@/lib/utils";

interface QuizQuestion {
  id: string;
  mode: "fill_blank" | "who_said_it" | "decode_it";
  modeLabel: string;
  promptBar: string;
  subLabel: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

const FALLBACK_BANK: QuizQuestion[] = [
  {
    id: "fb-1",
    mode: "fill_blank",
    modeLabel: "Round 1 · Fill the Blank",
    promptBar: "Marham bane aashvaasan, andhvishwasi ______ toote",
    subLabel: "Seedhe Maut — Namastute",
    options: ["bharam", "kalam", "karam", "janam"],
    correctIndex: 0,
    explanation:
      "'Bharam' (illusion) rhymes multisyllabically with 'Marham' while completing the metaphor of shattering blind superstition.",
  },
  {
    id: "wsi-1",
    mode: "who_said_it",
    modeLabel: "Round 2 · Who Said It?",
    promptBar: "“Bolre hai hype khatam hori hai bro, hype toh bas beef se aayi thi”",
    subLabel: "Identify the MC",
    options: ["KR$NA", "Seedhe Maut", "DIVINE", "MC STΔN"],
    correctIndex: 0,
    explanation:
      "Opening setup bars from KR$NA's 'Fall Off (Interlude)', addressing critics who claimed his buzz only came from rap beef.",
  },
  {
    id: "dec-1",
    mode: "decode_it",
    modeLabel: "Round 3 · Decode the Wordplay",
    promptBar: "“Karam jale nastik, de tera bhai darshan, banadu aastik”",
    subLabel: "Seedhe Maut — Namastute",
    options: [
      "Even non-believers (nastik) convert into devoted fans (aastik) once they witness his god-tier mic presence.",
      "He is talking about going on a road trip with his older brother.",
      "He is criticizing people who study astrology before concerts.",
    ],
    correctIndex: 0,
    explanation:
      "Classic antithesis pairing 'nastik' (atheist/skeptic) and 'aastik' (believer) with 'darshan' (divine glimpse) as an elite rap flex.",
  },
  {
    id: "fb-2",
    mode: "fill_blank",
    modeLabel: "Round 1 · Fill the Blank",
    promptBar: "Aur shradhdha se bole Seedhe Maut ______",
    subLabel: "Seedhe Maut — Namastute",
    options: ["namastute", "shukriya", "alvida", "chalte"],
    correctIndex: 0,
    explanation:
      "'Namastute' locks into the 'jhooke / toote / dukhe' vowel pocket while flipping a Sanskrit prayer into a rap flex.",
  },
  {
    id: "wsi-2",
    mode: "who_said_it",
    modeLabel: "Round 2 · Who Said It?",
    promptBar: "“Tryna strike a chord and it's probably A-Minor”",
    subLabel: "Identify the MC",
    options: ["Kendrick Lamar", "Eminem", "J. Cole", "Drake"],
    correctIndex: 0,
    explanation:
      "One of the most famous double entendres in modern hip-hop history from Kendrick Lamar's 'Not Like Us'.",
  },
  {
    id: "dec-2",
    mode: "decode_it",
    modeLabel: "Round 3 · Decode the Wordplay",
    promptBar: "“Write karun sach aaj, jab right ho mera fate”",
    subLabel: "Hinglish Technical Wordplay",
    options: [
      "Homophone wordplay linking 'Write' (penning truth) and 'right' (aligned/correct destiny) on the identical /raɪt/ sound.",
      "A literal instruction to write only with your right hand.",
      "A reference to turning right at a traffic intersection.",
    ],
    correctIndex: 0,
    explanation:
      "Both 'write' and 'right' share the exact phonetic form /raɪt/, creating an internal homophone mirror inside a single bar.",
  },
];

function hashDateSeed(seedStr: string): number {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Dynamically builds a 3-round daily set using songs analyzed & cached in the app
 * seamlessly blended with our curated fallback bank so Day 1 is already rich!
 */
function buildDailyQuestions(seedStr: string): QuizQuestion[] {
  const seed = hashDateSeed(seedStr);
  const cachedSongs = loadAnalyzedSongs().filter((s) => s.bars.length >= 4);

  const questions: QuizQuestion[] = [];

  // ROUND 1: Fill-the-Blank (dynamically drawn from cached song if available!)
  const songForBlank = cachedSongs[seed % Math.max(1, cachedSongs.length)];
  if (songForBlank) {
    const richBars = songForBlank.bars.filter((b) => b.wordCount >= 5 && b.rhymeConnections.length > 0);
    const chosenBar = richBars[seed % Math.max(1, richBars.length)];
    if (chosenBar) {
      const targetWord = chosenBar.rhymeConnections[0]?.phrase.split(/\s+/)[0] ?? "";
      const cleanTarget = targetWord.replace(/[^a-zA-Z\u0900-\u097F]/g, "");
      if (cleanTarget.length >= 3 && chosenBar.text.includes(cleanTarget)) {
        const masked = chosenBar.text.replace(cleanTarget, "______");
        const distractors = Array.from(
          new Set(
            songForBlank.bars
              .flatMap((b) => b.text.split(/\s+/))
              .map((w) => w.replace(/[^a-zA-Z\u0900-\u097F]/g, ""))
              .filter((w) => w.length >= 4 && w.toLowerCase() !== cleanTarget.toLowerCase())
          )
        ).slice(0, 3);

        if (distractors.length === 3) {
          const rawOpts = [cleanTarget, ...distractors];
          const shift = seed % 4;
          const rotated = rawOpts.map((_, idx) => rawOpts[(idx + shift) % 4]);
          questions.push({
            id: `dyn-fb-${songForBlank.song.id}-${chosenBar.barNumber}`,
            mode: "fill_blank",
            modeLabel: "Round 1 · Fill the Blank (From Your Tracks)",
            promptBar: masked,
            subLabel: `${songForBlank.song.artist} — ${songForBlank.song.title}`,
            options: rotated,
            correctIndex: rotated.indexOf(cleanTarget),
            explanation: `From your analyzed song "${songForBlank.song.title}" (Bar ${chosenBar.barNumber}) — "${cleanTarget}" locks into rhyme group ${chosenBar.rhymeConnections[0]?.groupLabel ?? "A"}.`,
          });
        }
      }
    }
  }
  if (questions.length === 0) {
    const fbPool = FALLBACK_BANK.filter((q) => q.mode === "fill_blank");
    questions.push(fbPool[seed % fbPool.length]);
  }

  // ROUND 2: Who Said It?
  const distinctArtistSongs = cachedSongs.filter((s) => s.song.artist && s.song.artist !== "Your Bars");
  if (distinctArtistSongs.length >= 2) {
    const pick = distinctArtistSongs[(seed + 1) % distinctArtistSongs.length];
    const bar = pick.bars.find((b) => b.wordCount >= 5) ?? pick.bars[0];
    const fakeArtists = ["Seedhe Maut", "KR$NA", "DIVINE", "Kendrick Lamar", "Eminem", "Raftaar"]
      .filter((a) => a.toLowerCase() !== pick.song.artist.toLowerCase())
      .slice(0, 3);
    const rawOpts = [pick.song.artist, ...fakeArtists];
    const shift = (seed + 2) % 4;
    const rotated = rawOpts.map((_, idx) => rawOpts[(idx + shift) % 4]);
    questions.push({
      id: `dyn-wsi-${pick.song.id}`,
      mode: "who_said_it",
      modeLabel: "Round 2 · Who Said It?",
      promptBar: `“${bar.text}”`,
      subLabel: "Pick the artist behind this bar",
      options: rotated,
      correctIndex: rotated.indexOf(pick.song.artist),
      explanation: `Spit by ${pick.song.artist} on "${pick.song.title}" (${pick.metrics?.rhymeDensity ?? 0}% track rhyme density).`,
    });
  } else {
    const wsiPool = FALLBACK_BANK.filter((q) => q.mode === "who_said_it");
    questions.push(wsiPool[seed % wsiPool.length]);
  }

  // ROUND 3: Decode It!
  const decPool = FALLBACK_BANK.filter((q) => q.mode === "decode_it");
  questions.push(decPool[seed % decPool.length]);

  return questions;
}

export default function GuessTheBarPage() {
  const [gameState, setGameState] = React.useState<DailyGameState | null>(null);
  const [questions, setQuestions] = React.useState<QuizQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = React.useState(0);
  const [selectedOption, setSelectedOption] = React.useState<number | null>(null);
  const [practiceMode, setPracticeMode] = React.useState(false);
  const [practiceAnswers, setPracticeAnswers] = React.useState<("correct" | "wrong" | "pending")[]>([
    "pending",
    "pending",
    "pending",
  ]);
  const [copiedMsg, setCopiedMsg] = React.useState("");

  React.useEffect(() => {
    const state = loadDailyGameState();
    setGameState(state);
    setQuestions(buildDailyQuestions(state.todayDateKey));
    if (!state.todayCompleted) {
      const nextPending = state.todayAnswers.indexOf("pending");
      setCurrentIdx(nextPending === -1 ? 0 : nextPending);
    }
  }, []);

  const currentQuestion = questions[currentIdx];
  const answers = practiceMode
    ? practiceAnswers
    : gameState?.todayAnswers ?? ["pending", "pending", "pending"];
  const isFinished = practiceMode
    ? practiceAnswers.every((a) => a !== "pending")
    : Boolean(gameState?.todayCompleted);

  const handleChooseOption = (optIdx: number) => {
    if (!currentQuestion || selectedOption !== null || isFinished) return;
    setSelectedOption(optIdx);
    const isCorrect = optIdx === currentQuestion.correctIndex;

    if (practiceMode) {
      const next = [...practiceAnswers];
      next[currentIdx] = isCorrect ? "correct" : "wrong";
      setPracticeAnswers(next);
      return;
    }

    if (!gameState) return;
    const nextAnswers = [...gameState.todayAnswers];
    nextAnswers[currentIdx] = isCorrect ? "correct" : "wrong";
    const completed = nextAnswers.every((a) => a !== "pending");
    const today = getTodayDateKey();
    const wonAny = nextAnswers.filter((a) => a === "correct").length >= 2;

    const nextStreak = completed
      ? wonAny
        ? gameState.streak + 1
        : 0
      : gameState.streak;

    const updated: DailyGameState = {
      ...gameState,
      todayAnswers: nextAnswers,
      todayCompleted: completed,
      lastPlayedDate: completed ? today : gameState.lastPlayedDate,
      streak: nextStreak,
      bestStreak: Math.max(gameState.bestStreak, nextStreak),
    };
    setGameState(updated);
    saveDailyGameState(updated);
  };

  const handleNext = () => {
    setSelectedOption(null);
    if (currentIdx < questions.length - 1) {
      setCurrentIdx((i) => i + 1);
    }
  };

  const startPractice = () => {
    setPracticeMode(true);
    setPracticeAnswers(["pending", "pending", "pending"]);
    setSelectedOption(null);
    setCurrentIdx(0);
    setQuestions(buildDailyQuestions(`practice-${Date.now()}`));
  };

  const shareGrid = async () => {
    const score = answers.filter((a) => a === "correct").length;
    const tiles = answers.map((a) => (a === "correct" ? "🟩" : "🟥")).join("");
    const text = `BARCODE · Guess the Bar (${getTodayDateKey()})\n${tiles}  ${score}/3 · 🔥 Streak ${
      gameState?.streak ?? 0
    }\nDecode the bars → http://localhost:3000/game`;

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: "BARCODE Guess the Bar", text });
        return;
      } catch {
        // Fallback to copy
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsg("Copied Wordle-style result grid!");
      setTimeout(() => setCopiedMsg(""), 2500);
    } catch {
      setCopiedMsg(text);
    }
  };

  return (
    <div className="relative min-h-screen text-[#F7F6FF] pb-24">
      <VibeBackdrop
        palette={{
          ...DEFAULT_VIBE_PALETTE,
          primary: "#C8FF00",
          secondary: "#A855F7",
          accent: "#FF2E93",
          vibeName: "Daily Cypher Quiz",
        }}
        isPlaying={false}
      />

      <header className="sticky top-0 z-40 px-4 sm:px-6 pt-3 pb-2">
        <div className="max-w-[920px] mx-auto rounded-full liquid-glass px-4 h-14 flex items-center justify-between gap-3">
          <Link href="/" aria-label="BARCODE Studio">
            <BarcodeLogo />
          </Link>
          <div className="flex items-center gap-3 font-mono text-xs">
            <span className="inline-flex items-center gap-1 text-[#C8FF00]">
              <Flame className="h-3.5 w-3.5 text-[#FF2E93]" />
              Streak {gameState?.streak ?? 0}
            </span>
            <span className="inline-flex items-center gap-1 text-[#B4ADC9]">
              <Trophy className="h-3.5 w-3.5 text-[#00F0FF]" />
              Best {gameState?.bestStreak ?? 0}
            </span>
          </div>
        </div>
      </header>

      <main className="relative z-10 max-w-[780px] mx-auto px-4 sm:px-6 pt-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#C8FF00] text-[#06040D] px-3.5 py-1 font-mono text-[10px] font-extrabold uppercase tracking-widest -rotate-1">
            <Gamepad2 className="h-3.5 w-3.5" />
            {practiceMode ? "Unlimited Practice" : `Daily Challenge · ${getTodayDateKey()}`}
          </div>
          <h1 className="font-[family-name:var(--font-display)] text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
            GUESS THE BAR.
          </h1>
          {/* 3-Round Wordle Progress Pills */}
          <div className="flex items-center justify-center gap-2 pt-2">
            {answers.map((ans, idx) => (
              <span
                key={idx}
                className={cn(
                  "h-3 w-12 rounded-full transition-all",
                  ans === "correct"
                    ? "bg-[#C8FF00] acid-shadow"
                    : ans === "wrong"
                    ? "bg-[#FF2E93]"
                    : idx === currentIdx
                    ? "bg-white/60"
                    : "bg-white/15"
                )}
              />
            ))}
          </div>
        </div>

        {/* Finished Summary Card (Wordle-Style Share Grid!) */}
        {isFinished && selectedOption === null ? (
          <section className="rounded-3xl liquid-glass p-6 sm:p-8 text-center space-y-5 animate-fade-in">
            <div className="font-mono text-xs uppercase tracking-[0.2em] text-[#C8FF00]">
              {practiceMode ? "Practice Complete" : "Daily Challenge Locked"}
            </div>
            <div className="font-[family-name:var(--font-display)] text-5xl font-extrabold text-white">
              {answers.filter((a) => a === "correct").length} / 3
            </div>

            {/* Wordle-style Emoji Result Blocks */}
            <div className="flex items-center justify-center gap-3 py-2">
              {answers.map((a, idx) => (
                <div
                  key={idx}
                  className={cn(
                    "h-14 w-14 rounded-2xl border-2 flex items-center justify-center font-mono text-lg font-extrabold",
                    a === "correct"
                      ? "bg-[#C8FF00]/20 border-[#C8FF00] text-[#C8FF00]"
                      : "bg-[#FF2E93]/20 border-[#FF2E93] text-[#FF8AC2]"
                  )}
                >
                  {a === "correct" ? <Check className="h-6 w-6" /> : <X className="h-6 w-6" />}
                </div>
              ))}
            </div>

            <p className="text-xs font-mono text-[#B4ADC9]">
              Daily resets at midnight · Analyze more songs in Studio to unlock fresh custom rounds!
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => void shareGrid()}
                className="h-11 px-6 rounded-full bg-[#C8FF00] hover:bg-[#d8ff42] text-[#06040D] font-extrabold text-sm inline-flex items-center gap-2 cursor-pointer acid-shadow"
              >
                <Share2 className="h-4 w-4" />
                Share Result Grid
              </button>
              <button
                type="button"
                onClick={startPractice}
                className="h-11 px-5 rounded-full bg-white/10 hover:bg-white/18 text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                Practice Round
              </button>
            </div>
            {copiedMsg && (
              <p className="font-mono text-xs text-[#C8FF00]">{copiedMsg}</p>
            )}
          </section>
        ) : currentQuestion ? (
          /* Active Quiz Card */
          <section className="rounded-3xl liquid-glass p-6 sm:p-8 space-y-6 animate-fade-in">
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-[#FF2E93]/20 border border-[#FF2E93]/50 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#FF8AC2]">
                {currentQuestion.modeLabel}
              </span>
              <span className="font-mono text-xs text-[#766F8E]">
                {currentIdx + 1} / {questions.length}
              </span>
            </div>

            <div className="border-l-4 border-[#C8FF00] pl-4 space-y-1.5">
              <p className="font-[family-name:var(--font-display)] text-xl sm:text-2xl font-extrabold text-white leading-snug">
                {currentQuestion.promptBar}
              </p>
              <p className="font-mono text-xs text-[#00F0FF]">{currentQuestion.subLabel}</p>
            </div>

            <div className="space-y-2.5">
              {currentQuestion.options.map((opt, idx) => {
                const revealed = selectedOption !== null;
                const isPicked = selectedOption === idx;
                const isRight = idx === currentQuestion.correctIndex;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={revealed}
                    onClick={() => handleChooseOption(idx)}
                    className={cn(
                      "w-full text-left rounded-2xl px-4 py-3.5 border text-sm sm:text-base font-bold transition-all cursor-pointer flex items-center justify-between gap-3",
                      !revealed &&
                        "bg-black/40 border-white/12 text-white hover:border-[#C8FF00]/65 hover:bg-white/[0.07]",
                      revealed &&
                        isRight &&
                        "bg-[#C8FF00]/20 border-[#C8FF00] text-[#E4FF7A]",
                      revealed &&
                        isPicked &&
                        !isRight &&
                        "bg-[#FF2E93]/20 border-[#FF2E93] text-[#FF8AC2]",
                      revealed && !isPicked && !isRight && "bg-black/25 border-white/5 text-white/35"
                    )}
                  >
                    <span>{opt}</span>
                    {revealed && isRight && <Check className="h-4 w-4 text-[#C8FF00] shrink-0" />}
                    {revealed && isPicked && !isRight && (
                      <X className="h-4 w-4 text-[#FF2E93] shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {selectedOption !== null && (
              <div className="rounded-2xl bg-black/45 border border-white/12 p-4 space-y-3 animate-fade-in">
                <p className="text-xs sm:text-sm text-[#E8E4F8] leading-relaxed">
                  {currentQuestion.explanation}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    if (currentIdx < questions.length - 1) {
                      handleNext();
                    } else {
                      setSelectedOption(null);
                    }
                  }}
                  className="h-10 px-5 rounded-full bg-[#C8FF00] text-[#06040D] font-extrabold text-xs cursor-pointer"
                >
                  {currentIdx < questions.length - 1 ? "Next Round →" : "See Final Score"}
                </button>
              </div>
            )}
          </section>
        ) : (
          <div className="rounded-3xl liquid-glass p-8 space-y-3">
            <div className="h-8 w-48 rounded-xl shimmer-bar" />
            <div className="h-20 rounded-2xl shimmer-bar" />
          </div>
        )}
      </main>

      <FloatingDock />
    </div>
  );
}
