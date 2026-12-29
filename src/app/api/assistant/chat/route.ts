import { convertToModelMessages, stepCountIs, streamText, type UIMessage } from "ai";
import { authFailure, authJson, rejectCrossSite } from "@/app/api/auth/http";
import { saveChatHistory } from "@/lib/assistant/chat-history";
import { assistantSystemPrompt, withReplyRules } from "@/lib/assistant/prompt";
import { createAssistantTools } from "@/lib/assistant/tools";
import { AuthError } from "@/lib/auth-config";
import { readCurrentUser } from "@/lib/auth";
import { assertQwenConfigured, qwenConfig, qwenModel } from "@/lib/qwen";

export const maxDuration = 120;

export async function POST(request: Request) {
  const blocked = rejectCrossSite(request);
  if (blocked) return blocked;

  try {
    const body = (await request.json()) as { messages?: UIMessage[] };
    const messages = body.messages;
    if (!Array.isArray(messages) || messages.length === 0) {
      return authJson({ error: "Send a message to start chat." }, 400);
    }

    assertQwenConfigured();

    const question =
      messages[messages.length - 1]?.parts?.map((part) => (part.type === "text" ? part.text : "")).join(" ") ?? "";
    const user = await readCurrentUser();
    const userId = user?.userId ?? null;
    const tools = createAssistantTools({ userId });

    const result = streamText({
      model: qwenModel(),
      system: assistantSystemPrompt(userId),
      messages: [
        ...(await convertToModelMessages(messages.slice(0, -1))),
        { role: "user", content: withReplyRules(question) },
      ],
      tools,
      stopWhen: stepCountIs(4),
      temperature: 0.3,
      maxRetries: 1,
      onError: ({ error }) => {
        console.error("chat failed", { model: qwenConfig().modelId, error });
      },
    });

    return result.toUIMessageStreamResponse({
      originalMessages: messages,
      onFinish: async ({ messages: next, isAborted, isCancelled }) => {
        if (!userId || isAborted || isCancelled) return;
        try {
          await saveChatHistory(userId, next);
        } catch (error) {
          console.error("chat history save failed", error);
        }
      },
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return authJson({ error: error.message }, error.status);
    }
    return authFailure(error, "Chat could not answer right now.");
  }
}
