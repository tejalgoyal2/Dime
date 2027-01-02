// Small, dependency-free rules for messages a phone forwards (bank texts, app
// notifications, emails): what counts as a repeat, and what to hide.

/** These arrive from automations, so the same one can show up twice. */
export const ALERT_SOURCES = ["sms", "email", "notification"];

// Two automations (or one that fires twice) deliver within moments of each
// other. Anything later is a new purchase, even if the bank words it the same:
// many alerts carry no date, so yesterday's coffee reads like today's.
export const REPEAT_WINDOW_MS = 10 * 60 * 1000;

/** One value per alert per window, so the database refuses a same-instant twin. */
export const repeatRef = (hash: string, now: number) => `${hash}:${Math.floor(now / REPEAT_WINDOW_MS)}`;

// "$1,234.56", "14.85", "20 CAD": digits that are money and must survive.
const MONEY = String.raw`\$\s?\d[\d,]*(?:\.\d{1,2})?|\b\d[\d,]*\.\d{2}\b|\b\d[\d,]*\s?(?:CAD|USD|\$)`;

/**
 * The pattern for Replace Text in the iPhone shortcut, so account and card
 * numbers never leave the phone. Removes masked numbers and any other run of
 * three or more digits that isn't money ($12, $1,234.56, 45.00).
 */
export const PHONE_STRIP = String.raw`(?:[*•]+|\b[xX]{2,})[ -]?\d+|(?<![$\d.,])(?<!\$ )\d{3,}(?!\d|[.,]\d)`;

/**
 * Card, account and reference numbers, blanked before a bank alert goes to the
 * AI. It needs the merchant and the amount, never your card.
 */
export function redactNumbers(text: string) {
  return (
    text
      // "ending 4417", "card no. 4417", "a/c 0012345", "****4417", "XX4417"
      .replace(/((?:\bending(?:\s+(?:in|with))?|\bcard(?:\s+no\.?)?|\bacct\.?|\baccount|\ba\/c)\s*[:#]?\s*[*•xX-]*\s?|[*•]{1,}\s?|\b[xX]{2,}[\s-]?)\d{3,}(?!\d|[.,]\d)/gi, "$1••••")
      // long bare numbers: account and reference numbers
      .replace(/(?<![$\d.,])\d{7,}(?![.,]?\d)/g, "••••")
  );
}

/** What the activity list keeps: one short line, amounts kept, codes blanked. */
export function preview(text: string) {
  const line = text.replace(/\s+/g, " ").trim();
  const masked = line.replace(new RegExp(`(${MONEY})|\\d{3,}`, "g"), (match, money) => (money ? match : "•".repeat(match.length)));
  return masked.length > 120 ? `${masked.slice(0, 119)}…` : masked;
}
