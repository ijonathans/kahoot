"use client";

import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/**
 * Read a sessionStorage value in a hydration-safe way.
 * undefined = not yet known (server render), null = missing, string = value.
 */
export function useSessionValue(key: string): string | null | undefined {
  return useSyncExternalStore(
    noopSubscribe,
    () => sessionStorage.getItem(key),
    () => undefined
  );
}
