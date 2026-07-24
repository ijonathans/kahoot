import { getRedis } from "./redis";
import { GAME_TTL_SECONDS, QUESTION_MS } from "./constants";

export { ANSWER_GRACE_MS, GAME_TTL_SECONDS, QUESTION_MS } from "./constants";

export type GameStatus = "lobby" | "question" | "reveal" | "finished";

export interface Option {
  text?: string;
  imageUrl?: string;
}

export type QuestionType = "single" | "multiple" | "input";

export type BlankType = "text" | "number";

export interface Blank {
  label: string;
  answer: string;
  type?: BlankType; // defaults to "text" when absent
}

export interface Question {
  text: string;
  imageUrl?: string;
  type: QuestionType;
  durationMs: number;
  // "single" / "multiple" questions:
  options: Option[];
  correctIndexes: number[]; // length 1 for "single", >=1 for "multiple"
  // "input" questions:
  blanks: Blank[];
}

export interface Game {
  code: string;
  hostToken: string;
  status: GameStatus;
  questions: Question[];
  currentQuestion: number;
  questionStartedAt: number | null;
}

export interface Answer {
  choices: number[];
  texts: string[]; // parallel to Question.blanks, "input" questions only
  elapsedMs: number;
  points: number;
}

const gameKey = (code: string) => `game:${code}`;
const playersKey = (code: string) => `game:${code}:players`;
const scoresKey = (code: string) => `game:${code}:scores`;
const answersKey = (code: string, qIndex: number) =>
  `game:${code}:answers:${qIndex}`;

export function generateCode(): string {
  // unambiguous characters only (no 0/O, 1/I)
  const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function generateToken(): string {
  return crypto.randomUUID();
}

/**
 * Fraction of credit earned for a picked set against the correct set.
 * Any wrong pick voids the whole answer; otherwise credit is proportional
 * to how many of the correct options were picked.
 */
export function scoreFraction(choices: number[], correctIndexes: number[]): number {
  const correctSet = new Set(correctIndexes);
  const picked = new Set(choices);
  if (picked.size === 0) return 0;
  for (const c of picked) {
    if (!correctSet.has(c)) return 0;
  }
  return picked.size / correctSet.size;
}

function normalizeText(value: string): string {
  return value.trim().toLowerCase();
}

/**
 * Closeness-based credit for a numeric blank: 1 for an exact match, decaying
 * linearly to 0 at a 50%-of-target error (guessing 0 or >=2x the answer
 * scores 0). Lets "closest guess wins" price-style questions award partial
 * credit instead of all-or-nothing.
 */
function scoreNumericBlank(guess: string, answer: string): number {
  const target = Number(answer);
  const value = Number(guess);
  if (!Number.isFinite(target) || !Number.isFinite(value)) return 0;
  if (target === 0) return value === 0 ? 1 : 0;
  const error = Math.abs(value - target) / Math.abs(target);
  return Math.max(0, 1 - error / 0.5);
}

/**
 * Fraction of credit for typed answers against a question's blanks.
 * Text blanks are checked exactly (case/whitespace-insensitive); number
 * blanks award partial credit for how close the guess is to the answer.
 * Credit is averaged across all blanks.
 */
export function scoreTextFraction(texts: string[], blanks: Blank[]): number {
  if (blanks.length === 0) return 0;
  let total = 0;
  for (let i = 0; i < blanks.length; i++) {
    const guess = texts[i] ?? "";
    if (blanks[i].type === "number") {
      total += scoreNumericBlank(guess, blanks[i].answer);
    } else if (normalizeText(guess) === normalizeText(blanks[i].answer)) {
      total += 1;
    }
  }
  return total / blanks.length;
}

export function scoreAnswer(
  elapsedMs: number,
  durationMs: number,
  fraction: number
): number {
  if (fraction <= 0) return 0;
  const clamped = Math.min(Math.max(elapsedMs, 0), durationMs);
  const speed = 1000 * (1 - clamped / durationMs / 2);
  return Math.round(speed * fraction);
}

export async function getGame(code: string): Promise<Game | null> {
  return getRedis().get<Game>(gameKey(code));
}

export async function saveGame(game: Game): Promise<void> {
  await getRedis().set(gameKey(game.code), game, { ex: GAME_TTL_SECONDS });
}

export async function getPlayers(code: string): Promise<string[]> {
  const players = await getRedis().hkeys(playersKey(code));
  return players ?? [];
}

export async function addPlayer(code: string, name: string): Promise<boolean> {
  const added = await getRedis().hsetnx(playersKey(code), name, Date.now());
  if (added) {
    await getRedis().expire(playersKey(code), GAME_TTL_SECONDS);
    await getRedis().hsetnx(scoresKey(code), name, 0);
    await getRedis().expire(scoresKey(code), GAME_TTL_SECONDS);
  }
  return added === 1;
}

export async function hasPlayer(code: string, name: string): Promise<boolean> {
  const exists = await getRedis().hexists(playersKey(code), name);
  return exists === 1;
}

export async function getScores(code: string): Promise<Record<string, number>> {
  const scores = await getRedis().hgetall<Record<string, number>>(scoresKey(code));
  if (!scores) return {};
  const result: Record<string, number> = {};
  for (const [name, score] of Object.entries(scores)) {
    result[name] = Number(score);
  }
  return result;
}

export async function recordAnswer(
  code: string,
  qIndex: number,
  name: string,
  answer: Answer
): Promise<boolean> {
  const added = await getRedis().hsetnx(answersKey(code, qIndex), name, answer);
  if (!added) return false;
  await getRedis().expire(answersKey(code, qIndex), GAME_TTL_SECONDS);
  if (answer.points > 0) {
    await getRedis().hincrby(scoresKey(code), name, answer.points);
  }
  return true;
}

export async function getAnswers(
  code: string,
  qIndex: number
): Promise<Record<string, Answer>> {
  const answers = await getRedis().hgetall<Record<string, Answer>>(
    answersKey(code, qIndex)
  );
  return answers ?? {};
}

export interface LeaderboardEntry {
  name: string;
  score: number;
  rank: number;
}

export function toLeaderboard(scores: Record<string, number>): LeaderboardEntry[] {
  const sorted = Object.entries(scores)
    .map(([name, score]) => ({ name, score }))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  let rank = 0;
  let prevScore = Number.NaN;
  return sorted.map((entry, i) => {
    if (entry.score !== prevScore) {
      rank = i + 1;
      prevScore = entry.score;
    }
    return { ...entry, rank };
  });
}

