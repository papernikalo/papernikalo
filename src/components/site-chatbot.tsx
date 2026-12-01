"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useEffect, useMemo, useRef, useState } from "react";

function textFromMessage(message: UIMessage) {
  return message.parts
    .filter((part): part is { type: "text"; text: string } => part.type === "text")
    .map((part) => part.text)
    .join("");
}

export function SiteChatbot() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/assistant/chat",
      }),
    [],
  );

  const { messages, sendMessage, status, error, stop, clearError } = useChat({
    transport,
  });

  const busy = status === "submitted" || status === "streaming";

  useEffect(() => {
    if (!open) return;
    const node = listRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages, open, busy]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    clearError();
    await sendMessage({ text });
  }

  return (
    <div className="fixed right-4 bottom-4 z-40 flex flex-col items-end gap-3 sm:right-6 sm:bottom-6">
      {open ? (
        <div className="flex h-[min(560px,70vh)] w-[min(380px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-[#E3E6EB] bg-white shadow-[0_16px_48px_rgba(17,24,39,0.16)]">
          <div className="flex items-center justify-between border-b border-[#E3E6EB] px-4 py-3">
            <div>
              <div className="text-sm font-semibold text-[#111827]">Chat</div>
              <div className="text-[12px] text-[#6B7280]">Ask about typing, steno, or tools</div>
            </div>
            <button
              type="button"
              aria-label="Close chat"
              onClick={() => setOpen(false)}
              className="grid h-8 w-8 place-items-center rounded-lg text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827]"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>

          <div ref={listRef} className="flex flex-1 flex-col gap-2.5 overflow-y-auto bg-[#F6F7F9] p-3">
            {messages.length === 0 ? (
              <p className="m-auto max-w-[240px] text-center text-[13px] leading-5 text-[#6B7280]">
                Ask about exams, passages, dictation speeds, or your saved results.
              </p>
            ) : null}
            {messages.map((message) => {
              const text = textFromMessage(message);
              const mine = message.role === "user";
              return (
                <div
                  key={message.id}
                  className={
                    mine
                      ? "ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-[#C2410C] px-3 py-2 text-[14px] leading-5 text-white"
                      : "mr-auto max-w-[85%] rounded-2xl rounded-bl-md border border-[#E3E6EB] bg-white px-3 py-2 text-[14px] leading-5 text-[#111827]"
                  }
                >
                  <div className="whitespace-pre-wrap">{text || (busy && !mine ? "…" : "")}</div>
                </div>
              );
            })}
          </div>

          {error ? (
            <p className="border-t border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[12px] text-[#991B1B]">{error.message}</p>
          ) : null}

          <form onSubmit={onSubmit} className="flex gap-2 border-t border-[#E3E6EB] p-3">
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Message…"
              className="h-10 min-w-0 flex-1 rounded-xl border border-[#D1D5DB] bg-white px-3 text-sm outline-none focus:border-[#C2410C]"
              disabled={busy}
            />
            {busy ? (
              <button
                type="button"
                onClick={() => stop()}
                className="h-10 rounded-xl border border-[#D1D5DB] px-3 text-sm font-semibold text-[#111827]"
              >
                Stop
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                className="h-10 rounded-xl bg-[#C2410C] px-3.5 text-sm font-semibold text-white disabled:opacity-40"
              >
                Send
              </button>
            )}
          </form>
        </div>
      ) : null}

      <button
        type="button"
        aria-expanded={open}
        aria-label={open ? "Close chat" : "Open chat"}
        onClick={() => setOpen((current) => !current)}
        className="grid h-14 w-14 place-items-center rounded-full bg-[#C2410C] text-white shadow-[0_10px_28px_rgba(194,65,12,0.35)] transition hover:bg-[#9A3412]"
      >
        {open ? (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        ) : (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z" />
          </svg>
        )}
      </button>
    </div>
  );
}
