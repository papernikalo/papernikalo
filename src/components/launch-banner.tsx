import Link from "next/link";

export function LaunchBanner() {
  return (
    <div className="bg-[#16245C] text-white">
      <div className="mx-auto flex w-full max-w-[1200px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6 sm:py-3">
        <p className="flex min-w-0 flex-1 items-center gap-2 text-[12px] leading-snug sm:gap-2.5 sm:text-[15px]">
          <span className="inline-flex shrink-0 items-center rounded-full bg-[#F97316] px-2 py-0.5 text-[10px] font-bold tracking-[0.04em] text-[#16245C] uppercase sm:px-2.5 sm:py-1 sm:text-[12px]">
            Launch
          </span>
          <span className="min-w-0">
            <span className="sm:hidden">Sab tests + AI assistant free for everyone.</span>
            <span className="hidden sm:inline">
              Every typing test, steno dictation and the new AI assistant are{" "}
              <span className="font-bold">free for everyone</span>. No card, no catch.
            </span>
          </span>
        </p>
        <Link
          href="/typing"
          className="hidden shrink-0 text-[15px] font-semibold text-[#FDBA74] hover:text-white sm:inline"
        >
          Start practising
        </Link>
      </div>
    </div>
  );
}
