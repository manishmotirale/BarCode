import type {
  BarRhymeConnection,
  PhoneticToken,
  RhymeCategory,
  RhymeGroup,
  RhymeSpan,
  WordplayInstance,
} from "@/types/analysis";
import { evaluatePhoneticRhyme, phonemesToIpa } from "./phonetics";

export const RHYME_COLOR_KEYS = [
  "violet",
  "blue",
  "cyan",
  "indigo",
  "teal",
  "amber",
  "rose",
  "emerald",
] as const;

const INTERNAL_STOPWORDS = new Set([
  "a", "an", "the", "to", "of", "in", "on", "at", "by", "for", "with", "from", "is", "am",
  "are", "was", "were", "be", "been", "it", "its", "this", "that", "and", "or", "but", "so",
  "if", "as", "my", "your", "our", "his", "her", "i", "we", "he", "she", "they", "you", "me",
  "ka", "ki", "ke", "ko", "se", "pe", "ne", "me", "mein", "hai", "hain", "ho", "na", "ye",
  "yeh", "wo", "woh", "ek", "par", "bhi", "tu", "jo", "toh", "to", "ab", "aur", "tha", "thi",
  "hun", "hoon", "main", "mai", "jab", "tab", "sab", "har", "kar", "kari", "kiye", "kiya",
  "mera", "meri", "mere", "tera", "teri", "tere", "maine", "tune", "usne", "unhe", "diye",
  "saare", "saara", "lage", "karta", "karti", "karte", "deti", "deta", "dete", "bhar", "alag",
  "when", "then", "than", "just", "what", "with", "into", "over", "that", "here", "every",
]);

interface CandidateUnit {
  id: string;
  barIndex: number;
  startTokenIdx: number;
  endTokenIdx: number;
  startIndex: number;
  endIndex: number;
  phrase: string;
  normalized: string;
  phonemes: string[];
  syllables: string[];
  syllableCount: number;
  wordCount: number;
  positionType: "end" | "internal";
}

interface BarTokensInput {
  barIndex: number;
  text: string;
  tokens: PhoneticToken[];
}

function buildEndCandidate(
  barIndex: number,
  tokens: PhoneticToken[],
  wordSpan: number
): CandidateUnit | null {
  if (tokens.length < wordSpan) return null;
  const slice = tokens.slice(tokens.length - wordSpan);
  const phonemes = slice.flatMap((t) => (t.phonetic ? t.phonetic.split(" ") : []));
  const syllables = slice.flatMap((t) => t.syllables);
  const syllableCount = slice.reduce((acc, t) => acc + t.syllableCount, 0);
  if (wordSpan > 1 && (syllableCount < 2 || syllableCount > 4)) return null;

  const first = slice[0];
  const last = slice[slice.length - 1];

  return {
    id: `end:${barIndex}:${wordSpan}`,
    barIndex,
    startTokenIdx: tokens.length - wordSpan,
    endTokenIdx: tokens.length - 1,
    startIndex: first.startIndex,
    endIndex: last.endIndex,
    phrase: slice.map((t) => t.text).join(" "),
    normalized: slice.map((t) => t.normalized).join(" "),
    phonemes,
    syllables,
    syllableCount,
    wordCount: wordSpan,
    positionType: "end",
  };
}

function buildInternalCandidates(barIndex: number, tokens: PhoneticToken[]): CandidateUnit[] {
  const units: CandidateUnit[] = [];
  // All tokens except the final token are candidates for internal rhyme
  const limit = Math.max(0, tokens.length - 1);
  for (let i = 0; i < limit; i++) {
    const tok = tokens[i];
    if (tok.normalized.length < 3 || INTERNAL_STOPWORDS.has(tok.normalized)) continue;
    const phonemes = tok.phonetic ? tok.phonetic.split(" ") : [];
    if (phonemes.length < 2) continue;

    units.push({
      id: `int:${barIndex}:${i}:1`,
      barIndex,
      startTokenIdx: i,
      endTokenIdx: i,
      startIndex: tok.startIndex,
      endIndex: tok.endIndex,
      phrase: tok.text,
      normalized: tok.normalized,
      phonemes,
      syllables: tok.syllables,
      syllableCount: tok.syllableCount,
      wordCount: 1,
      positionType: "internal",
    });
  }
  return units;
}

function spansOverlap(a: RhymeSpan, b: RhymeSpan): boolean {
  if (a.barIndex !== b.barIndex) return false;
  return !(a.endIndex <= b.startIndex || b.endIndex <= a.startIndex);
}

function buildHinglishRhymeExplanation(group: {
  categories: RhymeCategory[];
  quality: "perfect" | "slant";
  syllableSpan: number;
  isMultisyllabic: boolean;
  isCompound: boolean;
  hasInternal: boolean;
  hasEnd: boolean;
  phoneticPattern: string;
  vowelPattern: string;
  spans: RhymeSpan[];
}): string {
  const uniquePhrases = Array.from(new Set(group.spans.map((s) => `"${s.phrase}"`))).slice(0, 4);
  const barsList = Array.from(new Set(group.spans.map((s) => `BAR ${String(s.barIndex + 1).padStart(2, "0")}`))).join(", ");
  const sampleText = uniquePhrases.join(", ");

  if (group.isMultisyllabic && group.isCompound) {
    return `Yahan compound multisyllabic rhyme use hua hai (${sampleText}). Multiple words milkar ${group.syllableSpan}-syllable sound pattern ${group.phoneticPattern} match kar rahe hain (${barsList}).`;
  }
  if (group.isMultisyllabic) {
    return `Yahan rapper ne multisyllabic rhyme use kiya hai (${sampleText}). Sirf aakhiri syllable nahi, balki ${group.syllableSpan} consecutive syllables ka vowel-sound pattern (${group.vowelPattern}) match ho raha hai across ${barsList}.`;
  }
  if (group.hasInternal && group.hasEnd) {
    return `Ye internal-to-end rhyme chain hai (${sampleText}) jahan vowel pattern ${group.phoneticPattern} bar ke beech aur end dono jagah lock ho raha hai (${barsList}), jisse pocket aur bounce dono tight lagte hain.`;
  }
  if (group.hasInternal) {
    return group.quality === "perfect"
      ? `Yahan bar ke andar clean internal perfect rhyme hai (${sampleText}) — phonetic tail ${group.phoneticPattern} exact match kar rahi hai (${barsList}).`
      : `Ye slant internal rhyme hai (${sampleText}) — core vowel sound (${group.vowelPattern}) match ho raha hai aur ending consonants phonetically close hain (${barsList}).`;
  }
  if (group.quality === "perfect") {
    return `Ye clean perfect end rhyme hai (${sampleText}) jahan stressed vowel nucleus aur ending coda ${group.phoneticPattern} exact match kar rahe hain across ${barsList}.`;
  }
  return `Ye slant end rhyme (near rhyme) hai (${sampleText}) — spellings alag ho sakti hain, lekin vowel sound (${group.vowelPattern}) aur ending phonetic articulation ${group.phoneticPattern} close hone ki wajah se ears mein rhyme land karta hai (${barsList}).`;
}

export interface RhymeAnalysisResult {
  rhymeGroups: RhymeGroup[];
  barConnections: Map<number, BarRhymeConnection[]>;
  endRhymeSchemeLabels: (string | null)[];
  endRhymeSchemeString: string;
  rhymeDensity: number;
  internalRhymeCount: number;
  multisyllabicRhymeCount: number;
  compoundRhymeCount: number;
  perfectRhymeGroupCount: number;
  slantRhymeGroupCount: number;
  detectedHomophones: WordplayInstance[];
}

export function analyzeRhymes(bars: BarTokensInput[]): RhymeAnalysisResult {
  const endRhymeSchemeLabels: (string | null)[] = new Array(bars.length).fill(null);

  // Step 1: Collect end-of-bar pairs and pick best syllable span (multisyllabic / compound preferred)
  const endCandidatesByBar = bars.map((b) => ({
    one: buildEndCandidate(b.barIndex, b.tokens, 1),
    two: buildEndCandidate(b.barIndex, b.tokens, 2),
  }));

  interface PairEdge {
    unitA: CandidateUnit;
    unitB: CandidateUnit;
    quality: "perfect" | "slant";
    score: number;
    syllableSpan: number;
    phoneticPattern: string;
    vowelPattern: string;
    isCompound: boolean;
  }

  const endEdges: PairEdge[] = [];

  for (let i = 0; i < bars.length; i++) {
    for (let j = i + 1; j < bars.length; j++) {
      // Allow end rhymes within 6-bar stanza range
      if (j - i > 6) continue;

      let bestEdge: PairEdge | null = null;
      const combos: [CandidateUnit | null, CandidateUnit | null][] = [
        [endCandidatesByBar[i].two, endCandidatesByBar[j].two],
        [endCandidatesByBar[i].two, endCandidatesByBar[j].one],
        [endCandidatesByBar[i].one, endCandidatesByBar[j].two],
        [endCandidatesByBar[i].one, endCandidatesByBar[j].one],
      ];

      for (const [cA, cB] of combos) {
        if (!cA || !cB) continue;
        // Skip multi-word match if they share the exact same final word and no prior rhyme
        const res = evaluatePhoneticRhyme(cA.phonemes, cB.phonemes, cA.normalized, cB.normalized);
        if (!res) continue;

        const isCompound = (cA.wordCount > 1 || cB.wordCount > 1) && res.syllableSpan >= 2;
        if (isCompound) {
          // Verify multi-word match isn't just matching the final word alone
          const singleA = endCandidatesByBar[i].one;
          const singleB = endCandidatesByBar[j].one;
          if (singleA && singleB && singleA.normalized === singleB.normalized && res.syllableSpan < 2) {
            continue;
          }
        } else if (cA.wordCount > 1 || cB.wordCount > 1) {
          // Only keep 2-word candidate if it actually achieved a >= 2 syllable match
          continue;
        }

        const rank = res.syllableSpan * 2 + res.score + (isCompound ? 0.15 : 0);
        const bestRank = bestEdge
          ? bestEdge.syllableSpan * 2 + bestEdge.score + (bestEdge.isCompound ? 0.15 : 0)
          : -1;

        if (rank > bestRank) {
          bestEdge = {
            unitA: cA,
            unitB: cB,
            quality: res.quality,
            score: res.score,
            syllableSpan: res.syllableSpan,
            phoneticPattern: res.phoneticPattern,
            vowelPattern: res.vowelPattern,
            isCompound,
          };
        }
      }

      if (bestEdge) {
        endEdges.push(bestEdge);
      }
    }
  }

  // Step 2: Cluster end-rhyme edges using connected components per bar
  const parent = new Map<number, number>();
  const find = (x: number): number => {
    const p = parent.get(x);
    if (p === undefined || p === x) return x;
    const root = find(p);
    parent.set(x, root);
    return root;
  };
  const union = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent.set(rb, ra);
  };

  for (const edge of endEdges) {
    if (!parent.has(edge.unitA.barIndex)) parent.set(edge.unitA.barIndex, edge.unitA.barIndex);
    if (!parent.has(edge.unitB.barIndex)) parent.set(edge.unitB.barIndex, edge.unitB.barIndex);
    union(edge.unitA.barIndex, edge.unitB.barIndex);
  }

  const endClusters = new Map<number, PairEdge[]>();
  for (const edge of endEdges) {
    const root = find(edge.unitA.barIndex);
    const list = endClusters.get(root) ?? [];
    list.push(edge);
    endClusters.set(root, list);
  }

  // Sort clusters by first bar appearance
  const sortedEndClusters = Array.from(endClusters.values()).sort((a, b) => {
    const minA = Math.min(...a.flatMap((e) => [e.unitA.barIndex, e.unitB.barIndex]));
    const minB = Math.min(...b.flatMap((e) => [e.unitA.barIndex, e.unitB.barIndex]));
    return minA - minB;
  });

  const rhymeGroups: RhymeGroup[] = [];
  const labelAlphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

  function nextGroupLabel(index: number): string {
    if (index < labelAlphabet.length) return labelAlphabet[index];
    return `R${index + 1}`;
  }

  // Create End Rhyme Groups
  for (const edges of sortedEndClusters) {
    // Pick best representative CandidateUnit per bar (longest span preferred)
    const barUnitMap = new Map<number, CandidateUnit>();
    for (const e of edges) {
      for (const u of [e.unitA, e.unitB]) {
        const existing = barUnitMap.get(u.barIndex);
        if (!existing || u.syllableCount > existing.syllableCount) {
          barUnitMap.set(u.barIndex, u);
        }
      }
    }

    const units = Array.from(barUnitMap.values()).sort((a, b) => a.barIndex - b.barIndex);
    if (units.length < 2) continue;

    const maxSpan = Math.max(...edges.map((e) => e.syllableSpan));
    const avgScore = Number(
      (edges.reduce((acc, e) => acc + e.score, 0) / edges.length).toFixed(2)
    );
    const hasPerfect = edges.some((e) => e.quality === "perfect");
    const allPerfect = edges.every((e) => e.quality === "perfect");
    const quality: "perfect" | "slant" = allPerfect || (hasPerfect && avgScore >= 0.92) ? "perfect" : "slant";
    const isMultisyllabic = maxSpan >= 2;
    const isCompound = edges.some((e) => e.isCompound);

    const bestRepEdge = [...edges].sort((a, b) => b.syllableSpan - a.syllableSpan || b.score - a.score)[0];

    const groupIdx = rhymeGroups.length;
    const label = nextGroupLabel(groupIdx);
    const colorKey = RHYME_COLOR_KEYS[groupIdx % RHYME_COLOR_KEYS.length];

    const spans: RhymeSpan[] = units.map((u) => ({
      barIndex: u.barIndex,
      startIndex: u.startIndex,
      endIndex: u.endIndex,
      phrase: u.phrase,
      matchingSyllables: u.syllables.slice(Math.max(0, u.syllables.length - maxSpan)),
      phoneticSegment: `/${phonemesToIpa(u.phonemes)}/`,
      positionType: "end",
    }));

    for (const span of spans) {
      endRhymeSchemeLabels[span.barIndex] = label;
    }

    const categories: RhymeCategory[] = ["end", quality];
    if (isMultisyllabic) categories.push("multisyllabic");
    if (isCompound) categories.push("compound");

    rhymeGroups.push({
      id: `rg-${label.toLowerCase()}`,
      label,
      colorKey,
      phoneticPattern: bestRepEdge.phoneticPattern,
      vowelPattern: bestRepEdge.vowelPattern,
      categories,
      quality,
      similarityScore: avgScore,
      syllableSpan: maxSpan,
      isMultisyllabic,
      isCompound,
      hasInternal: false,
      hasEnd: true,
      explanationHinglish: buildHinglishRhymeExplanation({
        categories,
        quality,
        syllableSpan: maxSpan,
        isMultisyllabic,
        isCompound,
        hasInternal: false,
        hasEnd: true,
        phoneticPattern: bestRepEdge.phoneticPattern,
        vowelPattern: bestRepEdge.vowelPattern,
        spans,
      }),
      spans,
    });
  }

  // Step 3: Attach internal words that rhyme with an existing End Rhyme Group in the same or adjacent bar
  const allInternalUnits: CandidateUnit[] = bars.flatMap((b) =>
    buildInternalCandidates(b.barIndex, b.tokens)
  );
  const usedInternalIds = new Set<string>();

  for (const group of rhymeGroups) {
    const groupBarIndices = new Set(group.spans.map((s) => s.barIndex));
    // Representative end unit phonemes from the first span of this group
    const repBarIdx = group.spans[0].barIndex;
    const repEndUnit =
      (group.isCompound ? endCandidatesByBar[repBarIdx]?.two : null) ??
      endCandidatesByBar[repBarIdx]?.one;
    if (!repEndUnit) continue;

    for (const iu of allInternalUnits) {
      if (usedInternalIds.has(iu.id)) continue;
      // Only link internal words in the same bar or immediately adjacent bar to the end group
      const nearGroupBar =
        groupBarIndices.has(iu.barIndex) ||
        groupBarIndices.has(iu.barIndex - 1) ||
        groupBarIndices.has(iu.barIndex + 1);
      if (!nearGroupBar) continue;

      const match = evaluatePhoneticRhyme(
        iu.phonemes,
        repEndUnit.phonemes,
        iu.normalized,
        repEndUnit.normalized
      );
      // Require strong phonetic alignment for internal-to-end attachments
      if (!match || (match.syllableSpan === 1 && match.score < 0.88) || match.score < 0.82) continue;

      const candidateSpan: RhymeSpan = {
        barIndex: iu.barIndex,
        startIndex: iu.startIndex,
        endIndex: iu.endIndex,
        phrase: iu.phrase,
        matchingSyllables: iu.syllables.slice(Math.max(0, iu.syllables.length - match.syllableSpan)),
        phoneticSegment: `/${phonemesToIpa(iu.phonemes)}/`,
        positionType: "internal",
      };

      if (group.spans.some((s) => spansOverlap(s, candidateSpan))) continue;

      group.spans.push(candidateSpan);
      group.hasInternal = true;
      if (!group.categories.includes("internal")) {
        group.categories.push("internal");
      }
      if (match.syllableSpan >= 2) {
        group.isMultisyllabic = true;
        group.syllableSpan = Math.max(group.syllableSpan, match.syllableSpan);
        if (!group.categories.includes("multisyllabic")) {
          group.categories.push("multisyllabic");
        }
      }
      usedInternalIds.add(iu.id);
    }

    if (group.hasInternal) {
      group.spans.sort((a, b) => a.barIndex - b.barIndex || a.startIndex - b.startIndex);
      group.explanationHinglish = buildHinglishRhymeExplanation(group);
    }
  }

  // Step 4: Detect pure internal rhyme groups (within same bar or across adjacent bars)
  const remainingInternals = allInternalUnits.filter((u) => !usedInternalIds.has(u.id));
  const internalAdj = new Map<string, { target: CandidateUnit; score: number; quality: "perfect" | "slant"; syllableSpan: number; phoneticPattern: string; vowelPattern: string }[]>();

  for (let i = 0; i < remainingInternals.length; i++) {
    for (let j = i + 1; j < remainingInternals.length; j++) {
      const a = remainingInternals[i];
      const b = remainingInternals[j];
      // Must be within same bar or consecutive bars for genuine perceptual internal rhyme
      if (Math.abs(a.barIndex - b.barIndex) > 1) continue;
      const match = evaluatePhoneticRhyme(a.phonemes, b.phonemes, a.normalized, b.normalized);
      if (!match || (match.syllableSpan === 1 && match.score < 0.9) || match.score < 0.84) continue;

      const listA = internalAdj.get(a.id) ?? [];
      listA.push({ target: b, ...match });
      internalAdj.set(a.id, listA);

      const listB = internalAdj.get(b.id) ?? [];
      listB.push({ target: a, ...match });
      internalAdj.set(b.id, listB);
    }
  }

  const visitedInternal = new Set<string>();
  const unitById = new Map(remainingInternals.map((u) => [u.id, u]));

  for (const unit of remainingInternals) {
    if (visitedInternal.has(unit.id) || !internalAdj.has(unit.id)) continue;

    // BFS component
    const queue = [unit.id];
    const componentUnits: CandidateUnit[] = [];
    const componentMatches: { score: number; quality: "perfect" | "slant"; syllableSpan: number; phoneticPattern: string; vowelPattern: string }[] = [];
    visitedInternal.add(unit.id);

    while (queue.length > 0) {
      const currId = queue.shift()!;
      const currUnit = unitById.get(currId);
      if (currUnit) componentUnits.push(currUnit);

      for (const edge of internalAdj.get(currId) ?? []) {
        componentMatches.push(edge);
        if (!visitedInternal.has(edge.target.id)) {
          visitedInternal.add(edge.target.id);
          queue.push(edge.target.id);
        }
      }
    }

    if (componentUnits.length < 2) continue;

    // Ensure at least two distinct normalized words
    const distinctWords = new Set(componentUnits.map((u) => u.normalized));
    if (distinctWords.size < 2) continue;

    componentUnits.sort((a, b) => a.barIndex - b.barIndex || a.startIndex - b.startIndex);

    const maxSpan = Math.max(...componentMatches.map((m) => m.syllableSpan));
    const avgScore = Number(
      (componentMatches.reduce((acc, m) => acc + m.score, 0) / componentMatches.length).toFixed(2)
    );
    const quality: "perfect" | "slant" = componentMatches.every((m) => m.quality === "perfect")
      ? "perfect"
      : "slant";
    const bestMatch = [...componentMatches].sort(
      (a, b) => b.syllableSpan - a.syllableSpan || b.score - a.score
    )[0];

    const groupIdx = rhymeGroups.length;
    const label = nextGroupLabel(groupIdx);
    const colorKey = RHYME_COLOR_KEYS[groupIdx % RHYME_COLOR_KEYS.length];

    const spans: RhymeSpan[] = componentUnits.map((u) => ({
      barIndex: u.barIndex,
      startIndex: u.startIndex,
      endIndex: u.endIndex,
      phrase: u.phrase,
      matchingSyllables: u.syllables.slice(Math.max(0, u.syllables.length - maxSpan)),
      phoneticSegment: `/${phonemesToIpa(u.phonemes)}/`,
      positionType: "internal",
    }));

    const isMultisyllabic = maxSpan >= 2;
    const categories: RhymeCategory[] = ["internal", quality];
    if (isMultisyllabic) categories.push("multisyllabic");

    rhymeGroups.push({
      id: `rg-${label.toLowerCase()}`,
      label,
      colorKey,
      phoneticPattern: bestMatch.phoneticPattern,
      vowelPattern: bestMatch.vowelPattern,
      categories,
      quality,
      similarityScore: avgScore,
      syllableSpan: maxSpan,
      isMultisyllabic,
      isCompound: false,
      hasInternal: true,
      hasEnd: false,
      explanationHinglish: buildHinglishRhymeExplanation({
        categories,
        quality,
        syllableSpan: maxSpan,
        isMultisyllabic,
        isCompound: false,
        hasInternal: true,
        hasEnd: false,
        phoneticPattern: bestMatch.phoneticPattern,
        vowelPattern: bestMatch.vowelPattern,
        spans,
      }),
      spans,
    });
  }

  // Step 5: Map rhyme connections back onto each bar and compute exact metrics
  const barConnections = new Map<number, BarRhymeConnection[]>();
  const rhymedTokenKeys = new Set<string>();

  for (const group of rhymeGroups) {
    const allBarsInGroup = Array.from(new Set(group.spans.map((s) => s.barIndex + 1))).sort(
      (a, b) => a - b
    );
    for (const span of group.spans) {
      const existing = barConnections.get(span.barIndex) ?? [];
      existing.push({
        groupId: group.id,
        groupLabel: group.label,
        colorKey: group.colorKey,
        phrase: span.phrase,
        phoneticPattern: group.phoneticPattern,
        categories: group.categories,
        linkedBars: allBarsInGroup,
        positionType: span.positionType,
      });
      barConnections.set(span.barIndex, existing);

      // Mark tokens overlapping this span as rhymed for exact rhyme density
      const bar = bars[span.barIndex];
      if (bar) {
        for (const tok of bar.tokens) {
          if (!(tok.endIndex <= span.startIndex || span.endIndex <= tok.startIndex)) {
            rhymedTokenKeys.add(`${span.barIndex}:${tok.startIndex}`);
          }
        }
      }
    }
  }

  const totalTokens = bars.reduce((acc, b) => acc + b.tokens.length, 0);
  const rhymeDensity =
    totalTokens > 0 ? Number(((rhymedTokenKeys.size / totalTokens) * 100).toFixed(1)) : 0;

  const internalRhymeCount = rhymeGroups.reduce(
    (acc, g) => acc + g.spans.filter((s) => s.positionType === "internal").length,
    0
  );
  const multisyllabicRhymeCount = rhymeGroups.filter((g) => g.isMultisyllabic).length;
  const compoundRhymeCount = rhymeGroups.filter((g) => g.isCompound).length;
  const perfectRhymeGroupCount = rhymeGroups.filter((g) => g.quality === "perfect").length;
  const slantRhymeGroupCount = rhymeGroups.filter((g) => g.quality === "slant").length;

  const endRhymeSchemeString = endRhymeSchemeLabels
    .map((l) => l ?? "—")
    .join(" ");

  // Step 6: Deterministic phonetic homophone detection (different spellings, identical full phoneme string)
  const phoneticBucket = new Map<
    string,
    { barIndex: number; text: string; normalized: string; barText: string }[]
  >();

  for (const bar of bars) {
    for (const tok of bar.tokens) {
      if (tok.normalized.length < 3 || !tok.phonetic) continue;
      if (INTERNAL_STOPWORDS.has(tok.normalized)) continue;
      const list = phoneticBucket.get(tok.phonetic) ?? [];
      list.push({
        barIndex: bar.barIndex,
        text: tok.text,
        normalized: tok.normalized,
        barText: bar.text,
      });
      phoneticBucket.set(tok.phonetic, list);
    }
  }

  const detectedHomophones: WordplayInstance[] = [];
  for (const [phoneticKey, entries] of phoneticBucket.entries()) {
    const distinctNorms = new Map<string, (typeof entries)[0]>();
    for (const e of entries) {
      if (!distinctNorms.has(e.normalized)) {
        distinctNorms.set(e.normalized, e);
      }
    }
    if (distinctNorms.size >= 2) {
      const items = Array.from(distinctNorms.values()).slice(0, 2);
      const ipa = `/${phonemesToIpa(phoneticKey.split(" "))}/`;
      detectedHomophones.push({
        id: `homophone-${items[0].normalized}-${items[1].normalized}`,
        category: "homophone",
        barIndex: items[0].barIndex,
        barNumber: items[0].barIndex + 1,
        phrase: `${items[0].text} / ${items[1].text}`,
        meaning1: `"${items[0].text}" (BAR ${String(items[0].barIndex + 1).padStart(2, "0")}) — phonetic form ${ipa}.`,
        meaning2: `"${items[1].text}" (BAR ${String(items[1].barIndex + 1).padStart(2, "0")}) — identical pronunciation ${ipa}, different spelling.`,
        technicalExplanation: `Phonetic engine ne detect kiya ki "${items[0].text}" aur "${items[1].text}" ki spelling alag hai lekin pronunciation bilkul same (${ipa}) hai — rap writing mein homophone wordplay aksar isi sound overlap pe build hota hai.`,
        context: `BAR ${String(items[0].barIndex + 1).padStart(2, "0")}: "${items[0].barText}"${
          items[1].barIndex !== items[0].barIndex
            ? ` · BAR ${String(items[1].barIndex + 1).padStart(2, "0")}: "${items[1].barText}"`
            : ""
        }`,
        confidence: "medium",
        confidenceNote: "Phonetic identity verified locally; semantic double-meaning intent requires LLM verification.",
        source: "phonetic_engine",
      });
    }
  }

  return {
    rhymeGroups,
    barConnections,
    endRhymeSchemeLabels,
    endRhymeSchemeString,
    rhymeDensity,
    internalRhymeCount,
    multisyllabicRhymeCount,
    compoundRhymeCount,
    perfectRhymeGroupCount,
    slantRhymeGroupCount,
    detectedHomophones,
  };
}
