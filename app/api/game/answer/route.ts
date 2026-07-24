import { NextRequest, NextResponse } from "next/server";
import {
  ANSWER_GRACE_MS,
  getGame,
  hasPlayer,
  recordAnswer,
  scoreAnswer,
  scoreFraction,
  scoreTextFraction,
} from "@/lib/game";

export async function POST(req: NextRequest) {
  let body: {
    code?: string;
    name?: string;
    choices?: number[];
    texts?: string[];
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const code = body.code?.trim().toUpperCase();
  const name = body.name?.trim();
  const choices = body.choices ?? [];
  const texts = body.texts ?? [];
  if (!code || !name) {
    return NextResponse.json(
      { error: "Code and name required" },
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

  let fraction: number;
  if (question.type === "input") {
    if (
      !Array.isArray(texts) ||
      texts.length !== question.blanks.length ||
      !texts.every((t) => typeof t === "string")
    ) {
      return NextResponse.json({ error: "Invalid answer" }, { status: 400 });
    }
    fraction = scoreTextFraction(texts, question.blanks);
  } else {
    if (
      !Array.isArray(choices) ||
      choices.length === 0 ||
      !choices.every((c) => Number.isInteger(c)) ||
      new Set(choices).size !== choices.length ||
      choices.some((c) => c < 0 || c >= question.options.length) ||
      (question.type === "single" && choices.length !== 1)
    ) {
      return NextResponse.json({ error: "Invalid choice" }, { status: 400 });
    }
    fraction = scoreFraction(choices, question.correctIndexes);
  }

  const elapsedMs = Date.now() - game.questionStartedAt;
  if (elapsedMs > question.durationMs + ANSWER_GRACE_MS) {
    return NextResponse.json({ error: "Too late" }, { status: 409 });
  }

  const points = scoreAnswer(elapsedMs, question.durationMs, fraction);
  const recorded = await recordAnswer(code, game.currentQuestion, name, {
    choices: question.type === "input" ? [] : choices,
    texts: question.type === "input" ? texts : [],
    elapsedMs,
    points,
  });
  if (!recorded) {
    return NextResponse.json({ error: "Already answered" }, { status: 409 });
  }

  return NextResponse.json({ ok: true });
}
