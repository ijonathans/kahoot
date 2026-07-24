import { NextRequest, NextResponse } from "next/server";
import {
  ANSWER_GRACE_MS,
  QUESTION_MS,
  getGame,
  hasPlayer,
  recordAnswer,
  scoreAnswer,
} from "@/lib/game";

export async function POST(req: NextRequest) {
  let body: { code?: string; name?: string; choices?: number[] };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const code = body.code?.trim().toUpperCase();
  const name = body.name?.trim();
  const choices = body.choices;
  if (
    !code ||
    !name ||
    !Array.isArray(choices) ||
    choices.length === 0 ||
    !choices.every((c) => Number.isInteger(c)) ||
    new Set(choices).size !== choices.length
  ) {
    return NextResponse.json(
      { error: "Code, name and choices required" },
      { status: 400 }
    );
  }

  const game = await getGame(code);
  if (!game) {
    return NextResponse.json({ error: "Game not found" }, { status: 404 });
  }
  if (game.status !== "question" || game.questionStartedAt === null) {
    return NextResponse.json(
      { error: "No question in progress" },
      { status: 409 }
    );
  }
  if (!(await hasPlayer(code, name))) {
    return NextResponse.json({ error: "Not in this game" }, { status: 403 });
  }

  const question = game.questions[game.currentQuestion];
  if (choices.some((c) => c < 0 || c >= question.options.length)) {
    return NextResponse.json({ error: "Invalid choice" }, { status: 400 });
  }
  if (question.type === "single" && choices.length !== 1) {
    return NextResponse.json({ error: "Invalid choice" }, { status: 400 });
  }

  const elapsedMs = Date.now() - game.questionStartedAt;
  if (elapsedMs > QUESTION_MS + ANSWER_GRACE_MS) {
    return NextResponse.json({ error: "Too late" }, { status: 409 });
  }

  const points = scoreAnswer(elapsedMs, choices, question.correctIndexes);
  const recorded = await recordAnswer(code, game.currentQuestion, name, {
    choices,
    elapsedMs,
    points,
  });
  if (!recorded) {
    return NextResponse.json({ error: "Already answered" }, { status: 409 });
  }

  return NextResponse.json({ ok: true });
}
