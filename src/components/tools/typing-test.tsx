"use client";

import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import Link from "next/link";
import { AppSelect } from "@/components/app-select";
import { useAuth } from "@/components/auth-provider";
import { LeaveGuard } from "@/components/leave-guard";
import { ConfirmStartDialog, SignInModal } from "@/components/start-dialogs";
import { useTestChrome } from "@/components/test-chrome";
import { typingWordsPerMinute } from "@/lib/content-fields";
import { examBodies, type ExamChoice } from "@/lib/exam-bodies";
import { usePracticeCatalog, usePracticeReady } from "@/lib/practice-catalog";
import type { TypingPassage } from "@/lib/typing-passages";
import { clearLocalDraft, writeLocalDraft } from "@/lib/local-draft";
import { parseTypingAttempt } from "@/lib/typing-progress";
import {
  MISTAKE_LIMIT,
  formatClock,
  scoreAttempt,
  wordsOf,
  type AlignedWord,
  type TypingScore,
} from "@/lib/typing-score";

const WORD_PENDING = "text-[#6B7280]";
const WORD_OK = "text-[#166534]";
const WORD_BAD = "bg-[#FEF2F2] text-[#B91C1C] underline decoration-2 underline-offset-4";
const WORD_CURRENT = "rounded bg-[#FFE4D6] px-[3px] text-[#111827]";

const durationChoices = [
  { value: "300", label: "5 min" },
  { value: "600", label: "10 min" },
  { value: "900", label: "15 min" },
];

const TYPING_DRAFT_KEY = "papernikalo-typing-draft";

function passageFits(item: TypingPassage, examId: string) {
  if (item.examId && item.examId !== examId) return false;
  return true;
}

export function TypingExam() {
  const catalog = usePracticeCatalog();
  const passagesReady = usePracticeReady();
  const exams = useMemo(() => {
    const extra = catalog.exams.filter((item) => !examBodies.some((built) => built.id === item.id));
    return [...examBodies, ...extra];
  }, [catalog.exams]);
  return <TypingTest passages={catalog.typing} passagesReady={passagesReady} exams={exams} />;
}

export function TypingTest({
  passages = [],
  passagesReady = true,
  exams = examBodies,
}: {
  passages?: TypingPassage[];
  passagesReady?: boolean;
  exams?: readonly ExamChoice[];
}) {
  const [phase, setPhase] = useState<"setup" | "test" | "result">("setup");
  const [examId, setExamId] = useState("dhc");
  const [language, setLanguage] = useState("English");
  const [passageChoice, setPassageChoice] = useState("random");
  const [passageId, setPassageId] = useState("0");
  const [duration, setDuration] = useState("600");
  const [allowBackspace, setAllowBackspace] = useState(true);
  const [highlight, setHighlight] = useState(false);
  const [paused, setPaused] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);
  const [result, setResult] = useState<TypingScore | null>(null);
  const keystrokes = useRef(0);
  const settled = useRef(false);
  const typedRef = useRef("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const typedPaint = useRef(0);
  const passageRef = useRef<HTMLDivElement>(null);
  const wordNodesRef = useRef<HTMLElement[]>([]);
  const paintState = useRef({ completed: 0, current: 0, correct: 0 });
  const typedWordsCache = useRef({ text: "", words: [] as string[] });
  const liveRefs = useRef({
    speed: null as HTMLSpanElement | null,
    accuracy: null as HTMLSpanElement | null,
    words: null as HTMLSpanElement | null,
    progress: null as HTMLDivElement | null,
  });
  const startedAtRef = useRef<number | null>(null);
  const highlightRef = useRef(highlight);
  const durationRef = useRef(Number(duration));
  const resultRef = useRef<HTMLDivElement>(null);
  const { user, ready } = useAuth();
  const [saveNote, setSaveNote] = useState("");
  const [gate, setGate] = useState<"closed" | "sign-in" | "confirm">("closed");
  const pendingFinish = useRef<{ fromTimer?: boolean } | null>(null);
  const pausedForSignIn = useRef(false);
  const pauseStarted = useRef<number | null>(null);
  const requestFinishRef = useRef<(options?: { fromTimer?: boolean }) => void>(() => {});
  const signedIn = Boolean(user);
  const passageChoices = [
    { value: "random", label: "Random passage" },
    ...passages.flatMap((item, index) =>
      passageFits(item, examId)
        ? [{ value: String(index), label: item.title }]
        : [],
    ),
  ];
  const exam = exams.find((item) => item.id === examId) ?? examBodies[2];
  useTestChrome(phase === "test");

  useEffect(() => {
    if (passageChoice === "random") return;
    const item = passages[Number(passageChoice)];
    if (!item || !passageFits(item, examId)) setPassageChoice("random");
  }, [examId, passageChoice, passages]);

  useEffect(() => {
    if (phase !== "test") {
      clearLocalDraft(TYPING_DRAFT_KEY);
      return;
    }
    const handle = window.setInterval(() => {
      writeLocalDraft(
        TYPING_DRAFT_KEY,
        JSON.stringify({
          typed: typedRef.current,
          passageId,
          examId,
          language,
          duration,
          allowBackspace,
        }),
      );
    }, 2000);
    return () => window.clearInterval(handle);
  }, [phase, passageId, examId, language, duration, allowBackspace]);

  const passage = useMemo(() => {
    const fitting = passages.filter((item) => passageFits(item, examId));
    const start = passages[Number(passageId)];
    const ordered =
      start && passageFits(start, examId)
        ? [start, ...fitting.filter((item) => item !== start)]
        : fitting;
    const source = ordered.length ? ordered : passages;
    const budget = Math.ceil((Number(duration) / 60) * typingWordsPerMinute * 1.25) || 500;
    const words: string[] = [];
    for (const item of source) {
      words.push(...wordsOf(item.text));
      if (words.length >= budget) break;
    }
    return {
      title: source[0]?.title ?? "Passage",
      words: words.length > budget ? words.slice(0, budget) : words,
    };
  }, [examId, passageId, passages, duration]);

  const reset = useCallback(() => {
    if (typedPaint.current) {
      cancelAnimationFrame(typedPaint.current);
      typedPaint.current = 0;
    }
    typedRef.current = "";
    if (inputRef.current) inputRef.current.value = "";
    paintState.current = { completed: 0, current: 0, correct: 0 };
    typedWordsCache.current = { text: "", words: [] };
    startedAtRef.current = null;
    setStartedAt(null);
    setFinished(false);
    setResult(null);
    setSaveNote("");
    setPaused(false);
    pauseStarted.current = null;
    keystrokes.current = 0;
    settled.current = false;
    if (passageRef.current) passageRef.current.scrollTop = 0;
  }, []);

  const abandonTest = useCallback(() => {
    clearLocalDraft(TYPING_DRAFT_KEY);
    reset();
    setPhase("setup");
  }, [reset]);

  const durationSeconds = Number(duration);
  durationRef.current = durationSeconds;
  highlightRef.current = highlight;
  startedAtRef.current = startedAt;
  const passageReady = passage.words.length > 0;
  const expireTest = useCallback(() => {
    requestFinishRef.current({ fromTimer: true });
  }, []);

  const finish = useCallback((options?: { fromTimer?: boolean; save?: boolean }) => {
    if (finished || settled.current || startedAtRef.current === null) return;
    const typedText = typedRef.current;
    if (!options?.fromTimer && typedText.trim().length === 0) return;
    settled.current = true;
    const started = startedAtRef.current;
    const pauseHold =
      pauseStarted.current === null ? 0 : Math.max(0, performance.now() - pauseStarted.current);
    const seconds = Math.min(
      durationSeconds,
      Math.max(0, (performance.now() - started - pauseHold) / 1000),
    );
    const score = scoreAttempt({
      typedText,
      reference: passage.words,
      seconds,
      keystrokes: keystrokes.current,
    });
    setFinished(true);
    setPaused(false);
    setResult(score);
    setPhase("result");
    const passageLabel = `${Number(passageId) + 1}. ${passages[Number(passageId)]?.title ?? "Passage"}`;
    const attempt = parseTypingAttempt({
      passageLabel,
      passageIndex: Number(passageId),
      durationSeconds,
      seconds,
      gross: score.gross,
      net: score.net,
      accuracy: score.accuracy,
      mistakes: score.mistakes,
      fullMistakes: score.fullMistakes,
      halfMistakes: score.counts.half,
      wrong: score.counts.sub,
      missed: score.counts.missed,
      extra: score.counts.extra,
      errorPercent: score.errorPercent,
      characters: score.chars,
      keystrokes: score.keystrokes,
      backspace: allowBackspace,
      pass: score.pass,
    });
    if (!attempt || !(options?.save ?? signedIn)) return;
    setSaveNote("");
    void fetch("/api/account/typing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(attempt),
    })
      .then(async (response) => {
        if (!response.ok) {
          const body = (await response.json()) as { error?: string };
          setSaveNote(body.error || "This attempt could not be saved on your account.");
          return;
        }
        setSaveNote("Saved on your account.");
      })
      .catch(() => setSaveNote("This attempt could not be saved on your account."));
  }, [finished, durationSeconds, passage.words, passageId, passages, allowBackspace, signedIn]);

  const finishRef = useRef(finish);
  useEffect(() => {
    finishRef.current = finish;
  }, [finish]);

  useEffect(() => {
    if (!ready || !pendingFinish.current) return;
    if (!user) {
      if (!pendingFinish.current.fromTimer && pauseStarted.current === null) {
        pauseStarted.current = performance.now();
        pausedForSignIn.current = true;
        setPaused(true);
      }
      setGate("sign-in");
      return;
    }
    const pending = pendingFinish.current;
    pendingFinish.current = null;
    pausedForSignIn.current = false;
    setGate("closed");
    finishRef.current({ ...pending, save: true });
  }, [ready, user]);

  useEffect(() => {
    if (result) resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [result]);

  const blockClipboard = useCallback((event: { preventDefault: () => void }) => {
    event.preventDefault();
  }, []);

  function typedWordsOf(text: string) {
    const cache = typedWordsCache.current;
    if (cache.text === text) return cache.words;

    // Mid-word growth: completed tokens are unchanged, so reuse the prior split.
    if (
      text.length > cache.text.length &&
      text.startsWith(cache.text) &&
      !/\s$/.test(cache.text) &&
      !/\s/.test(text.slice(cache.text.length))
    ) {
      if (!cache.words.length && text.trim()) cache.words = [text.trim()];
      cache.text = text;
      return cache.words;
    }

    cache.text = text;
    cache.words = wordsOf(text);
    return cache.words;
  }

  function paintLiveUi(text: string) {
    const words = passage.words;
    const nodes = wordNodesRef.current;
    if (!words.length || !nodes.length) return;

    const typedWords = typedWordsOf(text);
    const trailingSpace = /\s$/.test(text) || !text;
    const currentWord = Math.max(0, typedWords.length - (trailingSpace ? 0 : 1));
    const completedCount = trailingSpace ? typedWords.length : Math.max(0, typedWords.length - 1);
    const prev = paintState.current;
    const wordChanged = completedCount !== prev.completed || currentWord !== prev.current;

    if (wordChanged) {
      const from = Math.min(prev.completed, completedCount);
      const to = Math.max(prev.completed, completedCount);
      for (let index = from; index < to; index += 1) {
        const node = nodes[index];
        if (!node) continue;
        if (index < completedCount) {
          node.className = typedWords[index] === words[index] ? WORD_OK : WORD_BAD;
        } else {
          node.className = WORD_PENDING;
        }
      }

      if (highlightRef.current) {
        if (prev.current !== currentWord) {
          const oldNode = nodes[prev.current];
          if (oldNode && prev.current >= completedCount) oldNode.className = WORD_PENDING;
        }
        const nextNode = nodes[currentWord];
        if (nextNode && currentWord >= completedCount) nextNode.className = WORD_CURRENT;
      }

      let correctCount = prev.correct;
      if (completedCount > prev.completed) {
        for (let index = prev.completed; index < completedCount; index += 1) {
          if (typedWords[index] === words[index]) correctCount += 1;
        }
      } else if (completedCount < prev.completed) {
        correctCount = 0;
        for (let index = 0; index < completedCount; index += 1) {
          if (typedWords[index] === words[index]) correctCount += 1;
        }
      }
      paintState.current = { completed: completedCount, current: currentWord, correct: correctCount };

      if (currentWord !== prev.current) {
        const box = passageRef.current;
        const focus = nodes[Math.min(currentWord, nodes.length - 1)];
        if (box && focus) {
          const raw =
            focus.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
          const top = Math.round(raw / 38) * 38;
          if (Math.abs(box.scrollTop - top) >= 2) box.scrollTop = top;
        }
      }
    }

    const started = startedAtRef.current;
    const elapsed =
      started === null
        ? 0
        : Math.min(durationRef.current, Math.max(0, (performance.now() - started) / 1000));
    const liveGross =
      started === null ? 0 : Math.round(text.length / 5 / (Math.max(elapsed, 1) / 60));
    const done = paintState.current.completed;
    const liveAccuracy = done === 0 ? 100 : (paintState.current.correct / done) * 100;
    const progress = words.length ? Math.min(100, (typedWords.length / words.length) * 100) : 0;

    const live = liveRefs.current;
    if (live.speed) live.speed.textContent = String(liveGross);
    if (live.accuracy) live.accuracy.textContent = liveAccuracy.toFixed(1);
    if (live.words) live.words.textContent = String(typedWords.length);
    if (live.progress) live.progress.style.width = `${progress}%`;
  }

  function onType(next: string) {
    if (finished || !passageReady) return;
    if (!allowBackspace && next.length < typedRef.current.length) {
      if (inputRef.current) inputRef.current.value = typedRef.current;
      return;
    }
    typedRef.current = next;
    if (typedPaint.current) return;
    typedPaint.current = requestAnimationFrame(() => {
      typedPaint.current = 0;
      paintLiveUi(typedRef.current);
    });
  }

  const durationLabel =
    durationChoices.find((item) => item.value === duration)?.label ??
    `${Math.max(1, Math.round(Number(duration) / 60))} min`;

  function choosePassage(value: string) {
    setPassageChoice(value);
    if (value === "random") return;
    setPassageId(value);
    const item = passages[Number(value)];
    if (item?.language) setLanguage(item.language);
  }

  function begin() {
    const pool = passages
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => passageFits(item, examId));
    if (!passagesReady || pool.length === 0) return;
    let nextId = passageChoice;
    const chosen = pool.find(({ index }) => String(index) === passageChoice);
    if (!chosen) {
      const pick = pool[Math.floor(Math.random() * pool.length)];
      nextId = String(pick.index);
      setPassageId(nextId);
      setPassageChoice("random");
    }
    const savedLanguage = passages[Number(nextId)]?.language;
    if (savedLanguage) setLanguage(savedLanguage);
    reset();
    setStartedAt(performance.now());
    setPhase("test");
  }

  function requestStart() {
    if (!passagesReady || passageChoices.length < 2) return;
    setGate("confirm");
  }

  function requestFinish(options?: { fromTimer?: boolean }) {
    if (finished || settled.current || startedAt === null || pendingFinish.current) return;
    if (!options?.fromTimer && typedRef.current.trim().length === 0) return;
    if (!ready || !user) {
      pendingFinish.current = options ?? {};
      if (!ready) return;
      if (!options?.fromTimer && pauseStarted.current === null) {
        pauseStarted.current = performance.now();
        pausedForSignIn.current = true;
        setPaused(true);
      }
      setGate("sign-in");
      return;
    }
    finish(options);
  }
  requestFinishRef.current = requestFinish;

  function startDialogs() {
    return (
      <>
        <SignInModal
          open={gate === "sign-in"}
          onClose={() => {
            const pending = pendingFinish.current;
            pendingFinish.current = null;
            setGate("closed");
            if (pending?.fromTimer) {
              finish({ fromTimer: true, save: false });
              return;
            }
            if (!pausedForSignIn.current) return;
            pausedForSignIn.current = false;
            const held = performance.now() - (pauseStarted.current ?? performance.now());
            pauseStarted.current = null;
            setStartedAt((value) => (value === null ? value : value + held));
            setPaused(false);
          }}
          onSignedIn={() => {
            const pending = pendingFinish.current ?? {};
            pendingFinish.current = null;
            pausedForSignIn.current = false;
            setGate("closed");
            finish({ ...pending, save: true });
          }}
        />
        <ConfirmStartDialog
          open={gate === "confirm"}
          title="Start this test?"
          body="The timer starts as soon as you confirm, and keeps running until you pause, submit, or the time ends."
          confirmLabel="Start test"
          confirmClass="rounded-[10px] bg-[#C2410C] px-[22px] py-3.5 font-semibold text-white"
          onConfirm={() => {
            setGate("closed");
            begin();
          }}
          onCancel={() => setGate("closed")}
        />
      </>
    );
  }

  function togglePause() {
    if (startedAt === null || finished) return;
    if (!paused) {
      pauseStarted.current = performance.now();
      setPaused(true);
      return;
    }
    const held = performance.now() - (pauseStarted.current ?? performance.now());
    pauseStarted.current = null;
    setStartedAt((value) => (value === null ? value : value + held));
    setPaused(false);
  }

  function testActions() {
    return (
      <>
        <button
          type="button"
          onClick={togglePause}
          disabled={startedAt === null || finished}
          className="inline-flex min-h-11 items-center rounded-lg border border-[#D1D5DB] bg-white px-[18px] font-semibold text-[#374151] disabled:opacity-50"
        >
          {paused ? "Resume" : "Pause"}
        </button>
        {paused ? (
          <button
            type="button"
            onClick={abandonTest}
            className="inline-flex min-h-11 items-center rounded-lg border border-[#D1D5DB] bg-white px-[18px] font-semibold text-[#374151]"
          >
            Exit
          </button>
        ) : (
          <button
            type="button"
            onClick={() => requestFinish()}
            disabled={startedAt === null || finished}
            className="inline-flex min-h-11 items-center rounded-lg bg-[#C2410C] px-[18px] font-semibold text-white disabled:opacity-50"
          >
            Submit test
          </button>
        )}
      </>
    );
  }

  if (phase === "result" && result) {
    return (
      <>
      {startDialogs()}
      <ResultView
        result={result}
        resultRef={resultRef}
        examName={exam.name}
        language={language}
        durationLabel={durationLabel}
        examTimed={durationSeconds === 600}
        saveNote={saveNote}
        signedIn={signedIn}
        onRetry={requestStart}
        onAnother={() => {
          reset();
          setPhase("setup");
        }}
      />
      </>
    );
  }

  if (phase === "test") {
    return (
      <div className="bg-[#F6F7F9] text-[#111827]">
        {startDialogs()}
        <LeaveGuard active storageKey={TYPING_DRAFT_KEY} onLeave={abandonTest} />
        <div className="border-b border-[#E3E6EB] bg-white">
          <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-3 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-4 sm:px-6 sm:py-3.5">
            <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3.5">
              <span className="font-display text-lg font-bold sm:text-xl">{exam.name}</span>
              <span className="rounded-full bg-[#FFF7F2] px-2.5 py-1 text-[12px] font-semibold text-[#C2410C] sm:px-3 sm:py-1.5 sm:text-[13px]">
                {language} · {durationLabel}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">{testActions()}</div>
          </div>
        </div>
        <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-4 px-4 py-5 pb-16 sm:gap-5 sm:px-6 sm:py-7">
          <LiveStats
            wordCount={passage.words.length}
            startedAt={startedAt}
            durationSeconds={durationSeconds}
            paused={paused}
            finished={finished}
            onExpire={expireTest}
            liveRefs={liveRefs}
          />
          <PassageBoard
            words={passage.words}
            highlight={highlight}
            passageRef={passageRef}
            wordNodesRef={wordNodesRef}
            onBlockClipboard={blockClipboard}
          />
          <section className="flex flex-col gap-2">
            <label htmlFor="typing-input" className="text-sm font-semibold">
              Type the passage here
            </label>
            <textarea
              id="typing-input"
              ref={inputRef}
              defaultValue=""
              disabled={finished || !passageReady || paused}
              spellCheck={false}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              placeholder="Type the passage. The timer is already running."
              onChange={(event) => onType(event.target.value)}
              onKeyDown={(event) => {
                if (finished || !passageReady || paused) return;
                if (!allowBackspace && (event.key === "Backspace" || event.key === "Delete")) {
                  event.preventDefault();
                  return;
                }
                if (event.key.length === 1 || event.key === "Backspace" || event.key === "Enter") {
                  keystrokes.current += 1;
                }
              }}
              onPaste={blockClipboard}
              onDrop={blockClipboard}
              onCopy={blockClipboard}
              onCut={blockClipboard}
              onContextMenu={blockClipboard}
              className="box-border min-h-[150px] w-full resize-y rounded-xl border-2 border-[#C2410C] bg-white px-4 py-4 font-passage text-base leading-[1.8] text-[#111827] focus:outline-none disabled:opacity-70 sm:min-h-[180px] sm:px-5 sm:py-[18px] sm:text-lg"
            />
            <div className="flex flex-wrap gap-4 text-[13px] text-[#4B5563]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#166534]" />
                Correct
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#B91C1C]" />
                Mistake
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#C2410C]" />
                Current word
              </span>
              <span>Copy-paste disabled · Backspace {allowBackspace ? "allowed" : "off"}</span>
            </div>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F6F7F9] text-[#111827]">
      {startDialogs()}
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-4 py-8 pb-16 sm:gap-7 sm:px-6 sm:py-10 sm:pb-[72px]">
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-[32px] font-bold sm:text-4xl">Choose your exam body</h1>
          <p className="text-base text-[#4B5563]">
            The test follows the selected exam&apos;s time and how mistakes are counted.
          </p>
        </div>
        <div className="flex flex-col items-stretch gap-5 sm:flex-wrap sm:items-start sm:gap-7 lg:flex-row">
          <section className="grid min-w-0 w-full flex-[999_1_560px] grid-cols-1 gap-3 min-[480px]:grid-cols-2 sm:gap-4">
            {exams.map((item) => {
              const selected = item.id === examId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setExamId(item.id)}
                  className={
                    selected
                      ? "flex min-h-[132px] cursor-pointer flex-col gap-2 rounded-[14px] border-2 border-[#C2410C] bg-[#FFF7F2] p-5 text-left"
                      : "flex min-h-[132px] cursor-pointer flex-col gap-2 rounded-[14px] border-2 border-[#E3E6EB] bg-white p-5 text-left"
                  }
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-display text-[19px] font-semibold">{item.name}</span>
                    {selected ? (
                      <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#C2410C" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" />
                        <path d="m8 12 3 3 5-6" />
                      </svg>
                    ) : null}
                  </span>
                  <span className="text-sm leading-normal text-[#4B5563]">{item.posts}</span>
                  <span className="text-[13px] font-medium text-[#374151]">{item.langs}</span>
                </button>
              );
            })}
          </section>
          <aside className="flex w-full flex-[1_1_320px] flex-col gap-5 rounded-2xl border border-[#E3E6EB] bg-white p-4 sm:gap-[22px] sm:p-6 lg:max-w-md">
            <div className="flex flex-col gap-1">
              <span className="text-[13px] font-semibold tracking-[0.06em] text-[#4B5563] uppercase">
                Test setup
              </span>
              <span className="font-display text-[22px] font-semibold">{exam.name}</span>
            </div>
            {/* Language stays with the passage. The test does not ask for it.
            <div className="flex flex-col gap-2.5">
              <span className="text-sm font-semibold">Language</span>
              <div className="flex gap-2">
                {["English", "Hindi"].map((item) => (
                  <button key={item} type="button" onClick={() => setLanguage(item)} className={pillClass(item === language)}>
                    {item}
                  </button>
                ))}
              </div>
            </div>
            */}
            <div className="flex flex-col gap-2.5">
              <span className="text-sm font-semibold">Duration</span>
              <div className="flex gap-2">
                {durationChoices.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setDuration(item.value)}
                    className={pillClass(item.value === duration)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-2.5">
              <span className="text-sm font-semibold">Passage</span>
              <AppSelect
                value={passageChoice}
                options={passageChoices}
                onChange={choosePassage}
                searchable
                placeholder="Choose a passage"
              />
              {!passagesReady ? (
                <span className="text-[13px] text-[#4B5563]">Loading passages…</span>
              ) : passageChoices.length < 2 ? (
                <span className="text-[13px] text-[#4B5563]">No passages for this exam yet.</span>
              ) : null}
            </div>
            <div className="flex flex-col gap-3 text-[15px]">
              <label className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={allowBackspace}
                  onChange={(event) => setAllowBackspace(event.target.checked)}
                  className="h-[18px] w-[18px] accent-[#C2410C]"
                />
                Allow backspace
              </label>
              <label className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={highlight}
                  onChange={(event) => setHighlight(event.target.checked)}
                  className="h-[18px] w-[18px] accent-[#C2410C]"
                />
                Highlight current word
              </label>
            </div>
            <button
              type="button"
              onClick={requestStart}
              disabled={!passagesReady || passageChoices.length < 2}
              className="rounded-[10px] bg-[#C2410C] px-5 py-3.5 text-center text-base font-semibold text-white disabled:opacity-40"
            >
              Start test
            </button>
            <span className="text-[13px] leading-normal text-[#4B5563]">
              After you confirm, the timer starts immediately. Sign in when you submit
              to save the result. A pass on the 10 minute setting is {MISTAKE_LIMIT * 100}% mistakes or fewer.
            </span>
          </aside>
        </div>
      </div>
    </div>
  );
}

function pillClass(on: boolean) {
  return on
    ? "min-h-11 cursor-pointer rounded-full border border-[#C2410C] bg-[#C2410C] px-4 text-sm font-semibold text-white"
    : "min-h-11 cursor-pointer rounded-full border border-[#D1D5DB] bg-white px-4 text-sm font-semibold text-[#374151]";
}

const LiveStats = memo(function LiveStats({
  wordCount,
  startedAt,
  durationSeconds,
  paused,
  finished,
  onExpire,
  liveRefs,
}: {
  wordCount: number;
  startedAt: number | null;
  durationSeconds: number;
  paused: boolean;
  finished: boolean;
  onExpire: () => void;
  liveRefs: RefObject<{
    speed: HTMLSpanElement | null;
    accuracy: HTMLSpanElement | null;
    words: HTMLSpanElement | null;
    progress: HTMLDivElement | null;
  }>;
}) {
  const [remaining, setRemaining] = useState(durationSeconds);
  const expired = useRef(false);
  const clockRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    expired.current = false;
    if (startedAt === null || finished) {
      if (clockRef.current) clockRef.current.textContent = formatClock(durationSeconds);
      setRemaining(durationSeconds);
      return;
    }
    if (paused) return;
    const tick = () => {
      const left = Math.max(0, durationSeconds - (performance.now() - startedAt) / 1000);
      if (clockRef.current) clockRef.current.textContent = formatClock(left);
      if (left <= 0 && !expired.current) {
        expired.current = true;
        onExpire();
      }
    };
    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [startedAt, durationSeconds, paused, finished, onExpire]);

  return (
    <>
      <section className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <div className="flex flex-col gap-1 rounded-xl bg-[#111827] px-3.5 py-3 text-white sm:px-5 sm:py-4">
          <span className="text-[12px] text-[#D1D5DB] sm:text-[13px]">Time left</span>
          <span
            ref={clockRef}
            className="font-display text-[26px] leading-none font-bold sm:text-[32px]"
          >
            {formatClock(remaining)}
          </span>
        </div>
        <div className="flex flex-col gap-1 rounded-xl border border-[#E3E6EB] bg-white px-3.5 py-3 sm:px-5 sm:py-4">
          <span className="text-[12px] text-[#4B5563] sm:text-[13px]">Live speed</span>
          <span className="font-display text-[26px] leading-none font-bold sm:text-[32px]">
            <span ref={(node) => { liveRefs.current.speed = node; }}>0</span>{" "}
            <span className="text-sm font-medium text-[#4B5563] sm:text-base">wpm</span>
          </span>
        </div>
        <div className="flex flex-col gap-1 rounded-xl border border-[#E3E6EB] bg-white px-3.5 py-3 sm:px-5 sm:py-4">
          <span className="text-[12px] text-[#4B5563] sm:text-[13px]">Accuracy</span>
          <span className="font-display text-[26px] leading-none font-bold sm:text-[32px]">
            <span ref={(node) => { liveRefs.current.accuracy = node; }}>100.0</span>
            <span className="text-sm font-medium text-[#4B5563] sm:text-base">%</span>
          </span>
        </div>
        <div className="flex flex-col gap-1 rounded-xl border border-[#E3E6EB] bg-white px-3.5 py-3 sm:px-5 sm:py-4">
          <span className="text-[12px] text-[#4B5563] sm:text-[13px]">Words typed</span>
          <span className="font-display text-[26px] leading-none font-bold sm:text-[32px]">
            <span ref={(node) => { liveRefs.current.words = node; }}>0</span>{" "}
            <span className="text-sm font-medium text-[#4B5563] sm:text-base">/ {wordCount}</span>
          </span>
        </div>
      </section>
      <div className="h-1.5 overflow-hidden rounded-full bg-[#E3E6EB]">
        <div
          ref={(node) => { liveRefs.current.progress = node; }}
          className="h-1.5 bg-[#C2410C]"
          style={{ width: "0%" }}
        />
      </div>
    </>
  );
});

const PassageBoard = memo(function PassageBoard({
  words,
  highlight,
  passageRef,
  wordNodesRef,
  onBlockClipboard,
}: {
  words: string[];
  highlight: boolean;
  passageRef: RefObject<HTMLDivElement | null>;
  wordNodesRef: RefObject<HTMLElement[]>;
  onBlockClipboard: (event: { preventDefault: () => void }) => void;
}) {
  useEffect(() => {
    const box = passageRef.current;
    if (!box) return;
    wordNodesRef.current = Array.from(box.querySelectorAll<HTMLElement>("span[data-w]"));
    for (const node of wordNodesRef.current) node.className = WORD_PENDING;
    if (highlight && wordNodesRef.current[0]) {
      wordNodesRef.current[0].className = WORD_CURRENT;
    }
  }, [words, highlight, passageRef, wordNodesRef]);

  const content = useMemo(
    () =>
      words.map((word, index) => (
        <span key={index}>
          <span data-w="" className={WORD_PENDING}>
            {word}
          </span>{" "}
        </span>
      )),
    [words],
  );

  return (
    <section
      ref={passageRef}
      aria-label="Passage"
      onCopy={onBlockClipboard}
      onCut={onBlockClipboard}
      className="h-[200px] overflow-y-auto rounded-2xl border border-[#E3E6EB] bg-white px-4 font-passage text-[17px] leading-[34px] select-none sm:h-[230px] sm:px-8 sm:text-[19px] sm:leading-[38px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden contain-content"
    >
      {content}
    </section>
  );
});

function ResultView({
  result,
  resultRef,
  examName,
  language,
  durationLabel,
  examTimed,
  saveNote,
  signedIn,
  onRetry,
  onAnother,
}: {
  result: TypingScore;
  resultRef: RefObject<HTMLDivElement | null>;
  examName: string;
  language: string;
  durationLabel: string;
  examTimed: boolean;
  saveNote: string;
  signedIn: boolean;
  onRetry: () => void;
  onAnother: () => void;
}) {
  const qualified = examTimed && result.pass;
  return (
    <div className="bg-[#F6F7F9] text-[#111827]">
      <div ref={resultRef} className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-4 py-8 pb-16 sm:gap-7 sm:px-6 sm:py-10 sm:pb-[72px]">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-2">
            <span className="text-sm text-[#4B5563]">
              {examName} · {language} · {durationLabel}
            </span>
            <h1 className="font-display text-[32px] font-bold sm:text-4xl">Your result</h1>
          </div>
          <span
            className={
              qualified
                ? "rounded-[10px] bg-[#DCFCE7] px-4 py-2.5 text-base font-bold text-[#166534]"
                : "rounded-[10px] bg-[#FEF2F2] px-4 py-2.5 text-base font-bold text-[#B91C1C]"
            }
          >
            {qualified ? "Qualified · target 40 wpm" : examTimed ? "Not qualified yet" : "Practice result"}
          </span>
        </div>
        <section className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <ScoreTile label="Net speed" value={result.net.toFixed(0)} unit="wpm" />
          <ScoreTile label="Accuracy" value={result.accuracy.toFixed(1)} unit="%" />
          <ScoreTile label="Full mistakes" value={String(result.fullMistakes)} tone="bad" />
          <ScoreTile label="Half mistakes" value={String(result.counts.half)} tone="warn" />
        </section>
        <section className="flex flex-col gap-4 rounded-2xl border border-[#E3E6EB] bg-white px-4 py-5 sm:px-8 sm:py-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Mistakes in your passage</h2>
            <div className="flex flex-wrap gap-3.5 text-[13px] text-[#4B5563]">
              <span>
                <span className="text-[#B91C1C] line-through">word</span> wrong / missing
              </span>
              <span>
                <span className="bg-[#FEF3C7] px-1">word</span> spelling / punctuation
              </span>
              <span>
                <span className="font-semibold text-[#166534]">word</span> correct form
              </span>
            </div>
          </div>
          <p className="font-passage text-[17px] leading-[2]">
            {result.aligned.length ? (
              result.aligned.map((word, index) => <CheckedWord key={index} word={word} />)
            ) : (
              <em>Nothing typed.</em>
            )}
          </p>
          {result.tips.length ? (
            <ul className="grid gap-1 text-sm text-[#4B5563]">
              {result.tips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          ) : null}
          <p className="text-sm text-[#4B5563]">
            {signedIn ? saveNote || "Saving this attempt." : "Sign in to keep this result."}{" "}
            {signedIn ? (
              <Link href="/progress" className="font-semibold text-[#C2410C]">
                Progress
              </Link>
            ) : null}
          </p>
        </section>
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={onRetry} className="rounded-[10px] bg-[#C2410C] px-[22px] py-3.5 font-semibold text-white">
            Retry this passage
          </button>
          <button
            type="button"
            onClick={onAnother}
            className="rounded-[10px] border border-[#D1D5DB] bg-white px-[22px] py-3.5 font-semibold text-[#111827]"
          >
            Try another exam
          </button>
          <Link
            href="/steno"
            className="rounded-[10px] border border-[#D1D5DB] bg-white px-[22px] py-3.5 font-semibold text-[#111827]"
          >
            Go to steno practice
          </Link>
        </div>
      </div>
    </div>
  );
}

function ScoreTile({
  label,
  value,
  unit,
  tone,
}: {
  label: string;
  value: string;
  unit?: string;
  tone?: "bad" | "warn";
}) {
  const color = tone === "bad" ? "text-[#B91C1C]" : tone === "warn" ? "text-[#B45309]" : "";
  return (
    <div className="flex flex-col gap-1.5 rounded-[14px] border border-[#E3E6EB] bg-white p-5">
      <span className="text-sm text-[#4B5563]">{label}</span>
      <span className={`font-display text-[40px] leading-none font-bold ${color}`}>
        {value}
        {unit ? <span className="text-lg font-medium text-[#4B5563]">{unit === "%" ? "%" : ` ${unit}`}</span> : null}
      </span>
    </div>
  );
}

function CheckedWord({ word }: { word: AlignedWord }) {
  if (word.kind === "ok") return <>{word.typed} </>;
  if (word.kind === "half") {
    return (
      <>
        <span className="bg-[#FEF3C7] px-1" title={`Should be: ${word.expected}`}>
          {word.typed}
        </span>{" "}
        <span className="font-semibold text-[#166534]">{word.expected}</span>{" "}
      </>
    );
  }
  if (word.kind === "sub") {
    return (
      <>
        <span className="text-[#B91C1C] line-through" title="Wrong word">
          {word.typed}
        </span>{" "}
        <span className="font-semibold text-[#166534]">{word.expected}</span>{" "}
      </>
    );
  }
  if (word.kind === "missed") {
    return (
      <span className="text-[#B91C1C] line-through" title="Missed word">
        {word.expected}{" "}
      </span>
    );
  }
  return (
    <span className="bg-[#FEF3C7] px-1 underline" title="Extra word">
      {word.typed}{" "}
    </span>
  );
}
