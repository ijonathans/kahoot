import { NextRequest, NextResponse } from "next/server";
import { addPlayer, getGame } from "@/lib/game";

export async function POST(req: NextRequest) {
  let body: { code?: string; name?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const code = body.code?.trim().toUpperCase();
  const name = body.name?.trim();
  if (!code || !name) {
    return NextResponse.json(
      { error: "Code and name required" },
      { status: 400 }
    );
  }
  if (name.length > 20) {
    return NextResponse.json(
      { error: "Name too long (max 20 characters)" },
      { status: 400 }
    );
  }

  const game = await getGame(code);
  if (!game) {
    return NextResponse.json({ error: "Game not found" }, { status: 404 });
  }
  if (game.status !== "lobby") {
    return NextResponse.json(
      { error: "Game already started" },
      { status: 409 }
    );
  }

  const added = await addPlayer(code, name);
  if (!added) {
    return NextResponse.json({ error: "Name already taken" }, { status: 409 });
  }

  return NextResponse.json({ ok: true, code, name });
}
