"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { usePollGame, type GameState } from "@/lib/usePollGame";
import { useSessionValue } from "@/lib/useSessionValue";
import PawIcon from "@/app/PawIcon";

const ANSWER_STYLES = [
  { bg: "bg-boom active:bg-boom-deep text-white" },
  { bg: "bg-boom-deep active:bg-boom text-white" },
  { bg: "bg-boom-electric active:bg-boom text-white" },
  { bg: "bg-boom-lavender active:bg-boom-electric text-boom-deep" },
];

export default function PlayGame() {
  const { code } = useParams<{ code: string }>();
  const name = useSessionValue(`player:${code}`);

  const { state, error } = usePollGame(code, { name: name ?? undefined });

  // answered locally for the current question (server also blocks doubles)
  const [answeredQ, setAnsweredQ] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // in-progress selection for multi-answer questions (cleared each question)
  const [selected, setSelected] = useState<Set<number>>(new Set());
  // in-progress typed answers for input questions (cleared each question)
  const [texts, setTexts] = useState<string[]>([]);

  useEffect(() => {
    setSelected(new Set());
    setTexts([]);
  }, [state?.currentQuestion]);

  function toggleSelected(i: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  }

  function setText(i: number, value: string) {
    setTexts((prev) => {
      const next = [...prev];
      next[i] = value;
      return next;
    });
  }

  async function submitAnswer(body: { choices?: number[]; texts?: string[] }) {
    if (state === null || submitting || answeredQ === state.currentQuestion)
      return;
    setSubmitting(true);
    setAnsweredQ(state.currentQuestion);
    try {
      const res = await fetch("/api/game/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, name, ...body }),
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

  function submit(choices: number[]) {
    return submitAnswer({ choices });
  }

  function submitTexts(values: string[]) {
    return submitAnswer({ texts: values });
  }

  if (name === undefined) return null;

  if (!name) {
    return (
      <Center>
        <p className="text-boom-lavender text-xl text-center">
          You haven&apos;t joined this game in this browser.
        </p>
        <Link
          href="/"
          className="bg-boom text-white font-bold rounded-xl px-6 py-3"
        >
          Join with code
        </Link>
      </Center>
    );
  }

  if (error) {
    return (
      <Center>
        <p className="text-boom-lavender text-xl text-center">{error}</p>
        <Link href="/" className="text-boom-electric underline">
          Back to home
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

  const hasAnswered = answeredQ === state.currentQuestion;
  const myRank = state.leaderboard?.find((e) => e.name === name);

  return (
    <main className="flex-1 flex flex-col p-4">
      <div className="flex items-center justify-between text-boom-lavender font-medium mb-4">
        <span>{name}</span>
        <span>{state.code}</span>
      </div>

      {state.status === "lobby" && (
        <Center>
          <p className="text-3xl font-extrabold text-boom-lavender">You&apos;re in! 🎉</p>
          <p className="text-boom-lavender/80 text-lg">
            Waiting for the host to start…
          </p>
          <p className="text-boom-lavender/60">
            {state.playerCount} player{state.playerCount === 1 ? "" : "s"} in
            the lobby
          </p>
        </Center>
      )}

      {state.status === "question" && state.question && (
        <div className="flex-1 flex flex-col gap-4">
          <p className="text-boom-lavender text-center font-bold">
            Question {state.currentQuestion + 1} / {state.totalQuestions}
          </p>
          <div className="bg-white border border-boom-lavender rounded-2xl shadow-xl p-4 flex flex-col gap-3">
            <h2 className="text-xl font-bold text-gray-900 text-center">
              {state.question.text}
            </h2>
            {state.question.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={state.question.imageUrl}
                alt=""
                className="w-full max-h-56 object-contain rounded-lg"
              />
            )}
          </div>
          {state.question.type === "multiple" && !hasAnswered && (
            <p className="text-boom-lavender/80 text-center text-sm font-bold">
              Select all that apply
            </p>
          )}
          {hasAnswered ? (
            <Center>
              <p className="text-3xl font-extrabold text-boom-lavender">Answer sent!</p>
              <p className="text-boom-lavender/80">Waiting for everyone else…</p>
            </Center>
          ) : state.question.type === "input" ? (
            <div className="flex-1 flex flex-col gap-3">
              {state.question.blankLabels.map((label, i) => (
                <input
                  key={i}
                  value={texts[i] ?? ""}
                  onChange={(e) => setText(i, e.target.value)}
                  placeholder={label}
                  disabled={submitting}
                  className="bg-white border-2 border-gray-300 rounded-xl p-3 text-lg text-gray-900 placeholder-gray-400 focus:border-boom-electric outline-none disabled:opacity-60"
                />
              ))}
              <button
                onClick={() => submitTexts(texts)}
                disabled={
                  submitting ||
                  state.question.blankLabels.some((_, i) => !texts[i]?.trim())
                }
                className="bg-boom hover:bg-boom-deep disabled:opacity-40 text-white font-extrabold rounded-xl p-3 shadow-lg transition-colors"
              >
                Submit
              </button>
            </div>
          ) : (
            <>
              <div className="flex-1 grid grid-cols-2 gap-3 content-center">
                {state.question.options.map((opt, i) => {
                  const isMulti = state.question!.type === "multiple";
                  const isSelected = isMulti && selected.has(i);
                  return (
                    <button
                      key={i}
                      onClick={() =>
                        isMulti ? toggleSelected(i) : submit([i])
                      }
                      disabled={submitting}
                      className={`${ANSWER_STYLES[i].bg} disabled:opacity-60 aspect-square rounded-2xl p-3 flex flex-col items-center justify-center gap-2 shadow-lg transition-transform active:scale-95 overflow-hidden ${
                        isSelected ? "ring-4 ring-white scale-95" : ""
                      }`}
                    >
                      {opt.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={opt.imageUrl}
                          alt=""
                          className="w-full flex-1 min-h-0 object-contain rounded-lg"
                        />
                      ) : (
                        <PawIcon className="w-8 h-8" />
                      )}
                      {opt.text && (
                        <span className="text-lg font-bold break-words shrink-0">
                          {opt.text}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              {state.question.type === "multiple" && (
                <button
                  onClick={() => submit([...selected])}
                  disabled={submitting || selected.size === 0}
                  className="bg-boom-lavender disabled:opacity-40 text-boom-deep font-extrabold rounded-xl p-3 shadow-lg transition-colors"
                >
                  Submit
                </button>
              )}
            </>
          )}
        </div>
      )}

      {state.status === "reveal" && (
        <Center>
          {state.yourAnswer ? (
            state.yourAnswer.points > 0 ? (
              <>
                <p className="text-5xl">✅</p>
                <p className="text-3xl font-extrabold text-boom-lavender">
                  {isFullyCorrect(state) ? "Correct!" : "Partial credit!"}
                </p>
                <p className="text-2xl font-bold text-boom">
                  +{state.yourAnswer.points} points
                </p>
              </>
            ) : (
              <>
                <p className="text-5xl">❌</p>
                <p className="text-3xl font-extrabold text-boom-lavender">Wrong</p>
              </>
            )
          ) : (
            <>
              <p className="text-5xl">⏰</p>
              <p className="text-3xl font-extrabold text-boom-lavender">Too slow!</p>
            </>
          )}
          {myRank && (
            <p className="text-boom-lavender/80 text-lg">
              You&apos;re #{myRank.rank} with {myRank.score} points
            </p>
          )}
        </Center>
      )}

      {state.status === "finished" && (
        <Center>
          <p className="text-5xl">🏆</p>
          {myRank?.rank === 1 ? (
            <p className="text-4xl font-extrabold text-boom">
              You won! 🎉
            </p>
          ) : (
            <p className="text-3xl font-extrabold text-boom-lavender">
              You finished #{myRank?.rank ?? "?"}
            </p>
          )}
          <p className="text-boom-lavender/80 text-xl">{myRank?.score ?? 0} points</p>
          <div className="w-full max-w-sm mt-4 flex flex-col gap-2">
            {state.leaderboard?.slice(0, 5).map((e) => (
              <div
                key={e.name}
                className={`flex justify-between rounded-lg px-4 py-2 ${
                  e.name === name
                    ? "bg-boom-lavender text-boom-deep font-extrabold"
                    : "bg-white/70 text-boom-deep"
                }`}
              >
                <span>
                  {e.rank}. {e.name}
                </span>
                <span className="font-mono">{e.score}</span>
              </div>
            ))}
          </div>
          <Link href="/" className="text-boom-electric underline mt-2">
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

function isFullyCorrect(state: GameState): boolean {
  const yourAnswer = state.yourAnswer;
  if (!yourAnswer) return false;
  if (state.blankAnswers) {
    return state.blankAnswers.every(
      (answer, i) =>
        (yourAnswer.texts[i] ?? "").trim().toLowerCase() ===
        answer.trim().toLowerCase()
    );
  }
  if (state.correctIndexes) {
    return (
      yourAnswer.choices.length === state.correctIndexes.length &&
      state.correctIndexes.every((c) => yourAnswer.choices.includes(c))
    );
  }
  return false;
}
