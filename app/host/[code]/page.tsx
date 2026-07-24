"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { usePollGame } from "@/lib/usePollGame";
import { useSessionValue } from "@/lib/useSessionValue";
import PawIcon from "@/app/PawIcon";

const ANSWER_STYLES = [
  { bg: "bg-boom text-white" },
  { bg: "bg-boom-deep text-white" },
  { bg: "bg-boom-electric text-white" },
  { bg: "bg-boom-lavender text-boom-deep" },
];

export default function HostGame() {
  const { code } = useParams<{ code: string }>();
  const hostToken = useSessionValue(`host:${code}`);
  const [actionError, setActionError] = useState<string | null>(null);

  const { state, error } = usePollGame(code, {
    hostToken: hostToken ?? undefined,
  });

  // local 100ms clock for smooth countdown
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(id);
  }, []);

  const advance = useCallback(async () => {
    try {
      const res = await fetch("/api/game/advance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, hostToken }),
      });
      if (!res.ok) {
        const data = await res.json();
        setActionError(data.error ?? "Could not advance");
      } else {
        setActionError(null);
      }
    } catch {
      setActionError("Network error");
    }
  }, [code, hostToken]);

  async function start() {
    try {
      const res = await fetch("/api/game/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, hostToken }),
      });
      if (!res.ok) {
        const data = await res.json();
        setActionError(data.error ?? "Could not start");
      } else {
        setActionError(null);
      }
    } catch {
      setActionError("Network error");
    }
  }

  // countdown interpolated from latest poll snapshot (server-authoritative)
  const remainingMs =
    state?.status === "question" && state.remainingMs !== undefined
      ? Math.max(0, state.remainingMs - (now - state.receivedAt))
      : null;

  // auto-advance: timer expired, or everyone answered (once per question)
  const autoAdvancedForRef = useRef<number>(-1);
  useEffect(() => {
    if (state?.status !== "question") return;
    if (autoAdvancedForRef.current === state.currentQuestion) return;
    const timeUp = remainingMs !== null && remainingMs <= 0;
    const allAnswered =
      state.playerCount > 0 && (state.answeredCount ?? 0) >= state.playerCount;
    if (timeUp || allAnswered) {
      autoAdvancedForRef.current = state.currentQuestion;
      // defer out of the effect body; ref guard prevents duplicate advances
      setTimeout(advance, 0);
    }
  }, [state, remainingMs, advance]);

  if (hostToken === undefined) return null;

  if (!hostToken) {
    return (
      <Center>
        <p className="text-boom-lavender text-xl">
          Host key for this game not found in this browser.
        </p>
        <Link href="/host/create" className="text-boom-electric underline">
          Create a new game
        </Link>
      </Center>
    );
  }

  if (error) {
    return (
      <Center>
        <p className="text-boom-lavender text-xl">{error}</p>
        <Link href="/host/create" className="text-boom-electric underline">
          Create a new game
        </Link>
      </Center>
    );
  }

  if (!state) {
    return (
      <Center>
        <p className="text-boom-lavender text-xl animate-pulse">Loading…</p>
      </Center>
    );
  }

  return (
    <main className="flex-1 flex flex-col p-4 sm:p-8">
      {state.status === "lobby" && (
        <div className="flex-1 flex flex-col items-center justify-center gap-6">
          <p className="text-boom-lavender/80 text-xl">Join at this site with code</p>
          <div className="bg-white border border-boom-lavender rounded-2xl shadow-xl px-10 py-6">
            <span className="text-6xl font-extrabold tracking-[0.3em] text-gray-900">
              {state.code}
            </span>
          </div>
          <div className="text-boom-lavender text-xl">
            {state.playerCount} player{state.playerCount === 1 ? "" : "s"}{" "}
            joined
          </div>
          <div className="flex flex-wrap justify-center gap-2 max-w-xl">
            {state.players.map((p) => (
              <span
                key={p}
                className="bg-boom-lavender/40 text-boom-deep font-medium rounded-full px-4 py-1"
              >
                {p}
              </span>
            ))}
          </div>
          {actionError && <p className="text-red-600">{actionError}</p>}
          <button
            onClick={start}
            disabled={state.playerCount === 0}
            className="bg-boom hover:bg-boom-deep disabled:opacity-50 text-white text-2xl font-extrabold rounded-xl px-10 py-4 shadow-lg transition-colors"
          >
            Start Game
          </button>
        </div>
      )}

      {(state.status === "question" || state.status === "reveal") &&
        state.question && (
          <div className="flex-1 flex flex-col gap-6 max-w-3xl w-full mx-auto">
            <div className="flex items-center justify-between text-boom-lavender font-bold">
              <span>
                Question {state.currentQuestion + 1} / {state.totalQuestions}
              </span>
              <span>
                {state.answeredCount ?? 0} / {state.playerCount} answered
              </span>
            </div>

            {state.status === "question" && remainingMs !== null && (
              <div>
                <div className="text-center text-6xl font-extrabold text-boom-lavender mb-2">
                  {Math.ceil(remainingMs / 1000)}
                </div>
                <div className="h-3 bg-boom-lavender/50 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-boom transition-[width] duration-100 ease-linear"
                    style={{
                      width: `${
                        (remainingMs / state.question.durationMs) * 100
                      }%`,
                    }}
                  />
                </div>
              </div>
            )}

            <div className="bg-white border border-boom-lavender rounded-2xl shadow-xl p-6 flex flex-col gap-4">
              <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 text-center">
                {state.question.text}
              </h2>
              {state.question.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={state.question.imageUrl}
                  alt=""
                  className="w-full max-h-80 object-contain rounded-lg"
                />
              )}
            </div>

            {state.question.type === "input" ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {state.question.blankLabels.map((label, i) => (
                  <div
                    key={i}
                    className="bg-white border border-boom-lavender rounded-xl p-4 flex flex-col gap-1"
                  >
                    <span className="text-boom-deep font-bold">{label}</span>
                    {state.status === "reveal" && (
                      <span className="text-boom text-lg font-extrabold">
                        {state.blankAnswers?.[i]}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {state.question.options.map((opt, i) => {
                  const isCorrect = state.correctIndexes?.includes(i) ?? false;
                  const dimmed = state.status === "reveal" && !isCorrect;
                  return (
                    <div
                      key={i}
                      className={`${ANSWER_STYLES[i].bg} ${
                        dimmed ? "opacity-30" : ""
                      } rounded-xl p-4 flex flex-col items-center gap-2 text-xl font-bold shadow overflow-hidden`}
                    >
                      {opt.imageUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={opt.imageUrl}
                          alt=""
                          className="w-full max-h-56 object-contain rounded-lg"
                        />
                      )}
                      <div className="w-full flex items-center justify-between gap-3">
                        {!opt.imageUrl && (
                          <PawIcon className="w-7 h-7 shrink-0" />
                        )}
                        <span className="flex-1">{opt.text}</span>
                        {state.status === "reveal" && (
                          <span className="text-lg font-extrabold shrink-0">
                            {isCorrect && "✓ "}
                            {state.answerCounts?.[i] ?? 0}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {state.status === "reveal" && (
              <>
                {state.leaderboard && (
                  <Leaderboard entries={state.leaderboard.slice(0, 5)} />
                )}
                {actionError && (
                  <p className="text-red-600 text-center">{actionError}</p>
                )}
                <button
                  onClick={advance}
                  className="bg-boom hover:bg-boom-deep text-white text-xl font-extrabold rounded-xl p-4 shadow-lg transition-colors"
                >
                  {state.currentQuestion + 1 < state.totalQuestions
                    ? "Next Question →"
                    : "Show Final Results 🏆"}
                </button>
              </>
            )}
          </div>
        )}

      {state.status === "finished" && state.leaderboard && (
        <Podium entries={state.leaderboard} />
      )}
    </main>
  );
}

function Center({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex-1 flex flex-col items-center justify-center gap-4 p-6">
      {children}
    </main>
  );
}

function Leaderboard({
  entries,
}: {
  entries: { name: string; score: number; rank: number }[];
}) {
  return (
    <div className="bg-white border border-boom-lavender rounded-2xl p-4">
      <h3 className="text-boom-deep font-bold text-lg mb-2 text-center">
        Leaderboard
      </h3>
      <ol className="flex flex-col gap-1">
        {entries.map((e) => (
          <li
            key={e.name}
            className="flex justify-between text-boom-deep bg-boom-ice rounded-lg px-4 py-2"
          >
            <span className="font-bold">
              {e.rank}. {e.name}
            </span>
            <span className="font-mono">{e.score}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Podium({
  entries,
}: {
  entries: { name: string; score: number; rank: number }[];
}) {
  const medals = ["🥇", "🥈", "🥉"];
  const top = entries.slice(0, 3);
  const rest = entries.slice(3);
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-6 max-w-xl w-full mx-auto">
      <h1 className="text-4xl font-extrabold text-boom-lavender">🏆 Final Results</h1>
      <div className="w-full flex flex-col gap-3">
        {top.map((e, i) => (
          <div
            key={e.name}
            className={`flex items-center justify-between bg-white border border-boom-lavender rounded-2xl shadow-xl px-6 ${
              i === 0 ? "py-6 text-2xl" : "py-4 text-xl"
            } font-extrabold text-gray-900`}
          >
            <span>
              {medals[e.rank - 1] ?? `${e.rank}.`} {e.name}
            </span>
            <span className="font-mono">{e.score}</span>
          </div>
        ))}
        {rest.map((e) => (
          <div
            key={e.name}
            className="flex items-center justify-between bg-white/70 text-boom-deep rounded-xl px-6 py-2 font-medium"
          >
            <span>
              {e.rank}. {e.name}
            </span>
            <span className="font-mono">{e.score}</span>
          </div>
        ))}
      </div>
      <Link
        href="/host/create"
        className="text-boom-electric hover:text-boom-lavender underline underline-offset-4 text-lg"
      >
        Host another game →
      </Link>
    </div>
  );
}
