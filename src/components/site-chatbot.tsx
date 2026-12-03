"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { readLocalChat, writeLocalChat } from "@/lib/assistant/chat-local";

function textFromMessage(message: UIMessage) {
  return message.parts
    .filter((part): part is { type: "text"; text: string } => part.type === "text")
    .map((part) => part.text)
    .join("");
}

async function persistHistory(messages: UIMessage[]) {
  try {
    await fetch("/api/assistant/history", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages }),
    });
  } catch {
    // Keep chatting even if history save fails.
  }
}

export function SiteChatbot() {
  const { user, ready } = useAuth();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [historyReady, setHistoryReady] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const loadedForUser = useRef<string | null>(null);
  const userRef = useRef(user);
  userRef.current = user;

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/assistant/chat",
      }),
    [],
  );

  const { messages, setMessages, sendMessage, status, error, stop, clearError } = useChat({
    transport,
    onFinish: ({ messages: next, isAbort, isError }) => {
      const signedIn = userRef.current;
      if (!signedIn || isAbort || isError) return;
      writeLocalChat(signedIn.userId, next);
      void persistHistory(next);
    },
  });

  const busy = status === "submitted" || status === "streaming";

  function scrollToLatest() {
    const list = listRef.current;
    if (!list) return;
    list.scrollTop = list.scrollHeight;
    endRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  useEffect(() => {
    if (!ready) return;

    if (!user) {
      loadedForUser.current = null;
      setHistoryReady(true);
      return;
    }

    if (loadedForUser.current === user.userId) {
      setHistoryReady(true);
      return;
    }

    let cancelled = false;
    setHistoryReady(false);

    const local = readLocalChat(user.userId);
    if (local.length) {
      setMessages(local);
    }

    void fetch("/api/assistant/history")
      .then(async (response) => {
        if (!response.ok) return;
        const body = (await response.json()) as { messages?: UIMessage[] };
        if (cancelled) return;
        if (Array.isArray(body.messages) && body.messages.length) {
          setMessages(body.messages);
          writeLocalChat(user.userId, body.messages);
        }
        loadedForUser.current = user.userId;
      })
      .catch(() => {
        if (!cancelled && local.length) loadedForUser.current = user.userId;
      })
      .finally(() => {
        if (!cancelled) setHistoryReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, [ready, user, setMessages]);

  useEffect(() => {
    if (!user || busy || messages.length === 0) return;
    if (loadedForUser.current !== user.userId && !historyReady) return;
    writeLocalChat(user.userId, messages);
  }, [messages, busy, user, historyReady]);

  useEffect(() => {
    if (!open || messages.length === 0) return;
    let cancelled = false;
    const run = () => {
      if (!cancelled) scrollToLatest();
    };
    const frame = requestAnimationFrame(() => {
      requestAnimationFrame(run);
    });
    const t1 = window.setTimeout(run, 0);
    const t2 = window.setTimeout(run, 120);
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [messages, open, busy, historyReady]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    clearError();
    await sendMessage({ text });
  }

  return (
    <div className="fixed right-3 bottom-3 z-40 flex flex-col items-end gap-3 sm:right-6 sm:bottom-6">
      {open ? (
        <div className="flex h-[min(520px,72vh)] w-[min(380px,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-[20px] border border-[#E3E7F3] bg-white shadow-[0_24px_60px_rgba(22,36,92,0.18)] sm:h-[min(560px,70vh)]">
          <div className="flex items-start justify-between gap-3 bg-[#1D4ED8] px-4 py-3.5 text-white">
            <div>
              <div className="text-[15px] font-bold tracking-tight">PaperNikalo AI</div>
              <div className="mt-0.5 text-[12px] text-blue-100">
                Typing, steno ya exam ka koi bhi doubt pucho
              </div>
            </div>
            <button
              type="button"
              aria-label="Close chat"
              onClick={() => setOpen(false)}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-blue-100 hover:bg-white/10 hover:text-white"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>

          <div ref={listRef} className="flex flex-1 flex-col overflow-y-auto bg-[#F8FAFF]">
            {messages.length === 0 ? (
              <p className="m-auto max-w-[240px] px-3 py-6 text-center text-[13px] leading-5 text-[#3B4A7A]">
                {!historyReady
                  ? "Loading chat…"
                  : `Ask about exams, passages, dictation speeds, or your saved results.${
                      user ? "" : " Sign in to keep chats for 10 days."
                    }`}
              </p>
            ) : (
              <div className="mt-auto flex flex-col gap-2.5 p-3">
                {messages.map((message) => {
                  const text = textFromMessage(message);
                  const mine = message.role === "user";
                  return (
                    <div
                      key={message.id}
                      className={
                        mine
                          ? "ml-auto max-w-[85%] shrink-0 rounded-2xl rounded-br-sm bg-[#16245C] px-3 py-2 text-[14px] leading-5 text-white"
                          : "mr-auto max-w-[85%] shrink-0 rounded-2xl rounded-bl-sm border border-[#E3E7F3] bg-white px-3 py-2 text-[14px] leading-5 text-[#16245C]"
                      }
                    >
                      <div className="whitespace-pre-wrap">{text || (busy && !mine ? "…" : "")}</div>
                    </div>
                  );
                })}
                <div ref={endRef} aria-hidden="true" className="h-px w-full shrink-0" />
              </div>
            )}
          </div>

          {error ? (
            <p className="border-t border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[12px] text-[#991B1B]">{error.message}</p>
          ) : null}

          <form onSubmit={onSubmit} className="flex gap-2 border-t border-[#E3E7F3] p-3">
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Ask anything about your exam…"
              className="h-11 min-w-0 flex-1 rounded-xl border-[1.5px] border-[#C7CEE6] bg-white px-3 text-sm text-[#16245C] outline-none placeholder:text-[#8B93B0] focus:border-[#1D4ED8]"
              disabled={busy}
            />
            {busy ? (
              <button
                type="button"
                onClick={() => stop()}
                className="h-11 rounded-xl border border-[#C7CEE6] px-3 text-sm font-semibold text-[#16245C]"
              >
                Stop
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                aria-label="Send"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#F97316] text-[#16245C] disabled:opacity-40"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            )}
          </form>
        </div>
      ) : null}

      <button
        type="button"
        aria-expanded={open}
        aria-label={open ? "Close chat" : "Open PaperNikalo AI"}
        onClick={() => setOpen((current) => !current)}
        className="grid h-14 w-14 place-items-center rounded-full bg-[#1D4ED8] text-white shadow-[0_12px_28px_rgba(29,78,216,0.35)] transition hover:bg-[#1E40AF]"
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
