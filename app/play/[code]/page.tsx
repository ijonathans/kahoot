"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { usePollGame } from "@/lib/usePollGame";
import { useSessionValue } from "@/lib/useSessionValue";

const ANSWER_STYLES = [
  { bg: "bg-red-500 active:bg-red-600", shape: "▲" },
  { bg: "bg-blue-500 active:bg-blue-600", shape: "◆" },
  { bg: "bg-yellow-500 active:bg-yellow-600", shape: "●" },
  { bg: "bg-green-600 active:bg-green-700", shape: "■" },
];

export default function PlayGame() {
  const { code } = useParams<{ code: string }>();
  const name = useSessionValue(`player:${code}`);

  const { state, error } = usePollGame(code, { name: name ?? undefined });

  // answered locally for the current question (server also blocks doubles)
  const [answeredQ, setAnsweredQ] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function answer(choice: number) {
    if (state === null || submitting || answeredQ === state.currentQuestion)
      return;
    setSubmitting(true);
    setAnsweredQ(state.currentQuestion);
    try {
      const res = await fetch("/api/game/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, name, choice }),
      });
      if (!res.ok) {
        const data = await res.json();
        // "Already answered" stays locked; anything else unlocks for retry
        if (data.error !== "Already answered") {
          setAnsweredQ(null);
        }
      }
    } catch {
      setAnsweredQ(null);
    } finally {
      setSubmitting(false);
    }
  }

  if (name === undefined) return null;

  if (!name) {
    return (
      <Center>
        <p className="text-white text-xl text-center">
          You haven&apos;t joined this game in this browser.
        </p>
        <Link
          href="/"
          className="bg-white text-indigo-700 font-bold rounded-xl px-6 py-3"
        >
          Join with code
        </Link>
      </Center>
    );
  }

  if (error) {
    return (
      <Center>
        <p className="text-white text-xl text-center">{error}</p>
        <Link href="/" className="text-white underline">
          Back to home
        </Link>
      </Center>
    );
  }

  if (!state) {
    return (
      <Center>
        <p className="text-white text-xl animate-pulse">Loading…</p>
      </Center>
    );
  }

  const hasAnswered = answeredQ === state.currentQuestion;
  const myRank = state.leaderboard?.find((e) => e.name === name);

  return (
    <main className="flex-1 flex flex-col bg-gradient-to-br from-indigo-600 to-purple-700 p-4">
      <div className="flex items-center justify-between text-white/90 font-medium mb-4">
        <span>{name}</span>
        <span>{state.code}</span>
      </div>

      {state.status === "lobby" && (
        <Center>
          <p className="text-3xl font-extrabold text-white">You&apos;re in! 🎉</p>
          <p className="text-white/80 text-lg">
            Waiting for the host to start…
          </p>
          <p className="text-white/60">
            {state.playerCount} player{state.playerCount === 1 ? "" : "s"} in
            the lobby
          </p>
        </Center>
      )}

      {state.status === "question" && state.question && (
        <div className="flex-1 flex flex-col gap-4">
          <p className="text-white text-center font-bold">
            Question {state.currentQuestion + 1} / {state.totalQuestions}
          </p>
          <h2 className="bg-white rounded-2xl shadow-xl p-4 text-xl font-bold text-gray-900 text-center">
            {state.question.text}
          </h2>
          {hasAnswered ? (
            <Center>
              <p className="text-3xl font-extrabold text-white">Answer sent!</p>
              <p className="text-white/80">Waiting for everyone else…</p>
            </Center>
          ) : (
            <div className="flex-1 grid grid-cols-2 gap-3">
              {state.question.options.map((opt, i) => (
                <button
                  key={i}
                  onClick={() => answer(i)}
                  disabled={submitting}
                  className={`${ANSWER_STYLES[i].bg} disabled:opacity-60 text-white rounded-2xl p-3 flex flex-col items-center justify-center gap-2 shadow-lg transition-transform active:scale-95`}
                >
                  <span className="text-3xl">{ANSWER_STYLES[i].shape}</span>
                  <span className="text-lg font-bold break-words">{opt}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {state.status === "reveal" && (
        <Center>
          {state.yourAnswer ? (
            state.yourAnswer.points > 0 ? (
              <>
                <p className="text-5xl">✅</p>
                <p className="text-3xl font-extrabold text-white">Correct!</p>
                <p className="text-2xl font-bold text-yellow-300">
                  +{state.yourAnswer.points} points
                </p>
              </>
            ) : (
              <>
                <p className="text-5xl">❌</p>
                <p className="text-3xl font-extrabold text-white">Wrong</p>
              </>
            )
          ) : (
            <>
              <p className="text-5xl">⏰</p>
              <p className="text-3xl font-extrabold text-white">Too slow!</p>
            </>
          )}
          {myRank && (
            <p className="text-white/90 text-lg">
              You&apos;re #{myRank.rank} with {myRank.score} points
            </p>
          )}
        </Center>
      )}

      {state.status === "finished" && (
        <Center>
          <p className="text-5xl">🏆</p>
          {myRank?.rank === 1 ? (
            <p className="text-4xl font-extrabold text-yellow-300">
              You won! 🎉
            </p>
          ) : (
            <p className="text-3xl font-extrabold text-white">
              You finished #{myRank?.rank ?? "?"}
            </p>
          )}
          <p className="text-white/90 text-xl">{myRank?.score ?? 0} points</p>
          <div className="w-full max-w-sm mt-4 flex flex-col gap-2">
            {state.leaderboard?.slice(0, 5).map((e) => (
              <div
                key={e.name}
                className={`flex justify-between rounded-lg px-4 py-2 ${
                  e.name === name
                    ? "bg-yellow-300 text-gray-900 font-extrabold"
                    : "bg-white/15 text-white"
                }`}
              >
                <span>
                  {e.rank}. {e.name}
                </span>
                <span className="font-mono">{e.score}</span>
              </div>
            ))}
          </div>
          <Link href="/" className="text-white/80 underline mt-2">
            Play another game
          </Link>
        </Center>
      )}
    </main>
  );
}

function Center({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-3 p-6">
      {children}
    </div>
  );
}
