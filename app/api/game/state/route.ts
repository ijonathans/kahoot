import { NextRequest, NextResponse } from "next/server";
import {
  getAnswers,
  getGame,
  getPlayers,
  getScores,
  toLeaderboard,
} from "@/lib/game";

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const code = params.get("code")?.trim().toUpperCase();
  const name = params.get("name")?.trim() || null;
  const hostToken = params.get("hostToken") || null;

  if (!code) {
    return NextResponse.json({ error: "Code required" }, { status: 400 });
  }

  const game = await getGame(code);
  if (!game) {
    return NextResponse.json({ error: "Game not found" }, { status: 404 });
  }

  const isHost = hostToken !== null && hostToken === game.hostToken;
  const players = await getPlayers(code);

  const state: Record<string, unknown> = {
    code: game.code,
    status: game.status,
    playerCount: players.length,
    players,
    totalQuestions: game.questions.length,
    currentQuestion: game.currentQuestion,
  };

  if (game.status === "question" || game.status === "reveal") {
    const question = game.questions[game.currentQuestion];
    state.question = {
      text: question.text,
      imageUrl: question.imageUrl,
      options: question.options,
      type: question.type,
      correctCount: question.correctIndexes.length,
      durationMs: question.durationMs,
      blankLabels: question.blanks.map((b) => b.label),
    };

    const answers = await getAnswers(code, game.currentQuestion);
    state.answeredCount = Object.keys(answers).length;

    if (game.status === "question" && game.questionStartedAt !== null) {
      state.remainingMs = Math.max(
        0,
        question.durationMs - (Date.now() - game.questionStartedAt)
      );
    }

    // correct answer hidden from players until reveal
    if (game.status === "reveal" || isHost) {
      state.correctIndexes = question.correctIndexes;
      state.blankAnswers = question.blanks.map((b) => b.answer);
    }

    if (game.status === "reveal") {
      if (name && answers[name]) {
        state.yourAnswer = answers[name];
      }
      if (isHost) {
        const counts = question.options.map(() => 0);
        for (const a of Object.values(answers)) {
          for (const c of a.choices) {
            if (c >= 0 && c < counts.length) counts[c]++;
          }
        }
        state.answerCounts = counts;
      }
    }
  }

  if (game.status === "reveal" || game.status === "finished") {
    state.leaderboard = toLeaderboard(await getScores(code));
  }

  return NextResponse.json(state);
}
