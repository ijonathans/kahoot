"use client";

import { useEffect, useRef, useState } from "react";
import type { GameStatus, LeaderboardEntry, Option, QuestionType } from "./game";

export interface GameState {
  code: string;
  status: GameStatus;
  playerCount: number;
  players: string[];
  totalQuestions: number;
  currentQuestion: number;
  question?: {
    text: string;
    imageUrl?: string;
    options: Option[];
    type: QuestionType;
    correctCount: number;
    durationMs: number;
    blankLabels: string[];
  };
  answeredCount?: number;
  remainingMs?: number;
  correctIndexes?: number[];
  blankAnswers?: string[];
  yourAnswer?: {
    choices: number[];
    texts: string[];
    elapsedMs: number;
    points: number;
  };
  answerCounts?: number[];
  leaderboard?: LeaderboardEntry[];
  /** client timestamp when this snapshot was received (for countdown interpolation) */
  receivedAt: number;
}

export function usePollGame(
  code: string,
  opts: { name?: string; hostToken?: string; intervalMs?: number } = {}
) {
  const { name, hostToken, intervalMs = 1000 } = opts;
  const [state, setState] = useState<GameState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);

  useEffect(() => {
    let stopped = false;

    async function tick() {
      if (stopped || document.hidden || inFlight.current) return;
      inFlight.current = true;
      try {
        const params = new URLSearchParams({ code });
        if (name) params.set("name", name);
        if (hostToken) params.set("hostToken", hostToken);
        const res = await fetch(`/api/game/state?${params}`, {
          cache: "no-store",
        });
        if (stopped) return;
        if (res.status === 404) {
          setError("Game not found (it may have expired)");
          return;
        }
        if (res.ok) {
          const data = await res.json();
          setState({ ...data, receivedAt: Date.now() });
          setError(null);
        }
      } catch {
        // network hiccup — keep last state, retry next tick
      } finally {
        inFlight.current = false;
      }
    }

    tick();
    const id = setInterval(tick, intervalMs);
    return () => {
      stopped = true;
      clearInterval(id);
    };
  }, [code, name, hostToken, intervalMs]);

  return { state, error };
}
