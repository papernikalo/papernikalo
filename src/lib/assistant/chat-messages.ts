import type { UIMessage } from "ai";

export const CHAT_RETENTION_DAYS = 10;
const MAX_STORED_MESSAGES = 80;

export type StoredChatMessage = {
  id: string;
  role: "user" | "assistant";
  parts: { type: "text"; text: string }[];
};

function textParts(message: UIMessage) {
  return message.parts
    .filter((part): part is { type: "text"; text: string } => part.type === "text")
    .map((part) => ({ type: "text" as const, text: part.text }))
    .filter((part) => part.text.trim().length > 0);
}

/** Keep only user/assistant text turns so history stays small and reloadable. */
export function slimChatMessages(messages: UIMessage[]): StoredChatMessage[] {
  const slim: StoredChatMessage[] = [];
  for (const message of messages) {
    if (message.role !== "user" && message.role !== "assistant") continue;
    const parts = textParts(message);
    if (!parts.length) continue;
    slim.push({
      id: message.id,
      role: message.role,
      parts,
    });
  }
  return slim.slice(-MAX_STORED_MESSAGES);
}

export function storedToUiMessages(messages: StoredChatMessage[]): UIMessage[] {
  return messages.map((message) => ({
    id: message.id,
    role: message.role,
    parts: message.parts,
  }));
}
