import { gateway } from "ai";
import { AuthError } from "@/lib/auth-config";

/** Free-tier model on Vercel AI Gateway with tool calling. */
const DEFAULT_ASSISTANT_MODEL = "nvidia/nemotron-3.5-lightning-free";

export function qwenConfig() {
  const modelId =
    process.env.ASSISTANT_MODEL?.trim() ||
    process.env.QWEN_MODEL?.trim() ||
    DEFAULT_ASSISTANT_MODEL;
  const hasGatewayKey = Boolean(process.env.AI_GATEWAY_API_KEY?.trim());
  const onVercel = Boolean(process.env.VERCEL);
  return { modelId, hasGatewayKey, onVercel };
}

/** Assistant model via Vercel AI Gateway (AI_GATEWAY_API_KEY locally, OIDC on Vercel). */
export function qwenModel() {
  const { modelId } = qwenConfig();
  return gateway(modelId);
}

export function assertQwenConfigured() {
  const { hasGatewayKey, onVercel } = qwenConfig();
  if (!hasGatewayKey && !onVercel) {
    throw new AuthError("Chat is not available right now.", 503);
  }
}
