// Run with: node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseTypingAttempt, summarizeAttempts } from "./typing-progress.ts";
import { stenoMinutes } from "./exam-bodies.ts";
import { markPassage, scoreAttempt, scoreSteno } from "./typing-score.ts";

// 100 words of five characters (four letters and a space) in one minute: 100 wpm, with `wrong` bad words.
function score(rules, wrong = 0) {
  const reference = Array(100).fill("abcd");
  const typedText = reference.map((word, index) => (index < wrong ? "zzzz" : word)).join(" ") + " ";
  return scoreAttempt({ typedText, reference, seconds: 60, keystrokes: 500, rules });
}

test("speed and percentage limit decide a pass", () => {
  assert.equal(score({ wpm: 100, limit: 3 }, 3).pass, true);
  assert.equal(score({ wpm: 100, limit: 3 }, 4).pass, false);
  assert.equal(score({ wpm: 101, limit: 3 }).pass, false);
});

test("each mistake cuts 10 words", () => {
  assert.equal(score({ wpm: 80, cutsOver: 0 }, 2).pass, true);
  assert.equal(score({ wpm: 80, cutsOver: 0 }, 3).pass, false);
});

test("mistakes inside the ignored share cut nothing", () => {
  assert.equal(score({ wpm: 100, cutsOver: 5 }, 5).pass, true);
  assert.equal(score({ wpm: 100, cutsOver: 5 }, 6).pass, false);
});

test("a 15 minute attempt on a late passage can be saved with its own result", () => {
  const result = score({ wpm: 30, limit: 20 });
  const attempt = {
    ...result,
    passageLabel: "80. Passage",
    passageIndex: 79,
    durationSeconds: 900,
    halfMistakes: 0,
    wrong: 0,
    missed: 0,
    extra: 0,
    characters: result.chars,
    backspace: true,
    exam: true,
  };
  const saved = parseTypingAttempt(attempt);
  assert.equal(saved?.exam, true);
  assert.equal(saved?.pass, true);
  assert.equal(parseTypingAttempt({ ...attempt, exam: undefined, durationSeconds: 600 })?.exam, true);
});

test("steno counts every untyped word against the whole passage", () => {
  const passage = Array.from({ length: 414 }, (_, index) => `word${index}`);
  const partial = scoreSteno(passage.slice(0, 24), passage, 7);
  assert.equal(partial.full, 390);
  assert.equal(partial.errorPercent, 94.2);
  assert.equal(partial.pass, false);
  assert.equal(scoreSteno(passage, passage, 7).errorPercent, 0);
  assert.equal(scoreSteno([], passage, 7).pass, false);
  // A long skipped middle costs only the skipped words.
  assert.equal(scoreSteno([...passage.slice(0, 10), ...passage.slice(210)], passage, 7).full, 200);
});

test("steno transcription time follows the Grade D notice", () => {
  assert.equal(stenoMinutes(800, "English"), 50);
  assert.equal(stenoMinutes(962, "English"), 60);
  assert.equal(stenoMinutes(414, "English"), 26);
  assert.equal(stenoMinutes(800, "Hindi"), 65);
});

test("one skipped word marks one word, and live, result and message share one rate", () => {
  const reference = "The Constitution of India is the supreme law of the country. It was framed by the Constituent Assembly, which held its first meeting on 9th December 1946 with Dr. Sachchidananda Sinha as the temporary Chairman. Dr. Rajendra Prasad was elected as the permanent President of the Assembly on 11th December 1946.".split(" ");
  const typedText = "The Constitution of India is supreme law of the contry. It was framed by the Constituent assembly, which held its first meeting on 9th December 1946 with Dr. Sachchidananda Sinha as the temporary Chairman Dr. Rajendra Prasad was elected as the permanent President of the ";
  const live = markPassage(typedText.trim().split(" "), reference);
  assert.equal(live.marks.filter((ok) => !ok).length, 4);
  const result = scoreAttempt({ typedText, reference, seconds: 60, keystrokes: 271, rules: { wpm: 0, limit: 5 } });
  assert.equal(result.errorPercent, 6.67);
  assert.equal(result.accuracy, 93.33);
  assert.equal(live.accuracy, result.accuracy);
  assert.match(result.tips[0], /6\.67%/);
});

test("best and average leave out practice, early and impossible attempts", () => {
  const row = (gross, extra) => ({ gross, net: gross, errorPercent: 5, seconds: 600, exam: true, pass: false, ...extra });
  const skipped = [row(232, { exam: false }), row(90, { seconds: 59 }), row(151, { pass: true })];
  assert.equal(summarizeAttempts(skipped), null);
  const summary = summarizeAttempts([...skipped, row(40), row(30)]);
  assert.deepEqual(
    [summary.bestGross, summary.recentAverage, summary.change, summary.examCount, summary.examPasses],
    [40, 35, 10, 2, 0],
  );
});
