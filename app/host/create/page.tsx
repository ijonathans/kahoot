"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface DraftQuestion {
  text: string;
  options: string[];
  correctIndex: number;
}

const emptyQuestion = (): DraftQuestion => ({
  text: "",
  options: ["", "", "", ""],
  correctIndex: 0,
});

const OPTION_COLORS = [
  "border-red-500",
  "border-blue-500",
  "border-yellow-500",
  "border-green-600",
];

export default function CreateGame() {
  const router = useRouter();
  const [questions, setQuestions] = useState<DraftQuestion[]>([
    emptyQuestion(),
  ]);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  function update(i: number, patch: Partial<DraftQuestion>) {
    setQuestions((qs) =>
      qs.map((q, idx) => (idx === i ? { ...q, ...patch } : q))
    );
  }

  function updateOption(i: number, oi: number, value: string) {
    setQuestions((qs) =>
      qs.map((q, idx) =>
        idx === i
          ? { ...q, options: q.options.map((o, j) => (j === oi ? value : o)) }
          : q
      )
    );
  }

  async function create() {
    setError(null);

    const cleaned = [];
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.text.trim()) {
        setError(`Question ${i + 1}: text is empty`);
        return;
      }
      const filled = q.options
        .map((o, idx) => ({ text: o.trim(), idx }))
        .filter((o) => o.text !== "");
      if (filled.length < 2) {
        setError(`Question ${i + 1}: need at least 2 answers`);
        return;
      }
      const correctPos = filled.findIndex((o) => o.idx === q.correctIndex);
      if (correctPos === -1) {
        setError(`Question ${i + 1}: correct answer is empty`);
        return;
      }
      cleaned.push({
        text: q.text.trim(),
        options: filled.map((o) => o.text),
        correctIndex: correctPos,
      });
    }

    setCreating(true);
    try {
      const res = await fetch("/api/game/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questions: cleaned }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not create game");
        return;
      }
      sessionStorage.setItem(`host:${data.code}`, data.hostToken);
      router.push(`/host/${data.code}`);
    } catch {
      setError("Network error, try again");
    } finally {
      setCreating(false);
    }
  }

  return (
    <main className="flex-1 bg-gradient-to-br from-indigo-600 to-purple-700 p-4 sm:p-8">
      <div className="max-w-2xl mx-auto flex flex-col gap-6">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-extrabold text-white">Build your quiz</h1>
          <Link href="/" className="text-white/80 hover:text-white underline">
            ← Home
          </Link>
        </div>

        {questions.map((q, i) => (
          <div
            key={i}
            className="bg-white rounded-2xl shadow-xl p-5 flex flex-col gap-3"
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-gray-500">Question {i + 1}</span>
              {questions.length > 1 && (
                <button
                  onClick={() =>
                    setQuestions((qs) => qs.filter((_, idx) => idx !== i))
                  }
                  className="text-red-500 hover:text-red-700 text-sm font-medium"
                >
                  Remove
                </button>
              )}
            </div>
            <input
              value={q.text}
              onChange={(e) => update(i, { text: e.target.value })}
              placeholder="Type your question…"
              className="text-lg border-2 border-gray-300 rounded-lg p-3 text-gray-900 placeholder-gray-400 focus:border-indigo-500 outline-none"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {q.options.map((opt, oi) => (
                <label
                  key={oi}
                  className={`flex items-center gap-2 border-2 ${OPTION_COLORS[oi]} rounded-lg p-2`}
                >
                  <input
                    type="radio"
                    name={`correct-${i}`}
                    checked={q.correctIndex === oi}
                    onChange={() => update(i, { correctIndex: oi })}
                    className="w-5 h-5 accent-green-600 shrink-0"
                    title="Mark as correct answer"
                  />
                  <input
                    value={opt}
                    onChange={(e) => updateOption(i, oi, e.target.value)}
                    placeholder={
                      oi < 2 ? `Answer ${oi + 1}` : `Answer ${oi + 1} (optional)`
                    }
                    className="flex-1 min-w-0 text-gray-900 placeholder-gray-400 outline-none"
                  />
                </label>
              ))}
            </div>
            <p className="text-xs text-gray-400">
              Select the radio button next to the correct answer.
            </p>
          </div>
        ))}

        <button
          onClick={() => setQuestions((qs) => [...qs, emptyQuestion()])}
          className="bg-white/20 hover:bg-white/30 text-white font-bold rounded-xl p-3 border-2 border-dashed border-white/50 transition-colors"
        >
          + Add question
        </button>

        {error && (
          <p className="text-white bg-red-600/90 rounded-lg p-3 text-center font-medium">
            {error}
          </p>
        )}

        <button
          onClick={create}
          disabled={creating}
          className="bg-green-500 hover:bg-green-600 disabled:opacity-50 text-white text-xl font-extrabold rounded-xl p-4 shadow-lg transition-colors"
        >
          {creating ? "Creating…" : "Create Game"}
        </button>
      </div>
    </main>
  );
}
