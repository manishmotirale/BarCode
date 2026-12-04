export type LanguageOption =
  | "Auto-detect"
  | "Hinglish"
  | "Hindi (Devanagari)"
  | "Hindi (Roman)"
  | "English"
  | "Mixed";

export type AnalysisDepth = "quick" | "standard" | "deep";

export type AnalysisStageId =
  | "processing_lyrics"
  | "identifying_language"
  | "detecting_rhymes"
  | "analyzing_wordplay"
  | "interpreting_meaning"
  | "preparing_report";

export type StageStatus = "pending" | "running" | "completed" | "skipped" | "error";

export interface AnalysisStageEvent {
  type: "stage";
  stage: AnalysisStageId;
  status: StageStatus;
  detail?: string;
  timestamp: string;
}

export interface AnalysisResultEvent {
  type: "result";
  report: AnalysisReport;
}

export interface AnalysisErrorEvent {
  type: "error";
  error: string;
  stage?: AnalysisStageId;
}

export type AnalysisStreamEvent =
  | AnalysisStageEvent
  | AnalysisResultEvent
  | AnalysisErrorEvent;

export type RhymeCategory =
  | "perfect"
  | "slant"
  | "internal"
  | "end"
  | "multisyllabic"
  | "compound";

export type WordplayCategory =
  | "double_entendre"
  | "triple_entendre"
  | "punchline"
  | "metaphor"
  | "simile"
  | "homophone"
  | "reference"
  | "subliminal"
  | "hindi_english_wordplay";

export type ConfidenceLevel = "high" | "medium" | "low" | "phonetic_verified" | "unavailable";

export interface PhoneticToken {
  text: string;
  normalized: string;
  startIndex: number;
  endIndex: number;
  syllables: string[];
  syllableCount: number;
  phonetic: string;
  rime: string;
  vowelNuclei: string[];
  isEndWord: boolean;
  script: "latin" | "devanagari" | "mixed";
}

export interface RhymeSpan {
  barIndex: number;
  startIndex: number;
  endIndex: number;
  phrase: string;
  matchingSyllables: string[];
  phoneticSegment: string;
  positionType: "end" | "internal";
}

export interface RhymeGroup {
  id: string;
  label: string;
  colorKey: string;
  phoneticPattern: string;
  vowelPattern: string;
  categories: RhymeCategory[];
  quality: "perfect" | "slant";
  similarityScore: number;
  syllableSpan: number;
  isMultisyllabic: boolean;
  isCompound: boolean;
  hasInternal: boolean;
  hasEnd: boolean;
  explanationHinglish: string;
  spans: RhymeSpan[];
}

export interface BarRhymeConnection {
  groupId: string;
  groupLabel: string;
  colorKey: string;
  phrase: string;
  phoneticPattern: string;
  categories: RhymeCategory[];
  linkedBars: number[];
  positionType: "end" | "internal";
}

export interface CulturalReference {
  term: string;
  explanation: string;
  category: "cultural" | "historical" | "hiphop" | "pop_culture" | "linguistic" | "literary";
  confidence: "high" | "medium" | "low";
}

export interface BarAnalysis {
  barNumber: number;
  index: number;
  text: string;
  sectionLabel?: string;
  wordCount: number;
  syllableCount: number;
  phoneticLine: string;
  endRime: string | null;
  endRhymeSchemeLabel: string | null;
  tokens: PhoneticToken[];
  meaning: string | null;
  deeperMeaning: string | null;
  technicalAnalysis: string;
  detectedTechniques: string[];
  rhymeConnections: BarRhymeConnection[];
  references: CulturalReference[];
  confidence: ConfidenceLevel;
  confidenceNote: string;
}

export interface WordplayInstance {
  id: string;
  category: WordplayCategory;
  barIndex: number;
  barNumber: number;
  phrase: string;
  meaning1: string;
  meaning2: string;
  meaning3?: string;
  technicalExplanation: string;
  context: string;
  confidence: "high" | "medium" | "low";
  confidenceNote?: string;
  source: "llm" | "phonetic_engine";
}

export interface TechnicalMetrics {
  totalBars: number;
  totalWords: number;
  totalSyllables: number;
  rhymeDensity: number;
  internalRhymeCount: number;
  multisyllabicRhymeCount: number;
  compoundRhymeCount: number;
  perfectRhymeGroupCount: number;
  slantRhymeGroupCount: number;
  avgSyllablesPerBar: number;
  rhymeGroupCount: number;
  wordplayCount: number | null;
  endRhymeScheme: string;
}

export interface AnalysisOverview {
  mainTheme: string | null;
  narrative: string | null;
  writingStyle: string;
  technicalHighlights: string[];
  prominentTechniques: string[];
}

export interface LanguageDetectionResult {
  selectedLanguage: LanguageOption;
  detectedLanguage: string;
  scripts: {
    devanagariRatio: number;
    latinRatio: number;
  };
  hindiTokenRatio: number;
  englishTokenRatio: number;
  summary: string;
}

export interface EngineStatus {
  phoneticEngine: "verified";
  semanticEngine: "connected" | "unconfigured" | "error";
  semanticProvider?: string;
  semanticModel?: string;
  semanticMessage: string;
  audioWorker: "unavailable" | "connected";
  persistenceMode: "database" | "local_browser";
}

export interface TrackMediaMeta {
  artworkUrl?: string | null;
  previewUrl?: string | null;
  album?: string | null;
  releaseYear?: number | null;
}

export interface AnalysisReport {
  id: string;
  title: string;
  artist: string;
  inputType: "lyrics" | "file" | "track_metadata";
  depth: AnalysisDepth;
  createdAt: string;
  status: "completed" | "partial_phonetic";
  language: LanguageDetectionResult;
  engineStatus: EngineStatus;
  overview: AnalysisOverview;
  metrics: TechnicalMetrics;
  bars: BarAnalysis[];
  rhymeGroups: RhymeGroup[];
  wordplay: WordplayInstance[];
  rawLyrics: string;
  trackMedia?: TrackMediaMeta | null;
  isFavorite?: boolean;
  isShowcaseSample?: boolean;
}

export interface TrackMetadataResult {
  id: string;
  title: string;
  artist: string;
  album: string | null;
  releaseYear: number | null;
  durationMs: number | null;
  genre: string | null;
  artworkUrl: string | null;
  previewUrl: string | null;
  source: "itunes" | "musicbrainz";
}

export interface StudioCapabilities {
  phoneticEngine: {
    available: boolean;
    supportedScripts: string[];
  };
  semanticEngine: {
    available: boolean;
    provider: string | null;
    model: string | null;
    reason?: string;
  };
  trackMetadata: {
    available: boolean;
    lyricsProviderConnected: boolean;
  };
  audioWorker: {
    available: boolean;
    features: string[];
    reason: string;
  };
  database: {
    configured: boolean;
  };
}
