import type { Metadata } from "next";
import { AssistantChat } from "@/components/assistant-chat";
import { JsonLd } from "@/components/json-ld";
import { pageJsonLd, pageMetadata, publicPage } from "@/lib/seo";

const page = publicPage("/ask-ai");

export const metadata: Metadata = pageMetadata(page);

export default function AskAiPage() {
  return (
    <main className="flex h-[calc(100dvh-4.25rem)] min-h-0 flex-1 flex-col overflow-hidden">
      <JsonLd data={pageJsonLd(page)} />
      <AssistantChat variant="page" inputId="ask-ai-input" />
    </main>
  );
}
