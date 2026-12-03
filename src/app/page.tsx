import type { Metadata } from "next";
import Link from "next/link";
import { HomeAiPreview } from "@/components/home-ai-preview";
import { JsonLd } from "@/components/json-ld";
import { pageJsonLd, pageMetadata, publicPage } from "@/lib/seo";

const page = publicPage("/");

export const metadata: Metadata = pageMetadata(page);

const metaBits = [
  {
    strong: "5 / 10 / 15 min",
    mobileStrong: "5/10/15 min",
    rest: "typing tests",
    mobileRest: "typing tests",
  },
  {
    strong: "400 & 840-word",
    mobileStrong: "400 & 840",
    rest: "dictations",
    mobileRest: "word dictations",
  },
  {
    strong: "AI help",
    mobileStrong: "AI help",
    rest: "for doubts",
    mobileRest: "24×7 doubts",
  },
] as const;

export default function Home() {
  return (
    <main className="flex-1 bg-[#F6F7FB] text-[#16245C]">
      <JsonLd data={pageJsonLd(page)} />
      <section className="mx-auto grid w-full max-w-[1200px] gap-8 px-4 py-8 pb-14 sm:gap-10 sm:px-6 sm:py-10 sm:pb-16 lg:grid-cols-2 lg:items-start lg:gap-12 lg:py-12 lg:pb-20">
        <div className="flex flex-col gap-4 sm:gap-5 lg:pt-4">
          <span className="inline-flex w-fit items-center rounded-full bg-[#FFEDD5] px-3 py-1.5 text-[13px] font-bold text-[#9A3412] sm:px-3.5 sm:py-2 sm:text-[14px]">
            Ab sab kuch FREE hai
          </span>

          <h1 className="font-display text-[34px] leading-[1.08] font-extrabold tracking-tight sm:text-[52px] lg:text-[60px] lg:leading-[1.05]">
            Practice like the real exam.
            <span className="mt-1 block text-[#1D4ED8]">Pay nothing.</span>
          </h1>

          <p className="max-w-[560px] text-[16px] leading-[1.55] text-[#3B4A7A] sm:text-[19px]">
            <span className="sm:hidden">
              Typing tests for SSC, Delhi High Court and AIIMS. Steno dictation from Lok Sabha,
              Rajya Sabha, Legal and KC passages.
            </span>
            <span className="hidden sm:inline">
              Typing tests for SSC, Delhi High Court and AIIMS. Steno dictation at multiple speeds
              from Lok Sabha, Rajya Sabha, Legal and KC passages. Open to every student.
            </span>
          </p>

          <div className="grid grid-cols-1 gap-3 pt-1 min-[420px]:grid-cols-2 sm:flex sm:flex-wrap">
            <Link
              href="/typing"
              className="inline-flex items-center justify-center rounded-xl bg-[#F97316] px-5 py-3.5 text-[16px] font-bold text-[#16245C] hover:bg-[#EA580C] sm:px-7 sm:py-4 sm:text-[17px]"
            >
              Start typing test
            </Link>
            <Link
              href="/steno"
              className="inline-flex items-center justify-center rounded-xl border-[1.5px] border-[#C7CEE6] bg-white px-5 py-3.5 text-[16px] font-semibold text-[#16245C] hover:border-[#16245C] sm:px-7 sm:py-4 sm:text-[17px]"
            >
              Try steno dictation
            </Link>
          </div>

          <ul className="mt-1 grid grid-cols-3 gap-2 text-center text-[12px] text-[#3B4A7A] sm:mt-2 sm:flex sm:flex-wrap sm:gap-x-5 sm:gap-y-2 sm:text-left sm:text-[14px]">
            {metaBits.map((bit) => (
              <li key={bit.strong} className="min-w-0 sm:min-w-fit">
                <span className="block font-bold text-[#16245C] sm:inline">
                  <span className="sm:hidden">{bit.mobileStrong}</span>
                  <span className="hidden sm:inline">{bit.strong}</span>
                </span>{" "}
                <span className="sm:inline">
                  <span className="sm:hidden">{bit.mobileRest}</span>
                  <span className="hidden sm:inline">{bit.rest}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <HomeAiPreview />
      </section>
    </main>
  );
}
