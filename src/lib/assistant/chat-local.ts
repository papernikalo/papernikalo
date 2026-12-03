import type { UIMessage } from "ai";
import { slimChatMessages, storedToUiMessages } from "@/lib/assistant/chat-messages";

function storageKey(userId: string) {
  return `papernikalo-chat-v1:${userId}`;
}

export function readLocalChat(userId: string): UIMessage[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(storageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { messages?: unknown };
    if (!Array.isArray(parsed.messages)) return [];
    return storedToUiMessages(slimChatMessages(parsed.messages as UIMessage[]));
  } catch {
    return [];
  }
}

export function writeLocalChat(userId: string, messages: UIMessage[]) {
  if (typeof window === "undefined") return;
  try {
    const slim = slimChatMessages(messages);
    if (!slim.length) {
      window.localStorage.removeItem(storageKey(userId));
      return;
    }
    window.localStorage.setItem(
      storageKey(userId),
      JSON.stringify({ updatedAt: Date.now(), messages: slim }),
    );
  } catch {
    // Ignore quota / private mode failures.
  }
}

export function clearLocalChat(userId: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(storageKey(userId));
  } catch {
    // Ignore.
  }
}
