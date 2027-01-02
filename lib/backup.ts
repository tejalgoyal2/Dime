import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { SupabaseClient } from "@supabase/supabase-js";
import { allRows } from "@/lib/supabase/all-rows";

// The free Supabase plan keeps no backups, so once a week every expense and
// saved layout is copied into Cloudflare's key-value store, private to the
// account that runs Dime. Copies expire after 30 days.

type Store = {
  list(options: { prefix: string }): Promise<{ keys: { name: string }[] }>;
  put(key: string, value: string, options: { expirationTtl: number }): Promise<void>;
  delete(key: string): Promise<void>;
};

const PREFIX = "backup:";
const DAY = 24 * 60 * 60;

/** Null when not running on Cloudflare (local dev, tests). */
function store(): Store | null {
  try {
    return (getCloudflareContext().env as unknown as { BACKUPS?: Store }).BACKUPS ?? null;
  } catch {
    return null;
  }
}

export async function backupIfDue(admin: SupabaseClient) {
  const kv = store();
  if (!kv) return "off";
  // Keys are dated, and listed oldest first.
  const newest = (await kv.list({ prefix: PREFIX })).keys.at(-1)?.name.slice(PREFIX.length);
  if (newest && Date.now() - Date.parse(newest) < 7 * DAY * 1000) return "not due";

  const [expenses, preferences] = await Promise.all([
    allRows((from, to) => admin.from("expenses").select("*", { count: "exact" }).order("id").range(from, to)),
    allRows((from, to) => admin.from("user_preferences").select("*", { count: "exact" }).order("user_id").range(from, to)),
  ]);
  if (expenses.error || preferences.error) throw expenses.error ?? preferences.error;

  const taken = new Date().toISOString();
  await kv.put(`${PREFIX}${taken.slice(0, 10)}`, JSON.stringify({ taken, expenses: expenses.data, preferences: preferences.data }), { expirationTtl: 30 * DAY });
  return "saved";
}

/** Deleting an account promises that no copy survives. The next ping takes a fresh backup. */
export async function purgeBackups() {
  const kv = store();
  if (!kv) return;
  const { keys } = await kv.list({ prefix: PREFIX });
  await Promise.all(keys.map((k) => kv.delete(k.name)));
}
