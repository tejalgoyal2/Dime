// Lets the tests load the app's TypeScript as it is: "@/..." paths resolve to
// files, and the database, rate limiter, AI and Cloudflare are stand-ins.
import { registerHooks } from "node:module";
import { existsSync } from "node:fs";

const root = new URL("../", import.meta.url);
const fakes = new URL("./fakes.mjs", import.meta.url).href;
const FAKED = new Set(["@/lib/supabase/admin", "@/lib/rate-limit", "@/lib/ai", "@/lib/rates", "@opennextjs/cloudflare"]);

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (FAKED.has(specifier)) return { url: fakes, shortCircuit: true };
    if (specifier === "next/server") return nextResolve("next/server.js", context);
    if (specifier.startsWith("@/")) {
      const file = [".ts", ".tsx"].map((ext) => new URL(specifier.slice(2) + ext, root)).find((u) => existsSync(u));
      if (file) return { url: file.href, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
