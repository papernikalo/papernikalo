"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth-provider";
import { readLocalChat, writeLocalChat } from "@/lib/assistant/chat-local";

const suggestions = [
  "Mera practice plan banao",
  "DHC typing rules",
  "Error kaise count hote hain?",
] as const;

const demoThread = [
  {
    id: "demo-user",
    role: "user" as const,
    text: "Steno mein 80 se 100 WPM tak speed kaise badhaun?",
  },
  {
    id: "demo-assistant",
    role: "assistant" as const,
    text: "Roz ek 400-word dictation lower speed par likho, phir wahi passage next speed par. Main aapke liye aaj ka practice plan bana deta hoon.",
  },
];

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

export function HomeAiPreview() {
  const { user, ready } = useAuth();
  const [draft, setDraft] = useState("");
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
  const hasRealChat = messages.length > 0;

  useEffect(() => {
    if (!ready) return;

    if (!user) {
      loadedForUser.current = null;
      setMessages([]);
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
    if (!hasRealChat) return;
    const list = listRef.current;
    if (!list) return;
    const run = () => {
      list.scrollTop = list.scrollHeight;
      endRef.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
    };
    const frame = requestAnimationFrame(() => requestAnimationFrame(run));
    const t1 = window.setTimeout(run, 0);
    const t2 = window.setTimeout(run, 120);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [messages, busy, historyReady, hasRealChat]);

  async function ask(prompt: string) {
    const text = prompt.trim();
    if (!text || busy) return;
    setDraft("");
    clearError();
    await sendMessage({ text });
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    await ask(draft);
  }

  return (
    <aside className="flex min-h-[420px] max-h-[min(560px,70vh)] flex-col overflow-hidden rounded-[20px] bg-white shadow-[0_24px_60px_rgba(22,36,92,0.14)] sm:min-h-0 sm:max-h-[min(640px,78vh)]">
      <div className="bg-[#1D4ED8] px-4 py-4 text-white sm:px-[22px] sm:py-[18px]">
        <div className="text-[16px] font-bold tracking-tight sm:text-[17px]">NEW · PaperNikalo AI</div>
        <p className="mt-1 text-[13px] leading-snug text-blue-100 sm:text-[14px]">
          Typing, steno ya exam ka koi bhi doubt pucho
        </p>
      </div>

      <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto bg-[#F8FAFF] px-4 py-4 sm:px-[22px] sm:py-[22px]">
        {!historyReady && user ? (
          <p className="text-center text-[13px] text-[#3B4A7A]">Loading chat…</p>
        ) : hasRealChat ? (
          <div className="flex flex-col gap-3">
            {messages.map((message) => {
              const text = textFromMessage(message);
              const mine = message.role === "user";
              return (
                <div
                  key={message.id}
                  className={
                    mine
                      ? "ml-auto max-w-[92%] rounded-2xl rounded-br-sm bg-[#16245C] px-4 py-3 text-[15px] leading-snug text-white"
                      : "mr-auto max-w-[95%] rounded-2xl rounded-bl-sm bg-white px-4 py-3 text-[15px] leading-snug text-[#16245C]"
                  }
                >
                  <div className="whitespace-pre-wrap">{text || (busy && !mine ? "…" : "")}</div>
                </div>
              );
            })}
            <div ref={endRef} aria-hidden="true" className="h-px w-full shrink-0" />
          </div>
        ) : (
          <>
            {demoThread.map((message) => (
              <div
                key={message.id}
                className={
                  message.role === "user"
                    ? "ml-auto max-w-[92%] rounded-2xl rounded-br-sm bg-[#16245C] px-4 py-3 text-[15px] leading-snug text-white"
                    : "mt-3 max-w-[95%] rounded-2xl rounded-bl-sm bg-white px-4 py-3 text-[15px] leading-snug text-[#16245C]"
                }
              >
                {message.text}
              </div>
            ))}
            <div className="mt-4 flex flex-wrap gap-2">
              {suggestions.map((label) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => void ask(label)}
                  disabled={busy}
                  className="rounded-full border border-[#C7CEE6] bg-white px-3 py-2 text-[13px] font-medium text-[#16245C] hover:border-[#16245C] disabled:opacity-50"
                >
                  {label}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {error ? (
        <p className="border-t border-[#FECACA] bg-[#FEF2F2] px-[22px] py-2 text-[12px] text-[#991B1B]">
          {error.message}
        </p>
      ) : null}

      <form
        onSubmit={onSubmit}
        className="flex items-center gap-2 border-t border-[#E3E7F3] px-4 py-3 sm:gap-2.5 sm:px-[22px] sm:py-4"
      >
        <label htmlFor="home-ask" className="sr-only">
          Ask PaperNikalo AI
        </label>
        <input
          id="home-ask"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Ask your own doubt"
          disabled={busy}
          className="h-11 min-w-0 flex-1 rounded-xl border-[1.5px] border-[#C7CEE6] bg-white px-3 text-[15px] text-[#16245C] outline-none placeholder:text-[#8B93B0] focus:border-[#1D4ED8] disabled:opacity-60 sm:h-12 sm:px-3.5"
        />
        {busy ? (
          <button
            type="button"
            onClick={() => stop()}
            className="h-11 shrink-0 rounded-xl border border-[#C7CEE6] px-3 text-sm font-semibold text-[#16245C] sm:h-12"
          >
            Stop
          </button>
        ) : (
          <button
            type="submit"
            aria-label="Send"
            disabled={!draft.trim()}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#F97316] text-[#16245C] hover:bg-[#EA580C] disabled:opacity-40 sm:h-12 sm:w-12"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )}
      </form>
    </aside>
  );
}
