// Run with: node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseTypingAttempt } from "./typing-progress.ts";
import { scoreAttempt } from "./typing-score.ts";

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
