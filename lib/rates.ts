// Today's exchange rates, so "uber 20 USD" converts at a real price. From the
// Bank of Canada (free, no key) and kept for 12 hours. If the bank can't be
// reached, the last known rates stand in and it tries again in 10 minutes.

const CURRENCIES = ["USD", "EUR", "GBP", "INR"] as const;
const FEED = `https://www.bankofcanada.ca/valet/observations/${CURRENCIES.map((c) => `FX${c}CAD`).join(",")}/json?recent=1`;
const FALLBACK = "USD 1.44, EUR 1.53, GBP 1.83, INR 0.0154";

const HOUR = 60 * 60 * 1000;
let cache: { rates: string; until: number } | null = null;

export async function ratesLine() {
  if (!cache || Date.now() > cache.until) {
    let rates = cache?.rates ?? FALLBACK;
    let keep = HOUR / 6;
    try {
      const res = await fetch(FEED, { signal: AbortSignal.timeout(1500) });
      const latest = ((await res.json()) as { observations: Record<string, { v: string }>[] }).observations.at(-1);
      rates = CURRENCIES.map((c) => {
        const value = Number(latest?.[`FX${c}CAD`]?.v);
        if (!(value > 0)) throw new Error(`no ${c} rate`);
        return `${c} ${value}`;
      }).join(", ");
      keep = 12 * HOUR;
    } catch (e) {
      console.warn("exchange rates not refreshed:", e instanceof Error ? e.message : e);
    }
    cache = { rates, until: Date.now() + keep };
  }
  return `One unit in Canadian dollars: ${cache.rates}.`;
}
