export function PageFrame({
  title,
  summary,
  children,
}: {
  title: string;
  summary: string;
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-6 px-4 py-8 pb-16 text-[#111827] sm:gap-8 sm:px-6 sm:py-14 sm:pb-[72px]">
      <header className="flex max-w-[760px] flex-col gap-2.5 sm:gap-3">
        <h1 className="font-display text-[32px] leading-[1.1] font-bold tracking-tight sm:text-4xl md:text-5xl">
          {title}
        </h1>
        <p className="text-base leading-[1.6] text-[#4B5563] sm:text-lg">{summary}</p>
      </header>
      <div className="min-w-0">{children}</div>
    </main>
  );
}
