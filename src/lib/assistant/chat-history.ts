import type { UIMessage } from "ai";
import {
  CHAT_RETENTION_DAYS,
  slimChatMessages,
  type StoredChatMessage,
} from "@/lib/assistant/chat-messages";
import { getDb } from "@/lib/mongo";

export { CHAT_RETENTION_DAYS, slimChatMessages, storedToUiMessages } from "@/lib/assistant/chat-messages";
export type { StoredChatMessage } from "@/lib/assistant/chat-messages";

type ChatHistoryDoc = {
  userId: string;
  messages: StoredChatMessage[];
  updatedAt: Date;
  expiresAt: Date;
};

function retentionExpiry(from = new Date()) {
  return new Date(from.getTime() + CHAT_RETENTION_DAYS * 24 * 60 * 60 * 1000);
}

export async function loadChatHistory(userId: string): Promise<StoredChatMessage[]> {
  const db = await getDb();
  const row = await db.collection<ChatHistoryDoc>("chatHistories").findOne({ userId });
  if (!row) return [];
  if (row.expiresAt.getTime() <= Date.now()) {
    await db.collection("chatHistories").deleteOne({ userId });
    return [];
  }
  return Array.isArray(row.messages) ? row.messages : [];
}

export async function saveChatHistory(userId: string, messages: UIMessage[]) {
  const slim = slimChatMessages(messages);
  const db = await getDb();
  const now = new Date();
  if (slim.length === 0) {
    await db.collection("chatHistories").deleteOne({ userId });
    return;
  }
  await db.collection<ChatHistoryDoc>("chatHistories").updateOne(
    { userId },
    {
      $set: {
        userId,
        messages: slim,
        updatedAt: now,
        expiresAt: retentionExpiry(now),
      },
      $setOnInsert: { createdAt: now },
    },
    { upsert: true },
  );
}

export async function clearChatHistory(userId: string) {
  const db = await getDb();
  await db.collection("chatHistories").deleteOne({ userId });
}
