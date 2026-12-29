const CHARACTERS_PER_WORD = 5;
const WORDS_CUT_PER_MISTAKE = 10;

export type TypingRules = {
  wpm: number;
  /** Highest mistake percentage that still passes. */
  limit?: number;
  /** Each mistake beyond this percentage takes 10 words off the total. */
  cutsOver?: number;
};

export type AlignedWord =
  | { kind: "ok"; typed: string }
  | { kind: "half"; typed: string; expected: string }
  | { kind: "sub"; typed: string; expected: string }
  | { kind: "extra"; typed: string }
  | { kind: "missed"; expected: string };

export type TypingScore = {
  seconds: number;
  chars: number;
  minutes: number;
  keystrokes: number;
  gross: number;
  net: number;
  errorPercent: number;
  accuracy: number;
  mistakes: number;
  wordUnits: number;
  typedCount: number;
  fullMistakes: number;
  counts: { ok: number; half: number; sub: number; missed: number; extra: number };
  pass: boolean;
  aligned: AlignedWord[];
  tips: string[];
};

export function formatClock(seconds: number) {
  const total = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

export function wordsOf(text: string) {
  return text.trim().split(/\s+/).filter(Boolean);
}

/** Letters and digits only, so a capital or a comma can be marked as a half mistake. */
export function normalizeWord(word: string) {
  return word.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/**
 * Characters that count toward speed. Spaces stay in, because the Delhi High
 * Court notice uses “characters with space”. A line break counts as one space.
 */
export function countedCharacters(text: string) {
  return text.replace(/\r?\n/g, " ").length;
}

/**
 * Matches typed words to the passage. By default it stops where the typing stopped.
 * With `whole`, every word after that point is a missed word too.
 */
export function alignWords(typed: string[], reference: string[], whole = false): AlignedWord[] {
  const rows = typed.length;
  const cols = whole ? reference.length : Math.min(reference.length, rows + 60);
  const typedKeys = typed.map(normalizeWord);
  const referenceKeys = reference.map(normalizeWord);
  const width = cols + 1;
  const cost = new Uint32Array((rows + 1) * width);
  const op = new Uint8Array((rows + 1) * width);

  for (let col = 1; col <= cols; col += 1) {
    cost[col] = col * 2;
    op[col] = 2;
  }

  for (let row = 1; row <= rows; row += 1) {
    cost[row * width] = row * 2;
    op[row * width] = 1;
    for (let col = 1; col <= cols; col += 1) {
      const typedWord = typed[row - 1];
      const expected = reference[col - 1];
      const typedKey = typedKeys[row - 1];
      const expectedKey = referenceKeys[col - 1];
      const change =
        typedWord === expected ? 0 : typedKey === expectedKey && typedKey !== "" ? 1 : 2;
      let best = cost[(row - 1) * width + (col - 1)] + change;
      let step = 0;
      const extra = cost[(row - 1) * width + col] + 2;
      const missed = cost[row * width + (col - 1)] + 2;
      if (extra < best) {
        best = extra;
        step = 1;
      }
      // On a tie, `whole` keeps matches early so the untyped tail stays in one piece.
      if (missed < best || (whole && missed === best)) {
        best = missed;
        step = 2;
      }
      cost[row * width + col] = best;
      op[row * width + col] = step;
    }
  }

  let end = whole ? cols : 0;
  let best = Number.POSITIVE_INFINITY;
  for (let col = 0; !whole && col <= cols; col += 1) {
    const here = cost[rows * width + col];
    if (here <= best) {
      best = here;
      end = col;
    }
  }

  const aligned: AlignedWord[] = [];
  let row = rows;
  let col = end;
  while (row > 0 || col > 0) {
    const step = op[row * width + col];
    if (row > 0 && col > 0 && step === 0) {
      const typedWord = typed[row - 1];
      const expected = reference[col - 1];
      const typedKey = normalizeWord(typedWord);
      if (typedWord === expected) aligned.push({ kind: "ok", typed: typedWord });
      else if (typedKey === normalizeWord(expected) && typedKey !== "") {
        aligned.push({ kind: "half", typed: typedWord, expected });
      } else aligned.push({ kind: "sub", typed: typedWord, expected });
      row -= 1;
      col -= 1;
    } else if (row > 0 && (step === 1 || col === 0)) {
      aligned.push({ kind: "extra", typed: typed[row - 1] });
      row -= 1;
    } else {
      aligned.push({ kind: "missed", expected: reference[col - 1] });
      col -= 1;
    }
  }

  return aligned.reverse();
}

function countMistakes(aligned: AlignedWord[]) {
  const counts = { ok: 0, half: 0, sub: 0, missed: 0, extra: 0 };
  for (const word of aligned) counts[word.kind] += 1;
  const full = counts.sub + counts.missed + counts.extra;
  return { counts, full, mistakes: full + counts.half / 2 };
}

/** The one error rate used for cards, messages, pass or fail and Progress. Two decimals, as SSC rounds. */
function errorRate(mistakes: number, words: number) {
  return words ? Math.round((mistakes / words) * 10000) / 100 : 100;
}

export function accuracyOf(errorPercent: number) {
  return Math.max(0, Math.round((100 - errorPercent) * 100) / 100);
}

/** SSC steno formula: (full mistakes + half mistakes / 2) x 100 / words in the original passage. */
export function scoreSteno(typed: string[], reference: string[], limit: number) {
  const aligned = alignWords(typed, reference, true);
  const { counts, full, mistakes } = countMistakes(aligned);
  const errorPercent = errorRate(mistakes, reference.length);
  return {
    aligned,
    full,
    half: counts.half,
    correct: counts.ok,
    errorPercent,
    accuracy: accuracyOf(errorPercent),
    pass: errorPercent <= limit,
  };
}

/** Marks each passage word reached so far, and gives the accuracy the result page would show. */
export function markPassage(typed: string[], reference: string[]) {
  const aligned = alignWords(typed, reference);
  const marks = aligned.flatMap((word) => (word.kind === "extra" ? [] : [word.kind === "ok"]));
  const accuracy = typed.length ? accuracyOf(errorRate(countMistakes(aligned).mistakes, typed.length)) : 100;
  return { marks, accuracy };
}

export function scoreAttempt({
  typedText,
  reference,
  seconds,
  keystrokes,
  rules,
}: {
  typedText: string;
  reference: string[];
  seconds: number;
  keystrokes: number;
  rules: TypingRules;
}): TypingScore {
  const typedWords = wordsOf(typedText);
  const aligned = alignWords(typedWords, reference);
  const { counts, full: fullMistakes, mistakes } = countMistakes(aligned);
  const chars = countedCharacters(typedText);
  const minutes = Math.max(seconds, 1) / 60;
  const wordUnits = chars / CHARACTERS_PER_WORD;
  const gross = wordUnits / minutes;
  const net = Math.max(0, (wordUnits - mistakes) / minutes);
  // Notices set the limit as a share of "total words typed". Speed alone uses five characters a word.
  const errorPercent = errorRate(mistakes, typedWords.length);
  const accuracy = accuracyOf(errorPercent);
  const chargedMistakes =
    rules.cutsOver === undefined ? 0 : Math.max(0, mistakes - (typedWords.length * rules.cutsOver) / 100);
  const counted = Math.max(0, (wordUnits - chargedMistakes * WORDS_CUT_PER_MISTAKE) / minutes);
  const overLimit = rules.limit !== undefined && errorPercent > rules.limit;
  const pass = counted >= rules.wpm && !overLimit;

  const tips: string[] = [];
  if (counted < rules.wpm) {
    const target = Math.round(rules.wpm * 10) / 10;
    const after = chargedMistakes ? " after words are cut for mistakes" : "";
    tips.push(`You need ${Math.ceil(rules.wpm - counted)} more wpm to reach ${target} wpm${after}.`);
  }
  if (overLimit) {
    tips.push(
      `Mistakes are ${errorPercent.toFixed(2)}%, over the ${rules.limit}% limit. Slow down slightly and check capitals and punctuation.`,
    );
  }
  if (counts.half > fullMistakes && counts.half > 2) {
    tips.push(
      "Most errors are capital letters or punctuation. Watch commas, full stops and words like Hon'ble, Rs. and dates.",
    );
  }
  if (counts.missed > 3) {
    tips.push("You skipped several words. Keep your eyes moving word by word along the passage.");
  }
  if (tips.length === 0) {
    tips.push("Good attempt. Try a longer duration or turn backspace off to match strict exam conditions.");
  }

  return {
    seconds,
    chars,
    minutes,
    keystrokes,
    gross,
    net,
    errorPercent,
    accuracy,
    mistakes,
    wordUnits,
    typedCount: typedWords.length,
    fullMistakes,
    counts,
    pass,
    aligned,
    tips,
  };
}
