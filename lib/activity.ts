// "What did my phone send?" The last few things auto-log received and what
// happened to each, so a missing expense can be traced: nothing listed means
// the phone never sent it. Kept in Redis for a week, never in the database.

import { getRedis } from "@/lib/rate-limit";
import { afterResponse } from "@/lib/after-response";

export type AutologEvent = {
  at: string;
  outcome: "logged" | "duplicate" | "ignored" | "failed";
  /** In plain words: what was saved, or why nothing was. */
  note: string;
  source: string;
  /** The start of the message, with codes and card numbers blanked. */
  preview?: string;
};

const KEEP = 20;
const DAYS = 7;
const key = (userId: string) => `dime:autolog:${userId}`;

/** Written after the response; a Redis hiccup never loses an expense. */
export function recordActivity(userId: string, event: Omit<AutologEvent, "at">) {
  const write = async () => {
    await getRedis()
      .pipeline()
      .lpush(key(userId), { at: new Date().toISOString(), ...event })
      .ltrim(key(userId), 0, KEEP - 1)
      .expire(key(userId), DAYS * 24 * 60 * 60)
      .exec();
  };
  afterResponse(write().catch((e) => console.warn("activity not recorded:", e instanceof Error ? e.message : e)));
}

export const readActivity = (userId: string) => getRedis().lrange<AutologEvent>(key(userId), 0, KEEP - 1);

export const clearActivity = (userId: string) => getRedis().del(key(userId));
