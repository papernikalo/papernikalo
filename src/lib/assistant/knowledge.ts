import { examBodies } from "@/lib/exam-bodies";
import { formTools, serviceOffers } from "@/lib/catalog";
import { listStenoDictations, listTypingPassages } from "@/lib/practice-content";
import { typingWordsPerMinute } from "@/lib/content-fields";
import { siteName, siteTagline } from "@/lib/site";
import { wordsOf } from "@/lib/typing-score";

export type KnowledgeDoc = {
  id: string;
  title: string;
  source: string;
  text: string;
};

const HELP_DOCS: KnowledgeDoc[] = [
  {
    id: "help-overview",
    title: `${siteName} overview`,
    source: "help",
    text: `${siteName} — ${siteTagline}. Practice government exam typing tests and steno dictations. Form photo and PDF tools run in the browser. Accounts save typing and steno progress.`,
  },
  {
    id: "help-typing",
    title: "Typing practice",
    source: "help",
    text: `Typing tests follow exam-body patterns (SSC, Delhi High Court, AIIMS, DSSSB, and more). Passages are written at ${typingWordsPerMinute} words per minute for their timed length. Results show gross/net WPM, accuracy, full and half mistakes. Sign in to save attempts under Progress.`,
  },
  {
    id: "help-steno",
    title: "Steno practice",
    source: "help",
    text: "Steno dictations play at 60, 80, 100, or 120 wpm. Practice mode allows pause and rewind. Exam mode plays once with a timed transcription window (ten times the dictation length) and paste blocked. SSC Grade D style pass uses error rate on typed words.",
  },
  {
    id: "help-tools",
    title: "Form document tools",
    source: "help",
    text: `${formTools.name}: ${formTools.summary} Files stay on the device. Paid product id ${formTools.id}.`,
  },
  {
    id: "help-services",
    title: "Paid practice services",
    source: "help",
    text: serviceOffers
      .map((offer) => {
        const plans = offer.plans.map((plan) => `${plan.label} (${plan.amountPaise / 100} INR)`).join(", ");
        return `${offer.name}: ${offer.summary} Plans: ${plans}.`;
      })
      .join(" "),
  },
  {
    id: "help-exams",
    title: "Exam bodies",
    source: "help",
    text: examBodies
      .map((exam) => `${exam.name} (${exam.id}): ${exam.posts}. Languages: ${exam.langs}.`)
      .join(" "),
  },
  {
    id: "help-account",
    title: "Account and privacy",
    source: "help",
    text: "Sign in with a PaperNikalo user id. Progress, payments, and service expiry are tied to the signed-in account. Chat can only read data; it cannot change passwords, passages, payments, or entitlements.",
  },
];

function preview(text: string, max = 280) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1)}…`;
}

export async function buildKnowledgeCorpus(): Promise<KnowledgeDoc[]> {
  const docs = [...HELP_DOCS];
  try {
    const [passages, dictations] = await Promise.all([listTypingPassages(), listStenoDictations()]);
    for (const passage of passages) {
      docs.push({
        id: `typing-${passage.id}`,
        title: passage.title,
        source: "typingPassages",
        text: [
          `Typing passage "${passage.title}".`,
          passage.language ? `Language: ${passage.language}.` : "",
          passage.examId ? `Exam id: ${passage.examId}.` : "",
          passage.minutes ? `Minutes: ${passage.minutes}.` : "",
          `Words: ${wordsOf(passage.text).length}.`,
          `Preview: ${preview(passage.text)}`,
        ]
          .filter(Boolean)
          .join(" "),
      });
    }
    for (const item of dictations) {
      docs.push({
        id: `steno-${item.id}`,
        title: item.title,
        source: "stenoDictations",
        text: [
          `Steno dictation "${item.title}".`,
          `Topic: ${item.topic || "General"}.`,
          `English words: ${wordsOf(item.english).length}.`,
          item.hindi ? `Hindi words: ${wordsOf(item.hindi).length}.` : "No Hindi body.",
          `English preview: ${preview(item.english)}`,
        ].join(" "),
      });
    }
  } catch {
    // Catalog unavailable (no Mongo) — help docs alone still work.
  }
  return docs;
}
