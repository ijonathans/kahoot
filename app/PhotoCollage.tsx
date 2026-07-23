"use client";

import { useState } from "react";

const COLUMNS = 4;

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function buildColumns(photos: string[]): string[][] {
  const shuffled = shuffle(photos);
  const cols: string[][] = Array.from({ length: COLUMNS }, () => []);
  shuffled.forEach((p, i) => cols[i % COLUMNS].push(p));
  return cols;
}

export default function PhotoCollage({ photos }: { photos: string[] }) {
  const [columns] = useState(() => buildColumns(photos));
  const [durations] = useState(() =>
    Array.from({ length: COLUMNS }, () => 90 + Math.random() * 60)
  );

  return (
    <div
      aria-hidden
      className="fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none opacity-15 flex gap-3 px-3"
    >
      {columns.map((col, i) => (
        <div key={i} className="flex-1 overflow-hidden">
          <div
            className="wallpaper-scroll flex flex-col"
            style={{
              animation: `${i % 2 === 0 ? "wallpaper-up" : "wallpaper-down"} ${durations[i]}s linear infinite`,
            }}
          >
            {/* duplicated list; -50% translate loops seamlessly */}
            {[...col, ...col].map((src, j) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={`${src}-${j}`}
                src={`/photo/${encodeURIComponent(src)}`}
                alt=""
                decoding="async"
                className="w-full rounded-xl mb-3"
                style={{ filter: "saturate(0.8)" }}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
