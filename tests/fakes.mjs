// Stand-ins for everything the auto-log pipeline talks to. `world` is what the
// tests read and poke.

export const world = { rows: [], activity: [], prompts: [], answer: null };

export function reset(answer) {
  world.rows = [];
  world.activity = [];
  world.prompts = [];
  world.answer = answer;
}

// --- AI
export const S = { obj: () => ({}), nullable: () => ({}), str: {}, num: {}, bool: {} };
export async function ask({ prompt }) {
  world.prompts.push(prompt);
  return world.answer;
}

// --- rate limiter and Redis
export const checkRateLimit = async () => ({ allowed: true });
export const checkAiBudget = async () => ({ allowed: true });
export const getRequestIp = () => "test";
export const getRedis = () => ({
  pipeline() {
    const chain = {
      lpush: (_key, event) => (world.activity.unshift(event), chain),
      ltrim: () => chain,
      expire: () => chain,
      exec: async () => [],
    };
    return chain;
  },
});

// --- Cloudflare
export const getCloudflareContext = () => {
  throw new Error("not on Workers");
};

// --- Supabase, just enough of it
export function createAdminClient() {
  return {
    auth: { admin: { getUserById: async () => ({ data: { user: { user_metadata: { tz: "America/Toronto" } } } }) } },
    from() {
      const filters = [];
      const matches = () => world.rows.filter((row) => filters.every((f) => f(row)));
      const query = {
        select: () => query,
        eq: (k, v) => (filters.push((r) => r[k] === v), query),
        like: (k, v) => (filters.push((r) => r[k]?.startsWith(v.replace(/%$/, ""))), query),
        gte: (k, v) => (filters.push((r) => r[k] >= v), query),
        ilike: (k, v) => (filters.push((r) => r[k]?.toLowerCase() === v.toLowerCase()), query),
        order: () => query,
        limit: () => query,
        maybeSingle: async () => ({ data: matches()[0] ?? null }),
        then: (done) => done({ data: matches() }),
        insert: async (row) => {
          // the unique index on (user_id, source_ref)
          if (row.source_ref && world.rows.some((r) => r.user_id === row.user_id && r.source_ref === row.source_ref)) {
            return { error: { code: "23505" } };
          }
          world.rows.push({ ...row, created_at: new Date().toISOString() });
          return { error: null };
        },
      };
      return query;
    },
  };
}
