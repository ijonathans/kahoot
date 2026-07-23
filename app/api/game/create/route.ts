import { NextRequest, NextResponse } from "next/server";
import {
  Game,
  Question,
  generateCode,
  generateToken,
  getGame,
  saveGame,
} from "@/lib/game";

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
    if (
      typeof q?.text !== "string" ||
      q.text.trim() === "" ||
      !Array.isArray(q.options) ||
      q.options.length < 2 ||
      q.options.length > 4 ||
      q.options.some((o) => typeof o !== "string" || o.trim() === "") ||
      !Number.isInteger(q.correctIndex) ||
      q.correctIndex < 0 ||
      q.correctIndex >= q.options.length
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
      options: q.options.map((o) => o.trim()),
      correctIndex: q.correctIndex,
    })),
    currentQuestion: 0,
    questionStartedAt: null,
  };
  await saveGame(game);

  return NextResponse.json({ code, hostToken: game.hostToken });
}
