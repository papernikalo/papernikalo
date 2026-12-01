import { buildKnowledgeCorpus, type KnowledgeDoc } from "@/lib/assistant/knowledge";

const STOP = new Set([
  "a",
  "an",
  "the",
  "and",
  "or",
  "to",
  "of",
  "in",
  "on",
  "for",
  "is",
  "are",
  "be",
  "with",
  "this",
  "that",
  "it",
  "as",
  "at",
  "by",
  "from",
  "my",
  "me",
  "i",
  "you",
  "your",
  "what",
  "how",
  "where",
  "when",
  "can",
  "do",
  "does",
  "please",
]);

function tokens(text: string) {
  return text
    .toLowerCase()
    .split(/[^a-z0-9_]+/i)
    .map((part) => part.trim())
    .filter((part) => part.length > 1 && !STOP.has(part));
}

function scoreDoc(queryTokens: string[], doc: KnowledgeDoc) {
  if (queryTokens.length === 0) return 0;
  const hay = `${doc.title} ${doc.text}`.toLowerCase();
  let score = 0;
  for (const token of queryTokens) {
    if (!hay.includes(token)) continue;
    score += 1;
    if (doc.title.toLowerCase().includes(token)) score += 1.5;
  }
  return score;
}

export type RagHit = {
  id: string;
  title: string;
  source: string;
  score: number;
  excerpt: string;
};

/** Local keyword RAG — no remote embeddings required. */
export async function searchKnowledge(query: string, limit = 6): Promise<RagHit[]> {
  const q = query.trim();
  if (!q) return [];
  const queryTokens = tokens(q);
  const docs = await buildKnowledgeCorpus();
  const ranked = docs
    .map((doc) => ({ doc, score: scoreDoc(queryTokens, doc) }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.min(Math.max(limit, 1), 12));

  return ranked.map(({ doc, score }) => ({
    id: doc.id,
    title: doc.title,
    source: doc.source,
    score: Number(score.toFixed(2)),
    excerpt: doc.text.length > 500 ? `${doc.text.slice(0, 499)}…` : doc.text,
  }));
}
