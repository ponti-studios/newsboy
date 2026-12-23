import type { ScramblePuzzle } from "./types";

/**
 * Original Newsboy puzzles, one per day, repeating once the list runs out.
 * Positions are 1-based. Server-only: answers must never reach the client.
 * puzzles.test.ts checks every entry, including that each scramble has exactly
 * one dictionary answer.
 */
export const SCRAMBLE_PUZZLES: readonly ScramblePuzzle[] = [
  {
    clue: "What sells the paper before anyone reads a word",
    finalAnswer: "HEADLINE",
    words: [
      { answer: "FRAUD", scramble: "RDUAF", positions: [3, 5] },
      { answer: "LEGAL", scramble: "EGALL", positions: [2, 5] },
      { answer: "WINCH", scramble: "HCIWN", positions: [2, 3] },
      { answer: "THREW", scramble: "TWHER", positions: [2, 4] },
    ],
  },
  {
    clue: "The one appointment every reporter fears",
    finalAnswer: "DEADLINE",
    words: [
      { answer: "GUIDE", scramble: "IDEUG", positions: [4, 5] },
      { answer: "DROWN", scramble: "DWNOR", positions: [1, 5] },
      { answer: "CHAIR", scramble: "IRCHA", positions: [3, 4] },
      { answer: "VALET", scramble: "TLAEV", positions: [3, 4] },
    ],
  },
  {
    clue: "Short news that cannot wait",
    finalAnswer: "BULLETIN",
    words: [
      { answer: "WHINE", scramble: "WHEIN", positions: [4, 5] },
      { answer: "BLEND", scramble: "DELBN", positions: [1, 2] },
      { answer: "VAULT", scramble: "TVAUL", positions: [3, 5] },
      { answer: "FINAL", scramble: "IALFN", positions: [2, 5] },
    ],
  },
  {
    clue: "The evening one replaced the morning one",
    finalAnswer: "EDITION",
    words: [
      { answer: "MONEY", scramble: "OYMNE", positions: [2, 3] },
      { answer: "DECAY", scramble: "YDEAC", positions: [1, 2] },
      { answer: "WIDTH", scramble: "IHTWD", positions: [2, 4] },
      { answer: "FAITH", scramble: "AFTHI", positions: [3] },
    ],
  },
  {
    clue: "Where opinions stand in neat rows",
    finalAnswer: "COLUMNS",
    words: [
      { answer: "IRONY", scramble: "NYOIR", positions: [3, 4] },
      { answer: "CLASH", scramble: "HASCL", positions: [2, 4] },
      { answer: "TRUCK", scramble: "CUKRT", positions: [3, 4] },
      { answer: "PRIME", scramble: "IPERM", positions: [4] },
    ],
  },
  {
    clue: "An old-fashioned name for the local paper",
    finalAnswer: "GAZETTE",
    words: [
      { answer: "SQUAT", scramble: "UQSTA", positions: [4, 5] },
      { answer: "HAZEL", scramble: "AEZLH", positions: [3, 4] },
      { answer: "TEETH", scramble: "ETHET", positions: [2, 4] },
      { answer: "RUGBY", scramble: "BGUYR", positions: [3] },
    ],
  },
  {
    clue: "How a reporter feels when a rival got there first",
    finalAnswer: "SCOOPED",
    words: [
      { answer: "PRUNE", scramble: "PNRUE", positions: [1, 5] },
      { answer: "MIDST", scramble: "IMSTD", positions: [3, 4] },
      { answer: "STOCK", scramble: "KOTCS", positions: [3, 4] },
      { answer: "HOVER", scramble: "OEVRH", positions: [2] },
    ],
  },
  {
    clue: "It has the last word on every page",
    finalAnswer: "PRINTER",
    words: [
      { answer: "OUNCE", scramble: "NOCUE", positions: [3, 5] },
      { answer: "THIEF", scramble: "IEFHT", positions: [1, 3] },
      { answer: "HURRY", scramble: "RHYRU", positions: [3, 4] },
      { answer: "WHELP", scramble: "HWPEL", positions: [5] },
    ],
  },
  {
    clue: "A night watchman's bright companion",
    finalAnswer: "LANTERN",
    words: [
      { answer: "TWANG", scramble: "GTANW", positions: [3, 4] },
      { answer: "TWIRL", scramble: "ILRTW", positions: [1, 5] },
      { answer: "TWINE", scramble: "INETW", positions: [4, 5] },
      { answer: "PROOF", scramble: "OFROP", positions: [2] },
    ],
  },
  {
    clue: "Lunch that goes looking for ants",
    finalAnswer: "PICNIC",
    words: [
      { answer: "WINCE", scramble: "CINEW", positions: [3, 4] },
      { answer: "TOXIC", scramble: "TXCOI", positions: [4, 5] },
      { answer: "PAUSE", scramble: "USPAE", positions: [1] },
      { answer: "DIZZY", scramble: "IYZZD", positions: [2] },
    ],
  },
  {
    clue: "Where silence is on loan",
    finalAnswer: "LIBRARY",
    words: [
      { answer: "LYRIC", scramble: "LIYCR", positions: [2, 4] },
      { answer: "BROWN", scramble: "NWBOR", positions: [1, 2] },
      { answer: "GLADE", scramble: "ADGLE", positions: [2, 3] },
      { answer: "PRONE", scramble: "ENPOR", positions: [2] },
    ],
  },
  {
    clue: "It begins with a single step",
    finalAnswer: "JOURNEY",
    words: [
      { answer: "ORDER", scramble: "ERODR", positions: [1, 4] },
      { answer: "CRUMB", scramble: "UMRCB", positions: [2, 3] },
      { answer: "YOUNG", scramble: "UYNOG", positions: [1, 4] },
      { answer: "ENJOY", scramble: "OYNEJ", positions: [3] },
    ],
  },
  {
    clue: "What a farmer waits all season for",
    finalAnswer: "HARVEST",
    words: [
      { answer: "HEAVY", scramble: "HAYVE", positions: [2, 3] },
      { answer: "VISOR", scramble: "SROVI", positions: [1, 3] },
      { answer: "GHOST", scramble: "GTHOS", positions: [2, 5] },
      { answer: "MIRTH", scramble: "TMRIH", positions: [3] },
    ],
  },
  {
    clue: "It covers the story, or the sleeper",
    finalAnswer: "BLANKET",
    words: [
      { answer: "STYLE", scramble: "TESLY", positions: [4, 5] },
      { answer: "BRASS", scramble: "RSABS", positions: [1, 3] },
      { answer: "THICK", scramble: "TCKHI", positions: [1, 5] },
      { answer: "FENCE", scramble: "FCEEN", positions: [3] },
    ],
  },
  {
    clue: "It always knows which way to turn",
    finalAnswer: "COMPASS",
    words: [
      { answer: "CLASS", scramble: "SCSAL", positions: [1, 5] },
      { answer: "IMAGE", scramble: "IGEMA", positions: [2, 3] },
      { answer: "SPENT", scramble: "TSNEP", positions: [1, 2] },
      { answer: "HOUSE", scramble: "UEHOS", positions: [2] },
    ],
  },
  {
    clue: "It arrives late and announces the flash",
    finalAnswer: "THUNDER",
    words: [
      { answer: "DRIFT", scramble: "RTDFI", positions: [1, 5] },
      { answer: "BRINK", scramble: "INBRK", positions: [2, 4] },
      { answer: "VAGUE", scramble: "AEUGV", positions: [4, 5] },
      { answer: "WATCH", scramble: "HWCAT", positions: [5] },
    ],
  },
  {
    clue: "News that travels without raising its voice",
    finalAnswer: "WHISPER",
    words: [
      { answer: "SHINE", scramble: "NHIES", positions: [2, 5] },
      { answer: "WORLD", scramble: "WRLDO", positions: [1, 3] },
      { answer: "PITCH", scramble: "CPTIH", positions: [1, 2] },
      { answer: "WHISK", scramble: "HSKWI", positions: [4] },
    ],
  },
  {
    clue: "It waits all day for one delivery",
    finalAnswer: "MAILBOX",
    words: [
      { answer: "ABOUT", scramble: "TAUBO", positions: [2, 3] },
      { answer: "EXACT", scramble: "AXTEC", positions: [2, 3] },
      { answer: "CLIMB", scramble: "LBICM", positions: [3, 4] },
      { answer: "LOVER", scramble: "ORVLE", positions: [1] },
    ],
  },
  {
    clue: "Where the family trees bear fruit",
    finalAnswer: "ORCHARD",
    words: [
      { answer: "ABOVE", scramble: "EVABO", positions: [1, 3] },
      { answer: "RURAL", scramble: "ARRUL", positions: [1, 3] },
      { answer: "CHORD", scramble: "CDROH", positions: [1, 2] },
      { answer: "TARDY", scramble: "TDYAR", positions: [4] },
    ],
  },
  {
    clue: "Formally dressed, never flies",
    finalAnswer: "PENGUIN",
    words: [
      { answer: "JUICY", scramble: "YIUCJ", positions: [2, 3] },
      { answer: "PLANT", scramble: "TNALP", positions: [1, 4] },
      { answer: "GROVE", scramble: "GOVRE", positions: [1, 5] },
      { answer: "HANDY", scramble: "DNYAH", positions: [3] },
    ],
  },
  {
    clue: "Where the best gossip gets cooked up",
    finalAnswer: "KITCHEN",
    words: [
      { answer: "CHEEK", scramble: "HCKEE", positions: [2, 5] },
      { answer: "TWEAK", scramble: "AEKTW", positions: [1, 3] },
      { answer: "PANIC", scramble: "PIACN", positions: [4, 5] },
      { answer: "SLANT", scramble: "LSTNA", positions: [4] },
    ],
  },
  {
    clue: "One who is never home for long",
    finalAnswer: "VOYAGER",
    words: [
      { answer: "GLEAM", scramble: "LGMEA", positions: [1, 4] },
      { answer: "CURVE", scramble: "RUVCE", positions: [3, 4] },
      { answer: "YIELD", scramble: "LIYED", positions: [1, 3] },
      { answer: "VOUCH", scramble: "VOCHU", positions: [2] },
    ],
  },
  {
    clue: "It falls when the show is over",
    finalAnswer: "CURTAIN",
    words: [
      { answer: "ALBUM", scramble: "AUMBL", positions: [1, 4] },
      { answer: "COUNT", scramble: "UOCTN", positions: [1, 4] },
      { answer: "MINOR", scramble: "NMOIR", positions: [2, 5] },
      { answer: "DIRTY", scramble: "RITDY", positions: [4] },
    ],
  },
  {
    clue: "A swimmer that breathes like you",
    finalAnswer: "DOLPHIN",
    words: [
      { answer: "COUCH", scramble: "HOCUC", positions: [2, 5] },
      { answer: "PIANO", scramble: "NOIAP", positions: [1, 4] },
      { answer: "FLINT", scramble: "TNFLI", positions: [2, 3] },
      { answer: "DIGIT", scramble: "DTIIG", positions: [1] },
    ],
  },
  {
    clue: "Teller's favorite word",
    finalAnswer: "FORTUNE",
    words: [
      { answer: "UNDUE", scramble: "UEDNU", positions: [4, 5] },
      { answer: "JOINT", scramble: "OIJTN", positions: [2, 4] },
      { answer: "FACET", scramble: "AFECT", positions: [1, 5] },
      { answer: "AROMA", scramble: "MOAAR", positions: [2] },
    ],
  },
  {
    clue: "A story that keeps its ending to itself",
    finalAnswer: "MYSTERY",
    words: [
      { answer: "TRAMP", scramble: "RMTAP", positions: [1, 4] },
      { answer: "HARSH", scramble: "AHSHR", positions: [3, 4] },
      { answer: "CYCLE", scramble: "YLCEC", positions: [2, 5] },
      { answer: "WORRY", scramble: "WROYR", positions: [5] },
    ],
  },
  {
    clue: "Where you rest your case at night",
    finalAnswer: "PILLOW",
    words: [
      { answer: "IMPLY", scramble: "MYIPL", positions: [3, 4] },
      { answer: "FLING", scramble: "NGILF", positions: [2, 3] },
      { answer: "CROWN", scramble: "WRNCO", positions: [4] },
      { answer: "VIDEO", scramble: "EIVDO", positions: [5] },
    ],
  },
  {
    clue: "Surrounded, but not worried",
    finalAnswer: "ISLAND",
    words: [
      { answer: "LINEN", scramble: "INLNE", positions: [1, 5] },
      { answer: "TIDAL", scramble: "DITLA", positions: [3, 4] },
      { answer: "VIRUS", scramble: "USIVR", positions: [5] },
      { answer: "CHILD", scramble: "HLICD", positions: [3] },
    ],
  },
  {
    clue: "Say its name and it is gone",
    finalAnswer: "SILENCE",
    words: [
      { answer: "PLACE", scramble: "PAELC", positions: [2, 5] },
      { answer: "SUNNY", scramble: "NYSUN", positions: [1, 3] },
      { answer: "PRIZE", scramble: "REIPZ", positions: [3, 5] },
      { answer: "PIECE", scramble: "EEIPC", positions: [4] },
    ],
  },
  {
    clue: "A promise with seven stripes",
    finalAnswer: "RAINBOW",
    words: [
      { answer: "WRING", scramble: "GWINR", positions: [1, 4] },
      { answer: "BRICK", scramble: "KRCIB", positions: [1, 2] },
      { answer: "RATIO", scramble: "TOARI", positions: [4, 5] },
      { answer: "GUARD", scramble: "UADGR", positions: [3] },
    ],
  },
  {
    clue: "It gets shorter the longer it works",
    finalAnswer: "CANDLE",
    words: [
      { answer: "DRINK", scramble: "INKDR", positions: [1, 4] },
      { answer: "LATCH", scramble: "CLTHA", positions: [1, 2] },
      { answer: "AWAKE", scramble: "AAKWE", positions: [5] },
      { answer: "MERCY", scramble: "MRCYE", positions: [4] },
    ],
  },
];
