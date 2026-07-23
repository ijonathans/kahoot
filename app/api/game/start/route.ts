import { NextRequest, NextResponse } from "next/server";
import { getGame, getPlayers, saveGame } from "@/lib/game";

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
  if (game.status !== "lobby") {
    return NextResponse.json({ error: "Already started" }, { status: 409 });
  }

  const players = await getPlayers(code);
  if (players.length === 0) {
    return NextResponse.json({ error: "No players yet" }, { status: 409 });
  }

  game.status = "question";
  game.currentQuestion = 0;
  game.questionStartedAt = Date.now();
  await saveGame(game);

  return NextResponse.json({ ok: true });
}
