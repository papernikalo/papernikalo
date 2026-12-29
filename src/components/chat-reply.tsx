import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";

const plugins = [remarkGfm];

/** An AI reply as formatted text. react-markdown leaves raw HTML out unless a plugin turns it on. */
export function ChatReply({ text, busy }: { text: string; busy: boolean }) {
  if (!text) return busy ? <span role="status">Thinking…</span> : null;
  return (
    <div className="grid gap-2 break-words [&_a]:underline [&_a]:underline-offset-2 [&_code]:rounded [&_code]:bg-black/5 [&_code]:px-1 [&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-semibold [&_ol]:list-decimal [&_ol]:pl-5 [&_pre]:overflow-x-auto [&_td]:border [&_td]:border-[#D1D5DB] [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:border-[#D1D5DB] [&_th]:px-2 [&_th]:py-1 [&_th]:text-left [&_ul]:list-disc [&_ul]:pl-5">
      <Markdown
        remarkPlugins={plugins}
        components={{
          table: ({ children }) => (
            <div className="overflow-x-auto">
              <table className="border-collapse text-[13px]">{children}</table>
            </div>
          ),
        }}
      >
        {text}
      </Markdown>
    </div>
  );
}

export function ChatProblem({ message, onRetry, className }: { message: string; onRetry: () => void; className: string }) {
  return (
    <p role="alert" className={`flex items-center justify-between gap-3 bg-[#FEF2F2] text-[12px] text-[#991B1B] ${className}`}>
      {message}
      <button type="button" onClick={onRetry} className="min-h-8 shrink-0 font-semibold underline underline-offset-2">
        Try again
      </button>
    </p>
  );
}
