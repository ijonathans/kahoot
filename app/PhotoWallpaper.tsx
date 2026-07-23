"use client";

import dynamic from "next/dynamic";

const PhotoCollage = dynamic(() => import("./PhotoCollage"), { ssr: false });

export default function PhotoWallpaper({ photos }: { photos: string[] }) {
  return <PhotoCollage photos={photos} />;
}
