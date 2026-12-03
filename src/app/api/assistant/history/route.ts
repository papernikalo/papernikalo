import { authFailure, authJson, readJson, rejectCrossSite } from "@/app/api/auth/http";
import {
  CHAT_RETENTION_DAYS,
  clearChatHistory,
  loadChatHistory,
  saveChatHistory,
  storedToUiMessages,
} from "@/lib/assistant/chat-history";
import { AuthError } from "@/lib/auth-config";
import { readCurrentUser } from "@/lib/auth";
import type { UIMessage } from "ai";

export async function GET(request: Request) {
  const blocked = rejectCrossSite(request);
  if (blocked) return blocked;

  try {
    const user = await readCurrentUser();
    if (!user) {
      return authJson({ messages: [], retentionDays: CHAT_RETENTION_DAYS, signedIn: false });
    }
    const stored = await loadChatHistory(user.userId);
    return authJson({
      messages: storedToUiMessages(stored),
      retentionDays: CHAT_RETENTION_DAYS,
      signedIn: true,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return authJson({ error: error.message }, error.status);
    }
    return authFailure(error, "Chat history could not be loaded.");
  }
}

export async function PUT(request: Request) {
  const blocked = rejectCrossSite(request);
  if (blocked) return blocked;

  try {
    const user = await readCurrentUser();
    if (!user) {
      throw new AuthError("Sign in to save chat history.", 401);
    }
    const body = (await readJson(request)) ?? {};
    const messages = body.messages;
    if (!Array.isArray(messages)) {
      throw new AuthError("Messages are required.", 400);
    }
    await saveChatHistory(user.userId, messages as UIMessage[]);
    return authJson({ ok: true });
  } catch (error) {
    if (error instanceof AuthError) {
      return authJson({ error: error.message }, error.status);
    }
    return authFailure(error, "Chat history could not be saved.");
  }
}

export async function DELETE(request: Request) {
  const blocked = rejectCrossSite(request);
  if (blocked) return blocked;

  try {
    const user = await readCurrentUser();
    if (!user) {
      throw new AuthError("Sign in to clear chat history.", 401);
    }
    await clearChatHistory(user.userId);
    return authJson({ ok: true });
  } catch (error) {
    if (error instanceof AuthError) {
      return authJson({ error: error.message }, error.status);
    }
    return authFailure(error, "Chat history could not be cleared.");
  }
}
