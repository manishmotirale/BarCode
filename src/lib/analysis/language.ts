import type { LanguageDetectionResult, LanguageOption } from "@/types/analysis";

const DEVANAGARI_REGEX = /[\u0900-\u097F]/g;
const LATIN_REGEX = /[A-Za-z]/g;

export const ROMAN_HINDI_LEXICON = new Set([
  "hai", "hain", "tha", "thi", "the", "mein", "me", "mai", "main", "nahi", "nahin", "na",
  "kya", "kyu", "kyun", "kyon", "kaun", "kaisa", "kaisi", "kaise", "tera", "teri", "tere",
  "mera", "meri", "mere", "hum", "tum", "tumhara", "hamara", "aur", "par", "pe", "se", "ko",
  "ka", "ki", "ke", "bhi", "ab", "jab", "tab", "sab", "yahan", "wahan", "kahan", "jahan",
  "kar", "karo", "karta", "karti", "karte", "kiya", "kiye", "karna", "hota", "hoti", "hote",
  "hua", "hui", "huye", "raha", "rahi", "rahe", "wala", "wali", "wale", "jaise", "jaisa",
  "jaisi", "waise", "lekin", "magar", "sirf", "bas", "phir", "fir", "tu", "tujhe", "mujhe",
  "woh", "wo", "ye", "yeh", "unhe", "inhe", "khud", "bahut", "bohot", "zyada", "jyada",
  "kam", "har", "ek", "teen", "chaar", "paanch", "sahi", "galat", "sach", "jhooth", "jhoot",
  "raat", "baat", "saath", "haath", "saat", "dil", "kal", "aaj", "yaar", "bhai", "kalam",
  "shabd", "waqt", "khwaab", "khwab", "sheher", "shahar", "duniya", "zindagi", "jindagi",
  "aag", "shor", "raaste", "raste", "manzil", "sapne", "apne", "bol", "khol", "tol", "maar",
  "haar", "jeet", "yaad", "fariyaad", "awaaz", "aawaz", "andaaz", "andaz", "baaz", "raaz",
  "kaam", "naam", "shaam", "jaam", "dekh", "dekho", "lekh", "bina", "saara", "saari", "saare",
  "taara", "taare", "kinara", "ishara", "kalakaar", "lagataar", "baar", "pyaar", "pyar",
  "dhaar", "vaar", "paar", "dost", "dushman", "darr", "dar", "bhar", "ghar", "sagar", "lehar",
  "zeher", "qeher", "kaher", "meher", "shehar", "bhaari", "yaari", "baari", "haari", "saari",
  "laari", "taari", "gaadi", "aadi", "vaadi", "shaadi", "aazaadi", "azadi", "barbaadi",
  "baatein", "raatein", "saansein", "aankhein", "pankhein", "bahaane", "zamaane", "fasaane",
  "diwaane", "puraane", "anjaane", "nishaane", "thikaane", "khazaane", "parwaane", "deewaane",
  "chalta", "chalti", "chalte", "jalta", "jalti", "jalte", "milta", "milti", "milte",
  "likhta", "likhti", "likhte", "dikhta", "dikhti", "dikhte", "sunta", "sunte", "bolta",
  "bolte", "khelta", "khelte", "udta", "udte", "gerta", "girta", "girte", "rukta", "rukte",
  "dhadkan", "bachpan", "arpan", "darpan", "sajan", "watan", "kafan", "chaman", "gagan",
  "magan", "lagan", "pawan", "bhawan", "shikaar", "vikaar", "pukaar", "hazaar", "bazaar",
  "intezaar", "iqraar", "inkaar", "sardaar", "kirdaar", "raftaar", "guftaar", "auzaar",
  "talwaar", "deewaar", "parivaar", "karobaar", "asli", "nakli", "gali", "galli", "chali",
  "kali", "jali", "bali", "mili", "khili", "banda", "dhanda", "fanda", "ganda", "thanda",
  "chanda", "jhanda", "kandha", "andhera", "savera", "basera", "ghera", "phera", "chehra",
  "gehra", "pehra", "sunehra", "rukh", "sukh", "dukh", "bhookh", "aankh", "pankh", "shankh",
  "rang", "jang", "sang", "dang", "bhang", "tang", "dhang", "ang", "laakh", "raakh", "saakh",
  "paas", "khaas", "aas", "saans", "ehsaas", "itihaas", "prakaash", "aakaash", "talaash",
  "laash", "kaash", "nashaa", "nasha", "dasha", "disha", "kissa", "hissa", "gussa", "bhusa",
  "nazar", "khabar", "sabar", "safar", "qabar", "asar", "kasar", "zafar", "dagar", "nagar",
  "agar", "chamak", "namak", "dhamak", "jhalak", "falak", "palak", "alag", "sadak", "bhadak",
  "kadak", "tadap", "jhadap", "shuru", "khatam", "qadam", "kadam", "sitam", "kasam", "sanam",
  "janam", "bharam", "karam", "dharam", "garam", "naram", "sharam", "marham", "alam", "aalam",
  "zindaa", "zinda", "parinda", "sharminda", "darrinda", "chahie", "chahiye", "milega",
  "chalega", "jalega", "banega", "karega", "marega", "ladega", "badhega", "chadhega",
  "padhega", "likhega", "dikhega", "bikega", "tikega", "rukega", "jhukega", "chhukega",
  "apna", "sapna", "tapna", "japna", "chhapna", "khona", "rona", "sona", "hona", "dona",
  "baitha", "utha", "chala", "gaya", "aaya", "laya", "paaya", "khoya", "boya", "soya",
  "roya", "dhoya", "toota", "chhoota", "loota", "rootha", "jhootha", "sacha", "kacha",
  "bacha", "racha", "nacha", "paani", "kahaani", "jawaani", "nishaani", "deewaani",
  "meherbaani", "kurbaani", "shaitaani", "toofaani", "ruhaani", "zubaani", "hindustani",
]);

export const ENGLISH_LEXICON = new Set([
  "the", "and", "you", "that", "with", "this", "from", "they", "have", "been", "what",
  "when", "where", "your", "just", "like", "know", "flow", "bars", "real", "time", "mind",
  "never", "every", "about", "through", "still", "back", "down", "into", "over", "under",
  "only", "make", "take", "give", "come", "some", "them", "then", "than", "there", "their",
  "could", "would", "should", "night", "light", "fight", "right", "write", "sound", "crown",
  "street", "beat", "heat", "game", "name", "flame", "pain", "rain", "pen", "mic", "verse",
  "word", "words", "world", "cold", "gold", "soul", "hold", "told", "rhyme", "rhymes",
  "line", "lines", "track", "rap", "spit", "spitting", "flip", "flipping", "switch", "pitch",
  "dream", "dreams", "team", "scheme", "clean", "mean", "seen", "scene", "king", "ring",
  "thing", "things", "bring", "sing", "wing", "wings", "city", "gritty", "heavy", "ready",
  "steady", "weight", "wait", "fate", "late", "hate", "great", "straight", "state", "elevate",
  "pressure", "measure", "treasure", "vision", "mission", "precision", "decision", "rhythm",
  "system", "silence", "violence", "patience", "legacy", "destiny", "energy", "enemy",
  "memory", "victory", "history", "power", "hour", "tower", "paper", "mirror", "shadow",
  "window", "tomorrow", "follow", "hollow", "zero", "hero", "culture", "future", "picture",
  "structure", "nature", "blood", "flood", "heart", "start", "part", "art", "smart", "dark",
  "spark", "mark", "stars", "scars", "cars", "war", "more", "floor", "door", "core", "heard",
  "bird", "head", "dead", "said", "bread", "peace", "piece", "feel", "steel", "deal", "high",
  "sky", "fly", "fire", "higher", "ground", "around", "found", "town", "break", "fake",
  "wake", "snake", "vein", "brain", "chain", "fame", "frame", "same", "shame", "again",
  "friend", "end", "send", "curse", "worse", "first", "thirst", "burst", "love", "above",
  "move", "prove", "groove", "truth", "youth", "booth", "lose", "choose", "views", "money",
  "funny", "people", "evil", "devil", "level", "rebel", "metal", "better", "letter", "matter",
  "shatter", "speaker", "deeper", "keeper", "sleeper", "reaper", "hater", "later", "greater",
  "creator", "radar", "water", "order", "border", "murder", "brother", "mother", "other",
  "another", "cover", "ever", "clever", "forever", "together", "weather", "without", "within",
  "always", "already", "nothing", "something", "everything", "nobody", "somebody", "everybody",
  "keep", "deep", "sleep", "creep", "speak", "weak", "peak", "seek", "freak", "check", "neck",
  "wreck", "deck", "respect", "connect", "reflect", "direct", "protect", "effect", "perfect",
  "step", "rep", "kept", "slept", "left", "depth", "breath", "death", "fast", "last", "past",
  "cast", "blast", "glass", "class", "grass", "pass", "mass", "cash", "flash", "crash", "clash",
  "trash", "ash", "dash", "life", "knife", "strife", "wife", "ice", "price", "twice", "dice",
  "slice", "nice", "vice", "rise", "eyes", "lies", "ties", "skies", "wise", "size", "prize",
  "side", "ride", "hide", "wide", "pride", "slide", "glide", "inside", "outside", "decide",
  "divide", "provide", "survive", "alive", "drive", "thrive", "arrive", "five", "live", "dive",
  "stop", "drop", "top", "pop", "shop", "cop", "chop", "clock", "block", "rock", "shock",
  "lock", "knock", "stock", "talk", "walk", "chalk", "stalk", "long", "strong", "wrong", "song",
  "gone", "dawn", "drawn", "pawn", "born", "torn", "worn", "storm", "form", "norm", "warm",
  "arm", "harm", "charm", "alarm", "calm", "palm", "psalm",
]);

export function detectLanguage(
  lyrics: string,
  selectedLanguage: LanguageOption
): LanguageDetectionResult {
  const devanagariMatches = lyrics.match(DEVANAGARI_REGEX) ?? [];
  const latinMatches = lyrics.match(LATIN_REGEX) ?? [];
  const totalAlpha = devanagariMatches.length + latinMatches.length;

  const devanagariRatio = totalAlpha > 0 ? devanagariMatches.length / totalAlpha : 0;
  const latinRatio = totalAlpha > 0 ? latinMatches.length / totalAlpha : 0;

  const latinWords = (lyrics.toLowerCase().match(/[a-z']+/g) ?? []).map((w) =>
    w.replace(/^'+|'+$/g, "")
  );

  let hindiHits = 0;
  let englishHits = 0;

  for (const word of latinWords) {
    if (!word) continue;
    const isHindi = ROMAN_HINDI_LEXICON.has(word);
    const isEnglish = ENGLISH_LEXICON.has(word);
    if (isHindi && !isEnglish) {
      hindiHits += 1;
    } else if (isEnglish && !isHindi) {
      englishHits += 1;
    } else if (isHindi && isEnglish) {
      // Neutral ambiguous tokens like "me", "the", "par", "bar"
      hindiHits += 0.35;
      englishHits += 0.65;
    }
  }

  const recognizedLatin = hindiHits + englishHits;
  const hindiTokenRatio =
    devanagariRatio >= 0.75
      ? 1
      : recognizedLatin > 0
      ? Number((hindiHits / recognizedLatin).toFixed(2))
      : devanagariRatio > 0
      ? Number(devanagariRatio.toFixed(2))
      : 0;

  const englishTokenRatio =
    devanagariRatio >= 0.75
      ? 0
      : recognizedLatin > 0
      ? Number((englishHits / recognizedLatin).toFixed(2))
      : Number((1 - devanagariRatio).toFixed(2));

  let detectedLanguage: string;
  let summary: string;

  if (devanagariRatio >= 0.75) {
    detectedLanguage = "Hindi (Devanagari)";
    summary = `Primary Devanagari script detected (${Math.round(devanagariRatio * 100)}% Devanagari characters).`;
  } else if (devanagariRatio >= 0.12 && latinRatio >= 0.12) {
    detectedLanguage = "Mixed (Devanagari + English/Roman)";
    summary = `Dual-script verse detected (${Math.round(devanagariRatio * 100)}% Devanagari, ${Math.round(latinRatio * 100)}% Latin).`;
  } else if (hindiTokenRatio >= 0.68 && englishTokenRatio < 0.25) {
    detectedLanguage = "Hindi (Roman)";
    summary = `Romanized Hindi vocabulary dominant (${Math.round(hindiTokenRatio * 100)}% recognized Hindi tokens).`;
  } else if (hindiTokenRatio >= 0.2 && englishTokenRatio >= 0.2) {
    detectedLanguage = "Hinglish";
    summary = `Code-switched Hinglish detected (${Math.round(hindiTokenRatio * 100)}% Roman Hindi · ${Math.round(englishTokenRatio * 100)}% English lexicon match).`;
  } else if (englishTokenRatio >= 0.65 || (latinRatio > 0.8 && hindiHits === 0)) {
    detectedLanguage = "English";
    summary = `English Latin-script verse detected (${Math.round(englishTokenRatio * 100)}% English lexicon alignment).`;
  } else {
    detectedLanguage = selectedLanguage === "Auto-detect" ? "Hinglish" : selectedLanguage;
    summary = `Mixed or stylized vocabulary detected; phonetic engine applied bilingual normalization.`;
  }

  return {
    selectedLanguage,
    detectedLanguage,
    scripts: {
      devanagariRatio: Number(devanagariRatio.toFixed(2)),
      latinRatio: Number(latinRatio.toFixed(2)),
    },
    hindiTokenRatio,
    englishTokenRatio,
    summary,
  };
}

export function isLikelyHindiToken(word: string): boolean {
  if (/[\u0900-\u097F]/.test(word)) return true;
  const clean = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!clean) return false;
  if (ROMAN_HINDI_LEXICON.has(clean)) return true;
  if (ENGLISH_LEXICON.has(clean)) return false;
  // Common Romanized Hindi orthographic cues
  if (/(aa|kh|gh|bh|dh|jh|aaz|aar|aat|aaj|aag|ein$|oon$|iya$|waal|kird|raft)/.test(clean)) {
    return true;
  }
  return false;
}
