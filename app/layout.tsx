import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import fs from "node:fs";
import path from "node:path";
import "./globals.css";
import PhotoWallpaper from "./PhotoWallpaper";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Stella's Quiz!",
  description: "Live multiplayer quiz — join with a game code",
};

const BROWSER_IMAGE_EXT = /\.(jpe?g|png|webp|gif|avif)$/i;

function wallpaperPhotos(): string[] {
  try {
    return fs
      .readdirSync(path.join(process.cwd(), "public", "photo"))
      .filter((f) => BROWSER_IMAGE_EXT.test(f));
  } catch {
    return [];
  }
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <PhotoWallpaper photos={wallpaperPhotos()} />
        {children}
      </body>
    </html>
  );
}
