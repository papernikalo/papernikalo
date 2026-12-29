import type { WithId } from "mongodb";
import { AuthError } from "@/lib/auth-config";
import { getDb } from "@/lib/mongo";
import { parseId } from "@/lib/practice-content";
import { accuracyOf } from "@/lib/typing-score";
import type { TypingAttemptInput, TypingAttemptRow } from "@/lib/typing-progress";

type StoredAttempt = TypingAttemptInput & {
  userId: string;
  createdAt: Date;
};

function toRow(attempt: WithId<StoredAttempt>): TypingAttemptRow {
  return {
    id: attempt._id.toString(),
    passageLabel: attempt.passageLabel,
    passageIndex: attempt.passageIndex,
    durationSeconds: attempt.durationSeconds,
    seconds: attempt.seconds,
    gross: attempt.gross,
    net: attempt.net,
    // Attempts saved before the two rates were joined hold an accuracy that disagrees with the error.
    accuracy: accuracyOf(attempt.errorPercent),
    mistakes: attempt.mistakes,
    fullMistakes: attempt.fullMistakes,
    halfMistakes: attempt.halfMistakes,
    wrong: attempt.wrong,
    missed: attempt.missed,
    extra: attempt.extra,
    errorPercent: attempt.errorPercent,
    characters: attempt.characters,
    keystrokes: attempt.keystrokes,
    backspace: attempt.backspace,
    // Attempts saved before exam rules existed were marked on the 10 minute test only.
    exam: attempt.exam ?? attempt.durationSeconds === 600,
    pass: attempt.pass,
    createdAt: attempt.createdAt.toISOString(),
  };
}

export async function recordTypingAttempt(userId: string, input: TypingAttemptInput) {
  const db = await getDb();
  const stored: StoredAttempt = { ...input, userId, createdAt: new Date() };
  const { insertedId } = await db.collection<StoredAttempt>("typingAttempts").insertOne(stored);
  return toRow({ ...stored, _id: insertedId });
}

export async function listTypingAttempts(userId: string) {
  const db = await getDb();
  const rows = await db
    .collection<StoredAttempt>("typingAttempts")
    .find({ userId })
    .sort({ createdAt: -1 })
    .limit(100)
    .toArray();
  return rows.map(toRow);
}

export async function removeTypingAttempt(userId: string, id: unknown) {
  const _id = parseId(id);
  const db = await getDb();
  const result = await db.collection<StoredAttempt>("typingAttempts").deleteOne({ _id, userId });
  if (!result.deletedCount) throw new AuthError("That attempt could not be found.", 404);
}
