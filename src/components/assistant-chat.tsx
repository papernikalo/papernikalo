"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { useAuth } from "@/components/auth-provider";
import { ChatProblem, ChatReply } from "@/components/chat-reply";
import { readLocalChat, writeLocalChat } from "@/lib/assistant/chat-local";

const REPLY_TIMEOUT_MS = 40_000;

const suggestions = [
  {
    title: "Practice plan",
    prompt: "Mera practice plan banao",
  },
  {
    title: "DHC typing rules",
    prompt: "DHC typing rules kya hain?",
  },
  {
    title: "Error counting",
    prompt: "Error kaise count hote hain?",
  },
  {
    title: "Steno speed",
    prompt: "Steno mein 80 se 100 WPM tak speed kaise badhaun?",
  },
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
] as const;

export function textFromMessage(message: UIMessage) {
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

/** `visible` is false while the floating chat is closed, so opening it scrolls to the latest message. */
export function useAssistantThread(visible = true) {
  const { user, ready } = useAuth();
  const [draft, setDraft] = useState("");
  const [historyReady, setHistoryReady] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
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

  const [timedOut, setTimedOut] = useState(false);
  const { messages, setMessages, sendMessage, regenerate, status, error, stop, clearError } = useChat({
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
  const last = messages[messages.length - 1];
  const waiting = busy && !(last?.role === "assistant" && textFromMessage(last));
  const problem = timedOut
    ? "The reply is taking too long."
    : error
      ? "The reply could not be loaded."
      : "";

  useEffect(() => {
    if (!waiting) return;
    const timer = window.setTimeout(() => {
      setTimedOut(true);
      void stop();
    }, REPLY_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [waiting, stop]);

  function retry() {
    setTimedOut(false);
    clearError();
    void regenerate();
  }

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
    if (!visible || !hasRealChat) return;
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
  }, [messages, busy, historyReady, hasRealChat, visible]);

  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [draft]);

  async function ask(prompt: string) {
    const text = prompt.trim();
    if (!text || busy) return;
    setDraft("");
    setTimedOut(false);
    clearError();
    await sendMessage({ text });
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    await ask(draft);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void ask(draft);
    }
  }

  return {
    user,
    ready,
    draft,
    setDraft,
    historyReady,
    listRef,
    endRef,
    textareaRef,
    messages,
    busy,
    hasRealChat,
    last,
    waiting,
    problem,
    retry,
    stop,
    ask,
    onSubmit,
    onKeyDown,
  };
}

function AiMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full bg-[#1D4ED8] text-[11px] font-bold text-white ${className}`}
      aria-hidden="true"
    >
      AI
    </span>
  );
}

export function AssistantChat({
  variant = "card",
  inputId = "assistant-ask",
}: {
  variant?: "card" | "page";
  inputId?: string;
}) {
  const chat = useAssistantThread();

  if (variant === "page") {
    return <AskAiPageChat inputId={inputId} chat={chat} />;
  }

  return <HomeCardChat inputId={inputId} chat={chat} />;
}

function AskAiPageChat({
  inputId,
  chat,
}: {
  inputId: string;
  chat: ReturnType<typeof useAssistantThread>;
}) {
  const {
    user,
    ready,
    draft,
    setDraft,
    historyReady,
    listRef,
    endRef,
    textareaRef,
    messages,
    busy,
    hasRealChat,
    last,
    waiting,
    problem,
    retry,
    stop,
    ask,
    onSubmit,
    onKeyDown,
  } = chat;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col bg-[#F7F7F8]">
      <div
        ref={listRef}
        className="min-h-0 flex-1 overflow-y-auto pb-[calc(7.5rem+env(safe-area-inset-bottom))]"
      >
        {!historyReady && user ? (
          <div className="grid h-full place-items-center px-4 text-sm text-[#6B7280]">Loading chat…</div>
        ) : hasRealChat ? (
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
            {messages.map((message) => {
              const text = textFromMessage(message);
              const mine = message.role === "user";
              if (mine) {
                return (
                  <div key={message.id} className="flex justify-end">
                    <div className="max-w-[85%] rounded-[22px] bg-[#E8E8EA] px-4 py-2.5 text-[15px] leading-6 text-[#0D0D0D] sm:max-w-[75%]">
                      <div className="whitespace-pre-wrap">{text}</div>
                    </div>
                  </div>
                );
              }
              return (
                <div key={message.id} className="flex gap-3">
                  <AiMark className="mt-0.5 h-8 w-8 text-[12px]" />
                  <div className="min-w-0 flex-1 pt-1 text-[15px] leading-7 text-[#0D0D0D]">
                    <ChatReply text={text} busy={busy} />
                  </div>
                </div>
              );
            })}
            {waiting && last?.role === "user" ? <ChatReply text="" busy /> : null}
            <div ref={endRef} aria-hidden="true" className="h-px w-full shrink-0" />
          </div>
        ) : (
          <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col justify-center gap-8 px-4 py-10 pb-8 sm:px-6">
            <div className="flex flex-col items-center gap-3 text-center">
              <AiMark className="h-12 w-12 text-[15px]" />
              <h1 className="font-display text-[28px] font-semibold tracking-tight text-[#0D0D0D] sm:text-[34px]">
                What can I help with?
              </h1>
              <p className="max-w-md text-[15px] leading-6 text-[#6B7280]">
                Typing rules, steno speeds, mistake counting, or a practice plan — ask in English or
                Hindi.
                {ready && !user ? " Sign in to keep chats for 10 days." : null}
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {suggestions.map((item) => (
                <button
                  key={item.prompt}
                  type="button"
                  onClick={() => void ask(item.prompt)}
                  disabled={busy}
                  className="rounded-2xl border border-[#E5E5E5] bg-white px-4 py-4 text-left transition hover:bg-[#F3F3F3] disabled:opacity-50"
                >
                  <div className="text-[14px] font-semibold text-[#0D0D0D]">{item.title}</div>
                  <div className="mt-1 text-[13px] leading-5 text-[#6B7280]">{item.prompt}</div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E8E8EA]/80 bg-[#F7F7F8]/95 px-3 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:px-6">
        <form onSubmit={onSubmit} className="mx-auto w-full max-w-3xl">
          {problem ? <ChatProblem message={problem} onRetry={retry} className="mb-2 rounded-xl px-3 py-2" /> : null}
          <div className="rounded-[28px] border border-[#E5E5E5] bg-white px-3 py-2 shadow-[0_8px_30px_rgba(0,0,0,0.06)] focus-within:border-[#D1D5DB]">
            <label htmlFor={inputId} className="sr-only">
              Message PaperNikalo AI
            </label>
            <textarea
              id={inputId}
              ref={textareaRef}
              value={draft}
              rows={1}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Ask anything about typing, steno, or exams…"
              className="max-h-40 min-h-[44px] w-full resize-none bg-transparent px-2 py-2.5 text-[15px] leading-6 text-[#0D0D0D] outline-none placeholder:text-[#9CA3AF]"
            />
            <div className="flex items-center justify-between gap-2 px-1 pb-1">
              <span className="text-[11px] text-[#9CA3AF]">Enter to send · Shift+Enter for new line</span>
              {busy ? (
                <button
                  type="button"
                  onClick={() => stop()}
                  className="rounded-full bg-[#0D0D0D] px-3.5 py-1.5 text-[13px] font-medium text-white"
                >
                  Stop
                </button>
              ) : (
                <button
                  type="submit"
                  aria-label="Send message"
                  disabled={!draft.trim()}
                  className="grid h-9 w-9 place-items-center rounded-full bg-[#0D0D0D] text-white disabled:bg-[#E5E5E5] disabled:text-[#9CA3AF]"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
                    <path d="M12 19V5M5 12l7-7 7 7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

function HomeCardChat({
  inputId,
  chat,
}: {
  inputId: string;
  chat: ReturnType<typeof useAssistantThread>;
}) {
  const {
    user,
    ready,
    draft,
    setDraft,
    historyReady,
    listRef,
    endRef,
    messages,
    busy,
    hasRealChat,
    last,
    waiting,
    problem,
    retry,
    stop,
    ask,
    onSubmit,
  } = chat;

  return (
    <aside className="flex min-h-[420px] max-h-[min(560px,70vh)] flex-col overflow-hidden rounded-[20px] bg-white shadow-[0_24px_60px_rgba(22,36,92,0.14)] sm:min-h-0 sm:max-h-[min(640px,78vh)]">
      <div className="bg-[#1D4ED8] px-4 py-4 text-white sm:px-[22px] sm:py-[18px]">
        <div className="text-[16px] font-bold tracking-tight sm:text-[17px]">NEW · PaperNikalo AI</div>
        <p className="mt-1 text-[13px] leading-snug text-blue-100 sm:text-[14px]">
          Typing, steno ya exam ka koi bhi doubt pucho
          {ready && !user ? " · Sign in to keep chats for 10 days." : null}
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
                  {mine ? <div className="whitespace-pre-wrap">{text}</div> : <ChatReply text={text} busy={busy} />}
                </div>
              );
            })}
            {waiting && last?.role === "user" ? <ChatReply text="" busy /> : null}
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
              {suggestions.slice(0, 3).map((item) => (
                <button
                  key={item.prompt}
                  type="button"
                  onClick={() => void ask(item.prompt)}
                  disabled={busy}
                  className="rounded-full border border-[#C7CEE6] bg-white px-3 py-2 text-[13px] font-medium text-[#16245C] hover:border-[#16245C] disabled:opacity-50"
                >
                  {item.prompt}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      {problem ? (
        <ChatProblem message={problem} onRetry={retry} className="border-t border-[#FECACA] px-4 py-2 sm:px-[22px]" />
      ) : null}

      <form
        onSubmit={onSubmit}
        className="flex items-center gap-2 border-t border-[#E3E7F3] px-4 py-3 sm:gap-2.5 sm:px-[22px] sm:py-4"
      >
        <label htmlFor={inputId} className="sr-only">
          Ask PaperNikalo AI
        </label>
        <input
          id={inputId}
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
