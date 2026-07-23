"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function Home() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  async function join(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setJoining(true);
    try {
      const res = await fetch("/api/game/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, name }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not join");
        return;
      }
      sessionStorage.setItem(`player:${data.code}`, data.name);
      router.push(`/play/${data.code}`);
    } catch {
      setError("Network error, try again");
    } finally {
      setJoining(false);
    }
  }

  return (
    <main className="flex-1 flex flex-col items-center justify-center gap-8 p-6 bg-gradient-to-br from-indigo-600 to-purple-700">
      <h1 className="text-5xl font-extrabold text-white drop-shadow-lg">
        Quiz!
      </h1>

      <form
        onSubmit={join}
        className="w-full max-w-sm bg-white rounded-2xl shadow-xl p-6 flex flex-col gap-4"
      >
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="GAME CODE"
          maxLength={6}
          autoCapitalize="characters"
          autoComplete="off"
          className="text-center text-2xl font-bold tracking-widest border-2 border-gray-300 rounded-lg p-3 text-gray-900 placeholder-gray-400 focus:border-indigo-500 outline-none"
        />
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your name"
          maxLength={20}
          autoComplete="off"
          className="text-center text-xl border-2 border-gray-300 rounded-lg p-3 text-gray-900 placeholder-gray-400 focus:border-indigo-500 outline-none"
        />
        {error && (
          <p className="text-red-600 text-center font-medium">{error}</p>
        )}
        <button
          type="submit"
          disabled={joining || !code.trim() || !name.trim()}
          className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xl font-bold rounded-lg p-3 transition-colors"
        >
          {joining ? "Joining…" : "Join Game"}
        </button>
      </form>

      <Link
        href="/host/create"
        className="text-white/90 hover:text-white underline underline-offset-4 text-lg"
      >
        Host a game →
      </Link>
    </main>
  );
}
