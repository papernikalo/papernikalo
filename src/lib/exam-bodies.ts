export const categories = ["UR", "OBC", "EWS", "SC/ST", "Other"] as const;
export type Category = (typeof categories)[number];

export type ExamPost = {
  label: string;
  minutes: number;
  wpm: number;
  hindiWpm?: number;
  /** Shown instead of "N wpm" when the notice states the speed in keystrokes. */
  speed?: string;
  langs?: string;
  /** Highest mistake percentage that still passes, the same for everyone or by category. */
  limit?: number | Record<Category, number>;
  /** Each mistake beyond this percentage takes 10 words off the total. */
  cutsOver?: number;
  /** Shown when the mistake rule is not a plain percentage limit. */
  mistakes?: string;
  /** Official notice in public/notices, opened at the page with the typing rules. */
  source?: { name: string; href: string };
};

export type ExamChoice = {
  id: string;
  name: string;
  posts: string;
  langs: string;
  facts?: string;
  note?: string;
  /** Left out when the notice does not say. */
  backspace?: boolean;
  /** Left out for exams where the candidate sets the time and rules. */
  tests?: readonly ExamPost[];
};

/** The day the rules below were last compared with the notices. */
export const sourcesChecked = "24 Dec 2026";

const chslNotice = { name: "SSC CHSL 2026 notice", href: "/notices/ssc-chsl-2026.pdf#page=20" };

const both = "English · Hindi";
const perHour = (keystrokes: number) => keystrokes / 5 / 60;
const byCategory = (ur: number, obcEws: number, rest: number) => ({
  UR: ur,
  OBC: obcEws,
  EWS: obcEws,
  "SC/ST": rest,
  Other: rest,
});

export const examBodies: readonly ExamChoice[] = [
  {
    id: "ssc-chsl",
    name: "SSC CHSL",
    posts: "LDC / JSA, DEO skill test",
    langs: both,
    facts: "10 or 15 min, by post",
    note: "The 2026 notice does not give mistake limits. These are from the 2025 cycle.",
    tests: [
      { label: "LDC / JSA", minutes: 10, wpm: 35, hindiWpm: 30, limit: byCategory(7, 10, 10), source: chslNotice },
      { label: "DEO 8,000", minutes: 15, wpm: perHour(8000), speed: "8,000 keystrokes/hour", langs: "English", limit: byCategory(5, 7, 7), source: chslNotice },
      { label: "DEO 15,000", minutes: 15, wpm: perHour(15000), speed: "15,000 keystrokes/hour", langs: "English", limit: byCategory(5, 7, 7), source: chslNotice },
    ],
  },
  {
    id: "ssc-cgl",
    name: "SSC CGL",
    posts: "Data Entry Speed Test (DEST)",
    langs: both,
    facts: "15 min · 2,000 keystrokes",
    note: "Some higher posts have a stricter limit.",
    tests: [
      {
        label: "DEST",
        minutes: 15,
        wpm: perHour(8000),
        speed: "About 2,000 keystrokes",
        limit: byCategory(20, 25, 30),
        source: { name: "SSC CGL 2026 notice", href: "/notices/ssc-cgl-2026.pdf#page=29" },
      },
    ],
  },
  {
    id: "dhc",
    name: "Delhi High Court",
    posts: "JJA, SPA, Personal Assistant",
    langs: "English",
    facts: "10 min · 35/40 wpm · 3% mistakes",
    tests: [
      { label: "JJA", minutes: 10, wpm: 35, limit: 3, source: { name: "Delhi High Court JJA 2026 notice", href: "/notices/dhc-jja-2026.pdf#page=6" } },
      { label: "SPA", minutes: 10, wpm: 40, limit: 3, source: { name: "Delhi High Court SPA and PA 2026 notice", href: "/notices/dhc-spa-pa-2026.pdf#page=6" } },
      { label: "PA", minutes: 10, wpm: 40, limit: 3, source: { name: "Delhi High Court SPA and PA 2026 notice", href: "/notices/dhc-spa-pa-2026.pdf#page=7" } },
    ],
  },
  {
    id: "sci",
    name: "Supreme Court",
    posts: "Junior Court Assistant",
    langs: "English",
    facts: "10 min · 35 wpm · 3% mistakes",
    tests: [{ label: "JCA", minutes: 10, wpm: 35, limit: 3 }],
  },
  {
    id: "aiims",
    name: "AIIMS",
    posts: "LDC, UDC",
    langs: both,
    facts: "15 min · 35 wpm",
    note: "The notice mentions both 10 and 15 minutes. Use Practice to try 10.",
    backspace: true,
    tests: [
      {
        label: "LDC / UDC",
        minutes: 15,
        wpm: 35,
        hindiWpm: 30,
        cutsOver: 0,
        mistakes: "50 keystrokes cut for each",
        source: { name: "AIIMS CRE 2025 notice", href: "/notices/aiims-cre-2025.pdf#page=108" },
      },
    ],
  },
  {
    id: "dsssb",
    name: "DSSSB",
    posts: "LDC, Junior Assistant",
    langs: both,
    facts: "10 min · 35 wpm",
    backspace: true,
    tests: [{ label: "LDC / JA", minutes: 10, wpm: 35, hindiWpm: 30, mistakes: "Check your post's notice" }],
  },
  {
    id: "rrb",
    name: "RRB NTPC",
    posts: "Clerk, Typist posts",
    langs: both,
    facts: "10 min · 30 wpm · no backspace",
    note: "Each mistake beyond 5% cuts 10 words from your total.",
    backspace: false,
    tests: [{ label: "Clerk / Typist", minutes: 10, wpm: 30, hindiWpm: 25, cutsOver: 5, mistakes: "First 5% ignored" }],
  },
  {
    id: "other",
    name: "Other / Custom",
    posts: "For any exam not listed here",
    langs: both,
    facts: "Set your own time and rules",
  },
];

export function examBodyName(id: string | undefined, extra: { id: string; name: string }[] = []) {
  return examBodies.find((item) => item.id === id)?.name ?? extra.find((item) => item.id === id)?.name ?? "";
}
