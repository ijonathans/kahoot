"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

type DraftQuestionType = "single" | "multiple" | "input";
type DraftBlankType = "text" | "number";

interface DraftOption {
  text: string;
  imageUrl: string;
}

interface DraftBlank {
  label: string;
  answer: string;
  type: DraftBlankType;
}

interface DraftQuestion {
  text: string;
  imageUrl: string;
  options: DraftOption[];
  type: DraftQuestionType;
  correctIndexes: number[];
  blanks: DraftBlank[];
  durationMs: number;
}

const MIN_DURATION_MS = 5_000;
const MAX_DURATION_MS = 120_000;
const DEFAULT_CHOICE_DURATION_MS = 10_000;
const DEFAULT_INPUT_DURATION_MS = 30_000;

const emptyOption = (): DraftOption => ({ text: "", imageUrl: "" });
const emptyBlank = (): DraftBlank => ({ label: "", answer: "", type: "text" });

const emptyQuestion = (): DraftQuestion => ({
  text: "",
  imageUrl: "",
  options: [emptyOption(), emptyOption(), emptyOption(), emptyOption()],
  type: "single",
  correctIndexes: [0],
  blanks: [emptyBlank()],
  durationMs: DEFAULT_CHOICE_DURATION_MS,
});

const OPTION_COLORS = [
  "border-boom",
  "border-boom-deep",
  "border-boom-electric",
  "border-boom-lavender",
];

function isDraftOption(o: unknown): o is DraftOption {
  return (
    typeof o === "object" &&
    o !== null &&
    typeof (o as DraftOption).text === "string" &&
    typeof (o as DraftOption).imageUrl === "string"
  );
}

function isDraftBlank(b: unknown): b is DraftBlank {
  if (typeof b !== "object" || b === null) return false;
  const blank = b as DraftBlank;
  return (
    typeof blank.label === "string" &&
    typeof blank.answer === "string" &&
    (blank.type === undefined || blank.type === "text" || blank.type === "number")
  );
}

function normalizeImportedQuestion(q: DraftQuestion): DraftQuestion {
  return {
    ...q,
    imageUrl: typeof q.imageUrl === "string" ? q.imageUrl : "",
    durationMs:
      typeof q.durationMs === "number" &&
      q.durationMs >= MIN_DURATION_MS &&
      q.durationMs <= MAX_DURATION_MS
        ? q.durationMs
        : q.type === "input"
        ? DEFAULT_INPUT_DURATION_MS
        : DEFAULT_CHOICE_DURATION_MS,
    blanks: (q.blanks ?? []).map((b) => ({ ...b, type: b.type ?? "text" })),
  };
}

function isDraftQuestion(q: unknown): q is DraftQuestion {
  if (typeof q !== "object" || q === null) return false;
  const question = q as DraftQuestion;
  if (typeof question.text !== "string") return false;

  if (question.type === "input") {
    return (
      Array.isArray(question.blanks) &&
      question.blanks.length > 0 &&
      question.blanks.length <= 4 &&
      question.blanks.every(isDraftBlank)
    );
  }

  return (
    Array.isArray(question.options) &&
    question.options.length >= 2 &&
    question.options.length <= 4 &&
    question.options.every(isDraftOption) &&
    (question.type === "single" || question.type === "multiple") &&
    Array.isArray(question.correctIndexes) &&
    question.correctIndexes.length > 0 &&
    question.correctIndexes.every(
      (idx) =>
        Number.isInteger(idx) && idx >= 0 && idx < question.options.length
    ) &&
    (question.type !== "single" || question.correctIndexes.length === 1)
  );
}

export default function CreateGame() {
  const router = useRouter();
  const [questions, setQuestions] = useState<DraftQuestion[]>([
    emptyQuestion(),
  ]);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const importInputRef = useRef<HTMLInputElement>(null);

  function exportQuestions() {
    const blob = new Blob([JSON.stringify(questions, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "quiz-questions.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function importQuestions(file: File) {
    setError(null);
    try {
      const parsed = JSON.parse(await file.text());
      if (
        !Array.isArray(parsed) ||
        parsed.length === 0 ||
        !parsed.every(isDraftQuestion)
      ) {
        setError("Invalid quiz JSON file");
        return;
      }
      setQuestions(parsed.map(normalizeImportedQuestion));
    } catch {
      setError("Could not read that file as JSON");
    }
  }

  function update(i: number, patch: Partial<DraftQuestion>) {
    setQuestions((qs) =>
      qs.map((q, idx) => (idx === i ? { ...q, ...patch } : q))
    );
  }

  function updateOption(i: number, oi: number, patch: Partial<DraftOption>) {
    setQuestions((qs) =>
      qs.map((q, idx) =>
        idx === i
          ? {
              ...q,
              options: q.options.map((o, j) =>
                j === oi ? { ...o, ...patch } : o
              ),
            }
          : q
      )
    );
  }

  function setQuestionType(i: number, type: DraftQuestionType) {
    setQuestions((qs) =>
      qs.map((q, idx) =>
        idx === i
          ? {
              ...q,
              type,
              // single can only keep the first previously-marked answer
              correctIndexes:
                type === "single"
                  ? q.correctIndexes.slice(0, 1)
                  : q.correctIndexes,
              // switch to the type's typical default time, unless already customized
              durationMs:
                q.type === type
                  ? q.durationMs
                  : type === "input"
                  ? DEFAULT_INPUT_DURATION_MS
                  : DEFAULT_CHOICE_DURATION_MS,
            }
          : q
      )
    );
  }

  function setDuration(i: number, ms: number) {
    update(i, {
      durationMs: Math.min(MAX_DURATION_MS, Math.max(MIN_DURATION_MS, ms)),
    });
  }

  function updateBlank(i: number, bi: number, patch: Partial<DraftBlank>) {
    setQuestions((qs) =>
      qs.map((q, idx) =>
        idx === i
          ? {
              ...q,
              blanks: q.blanks.map((b, j) =>
                j === bi ? { ...b, ...patch } : b
              ),
            }
          : q
      )
    );
  }

  function addBlank(i: number) {
    setQuestions((qs) =>
      qs.map((q, idx) =>
        idx === i && q.blanks.length < 4
          ? { ...q, blanks: [...q.blanks, emptyBlank()] }
          : q
      )
    );
  }

  function removeBlank(i: number, bi: number) {
    setQuestions((qs) =>
      qs.map((q, idx) =>
        idx === i ? { ...q, blanks: q.blanks.filter((_, j) => j !== bi) } : q
      )
    );
  }

  function toggleCorrect(i: number, oi: number) {
    setQuestions((qs) =>
      qs.map((q, idx) => {
        if (idx !== i) return q;
        if (q.type === "single") return { ...q, correctIndexes: [oi] };
        const has = q.correctIndexes.includes(oi);
        return {
          ...q,
          correctIndexes: has
            ? q.correctIndexes.filter((x) => x !== oi)
            : [...q.correctIndexes, oi].sort((a, b) => a - b),
        };
      })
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

      if (q.type === "input") {
        const blanks = q.blanks
          .map((b) => ({
            label: b.label.trim(),
            answer: b.answer.trim(),
            type: b.type,
          }))
          .filter((b) => b.label !== "" || b.answer !== "");
        if (blanks.length === 0) {
          setError(`Question ${i + 1}: need at least 1 input`);
          return;
        }
        if (blanks.some((b) => b.label === "" || b.answer === "")) {
          setError(`Question ${i + 1}: every input needs a name and answer`);
          return;
        }
        if (
          blanks.some((b) => b.type === "number" && !Number.isFinite(Number(b.answer)))
        ) {
          setError(`Question ${i + 1}: number inputs need a numeric answer`);
          return;
        }
        cleaned.push({
          text: q.text.trim(),
          imageUrl: q.imageUrl.trim() || undefined,
          type: q.type,
          blanks,
          durationMs: q.durationMs,
        });
        continue;
      }

      const filled = q.options
        .map((o, idx) => ({
          text: o.text.trim(),
          imageUrl: o.imageUrl.trim(),
          idx,
        }))
        .filter((o) => o.text !== "" || o.imageUrl !== "");
      if (filled.length < 2) {
        setError(`Question ${i + 1}: need at least 2 answers`);
        return;
      }
      const correctPositions = q.correctIndexes
        .map((ci) => filled.findIndex((o) => o.idx === ci))
        .filter((pos) => pos !== -1);
      if (correctPositions.length === 0) {
        setError(`Question ${i + 1}: correct answer is empty`);
        return;
      }
      if (q.type === "single" && correctPositions.length !== 1) {
        setError(`Question ${i + 1}: pick exactly one correct answer`);
        return;
      }
      cleaned.push({
        text: q.text.trim(),
        imageUrl: q.imageUrl.trim() || undefined,
        options: filled.map((o) => ({
          text: o.text || undefined,
          imageUrl: o.imageUrl || undefined,
        })),
        type: q.type,
        correctIndexes: correctPositions,
        durationMs: q.durationMs,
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
    <main className="flex-1 p-4 sm:p-8">
      <div className="max-w-2xl mx-auto flex flex-col gap-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="text-3xl font-extrabold text-boom-lavender">Build your quiz</h1>
          <Link href="/" className="text-boom-electric hover:text-boom-lavender underline">
            ← Home
          </Link>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={exportQuestions}
            className="bg-boom-ice hover:bg-boom-lavender/40 text-boom-deep font-bold rounded-xl px-4 py-2 border-2 border-boom-lavender transition-colors"
          >
            Export JSON
          </button>
          <button
            onClick={() => importInputRef.current?.click()}
            className="bg-boom-ice hover:bg-boom-lavender/40 text-boom-deep font-bold rounded-xl px-4 py-2 border-2 border-boom-lavender transition-colors"
          >
            Import JSON
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) importQuestions(file);
              e.target.value = "";
            }}
          />
        </div>

        {questions.map((q, i) => (
          <div
            key={i}
            className="bg-white border border-boom-lavender rounded-2xl shadow-xl p-5 flex flex-col gap-3"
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
              className="text-lg border-2 border-gray-300 rounded-lg p-3 text-gray-900 placeholder-gray-400 focus:border-boom-electric outline-none"
            />
            <div className="flex items-center gap-2">
              <input
                value={q.imageUrl}
                onChange={(e) => update(i, { imageUrl: e.target.value })}
                placeholder="Question image URL (optional)"
                className="flex-1 min-w-0 border-2 border-gray-300 rounded-lg p-2 text-sm text-gray-900 placeholder-gray-400 focus:border-boom-electric outline-none"
              />
              {q.imageUrl.trim() && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={q.imageUrl.trim()}
                  alt=""
                  className="w-10 h-10 object-cover rounded shrink-0"
                />
              )}
            </div>
            <div className="flex items-center gap-2 text-sm font-bold">
              <button
                type="button"
                onClick={() => setQuestionType(i, "single")}
                className={`rounded-lg px-3 py-1.5 border-2 transition-colors ${
                  q.type === "single"
                    ? "bg-boom text-white border-boom"
                    : "border-gray-300 text-gray-500"
                }`}
              >
                Single answer
              </button>
              <button
                type="button"
                onClick={() => setQuestionType(i, "multiple")}
                className={`rounded-lg px-3 py-1.5 border-2 transition-colors ${
                  q.type === "multiple"
                    ? "bg-boom text-white border-boom"
                    : "border-gray-300 text-gray-500"
                }`}
              >
                Multiple answers
              </button>
              <button
                type="button"
                onClick={() => setQuestionType(i, "input")}
                className={`rounded-lg px-3 py-1.5 border-2 transition-colors ${
                  q.type === "input"
                    ? "bg-boom text-white border-boom"
                    : "border-gray-300 text-gray-500"
                }`}
              >
                Input
              </button>
            </div>

            <div className="flex items-center gap-3">
              <label className="text-sm font-bold text-gray-500 shrink-0">
                Time limit
              </label>
              <input
                type="range"
                min={MIN_DURATION_MS / 1000}
                max={MAX_DURATION_MS / 1000}
                step={5}
                value={Math.round(q.durationMs / 1000)}
                onChange={(e) => setDuration(i, Number(e.target.value) * 1000)}
                className="flex-1 accent-boom"
              />
              <span className="text-sm font-bold text-gray-700 w-12 text-right">
                {Math.round(q.durationMs / 1000)}s
              </span>
            </div>

            {q.type === "input" ? (
              <>
                <div className="flex flex-col gap-2">
                  {q.blanks.map((blank, bi) => (
                    <div key={bi} className="flex flex-col gap-1.5 border-2 border-gray-200 rounded-lg p-2">
                      <div className="flex items-center gap-2">
                        <input
                          value={blank.label}
                          onChange={(e) =>
                            updateBlank(i, bi, { label: e.target.value })
                          }
                          placeholder="Input name (e.g. Make)"
                          className="flex-1 min-w-0 border-2 border-gray-300 rounded-lg p-2 text-gray-900 placeholder-gray-400 focus:border-boom-electric outline-none"
                        />
                        <input
                          value={blank.answer}
                          onChange={(e) =>
                            updateBlank(i, bi, { answer: e.target.value })
                          }
                          placeholder={
                            blank.type === "number"
                              ? "Correct number (e.g. 4.00)"
                              : "Correct answer (e.g. Honda)"
                          }
                          inputMode={blank.type === "number" ? "decimal" : "text"}
                          className="flex-1 min-w-0 border-2 border-gray-300 rounded-lg p-2 text-gray-900 placeholder-gray-400 focus:border-boom-electric outline-none"
                        />
                        {q.blanks.length > 1 && (
                          <button
                            onClick={() => removeBlank(i, bi)}
                            className="text-red-500 hover:text-red-700 text-sm font-medium shrink-0"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs font-bold pl-1">
                        <button
                          type="button"
                          onClick={() => updateBlank(i, bi, { type: "text" })}
                          className={`rounded-md px-2 py-1 border-2 transition-colors ${
                            blank.type !== "number"
                              ? "bg-boom-electric text-white border-boom-electric"
                              : "border-gray-300 text-gray-500"
                          }`}
                        >
                          Exact text
                        </button>
                        <button
                          type="button"
                          onClick={() => updateBlank(i, bi, { type: "number" })}
                          className={`rounded-md px-2 py-1 border-2 transition-colors ${
                            blank.type === "number"
                              ? "bg-boom-electric text-white border-boom-electric"
                              : "border-gray-300 text-gray-500"
                          }`}
                        >
                          Closest number wins
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                {q.blanks.length < 4 && (
                  <button
                    onClick={() => addBlank(i)}
                    className="bg-boom/10 hover:bg-boom/20 text-boom font-bold rounded-lg p-2 border-2 border-dashed border-boom/40 transition-colors text-sm"
                  >
                    + Add input
                  </button>
                )}
                <p className="text-xs text-gray-400">
                  Players get {Math.round(q.durationMs / 1000)} seconds to type an answer for each input.
                  &quot;Exact text&quot; needs a case/spacing-insensitive exact match.
                  &quot;Closest number wins&quot; awards more credit the closer the
                  guess is to the answer (e.g. for &quot;How much is the bag? $4.00&quot;,
                  guessing 3.95 scores higher than guessing 3.85).
                </p>
              </>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {q.options.map((opt, oi) => (
                    <div
                      key={oi}
                      className={`flex flex-col gap-2 border-2 ${OPTION_COLORS[oi]} rounded-lg p-2`}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type={q.type === "single" ? "radio" : "checkbox"}
                          name={`correct-${i}`}
                          checked={q.correctIndexes.includes(oi)}
                          onChange={() => toggleCorrect(i, oi)}
                          className="w-5 h-5 accent-boom shrink-0"
                          title="Mark as correct answer"
                        />
                        <input
                          value={opt.text}
                          onChange={(e) =>
                            updateOption(i, oi, { text: e.target.value })
                          }
                          placeholder={
                            oi < 2
                              ? `Answer ${oi + 1}`
                              : `Answer ${oi + 1} (optional)`
                          }
                          className="flex-1 min-w-0 text-gray-900 placeholder-gray-400 outline-none"
                        />
                      </div>
                      <div className="flex items-center gap-2 pl-7">
                        <input
                          value={opt.imageUrl}
                          onChange={(e) =>
                            updateOption(i, oi, { imageUrl: e.target.value })
                          }
                          placeholder="Image URL (optional)"
                          className="flex-1 min-w-0 text-sm text-gray-900 placeholder-gray-400 outline-none border-t border-gray-200 pt-2"
                        />
                        {opt.imageUrl.trim() && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={opt.imageUrl.trim()}
                            alt=""
                            className="w-10 h-10 object-cover rounded shrink-0"
                          />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-gray-400">
                  {q.type === "single"
                    ? "Select the radio button next to the correct answer."
                    : "Check every correct answer — players get full credit only for selecting all of them."}{" "}
                  Each answer needs text, an image URL, or both.
                </p>
              </>
            )}
          </div>
        ))}

        <button
          onClick={() => setQuestions((qs) => [...qs, emptyQuestion()])}
          className="bg-boom/10 hover:bg-boom/20 text-boom font-bold rounded-xl p-3 border-2 border-dashed border-boom/40 transition-colors"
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
          className="bg-boom hover:bg-boom-deep disabled:opacity-50 text-white text-xl font-extrabold rounded-xl p-4 shadow-lg transition-colors"
        >
          {creating ? "Creating…" : "Create Game"}
        </button>
      </div>
    </main>
  );
}
