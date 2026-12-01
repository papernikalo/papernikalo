import { convertToModelMessages, stepCountIs, streamText, type UIMessage } from "ai";
import { authFailure, authJson, rejectCrossSite } from "@/app/api/auth/http";
import { assistantSystemPrompt } from "@/lib/assistant/prompt";
import { createAssistantTools } from "@/lib/assistant/tools";
import { AuthError } from "@/lib/auth-config";
import { readAccessUserId } from "@/lib/auth";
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

    const userId = await readAccessUserId();
    const tools = createAssistantTools({ userId });

    const result = streamText({
      model: qwenModel(),
      system: assistantSystemPrompt(userId),
      messages: await convertToModelMessages(messages),
      tools,
      stopWhen: stepCountIs(8),
      temperature: 0.3,
      maxRetries: 1,
      onError: ({ error }) => {
        console.error("chat failed", { model: qwenConfig().modelId, error });
      },
    });

    return result.toUIMessageStreamResponse();
  } catch (error) {
    if (error instanceof AuthError) {
      return authJson({ error: error.message }, error.status);
    }
    return authFailure(error, "Chat could not answer right now.");
  }
}
