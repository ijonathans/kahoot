import { NextRequest, NextResponse } from "next/server";
import {
  Game,
  Option,
  Question,
  generateCode,
  generateToken,
  getGame,
  saveGame,
} from "@/lib/game";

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
      typeof q?.text !== "string" ||
      q.text.trim() === "" ||
      !Array.isArray(q.options) ||
      q.options.length < 2 ||
      q.options.length > 4 ||
      !q.options.every(isValidOption) ||
      (type !== "single" && type !== "multiple") ||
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
    questions: questions.map((q) => ({
      text: q.text.trim(),
      options: q.options.map((o) => ({
        text: o.text?.trim() || undefined,
        imageUrl: o.imageUrl?.trim() || undefined,
      })),
      type: q.type,
      correctIndexes: [...q.correctIndexes].sort((a, b) => a - b),
    })),
    currentQuestion: 0,
    questionStartedAt: null,
  };
  await saveGame(game);

  return NextResponse.json({ code, hostToken: game.hostToken });
}
