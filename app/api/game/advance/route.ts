import { NextRequest, NextResponse } from "next/server";
import { getGame, saveGame } from "@/lib/game";

export async function POST(req: NextRequest) {
  let body: { code?: string; hostToken?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const code = body.code?.trim().toUpperCase();
  if (!code || !body.hostToken) {
    return NextResponse.json(
      { error: "Code and hostToken required" },
      { status: 400 }
    );
  }

  const game = await getGame(code);
  if (!game) {
    return NextResponse.json({ error: "Game not found" }, { status: 404 });
  }
  if (game.hostToken !== body.hostToken) {
    return NextResponse.json({ error: "Not the host" }, { status: 403 });
  }

  if (game.status === "question") {
    game.status = "reveal";
  } else if (game.status === "reveal") {
    if (game.currentQuestion + 1 < game.questions.length) {
      game.currentQuestion += 1;
      game.status = "question";
      game.questionStartedAt = Date.now();
    } else {
      game.status = "finished";
    }
  } else {
    return NextResponse.json(
      { error: `Cannot advance from ${game.status}` },
      { status: 409 }
    );
  }

  await saveGame(game);
  return NextResponse.json({ ok: true, status: game.status });
}
