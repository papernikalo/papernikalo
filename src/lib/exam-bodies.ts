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

/** SSC Stenographer skill test. The notice sets the times; SSC fixes the limits with each result. */
export const stenoRules = {
  D: { wpm: 80, words: 800, minutes: { English: 50, Hindi: 65 }, limit: 7, reservedLimit: 10 },
  C: { wpm: 100, words: 1000, minutes: { English: 40, Hindi: 55 }, limit: 5, reservedLimit: 7 },
  checked: "29 Dec 2026",
  source: { name: "SSC Stenographer 2026 notice", href: "/notices/ssc-steno-2026.pdf#page=20" },
};

/** Our own rule: the Grade D time for 800 words, scaled to this passage. */
export function stenoMinutes(words: number, language: "English" | "Hindi") {
  return Math.max(1, Math.round((words * stenoRules.D.minutes[language]) / stenoRules.D.words));
}

/** Every rule on the site as plain text, so the AI answers from the same data as the tests. */
export function examRulesText() {
  const typing = examBodies.flatMap((exam) =>
    (exam.tests ?? []).map((test) => {
      const limit =
        typeof test.limit === "object"
          ? `mistake limit ${categories.map((item) => `${item} ${(test.limit as Record<Category, number>)[item]}%`).join(", ")}`
          : test.limit !== undefined
            ? `mistake limit ${test.limit}% of words typed`
            : `mistakes: ${test.mistakes ?? "check the official notice"}`;
      const speed = test.speed ?? `${test.wpm} wpm English${test.hindiWpm ? `, ${test.hindiWpm} wpm Hindi` : ""}`;
      const backspace =
        exam.backspace === undefined ? "not stated, check the notice" : exam.backspace ? "allowed" : "not allowed";
      const source = test.source ? `${test.source.name}, checked ${sourcesChecked}` : "no notice on file, check the official notice";
      return `- ${exam.name} ${test.label} typing: ${test.minutes} min; ${speed}; ${limit}; backspace ${backspace}. ${exam.note ?? ""} Source: ${source}.`;
    }),
  );
  const steno = (["D", "C"] as const).map((grade) => {
    const rule = stenoRules[grade];
    return `- SSC Stenographer Grade ${grade}: dictation 10 min at ${rule.wpm} wpm (${rule.words} words); transcription ${rule.minutes.English} min English, ${rule.minutes.Hindi} min Hindi; mistake limit ${rule.limit}% UR, ${rule.reservedLimit}% reserved categories, as a % of the words in the original passage, in SSC's earlier results (SSC fixes it each year, so check the result notice). Steno error % = (full mistakes + half mistakes / 2) x 100 / words in the ORIGINAL passage, and every untyped word is a full mistake. Source for times: ${stenoRules.source.name}, checked ${stenoRules.checked}.`;
  });
  return [...typing, ...steno].join("\n");
}

export function examBodyName(id: string | undefined, extra: { id: string; name: string }[] = []) {
  return examBodies.find((item) => item.id === id)?.name ?? extra.find((item) => item.id === id)?.name ?? "";
}
