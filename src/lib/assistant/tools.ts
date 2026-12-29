import { tool } from "ai";
import { z } from "zod";
import { searchKnowledge } from "@/lib/assistant/rag";
import { examBodies, examBodyName } from "@/lib/exam-bodies";
import { listServiceAccess } from "@/lib/entitlements";
import { listPayments } from "@/lib/payments";
import {
  listCustomDictations,
  listCustomExams,
  listStenoDictations,
  listTypingPassages,
} from "@/lib/practice-content";
import { listStenoAttempts } from "@/lib/steno-attempts";
import { listTypingAttempts } from "@/lib/typing-attempts";
import { summarizeAttempts } from "@/lib/typing-progress";
import { wordsOf } from "@/lib/typing-score";

export type AssistantToolContext = {
  userId: string | null;
};

function requireUser(ctx: AssistantToolContext) {
  if (!ctx.userId) {
    return { error: "Sign in to PaperNikalo to read account data." } as const;
  }
  return null;
}

function clip(text: string, max = 1200) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1)}…`;
}

/** Read-only tools. No insert/update/delete paths are exposed. */
export function createAssistantTools(ctx: AssistantToolContext) {
  return {
    searchKnowledge: tool({
      description:
        "Search PaperNikalo help docs and practice catalog with local RAG. Use for product questions, exam info, passage discovery, and how typing/steno works.",
      inputSchema: z.object({
        query: z.string().min(2).max(200).describe("Search query from the user question"),
        limit: z.number().int().min(1).max(12).optional().describe("Max results, default 6"),
      }),
      execute: async ({ query, limit }) => searchKnowledge(query, limit ?? 6),
    }),

    listExamBodies: tool({
      description: "List built-in exam bodies available for typing practice.",
      inputSchema: z.object({}),
      execute: async () =>
        examBodies.map((exam) => ({
          id: exam.id,
          name: exam.name,
          posts: exam.posts,
          languages: exam.langs,
        })),
    }),

    listTypingPassages: tool({
      description:
        "List typing passages from the database (metadata and short preview only). Filter by exam id or language when useful.",
      inputSchema: z.object({
        examId: z.string().optional(),
        language: z.enum(["English", "Hindi"]).optional(),
        limit: z.number().int().min(1).max(50).optional(),
      }),
      execute: async ({ examId, language, limit }) => {
        const rows = await listTypingPassages();
        return rows
          .filter((row) => (!examId || row.examId === examId) && (!language || row.language === language))
          .slice(0, limit ?? 20)
          .map((row) => ({
            id: row.id,
            title: row.title,
            language: row.language,
            examId: row.examId ?? null,
            examName: examBodyName(row.examId),
            minutes: row.minutes ?? null,
            wordCount: wordsOf(row.text).length,
            preview: clip(row.text, 220),
          }));
      },
    }),

    getTypingPassage: tool({
      description: "Fetch one typing passage by id, including full text. Read-only.",
      inputSchema: z.object({
        id: z.string().min(1).describe("Passage id"),
      }),
      execute: async ({ id }) => {
        const row = (await listTypingPassages()).find((item) => item.id === id);
        if (!row) return { error: "Passage not found." };
        return {
          id: row.id,
          title: row.title,
          language: row.language,
          examId: row.examId ?? null,
          examName: examBodyName(row.examId),
          minutes: row.minutes ?? null,
          wordCount: wordsOf(row.text).length,
          text: clip(row.text, 8000),
        };
      },
    }),

    listStenoDictations: tool({
      description: "List steno dictations from the database (metadata and short preview).",
      inputSchema: z.object({
        topic: z.string().optional(),
        limit: z.number().int().min(1).max(50).optional(),
      }),
      execute: async ({ topic, limit }) => {
        const rows = await listStenoDictations();
        const needle = topic?.trim().toLowerCase();
        return rows
          .filter((row) => !needle || (row.topic || "").toLowerCase().includes(needle))
          .slice(0, limit ?? 20)
          .map((row) => ({
            id: row.id,
            title: row.title,
            topic: row.topic || "General",
            englishWordCount: wordsOf(row.english).length,
            hindiWordCount: wordsOf(row.hindi).length,
            preview: clip(row.english, 220),
          }));
      },
    }),

    getStenoDictation: tool({
      description: "Fetch one steno dictation by id, including English/Hindi bodies. Read-only.",
      inputSchema: z.object({
        id: z.string().min(1),
      }),
      execute: async ({ id }) => {
        const row = (await listStenoDictations()).find((item) => item.id === id);
        if (!row) return { error: "Dictation not found." };
        return {
          id: row.id,
          title: row.title,
          topic: row.topic || "General",
          english: clip(row.english, 8000),
          hindi: clip(row.hindi, 8000),
          englishWordCount: wordsOf(row.english).length,
          hindiWordCount: wordsOf(row.hindi).length,
        };
      },
    }),

    listPracticeOptions: tool({
      description: "List custom exam and dictation topic options stored in the database.",
      inputSchema: z.object({}),
      execute: async () => {
        const [exams, dictations] = await Promise.all([listCustomExams(), listCustomDictations()]);
        return {
          customExams: exams.map((item) => ({ id: item.id, name: item.name })),
          customDictationTopics: dictations.map((item) => ({ id: item.id, name: item.name })),
        };
      },
    }),

    getMyTypingProgress: tool({
      description: "Read the signed-in user's recent typing attempts (last 100) and the best and average shown on the Progress page. Take best and average only from summary; null means no attempt counts yet. Read-only.",
      inputSchema: z.object({
        limit: z.number().int().min(1).max(50).optional(),
      }),
      execute: async ({ limit }) => {
        const denied = requireUser(ctx);
        if (denied) return denied;
        const rows = await listTypingAttempts(ctx.userId!);
        return { summary: summarizeAttempts(rows), attempts: rows.slice(0, limit ?? 20) };
      },
    }),

    getMyStenoProgress: tool({
      description: "Read the signed-in user's recent steno attempts (last 100). Read-only.",
      inputSchema: z.object({
        limit: z.number().int().min(1).max(50).optional(),
      }),
      execute: async ({ limit }) => {
        const denied = requireUser(ctx);
        if (denied) return denied;
        const rows = await listStenoAttempts(ctx.userId!);
        return rows.slice(0, limit ?? 20);
      },
    }),

    getMyServices: tool({
      description: "Read the signed-in user's typing/steno service access and expiry. Read-only.",
      inputSchema: z.object({}),
      execute: async () => {
        const denied = requireUser(ctx);
        if (denied) return denied;
        return listServiceAccess(ctx.userId!);
      },
    }),

    getMyPayments: tool({
      description: "Read the signed-in user's recent payments (ids, amounts, products). Read-only.",
      inputSchema: z.object({
        limit: z.number().int().min(1).max(50).optional(),
      }),
      execute: async ({ limit }) => {
        const denied = requireUser(ctx);
        if (denied) return denied;
        const rows = await listPayments(ctx.userId!);
        return rows.slice(0, limit ?? 20).map((row) => ({
          paymentId: row.paymentId,
          orderId: row.orderId,
          productId: row.productId,
          amountInr: row.amount / 100,
          createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : row.createdAt,
        }));
      },
    }),
  };
}

export type AssistantTools = ReturnType<typeof createAssistantTools>;
