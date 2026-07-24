import { NextRequest, NextResponse } from "next/server";
import {
  Blank,
  Game,
  Option,
  Question,
  QUESTION_MS,
  generateCode,
  generateToken,
  getGame,
  saveGame,
} from "@/lib/game";

const INPUT_QUESTION_MS = 30_000;

function isValidUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function isValidOption(o: unknown): o is Option {
  if (typeof o !== "object" || o === null) return false;
  const opt = o as Option;
  const text = opt.text?.trim();
  const imageUrl = opt.imageUrl?.trim();
  if (!text && !imageUrl) return false;
  if (imageUrl && !isValidUrl(imageUrl)) return false;
  return true;
}

function isValidBlank(b: unknown): b is Blank {
  if (typeof b !== "object" || b === null) return false;
  const blank = b as Blank;
  return (
    typeof blank.label === "string" &&
    blank.label.trim() !== "" &&
    typeof blank.answer === "string" &&
    blank.answer.trim() !== ""
  );
}

export async function POST(req: NextRequest) {
  let body: { questions?: Question[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const questions = body.questions;
  if (!Array.isArray(questions) || questions.length === 0) {
    return NextResponse.json(
      { error: "At least one question required" },
      { status: 400 }
    );
  }
  for (const q of questions) {
    const type = q?.type;
    if (
      typeof q?.text !== "string" ||
      q.text.trim() === "" ||
      (type !== "single" && type !== "multiple" && type !== "input")
    ) {
      return NextResponse.json(
        { error: "Invalid question format" },
        { status: 400 }
      );
    }

    if (type === "input") {
      if (!Array.isArray(q.blanks) || q.blanks.length === 0 || q.blanks.length > 4 || !q.blanks.every(isValidBlank)) {
        return NextResponse.json(
          { error: "Invalid question format" },
          { status: 400 }
        );
      }
      continue;
    }

    const correctIndexes = q?.correctIndexes;
    const validCorrectIndexes =
      Array.isArray(correctIndexes) &&
      correctIndexes.length > 0 &&
      correctIndexes.every(
        (idx) =>
          Number.isInteger(idx) && idx >= 0 && idx < (q?.options?.length ?? 0)
      ) &&
      new Set(correctIndexes).size === correctIndexes.length;

    if (
      !Array.isArray(q.options) ||
      q.options.length < 2 ||
      q.options.length > 4 ||
      !q.options.every(isValidOption) ||
      !validCorrectIndexes ||
      (type === "single" && correctIndexes!.length !== 1)
    ) {
      return NextResponse.json(
        { error: "Invalid question format" },
        { status: 400 }
      );
    }
  }

  let code = generateCode();
  for (let attempt = 0; attempt < 5 && (await getGame(code)); attempt++) {
    code = generateCode();
  }

  const game: Game = {
    code,
    hostToken: generateToken(),
    status: "lobby",
    questions: questions.map((q) =>
      q.type === "input"
        ? {
            text: q.text.trim(),
            type: q.type,
            durationMs: INPUT_QUESTION_MS,
            options: [],
            correctIndexes: [],
            blanks: q.blanks.map((b) => ({
              label: b.label.trim(),
              answer: b.answer.trim(),
            })),
          }
        : {
            text: q.text.trim(),
            type: q.type,
            durationMs: QUESTION_MS,
            options: q.options.map((o) => ({
              text: o.text?.trim() || undefined,
              imageUrl: o.imageUrl?.trim() || undefined,
            })),
            correctIndexes: [...q.correctIndexes].sort((a, b) => a - b),
            blanks: [],
          }
    ),
    currentQuestion: 0,
    questionStartedAt: null,
  };
  await saveGame(game);

  return NextResponse.json({ code, hostToken: game.hostToken });
}
