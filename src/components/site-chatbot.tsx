"use client";

import { useState } from "react";
import { textFromMessage, useAssistantThread } from "@/components/assistant-chat";
import { ChatProblem, ChatReply } from "@/components/chat-reply";

export function SiteChatbot() {
  const [open, setOpen] = useState(false);
  const { user, draft, setDraft, historyReady, listRef, endRef, messages, busy, last, waiting, problem, retry, stop, onSubmit } =
    useAssistantThread(open);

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
                      {mine ? <div className="whitespace-pre-wrap">{text}</div> : <ChatReply text={text} busy={busy} />}
                    </div>
                  );
                })}
                {waiting && last?.role === "user" ? <ChatReply text="" busy /> : null}
                <div ref={endRef} aria-hidden="true" className="h-px w-full shrink-0" />
              </div>
            )}
          </div>

          {problem ? (
            <ChatProblem message={problem} onRetry={retry} className="border-t border-[#FECACA] px-3 py-2" />
          ) : null}

          <form onSubmit={onSubmit} className="flex gap-2 border-t border-[#E3E7F3] p-3">
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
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
                disabled={!draft.trim()}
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
