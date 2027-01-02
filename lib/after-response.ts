import { getCloudflareContext } from "@opennextjs/cloudflare";

/** Let a side job finish after the reply; waitUntil keeps the Worker alive for it. */
export function afterResponse(job: PromiseLike<unknown>) {
  try {
    getCloudflareContext().ctx.waitUntil(Promise.resolve(job));
  } catch {
    void job; // not on Workers (local dev): it just runs
  }
}
