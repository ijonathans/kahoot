import { Redis } from "@upstash/redis";

// lazy init so builds succeed without env vars; created once per runtime
let client: Redis | null = null;

export function getRedis(): Redis {
  if (!client) {
    client = Redis.fromEnv();
  }
  return client;
}
