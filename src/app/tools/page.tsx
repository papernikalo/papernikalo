import type { Metadata } from "next";
import { JsonLd } from "@/components/json-ld";
import { DocumentTools } from "@/components/tools/document-tools";
import { tools } from "@/lib/content";
import { tabByHref } from "@/lib/nav";
import { pageJsonLd, pageMetadata, publicPage } from "@/lib/seo";

const tab = tabByHref("/tools");
const page = publicPage("/tools");

export const metadata: Metadata = pageMetadata(page);

export default function ToolsPage() {
  return (
    <main className="flex-1 bg-[#F5F6F8] text-[#111827]">
      <JsonLd data={pageJsonLd(page)} />
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
        <div>
          <h1 className="mt-1.5 font-display text-[32px] font-bold sm:text-4xl">{page.title}</h1>
          <p className="mt-1.5 text-[15px] text-[#4B5563]">{tab.summary}</p>
        </div>
        <DocumentTools tools={tools} />
      </div>
    </main>
  );
}
