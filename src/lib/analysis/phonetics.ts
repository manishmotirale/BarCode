import type { PhoneticToken } from "@/types/analysis";
import { isLikelyHindiToken } from "./language";

export const VOWEL_PHONEMES = new Set([
  "AA", "AE", "AH", "AO", "AW", "AY", "EH", "ER", "EY", "IH", "IY", "OW", "OY", "UH", "UW",
]);

const IPA_MAP: Record<string, string> = {
  AA: "aː",
  AE: "æ",
  AH: "ə",
  AO: "ɔ",
  AW: "aʊ",
  AY: "aɪ",
  EH: "ɛ",
  ER: "ɜr",
  EY: "eɪ",
  IH: "ɪ",
  IY: "iː",
  OW: "oʊ",
  OY: "ɔɪ",
  UH: "ʊ",
  UW: "uː",
  P: "p",
  B: "b",
  T: "t",
  D: "d",
  K: "k",
  G: "g",
  CH: "tʃ",
  JH: "dʒ",
  F: "f",
  V: "v",
  TH: "θ",
  DH: "ð",
  S: "s",
  Z: "z",
  SH: "ʃ",
  ZH: "ʒ",
  HH: "h",
  M: "m",
  N: "n",
  NG: "ŋ",
  L: "l",
  R: "r",
  W: "w",
  Y: "j",
};

/**
 * Curated English phonetic lexicon for irregular spellings and high-frequency rap vocabulary.
 * Uses ARPAbet-like canonical phonemes so spelling never misleads rhyme matching.
 */
const ENGLISH_PHONETIC_LEXICON: Record<string, string[]> = {
  through: ["TH", "R", "UW"],
  true: ["T", "R", "UW"],
  blue: ["B", "L", "UW"],
  clue: ["K", "L", "UW"],
  crew: ["K", "R", "UW"],
  grew: ["G", "R", "UW"],
  flew: ["F", "L", "UW"],
  drew: ["D", "R", "UW"],
  threw: ["TH", "R", "UW"],
  blew: ["B", "L", "UW"],
  you: ["Y", "UW"],
  who: ["HH", "UW"],
  two: ["T", "UW"],
  too: ["T", "UW"],
  to: ["T", "UW"],
  do: ["D", "UW"],
  new: ["N", "UW"],
  knew: ["N", "UW"],
  view: ["V", "Y", "UW"],
  views: ["V", "Y", "UW", "Z"],
  news: ["N", "UW", "Z"],
  lose: ["L", "UW", "Z"],
  choose: ["CH", "UW", "Z"],
  bruise: ["B", "R", "UW", "Z"],
  cruise: ["K", "R", "UW", "Z"],
  shoes: ["SH", "UW", "Z"],
  truth: ["T", "R", "UW", "TH"],
  youth: ["Y", "UW", "TH"],
  booth: ["B", "UW", "TH"],
  proof: ["P", "R", "UW", "F"],
  roof: ["R", "UW", "F"],
  move: ["M", "UW", "V"],
  prove: ["P", "R", "UW", "V"],
  groove: ["G", "R", "UW", "V"],
  though: ["DH", "OW"],
  although: ["AO", "L", "DH", "OW"],
  know: ["N", "OW"],
  no: ["N", "OW"],
  flow: ["F", "L", "OW"],
  glow: ["G", "L", "OW"],
  slow: ["S", "L", "OW"],
  show: ["SH", "OW"],
  blow: ["B", "L", "OW"],
  grow: ["G", "R", "OW"],
  throw: ["TH", "R", "OW"],
  snow: ["S", "N", "OW"],
  low: ["L", "OW"],
  go: ["G", "OW"],
  so: ["S", "OW"],
  toe: ["T", "OW"],
  foe: ["F", "OW"],
  echo: ["EH", "K", "OW"],
  shadow: ["SH", "AE", "D", "OW"],
  window: ["W", "IH", "N", "D", "OW"],
  tomorrow: ["T", "AH", "M", "AO", "R", "OW"],
  sorrow: ["S", "AO", "R", "OW"],
  borrow: ["B", "AO", "R", "OW"],
  follow: ["F", "AA", "L", "OW"],
  hollow: ["HH", "AA", "L", "OW"],
  hero: ["HH", "IH", "R", "OW"],
  zero: ["Z", "IH", "R", "OW"],
  rough: ["R", "AH", "F"],
  tough: ["T", "AH", "F"],
  enough: ["IH", "N", "AH", "F"],
  bluff: ["B", "L", "AH", "F"],
  stuff: ["S", "T", "AH", "F"],
  cough: ["K", "AO", "F"],
  off: ["AO", "F"],
  night: ["N", "AY", "T"],
  knight: ["N", "AY", "T"],
  light: ["L", "AY", "T"],
  write: ["R", "AY", "T"],
  right: ["R", "AY", "T"],
  might: ["M", "AY", "T"],
  sight: ["S", "AY", "T"],
  site: ["S", "AY", "T"],
  fight: ["F", "AY", "T"],
  flight: ["F", "L", "AY", "T"],
  tight: ["T", "AY", "T"],
  bright: ["B", "R", "AY", "T"],
  fright: ["F", "R", "AY", "T"],
  height: ["HH", "AY", "T"],
  bite: ["B", "AY", "T"],
  kite: ["K", "AY", "T"],
  white: ["W", "AY", "T"],
  spite: ["S", "P", "AY", "T"],
  ignite: ["IH", "G", "N", "AY", "T"],
  tonight: ["T", "AH", "N", "AY", "T"],
  mic: ["M", "AY", "K"],
  mike: ["M", "AY", "K"],
  like: ["L", "AY", "K"],
  strike: ["S", "T", "R", "AY", "K"],
  spike: ["S", "P", "AY", "K"],
  rhyme: ["R", "AY", "M"],
  rhymes: ["R", "AY", "M", "Z"],
  time: ["T", "AY", "M"],
  times: ["T", "AY", "M", "Z"],
  climb: ["K", "L", "AY", "M"],
  prime: ["P", "R", "AY", "M"],
  crime: ["K", "R", "AY", "M"],
  dime: ["D", "AY", "M"],
  line: ["L", "AY", "N"],
  lines: ["L", "AY", "N", "Z"],
  mine: ["M", "AY", "N"],
  fine: ["F", "AY", "N"],
  shine: ["SH", "AY", "N"],
  sign: ["S", "AY", "N"],
  design: ["D", "IH", "Z", "AY", "N"],
  divine: ["D", "IH", "V", "AY", "N"],
  define: ["D", "IH", "F", "AY", "N"],
  spine: ["S", "P", "AY", "N"],
  mind: ["M", "AY", "N", "D"],
  find: ["F", "AY", "N", "D"],
  blind: ["B", "L", "AY", "N", "D"],
  grind: ["G", "R", "AY", "N", "D"],
  kind: ["K", "AY", "N", "D"],
  behind: ["B", "IH", "HH", "AY", "N", "D"],
  rewind: ["R", "IY", "W", "AY", "N", "D"],
  eye: ["AY"],
  eyes: ["AY", "Z"],
  high: ["HH", "AY"],
  sky: ["S", "K", "AY"],
  skies: ["S", "K", "AY", "Z"],
  fly: ["F", "L", "AY"],
  die: ["D", "AY"],
  lie: ["L", "AY"],
  lies: ["L", "AY", "Z"],
  rise: ["R", "AY", "Z"],
  wise: ["W", "AY", "Z"],
  size: ["S", "AY", "Z"],
  prize: ["P", "R", "AY", "Z"],
  buy: ["B", "AY"],
  by: ["B", "AY"],
  cry: ["K", "R", "AY"],
  try: ["T", "R", "AY"],
  why: ["W", "AY"],
  fire: ["F", "AY", "ER"],
  higher: ["HH", "AY", "ER"],
  wire: ["W", "AY", "ER"],
  liar: ["L", "AY", "ER"],
  desire: ["D", "IH", "Z", "AY", "ER"],
  empire: ["EH", "M", "P", "AY", "ER"],
  inspire: ["IH", "N", "S", "P", "AY", "ER"],
  entire: ["IH", "N", "T", "AY", "ER"],
  silence: ["S", "AY", "L", "AH", "N", "S"],
  violence: ["V", "AY", "AH", "L", "AH", "N", "S"],
  science: ["S", "AY", "AH", "N", "S"],
  giants: ["JH", "AY", "AH", "N", "T", "S"],
  cipher: ["S", "AY", "F", "ER"],
  sniper: ["S", "N", "AY", "P", "ER"],
  viper: ["V", "AY", "P", "ER"],
  hyper: ["HH", "AY", "P", "ER"],
  blood: ["B", "L", "AH", "D"],
  flood: ["F", "L", "AH", "D"],
  mud: ["M", "AH", "D"],
  love: ["L", "AH", "V"],
  above: ["AH", "B", "AH", "V"],
  dove: ["D", "AH", "V"],
  glove: ["G", "L", "AH", "V"],
  one: ["W", "AH", "N"],
  won: ["W", "AH", "N"],
  done: ["D", "AH", "N"],
  none: ["N", "AH", "N"],
  son: ["S", "AH", "N"],
  sun: ["S", "AH", "N"],
  gun: ["G", "AH", "N"],
  run: ["R", "AH", "N"],
  come: ["K", "AH", "M"],
  some: ["S", "AH", "M"],
  numb: ["N", "AH", "M"],
  drum: ["D", "R", "AH", "M"],
  money: ["M", "AH", "N", "IY"],
  funny: ["F", "AH", "N", "IY"],
  honey: ["HH", "AH", "N", "IY"],
  sunny: ["S", "AH", "N", "IY"],
  heart: ["HH", "AA", "R", "T"],
  part: ["P", "AA", "R", "T"],
  start: ["S", "T", "AA", "R", "T"],
  art: ["AA", "R", "T"],
  smart: ["S", "M", "AA", "R", "T"],
  chart: ["CH", "AA", "R", "T"],
  apart: ["AH", "P", "AA", "R", "T"],
  dark: ["D", "AA", "R", "K"],
  spark: ["S", "P", "AA", "R", "K"],
  mark: ["M", "AA", "R", "K"],
  shark: ["SH", "AA", "R", "K"],
  bar: ["B", "AA", "R"],
  bars: ["B", "AA", "R", "Z"],
  star: ["S", "T", "AA", "R"],
  stars: ["S", "T", "AA", "R", "Z"],
  scar: ["S", "K", "AA", "R"],
  scars: ["S", "K", "AA", "R", "Z"],
  car: ["K", "AA", "R"],
  cars: ["K", "AA", "R", "Z"],
  far: ["F", "AA", "R"],
  radar: ["R", "EY", "D", "AA", "R"],
  avatar: ["AE", "V", "AH", "T", "AA", "R"],
  war: ["W", "AO", "R"],
  more: ["M", "AO", "R"],
  floor: ["F", "L", "AO", "R"],
  door: ["D", "AO", "R"],
  core: ["K", "AO", "R"],
  score: ["S", "K", "AO", "R"],
  roar: ["R", "AO", "R"],
  pour: ["P", "AO", "R"],
  four: ["F", "AO", "R"],
  before: ["B", "IH", "F", "AO", "R"],
  word: ["W", "ER", "D"],
  words: ["W", "ER", "D", "Z"],
  heard: ["HH", "ER", "D"],
  bird: ["B", "ER", "D"],
  third: ["TH", "ER", "D"],
  world: ["W", "ER", "L", "D"],
  verse: ["V", "ER", "S"],
  curse: ["K", "ER", "S"],
  worse: ["W", "ER", "S"],
  first: ["F", "ER", "S", "T"],
  thirst: ["TH", "ER", "S", "T"],
  burst: ["B", "ER", "S", "T"],
  earth: ["ER", "TH"],
  worth: ["W", "ER", "TH"],
  birth: ["B", "ER", "TH"],
  soul: ["S", "OW", "L"],
  sole: ["S", "OW", "L"],
  goal: ["G", "OW", "L"],
  role: ["R", "OW", "L"],
  roll: ["R", "OW", "L"],
  control: ["K", "AH", "N", "T", "R", "OW", "L"],
  cold: ["K", "OW", "L", "D"],
  gold: ["G", "OW", "L", "D"],
  hold: ["HH", "OW", "L", "D"],
  told: ["T", "OW", "L", "D"],
  bold: ["B", "OW", "L", "D"],
  sold: ["S", "OW", "L", "D"],
  fold: ["F", "OW", "L", "D"],
  mold: ["M", "OW", "L", "D"],
  head: ["HH", "EH", "D"],
  dead: ["D", "EH", "D"],
  said: ["S", "EH", "D"],
  bread: ["B", "R", "EH", "D"],
  thread: ["TH", "R", "EH", "D"],
  spread: ["S", "P", "R", "EH", "D"],
  dread: ["D", "R", "EH", "D"],
  red: ["R", "EH", "D"],
  led: ["L", "EH", "D"],
  fed: ["F", "EH", "D"],
  ahead: ["AH", "HH", "EH", "D"],
  breath: ["B", "R", "EH", "TH"],
  death: ["D", "EH", "TH"],
  depth: ["D", "EH", "P", "TH"],
  pen: ["P", "EH", "N"],
  then: ["DH", "EH", "N"],
  again: ["AH", "G", "EH", "N"],
  men: ["M", "EH", "N"],
  ten: ["T", "EH", "N"],
  zen: ["Z", "EH", "N"],
  friend: ["F", "R", "EH", "N", "D"],
  end: ["EH", "N", "D"],
  bend: ["B", "EH", "N", "D"],
  send: ["S", "EH", "N", "D"],
  trend: ["T", "R", "EH", "N", "D"],
  blend: ["B", "L", "EH", "N", "D"],
  heavy: ["HH", "EH", "V", "IY"],
  ready: ["R", "EH", "D", "IY"],
  steady: ["S", "T", "EH", "D", "IY"],
  already: ["AO", "L", "R", "EH", "D", "IY"],
  peace: ["P", "IY", "S"],
  piece: ["P", "IY", "S"],
  cease: ["S", "IY", "S"],
  release: ["R", "IH", "L", "IY", "S"],
  police: ["P", "AH", "L", "IY", "S"],
  beat: ["B", "IY", "T"],
  beats: ["B", "IY", "T", "S"],
  street: ["S", "T", "R", "IY", "T"],
  streets: ["S", "T", "R", "IY", "T", "S"],
  heat: ["HH", "IY", "T"],
  feet: ["F", "IY", "T"],
  seat: ["S", "IY", "T"],
  elite: ["IH", "L", "IY", "T"],
  concrete: ["K", "AA", "N", "K", "R", "IY", "T"],
  complete: ["K", "AH", "M", "P", "L", "IY", "T"],
  repeat: ["R", "IH", "P", "IY", "T"],
  defeat: ["D", "IH", "F", "IY", "T"],
  real: ["R", "IY", "L"],
  feel: ["F", "IY", "L"],
  steel: ["S", "T", "IY", "L"],
  steal: ["S", "T", "IY", "L"],
  deal: ["D", "IY", "L"],
  wheel: ["W", "IY", "L"],
  kneel: ["N", "IY", "L"],
  heal: ["HH", "IY", "L"],
  seal: ["S", "IY", "L"],
  speak: ["S", "P", "IY", "K"],
  weak: ["W", "IY", "K"],
  week: ["W", "IY", "K"],
  peak: ["P", "IY", "K"],
  seek: ["S", "IY", "K"],
  freak: ["F", "R", "IY", "K"],
  technique: ["T", "EH", "K", "N", "IY", "K"],
  unique: ["Y", "UW", "N", "IY", "K"],
  mystique: ["M", "IH", "S", "T", "IY", "K"],
  see: ["S", "IY"],
  sea: ["S", "IY"],
  key: ["K", "IY"],
  free: ["F", "R", "IY"],
  tree: ["T", "R", "IY"],
  me: ["M", "IY"],
  be: ["B", "IY"],
  we: ["W", "IY"],
  here: ["HH", "IH", "R"],
  hear: ["HH", "IH", "R"],
  fear: ["F", "IH", "R"],
  clear: ["K", "L", "IH", "R"],
  near: ["N", "IH", "R"],
  year: ["Y", "IH", "R"],
  tear: ["T", "IH", "R"],
  crown: ["K", "R", "AW", "N"],
  down: ["D", "AW", "N"],
  town: ["T", "AW", "N"],
  drown: ["D", "R", "AW", "N"],
  frown: ["F", "R", "AW", "N"],
  clown: ["K", "L", "AW", "N"],
  sound: ["S", "AW", "N", "D"],
  ground: ["G", "R", "AW", "N", "D"],
  around: ["AH", "R", "AW", "N", "D"],
  found: ["F", "AW", "N", "D"],
  bound: ["B", "AW", "N", "D"],
  pound: ["P", "AW", "N", "D"],
  round: ["R", "AW", "N", "D"],
  loud: ["L", "AW", "D"],
  crowd: ["K", "R", "AW", "D"],
  proud: ["P", "R", "AW", "D"],
  cloud: ["K", "L", "AW", "D"],
  power: ["P", "AW", "ER"],
  hour: ["AW", "ER"],
  tower: ["T", "AW", "ER"],
  flower: ["F", "L", "AW", "ER"],
  shower: ["SH", "AW", "ER"],
  break: ["B", "R", "EY", "K"],
  brake: ["B", "R", "EY", "K"],
  fake: ["F", "EY", "K"],
  make: ["M", "EY", "K"],
  take: ["T", "EY", "K"],
  wake: ["W", "EY", "K"],
  snake: ["S", "N", "EY", "K"],
  shake: ["SH", "EY", "K"],
  stake: ["S", "T", "EY", "K"],
  ache: ["EY", "K"],
  mistake: ["M", "IH", "S", "T", "EY", "K"],
  weight: ["W", "EY", "T"],
  wait: ["W", "EY", "T"],
  fate: ["F", "EY", "T"],
  late: ["L", "EY", "T"],
  hate: ["HH", "EY", "T"],
  great: ["G", "R", "EY", "T"],
  straight: ["S", "T", "R", "EY", "T"],
  eight: ["EY", "T"],
  state: ["S", "T", "EY", "T"],
  gate: ["G", "EY", "T"],
  rate: ["R", "EY", "T"],
  plate: ["P", "L", "EY", "T"],
  create: ["K", "R", "IY", "EY", "T"],
  elevate: ["EH", "L", "AH", "V", "EY", "T"],
  hesitate: ["HH", "EH", "Z", "AH", "T", "EY", "T"],
  meditate: ["M", "EH", "D", "AH", "T", "EY", "T"],
  celebrate: ["S", "EH", "L", "AH", "B", "R", "EY", "T"],
  levitate: ["L", "EH", "V", "AH", "T", "EY", "T"],
  separate: ["S", "EH", "P", "ER", "EY", "T"],
  pain: ["P", "EY", "N"],
  rain: ["R", "EY", "N"],
  reign: ["R", "EY", "N"],
  vein: ["V", "EY", "N"],
  vain: ["V", "EY", "N"],
  brain: ["B", "R", "EY", "N"],
  chain: ["CH", "EY", "N"],
  train: ["T", "R", "EY", "N"],
  lane: ["L", "EY", "N"],
  plane: ["P", "L", "EY", "N"],
  plain: ["P", "L", "EY", "N"],
  sane: ["S", "EY", "N"],
  insane: ["IH", "N", "S", "EY", "N"],
  remain: ["R", "IH", "M", "EY", "N"],
  domain: ["D", "OW", "M", "EY", "N"],
  game: ["G", "EY", "M"],
  name: ["N", "EY", "M"],
  flame: ["F", "L", "EY", "M"],
  fame: ["F", "EY", "M"],
  frame: ["F", "R", "EY", "M"],
  same: ["S", "EY", "M"],
  shame: ["SH", "EY", "M"],
  claim: ["K", "L", "EY", "M"],
  aim: ["EY", "M"],
  stage: ["S", "T", "EY", "JH"],
  page: ["P", "EY", "JH"],
  rage: ["R", "EY", "JH"],
  cage: ["K", "EY", "JH"],
  gauge: ["G", "EY", "JH"],
  way: ["W", "EY"],
  weigh: ["W", "EY"],
  day: ["D", "EY"],
  say: ["S", "EY"],
  play: ["P", "L", "EY"],
  stay: ["S", "T", "EY"],
  pray: ["P", "R", "EY"],
  prey: ["P", "R", "EY"],
  gray: ["G", "R", "EY"],
  grey: ["G", "R", "EY"],
  away: ["AH", "W", "EY"],
  today: ["T", "AH", "D", "EY"],
  display: ["D", "IH", "S", "P", "L", "EY"],
  replay: ["R", "IY", "P", "L", "EY"],
  patience: ["P", "EY", "SH", "AH", "N", "S"],
  nation: ["N", "EY", "SH", "AH", "N"],
  station: ["S", "T", "EY", "SH", "AH", "N"],
  creation: ["K", "R", "IY", "EY", "SH", "AH", "N"],
  rotation: ["R", "OW", "T", "EY", "SH", "AH", "N"],
  foundation: ["F", "AW", "N", "D", "EY", "SH", "AH", "N"],
  generation: ["JH", "EH", "N", "ER", "EY", "SH", "AH", "N"],
  reputation: ["R", "EH", "P", "Y", "AH", "T", "EY", "SH", "AH", "N"],
  king: ["K", "IH", "NG"],
  ring: ["R", "IH", "NG"],
  thing: ["TH", "IH", "NG"],
  bring: ["B", "R", "IH", "NG"],
  sing: ["S", "IH", "NG"],
  wing: ["W", "IH", "NG"],
  swing: ["S", "W", "IH", "NG"],
  sting: ["S", "T", "IH", "NG"],
  city: ["S", "IH", "T", "IY"],
  pity: ["P", "IH", "T", "IY"],
  gritty: ["G", "R", "IH", "T", "IY"],
  pretty: ["P", "R", "IH", "T", "IY"],
  lyrical: ["L", "IH", "R", "IH", "K", "AH", "L"],
  miracle: ["M", "IH", "R", "AH", "K", "AH", "L"],
  spiritual: ["S", "P", "IH", "R", "IH", "CH", "UW", "AH", "L"],
  critical: ["K", "R", "IH", "T", "IH", "K", "AH", "L"],
  cynical: ["S", "IH", "N", "IH", "K", "AH", "L"],
  typical: ["T", "IH", "P", "IH", "K", "AH", "L"],
  syllable: ["S", "IH", "L", "AH", "B", "AH", "L"],
  criminal: ["K", "R", "IH", "M", "AH", "N", "AH", "L"],
  subliminal: ["S", "AH", "B", "L", "IH", "M", "AH", "N", "AH", "L"],
  original: ["ER", "IH", "JH", "AH", "N", "AH", "L"],
  digital: ["D", "IH", "JH", "AH", "T", "AH", "L"],
  people: ["P", "IY", "P", "AH", "L"],
  evil: ["IY", "V", "AH", "L"],
  devil: ["D", "EH", "V", "AH", "L"],
  level: ["L", "EH", "V", "AH", "L"],
  rebel: ["R", "EH", "B", "AH", "L"],
  metal: ["M", "EH", "T", "AH", "L"],
  settle: ["S", "EH", "T", "AH", "L"],
  pressure: ["P", "R", "EH", "SH", "ER"],
  measure: ["M", "EH", "ZH", "ER"],
  treasure: ["T", "R", "EH", "ZH", "ER"],
  pleasure: ["P", "L", "EH", "ZH", "ER"],
  vision: ["V", "IH", "ZH", "AH", "N"],
  mission: ["M", "IH", "SH", "AH", "N"],
  precision: ["P", "R", "IH", "S", "IH", "ZH", "AH", "N"],
  decision: ["D", "IH", "S", "IH", "ZH", "AH", "N"],
  division: ["D", "IH", "V", "IH", "ZH", "AH", "N"],
  collision: ["K", "AH", "L", "IH", "ZH", "AH", "N"],
  rhythm: ["R", "IH", "DH", "AH", "M"],
  system: ["S", "IH", "S", "T", "AH", "M"],
  prism: ["P", "R", "IH", "Z", "AH", "M"],
  wisdom: ["W", "IH", "Z", "D", "AH", "M"],
  kingdom: ["K", "IH", "NG", "D", "AH", "M"],
  freedom: ["F", "R", "IY", "D", "AH", "M"],
  destiny: ["D", "EH", "S", "T", "AH", "N", "IY"],
  legacy: ["L", "EH", "G", "AH", "S", "IY"],
  melody: ["M", "EH", "L", "AH", "D", "IY"],
  memory: ["M", "EH", "M", "ER", "IY"],
  enemy: ["EH", "N", "AH", "M", "IY"],
  energy: ["EH", "N", "ER", "JH", "IY"],
  century: ["S", "EH", "N", "CH", "ER", "IY"],
  history: ["HH", "IH", "S", "T", "ER", "IY"],
  mystery: ["M", "IH", "S", "T", "ER", "IY"],
  victory: ["V", "IH", "K", "T", "ER", "IY"],
  paper: ["P", "EY", "P", "ER"],
  vapor: ["V", "EY", "P", "ER"],
  razor: ["R", "EY", "Z", "ER"],
  laser: ["L", "EY", "Z", "ER"],
  hater: ["HH", "EY", "T", "ER"],
  later: ["L", "EY", "T", "ER"],
  greater: ["G", "R", "EY", "T", "ER"],
  creator: ["K", "R", "IY", "EY", "T", "ER"],
  traitor: ["T", "R", "EY", "T", "ER"],
  mirror: ["M", "IH", "R", "ER"],
  clearer: ["K", "L", "IH", "R", "ER"],
  culture: ["K", "AH", "L", "CH", "ER"],
  vulture: ["V", "AH", "L", "CH", "ER"],
  sculpture: ["S", "K", "AH", "L", "P", "CH", "ER"],
  future: ["F", "Y", "UW", "CH", "ER"],
  picture: ["P", "IH", "K", "CH", "ER"],
  scripture: ["S", "K", "R", "IH", "P", "CH", "ER"],
  structure: ["S", "T", "R", "AH", "K", "CH", "ER"],
  nature: ["N", "EY", "CH", "ER"],
  over: ["OW", "V", "ER"],
  sober: ["S", "OW", "B", "ER"],
  soldier: ["S", "OW", "L", "JH", "ER"],
  shoulder: ["S", "OW", "L", "D", "ER"],
  older: ["OW", "L", "D", "ER"],
  colder: ["K", "OW", "L", "D", "ER"],
  boulder: ["B", "OW", "L", "D", "ER"],
  water: ["W", "AO", "T", "ER"],
  daughter: ["D", "AO", "T", "ER"],
  slaughter: ["S", "L", "AO", "T", "ER"],
  quarter: ["K", "W", "AO", "R", "T", "ER"],
  border: ["B", "AO", "R", "D", "ER"],
  order: ["AO", "R", "D", "ER"],
  murder: ["M", "ER", "D", "ER"],
  further: ["F", "ER", "DH", "ER"],
  brother: ["B", "R", "AH", "DH", "ER"],
  mother: ["M", "AH", "DH", "ER"],
  other: ["AH", "DH", "ER"],
  another: ["AH", "N", "AH", "DH", "ER"],
  cover: ["K", "AH", "V", "ER"],
  never: ["N", "EH", "V", "ER"],
  ever: ["EH", "V", "ER"],
  clever: ["K", "L", "EH", "V", "ER"],
  forever: ["F", "AO", "R", "EH", "V", "ER"],
  together: ["T", "AH", "G", "EH", "DH", "ER"],
  weather: ["W", "EH", "DH", "ER"],
  whether: ["W", "EH", "DH", "ER"],
  feather: ["F", "EH", "DH", "ER"],
  leather: ["L", "EH", "DH", "ER"],
  better: ["B", "EH", "T", "ER"],
  letter: ["L", "EH", "T", "ER"],
  matter: ["M", "AE", "T", "ER"],
  shatter: ["SH", "AE", "T", "ER"],
  scatter: ["S", "K", "AE", "T", "ER"],
  speaker: ["S", "P", "IY", "K", "ER"],
  deeper: ["D", "IY", "P", "ER"],
  keeper: ["K", "IY", "P", "ER"],
  sleeper: ["S", "L", "IY", "P", "ER"],
  reaper: ["R", "IY", "P", "ER"],
  bare: ["B", "EH", "R"],
  bear: ["B", "EH", "R"],
  care: ["K", "EH", "R"],
  dare: ["D", "EH", "R"],
  stare: ["S", "T", "EH", "R"],
  stair: ["S", "T", "EH", "R"],
  pair: ["P", "EH", "R"],
  pear: ["P", "EH", "R"],
  air: ["EH", "R"],
  hair: ["HH", "EH", "R"],
  fair: ["F", "EH", "R"],
  there: ["DH", "EH", "R"],
  their: ["DH", "EH", "R"],
  where: ["W", "EH", "R"],
  wear: ["W", "EH", "R"],
  swear: ["S", "W", "EH", "R"],
  rare: ["R", "EH", "R"],
  glare: ["G", "L", "EH", "R"],
  snare: ["S", "N", "EH", "R"],
  prayer: ["P", "R", "EH", "R"],
  player: ["P", "L", "EY", "ER"],
  layer: ["L", "EY", "ER"],
  slayer: ["S", "L", "EY", "ER"],
  mayor: ["M", "EY", "ER"],
  would: ["W", "UH", "D"],
  could: ["K", "UH", "D"],
  should: ["SH", "UH", "D"],
  good: ["G", "UH", "D"],
  hood: ["HH", "UH", "D"],
  wood: ["W", "UH", "D"],
  stood: ["S", "T", "UH", "D"],
  understood: ["AH", "N", "D", "ER", "S", "T", "UH", "D"],
  book: ["B", "UH", "K"],
  look: ["L", "UH", "K"],
  hook: ["HH", "UH", "K"],
  took: ["T", "UH", "K"],
  shook: ["SH", "UH", "K"],
  crook: ["K", "R", "UH", "K"],
  all: ["AO", "L"],
  fall: ["F", "AO", "L"],
  call: ["K", "AO", "L"],
  ball: ["B", "AO", "L"],
  wall: ["W", "AO", "L"],
  tall: ["T", "AO", "L"],
  small: ["S", "M", "AO", "L"],
  hall: ["HH", "AO", "L"],
  crawl: ["K", "R", "AO", "L"],
  brawl: ["B", "R", "AO", "L"],
  talk: ["T", "AO", "K"],
  walk: ["W", "AO", "K"],
  chalk: ["CH", "AO", "K"],
  stalk: ["S", "T", "AO", "K"],
  thought: ["TH", "AO", "T"],
  caught: ["K", "AO", "T"],
  taught: ["T", "AO", "T"],
  fought: ["F", "AO", "T"],
  brought: ["B", "R", "AO", "T"],
  bought: ["B", "AO", "T"],
  short: ["SH", "AO", "R", "T"],
  court: ["K", "AO", "R", "T"],
  sport: ["S", "P", "AO", "R", "T"],
  report: ["R", "IH", "P", "AO", "R", "T"],
  support: ["S", "AH", "P", "AO", "R", "T"],
};

const DEVANAGARI_INDEPENDENT_VOWELS: Record<string, string> = {
  "अ": "AH",
  "आ": "AA",
  "इ": "IH",
  "ई": "IY",
  "उ": "UH",
  "ऊ": "UW",
  "ऋ": "R",
  "ए": "EY",
  "ऐ": "AE",
  "ओ": "OW",
  "औ": "AO",
  "ऑ": "AO",
};

const DEVANAGARI_MATRAS: Record<string, string> = {
  "ा": "AA",
  "ि": "IH",
  "ी": "IY",
  "ु": "UH",
  "ू": "UW",
  "ृ": "R",
  "े": "EY",
  "ै": "AE",
  "ो": "OW",
  "ौ": "AO",
  "ॉ": "AO",
};

const DEVANAGARI_CONSONANTS: Record<string, string> = {
  "क": "K",
  "ख": "K",
  "ग": "G",
  "घ": "G",
  "ङ": "NG",
  "च": "CH",
  "छ": "CH",
  "ज": "JH",
  "झ": "JH",
  "ञ": "N",
  "ट": "T",
  "ठ": "T",
  "ड": "D",
  "ढ": "D",
  "ण": "N",
  "त": "T",
  "थ": "T",
  "द": "D",
  "ध": "D",
  "न": "N",
  "प": "P",
  "फ": "F",
  "ब": "B",
  "भ": "B",
  "म": "M",
  "य": "Y",
  "र": "R",
  "ल": "L",
  "ळ": "L",
  "व": "V",
  "श": "SH",
  "ष": "SH",
  "स": "S",
  "ह": "HH",
};

const DEVANAGARI_NUKTA_MAP: Record<string, string> = {
  "क": "K",
  "ख": "K",
  "ग": "G",
  "ज": "Z",
  "ड": "R",
  "ढ": "R",
  "फ": "F",
};

const HALANT = "्";
const NUKTA = "़";

/**
 * Transliterates Devanagari Hindi word into canonical phonemes with Hindi schwa deletion.
 */
function devanagariToPhonemes(word: string): string[] {
  const chars = Array.from(word);
  const phonemes: string[] = [];

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];

    if (ch in DEVANAGARI_INDEPENDENT_VOWELS) {
      phonemes.push(DEVANAGARI_INDEPENDENT_VOWELS[ch]);
      continue;
    }

    if (ch === "ं" || ch === "ँ") {
      const next = chars[i + 1];
      if (next && ["प", "फ", "ब", "भ", "म"].includes(next)) {
        phonemes.push("M");
      } else {
        phonemes.push("N");
      }
      continue;
    }

    if (ch === "ः") {
      phonemes.push("HH");
      continue;
    }

    if (ch in DEVANAGARI_CONSONANTS) {
      let cons = DEVANAGARI_CONSONANTS[ch];
      if (chars[i + 1] === NUKTA) {
        cons = DEVANAGARI_NUKTA_MAP[ch] ?? cons;
        i += 1;
      }
      phonemes.push(cons);

      const next = chars[i + 1];
      if (next === HALANT) {
        i += 1; // Virama suppresses inherent schwa
        continue;
      }
      if (next && next in DEVANAGARI_MATRAS) {
        phonemes.push(DEVANAGARI_MATRAS[next]);
        i += 1;
        continue;
      }

      // Word-final inherent schwa deletion in Hindi (unless word is a single consonant or cluster ending)
      const isLastChar = i === chars.length - 1;
      const isFollowedByFinalAnusvara =
        i === chars.length - 2 && (chars[i + 1] === "ं" || chars[i + 1] === "ँ");
      const prevWasConsonant =
        phonemes.length >= 2 && !VOWEL_PHONEMES.has(phonemes[phonemes.length - 2]);

      if (isLastChar && phonemes.length > 1 && !prevWasConsonant) {
        continue;
      }
      if (isFollowedByFinalAnusvara) {
        phonemes.push("AH");
        continue;
      }
      phonemes.push("AH");
    }
  }

  // Medial Hindi schwa syncope: C V C AH C V -> C V C C V when word has >= 3 vowels
  const vowelIndices = phonemes
    .map((p, idx) => (VOWEL_PHONEMES.has(p) ? idx : -1))
    .filter((idx) => idx >= 0);

  if (vowelIndices.length >= 3) {
    const cleaned: string[] = [];
    for (let i = 0; i < phonemes.length; i++) {
      const curr = phonemes[i];
      const isMiddleSchwa =
        curr === "AH" &&
        i > 1 &&
        i < phonemes.length - 2 &&
        !VOWEL_PHONEMES.has(phonemes[i - 1]) &&
        !VOWEL_PHONEMES.has(phonemes[i + 1]) &&
        VOWEL_PHONEMES.has(phonemes[i - 2]) &&
        VOWEL_PHONEMES.has(phonemes[i + 2]);
      if (isMiddleSchwa) continue;
      cleaned.push(curr);
    }
    return cleaned;
  }

  return phonemes;
}

/**
 * Romanized Hindi grapheme-to-phoneme engine.
 */
function romanHindiToPhonemes(rawWord: string): string[] {
  const w = rawWord.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return [];

  const phonemes: string[] = [];
  let i = 0;

  while (i < w.length) {
    const rest = w.slice(i);

    // Multi-char Hindi vowel/suffix patterns
    if (rest.startsWith("ein") && i + 3 === w.length) {
      phonemes.push("EY", "N");
      i += 3;
      continue;
    }
    if (rest.startsWith("ain") && i + 3 === w.length) {
      phonemes.push("AE", "N");
      i += 3;
      continue;
    }
    if (rest.startsWith("oon") || rest.startsWith("uun")) {
      phonemes.push("UW", "N");
      i += 3;
      continue;
    }
    if (rest.startsWith("aa")) {
      phonemes.push("AA");
      i += 2;
      continue;
    }
    if (rest.startsWith("ee") || rest.startsWith("ii")) {
      phonemes.push("IY");
      i += 2;
      continue;
    }
    if (rest.startsWith("oo") || rest.startsWith("uu")) {
      phonemes.push("UW");
      i += 2;
      continue;
    }
    if (rest.startsWith("ai") || rest.startsWith("ae")) {
      phonemes.push("AE");
      i += 2;
      continue;
    }
    if (rest.startsWith("au") || rest.startsWith("ao")) {
      phonemes.push("AO");
      i += 2;
      continue;
    }

    // Aspirated & digraph consonants
    if (rest.startsWith("sh")) {
      phonemes.push("SH");
      i += 2;
      continue;
    }
    if (rest.startsWith("chh")) {
      phonemes.push("CH");
      i += 3;
      continue;
    }
    if (rest.startsWith("ch")) {
      phonemes.push("CH");
      i += 2;
      continue;
    }
    if (rest.startsWith("jh")) {
      phonemes.push("JH");
      i += 2;
      continue;
    }
    if (rest.startsWith("kh")) {
      phonemes.push("K");
      i += 2;
      continue;
    }
    if (rest.startsWith("gh")) {
      phonemes.push("G");
      i += 2;
      continue;
    }
    if (rest.startsWith("th")) {
      phonemes.push("T");
      i += 2;
      continue;
    }
    if (rest.startsWith("dh")) {
      phonemes.push("D");
      i += 2;
      continue;
    }
    if (rest.startsWith("ph")) {
      phonemes.push("F");
      i += 2;
      continue;
    }
    if (rest.startsWith("bh")) {
      phonemes.push("B");
      i += 2;
      continue;
    }
    if (rest.startsWith("ng")) {
      phonemes.push("NG");
      i += 2;
      continue;
    }

    // Single letters
    const ch = w[i];
    const next = w[i + 1];
    if (ch === next && !"aeiou".includes(ch)) {
      // Collapse geminate consonants for phonetic rime comparison
      i += 1;
      continue;
    }

    switch (ch) {
      case "a":
        // Word-final 'a' in Romanized Hindi is typically long AA (sapna, mera, tera, raasta)
        phonemes.push(i === w.length - 1 ? "AA" : "AH");
        break;
      case "e":
        phonemes.push("EY");
        break;
      case "i":
        phonemes.push(i === w.length - 1 ? "IY" : "IH");
        break;
      case "o":
        phonemes.push("OW");
        break;
      case "u":
        phonemes.push("UH");
        break;
      case "y":
        phonemes.push(i === w.length - 1 ? "IY" : "Y");
        break;
      case "w":
      case "v":
        phonemes.push("V");
        break;
      case "c":
        phonemes.push("K");
        break;
      case "q":
        phonemes.push("K");
        break;
      case "j":
        phonemes.push("JH");
        break;
      case "h":
        phonemes.push("HH");
        break;
      case "x":
        phonemes.push("K", "S");
        break;
      default:
        phonemes.push(ch.toUpperCase());
    }
    i += 1;
  }

  return phonemes;
}

/**
 * English rule-based G2P engine (used when word is not in irregular phonetic dictionary).
 */
function englishToPhonemes(rawWord: string): string[] {
  const clean = rawWord.toLowerCase().replace(/[^a-z]/g, "");
  if (!clean) return [];

  if (clean in ENGLISH_PHONETIC_LEXICON) {
    return [...ENGLISH_PHONETIC_LEXICON[clean]];
  }

  // Handle common inflections of dictionary words (-s, -es, -ed, -ing)
  if (clean.endsWith("s") && clean.length > 3 && clean.slice(0, -1) in ENGLISH_PHONETIC_LEXICON) {
    const base = [...ENGLISH_PHONETIC_LEXICON[clean.slice(0, -1)]];
    const last = base[base.length - 1];
    base.push(["P", "T", "K", "F", "TH"].includes(last) ? "S" : "Z");
    return base;
  }
  if (clean.endsWith("ing") && clean.length > 4) {
    const stem = clean.slice(0, -3);
    if (stem in ENGLISH_PHONETIC_LEXICON) {
      return [...ENGLISH_PHONETIC_LEXICON[stem], "IH", "NG"];
    }
    if (`${stem}e` in ENGLISH_PHONETIC_LEXICON) {
      return [...ENGLISH_PHONETIC_LEXICON[`${stem}e`], "IH", "NG"];
    }
  }

  // Silent-e detection
  const hasSilentE =
    clean.length >= 3 &&
    clean.endsWith("e") &&
    !clean.endsWith("le") &&
    !clean.endsWith("ee") &&
    !clean.endsWith("ie") &&
    /[aeiouy]/.test(clean.slice(0, -1));

  const core = hasSilentE ? clean.slice(0, -1) : clean;
  const phonemes: string[] = [];
  let i = 0;

  while (i < core.length) {
    const rest = core.slice(i);

    // High-value English multi-grapheme clusters
    if (rest.startsWith("tion")) {
      phonemes.push("SH", "AH", "N");
      i += 4;
      continue;
    }
    if (rest.startsWith("sion")) {
      phonemes.push("ZH", "AH", "N");
      i += 4;
      continue;
    }
    if (rest.startsWith("eigh")) {
      phonemes.push("EY");
      i += 4;
      continue;
    }
    if (rest.startsWith("igh")) {
      phonemes.push("AY");
      i += 3;
      continue;
    }
    if (rest.startsWith("ing") && i + 3 === core.length) {
      phonemes.push("IH", "NG");
      i += 3;
      continue;
    }
    if (rest.startsWith("all") && i + 3 === core.length) {
      phonemes.push("AO", "L");
      i += 3;
      continue;
    }
    if (rest.startsWith("tch")) {
      phonemes.push("CH");
      i += 3;
      continue;
    }
    if (rest.startsWith("dge")) {
      phonemes.push("JH");
      i += 3;
      continue;
    }
    if (rest.startsWith("kn") && i === 0) {
      phonemes.push("N");
      i += 2;
      continue;
    }
    if (rest.startsWith("wr") && i === 0) {
      phonemes.push("R");
      i += 2;
      continue;
    }
    if (rest.startsWith("wh")) {
      phonemes.push("W");
      i += 2;
      continue;
    }
    if (rest.startsWith("ph")) {
      phonemes.push("F");
      i += 2;
      continue;
    }
    if (rest.startsWith("sh")) {
      phonemes.push("SH");
      i += 2;
      continue;
    }
    if (rest.startsWith("ch")) {
      phonemes.push("CH");
      i += 2;
      continue;
    }
    if (rest.startsWith("th")) {
      phonemes.push("TH");
      i += 2;
      continue;
    }
    if (rest.startsWith("ck")) {
      phonemes.push("K");
      i += 2;
      continue;
    }
    if (rest.startsWith("ng")) {
      phonemes.push("NG");
      i += 2;
      continue;
    }
    if (rest.startsWith("qu")) {
      phonemes.push("K", "W");
      i += 2;
      continue;
    }
    if (rest.startsWith("ee") || rest.startsWith("ea")) {
      phonemes.push("IY");
      i += 2;
      continue;
    }
    if (rest.startsWith("oo")) {
      phonemes.push("UW");
      i += 2;
      continue;
    }
    if (rest.startsWith("ai") || rest.startsWith("ay") || rest.startsWith("ey")) {
      phonemes.push("EY");
      i += 2;
      continue;
    }
    if (rest.startsWith("oa") || rest.startsWith("oe")) {
      phonemes.push("OW");
      i += 2;
      continue;
    }
    if (rest.startsWith("ow")) {
      phonemes.push(i + 2 === core.length ? "OW" : "AW");
      i += 2;
      continue;
    }
    if (rest.startsWith("ou")) {
      phonemes.push("AW");
      i += 2;
      continue;
    }
    if (rest.startsWith("oi") || rest.startsWith("oy")) {
      phonemes.push("OY");
      i += 2;
      continue;
    }
    if (rest.startsWith("au") || rest.startsWith("aw")) {
      phonemes.push("AO");
      i += 2;
      continue;
    }
    if (rest.startsWith("er") || rest.startsWith("ir") || rest.startsWith("ur")) {
      phonemes.push("ER");
      i += 2;
      continue;
    }
    if (rest.startsWith("ar")) {
      phonemes.push("AA", "R");
      i += 2;
      continue;
    }
    if (rest.startsWith("or")) {
      phonemes.push("AO", "R");
      i += 2;
      continue;
    }
    if (rest.startsWith("ie")) {
      phonemes.push("IY");
      i += 2;
      continue;
    }
    if (rest.startsWith("le") && i + 2 === core.length && i > 0) {
      phonemes.push("AH", "L");
      i += 2;
      continue;
    }

    const ch = core[i];
    const next = core[i + 1];
    if (ch === next && !"aeiou".includes(ch)) {
      i += 1;
      continue;
    }

    const isPenultimateBeforeSilentE =
      hasSilentE && i === core.length - 2 && !"aeiouy".includes(core[core.length - 1]);

    switch (ch) {
      case "a":
        phonemes.push(isPenultimateBeforeSilentE ? "EY" : "AE");
        break;
      case "e":
        phonemes.push(isPenultimateBeforeSilentE ? "IY" : "EH");
        break;
      case "i":
        phonemes.push(isPenultimateBeforeSilentE ? "AY" : "IH");
        break;
      case "o":
        phonemes.push(isPenultimateBeforeSilentE ? "OW" : "AA");
        break;
      case "u":
        phonemes.push(isPenultimateBeforeSilentE ? "UW" : "AH");
        break;
      case "y":
        if (i === 0) phonemes.push("Y");
        else if (i === core.length - 1) phonemes.push(core.length <= 3 ? "AY" : "IY");
        else phonemes.push("IH");
        break;
      case "c":
        phonemes.push(next && "eiy".includes(next) ? "S" : "K");
        break;
      case "g":
        phonemes.push(next && "eiy".includes(next) ? "JH" : "G");
        break;
      case "j":
        phonemes.push("JH");
        break;
      case "h":
        if (i === 0 || !"aeiou".includes(core[i - 1] ?? "")) {
          phonemes.push("HH");
        }
        break;
      case "x":
        phonemes.push("K", "S");
        break;
      case "q":
        phonemes.push("K");
        break;
      default:
        phonemes.push(ch.toUpperCase());
    }
    i += 1;
  }

  return phonemes;
}

/**
 * Splits a phoneme sequence into phonetic syllables (each containing one vowel nucleus).
 */
export function splitPhonemeSyllables(phonemes: string[]): string[][] {
  if (phonemes.length === 0) return [];
  const vowelIndices: number[] = [];
  for (let i = 0; i < phonemes.length; i++) {
    if (VOWEL_PHONEMES.has(phonemes[i])) vowelIndices.push(i);
  }
  if (vowelIndices.length === 0) return [phonemes];

  const syllables: string[][] = [];
  let start = 0;

  for (let v = 0; v < vowelIndices.length; v++) {
    const currV = vowelIndices[v];
    if (v === vowelIndices.length - 1) {
      syllables.push(phonemes.slice(start));
    } else {
      const nextV = vowelIndices[v + 1];
      const consonantsBetween = nextV - currV - 1;
      // Maximal onset principle: keep 1 onset consonant with the next syllable when possible
      const splitPoint = consonantsBetween <= 1 ? currV + 1 : nextV - 1;
      syllables.push(phonemes.slice(start, splitPoint));
      start = splitPoint;
    }
  }

  return syllables;
}

export function phonemesToIpa(phonemes: string[]): string {
  return phonemes.map((p) => IPA_MAP[p] ?? p.toLowerCase()).join("");
}

export function extractRimePhonemes(phonemes: string[]): string[] {
  for (let i = phonemes.length - 1; i >= 0; i--) {
    if (VOWEL_PHONEMES.has(phonemes[i])) {
      return phonemes.slice(i);
    }
  }
  return phonemes;
}

export function extractTailSyllables(phonemes: string[], count: number): string[][] {
  const syls = splitPhonemeSyllables(phonemes);
  if (syls.length === 0) return [];
  return syls.slice(Math.max(0, syls.length - count));
}

export function getTokenPhonemes(
  word: string,
  preferHindi: boolean
): { phonemes: string[]; script: "latin" | "devanagari" | "mixed" } {
  const hasDev = /[\u0900-\u097F]/.test(word);
  const hasLat = /[A-Za-z]/.test(word);
  const script: "latin" | "devanagari" | "mixed" =
    hasDev && hasLat ? "mixed" : hasDev ? "devanagari" : "latin";

  if (hasDev && !hasLat) {
    return { phonemes: devanagariToPhonemes(word), script };
  }

  const cleanLower = word.toLowerCase().replace(/[^a-z]/g, "");
  if (cleanLower in ENGLISH_PHONETIC_LEXICON) {
    return { phonemes: englishToPhonemes(cleanLower), script };
  }

  if (preferHindi || isLikelyHindiToken(word)) {
    if (hasDev) {
      return { phonemes: devanagariToPhonemes(word), script };
    }
    return { phonemes: romanHindiToPhonemes(word), script };
  }

  return { phonemes: englishToPhonemes(word), script };
}

/**
 * Tokenizes a single rap bar and computes phonetic representation, syllables, and rime.
 */
export function tokenizeBarPhonetically(
  line: string,
  preferHindi: boolean
): PhoneticToken[] {
  const tokens: PhoneticToken[] = [];
  const wordRegex = /[\u0900-\u097FA-Za-z0-9']+/g;
  let match: RegExpExecArray | null;

  while ((match = wordRegex.exec(line)) !== null) {
    const raw = match[0];
    const clean = raw.replace(/^'+|'+$/g, "");
    if (!clean || /^\d+$/.test(clean)) continue;

    const { phonemes, script } = getTokenPhonemes(clean, preferHindi);
    const syllables = splitPhonemeSyllables(phonemes);
    const vowelNuclei = phonemes.filter((p) => VOWEL_PHONEMES.has(p));
    const rimePhonemes = extractRimePhonemes(phonemes);

    tokens.push({
      text: raw,
      normalized: clean.toLowerCase(),
      startIndex: match.index,
      endIndex: match.index + raw.length,
      syllables: syllables.map((s) => phonemesToIpa(s)),
      syllableCount: Math.max(1, syllables.length),
      phonetic: phonemes.join(" "),
      rime: rimePhonemes.join(" "),
      vowelNuclei,
      isEndWord: false,
      script,
    });
  }

  if (tokens.length > 0) {
    tokens[tokens.length - 1].isEndWord = true;
  }

  return tokens;
}

const VOWEL_GROUPS: Record<string, string> = {
  AA: "low_back",
  AH: "low_central",
  AO: "low_back",
  AE: "low_front",
  EH: "mid_front",
  EY: "mid_front_diphthong",
  IH: "high_front",
  IY: "high_front",
  UH: "high_back",
  UW: "high_back",
  OW: "mid_back",
  AW: "diphthong_back",
  AY: "diphthong_front",
  OY: "diphthong_round",
  ER: "rhotic",
};

const CONSONANT_CLASS: Record<string, string> = {
  P: "stop_labial",
  B: "stop_labial",
  T: "stop_alveolar",
  D: "stop_alveolar",
  K: "stop_velar",
  G: "stop_velar",
  M: "nasal",
  N: "nasal",
  NG: "nasal",
  S: "sibilant",
  Z: "sibilant",
  SH: "sibilant",
  ZH: "sibilant",
  F: "fricative",
  V: "fricative",
  TH: "fricative",
  DH: "fricative",
  CH: "affricate",
  JH: "affricate",
  L: "liquid",
  R: "liquid",
  W: "glide",
  Y: "glide",
  HH: "glottal",
};

export function vowelSimilarity(v1: string, v2: string): number {
  if (v1 === v2) return 1.0;
  // High-frequency rap vowel equivalences (Hindi AA/AH, English AA/AO, IY/IH, etc.)
  const nearPairs = new Set([
    "AA:AH", "AH:AA", "AA:AO", "AO:AA", "AH:AO", "AO:AH",
    "IY:IH", "IH:IY", "UW:UH", "UH:UW",
    "EY:EH", "EH:EY", "AE:EH", "EH:AE",
    "OW:AO", "AO:OW", "AY:AA", "AA:AY",
  ]);
  if (nearPairs.has(`${v1}:${v2}`)) return 0.78;
  if (VOWEL_GROUPS[v1] && VOWEL_GROUPS[v1] === VOWEL_GROUPS[v2]) return 0.82;
  return 0;
}

export function codaSimilarity(coda1: string[], coda2: string[]): number {
  if (coda1.length === 0 && coda2.length === 0) return 1.0;
  if (coda1.length === 0 || coda2.length === 0) {
    // Open syllable vs light resonant coda (e.g., "go" / "cold" or "raat" / "aa")
    const nonEmpty = coda1.length > 0 ? coda1 : coda2;
    if (nonEmpty.length === 1 && ["N", "M", "R", "L", "S", "Z"].includes(nonEmpty[0])) {
      return 0.45;
    }
    return 0.15;
  }

  const s1 = coda1.join(" ");
  const s2 = coda2.join(" ");
  if (s1 === s2) return 1.0;

  // Check primary (first) coda consonant and final consonant
  const first1 = coda1[0];
  const first2 = coda2[0];
  const last1 = coda1[coda1.length - 1];
  const last2 = coda2[coda2.length - 1];

  if (first1 === first2 || last1 === last2) return 0.8;

  const cls1 = CONSONANT_CLASS[first1];
  const cls2 = CONSONANT_CLASS[first2];
  if (cls1 && cls1 === cls2) return 0.76;

  // Same voicing/manner broad group: all oral stops (P/B/T/D/K/G) rhyme cleanly in hip-hop slant rhymes
  if (cls1?.startsWith("stop_") && cls2?.startsWith("stop_")) return 0.68;

  return 0.2;
}

export interface RhymeMatchScore {
  matched: boolean;
  quality: "perfect" | "slant";
  score: number;
  syllableSpan: number;
  phoneticPattern: string;
  vowelPattern: string;
}

/**
 * Evaluates phonetic rhyme similarity between two phoneme sequences (single words or multi-word tails).
 */
export function evaluatePhoneticRhyme(
  phonemesA: string[],
  phonemesB: string[],
  rawNormA: string,
  rawNormB: string
): RhymeMatchScore | null {
  if (phonemesA.length === 0 || phonemesB.length === 0) return null;
  // Identical word repeated is repetition, not a rhyme
  if (rawNormA === rawNormB) return null;

  const sylA = splitPhonemeSyllables(phonemesA);
  const sylB = splitPhonemeSyllables(phonemesB);
  if (sylA.length === 0 || sylB.length === 0) return null;

  const maxSpan = Math.min(3, sylA.length, sylB.length);

  // Try longest multisyllabic match first (3 -> 2 -> 1)
  for (let span = maxSpan; span >= 1; span--) {
    const tailA = sylA.slice(sylA.length - span);
    const tailB = sylB.slice(sylB.length - span);

    let totalScore = 0;
    let allPerfect = true;
    const matchedVowels: string[] = [];
    const matchedRimes: string[] = [];

    let validChain = true;
    for (let k = 0; k < span; k++) {
      const rimeA = extractRimePhonemes(tailA[k]);
      const rimeB = extractRimePhonemes(tailB[k]);
      const vA = rimeA[0];
      const vB = rimeB[0];
      if (!vA || !vB || !VOWEL_PHONEMES.has(vA) || !VOWEL_PHONEMES.has(vB)) {
        validChain = false;
        break;
      }

      const vSim = vowelSimilarity(vA, vB);
      const cSim = codaSimilarity(rimeA.slice(1), rimeB.slice(1));

      if (vSim < 0.75) {
        validChain = false;
        break;
      }

      // For the final syllable, require stronger coda similarity; for pre-final syllables in multisyllabic rhymes, vowel assonance carries strong weight
      const isFinalSyl = k === span - 1;
      const sylScore = isFinalSyl ? vSim * 0.62 + cSim * 0.38 : vSim * 0.76 + cSim * 0.24;

      if (isFinalSyl && sylScore < 0.74) {
        validChain = false;
        break;
      }
      if (!isFinalSyl && sylScore < 0.68) {
        validChain = false;
        break;
      }

      if (vSim < 1.0 || (isFinalSyl && cSim < 1.0)) {
        allPerfect = false;
      }

      totalScore += sylScore;
      matchedVowels.push(IPA_MAP[vA] ?? vA);
      matchedRimes.push(phonemesToIpa(rimeA));
    }

    if (!validChain) continue;

    // For 1-syllable perfect rhymes, avoid identical onset+rime (homophone identical sound is handled separately, though homophones DO rhyme in hip-hop!)
    const avgScore = Number((totalScore / span).toFixed(2));
    const quality: "perfect" | "slant" =
      allPerfect && avgScore >= 0.96 ? "perfect" : "slant";

    return {
      matched: true,
      quality,
      score: avgScore,
      syllableSpan: span,
      phoneticPattern: `/${matchedRimes.join(" · ")}/`,
      vowelPattern: matchedVowels.join(" - "),
    };
  }

  return null;
}
