import { test } from "node:test";
import assert from "node:assert/strict";

const { amountWasTyped } = await import("@/lib/life-lego");
const { pickAmount } = await import("@/lib/amounts");
const { preview, redactNumbers } = await import("@/lib/alerts");

test("amounts are recognised however they're written", () => {
  for (const [text, amount] of [["rent $2,150.75", 2150.75], ["$1,234.56 at BEST BUY", 1234.56], ["coffee 5", 5], ["2 coffees at 4", 8], ["1.5k rent", 1500]]) {
    assert.equal(amountWasTyped(text, amount, ""), true, text);
  }
  assert.equal(amountWasTyped("coffee 5", 9, ""), false);
});

test("the composer picks out the price", () => {
  assert.equal(pickAmount("rent 2,150.75").picked?.value, 2150.75);
  assert.equal(pickAmount("rent $1,850").picked?.value, 1850);
  assert.equal(pickAmount("lunch 12,50").picked?.value, 12.5);
  assert.equal(pickAmount("coffee 5, bagel 3").picked, null);
});

test("card and reference numbers are blanked, money isn't", () => {
  assert.equal(redactNumbers("Visa ending in 4417 charged $14.85"), "Visa ending in •••• charged $14.85");
  assert.equal(redactNumbers("Visa *4417 $2,000.00 ref 123456789"), "Visa *•••• $2,000.00 ref ••••");
  assert.equal(redactNumbers("card 1234.56 paid"), "card 1234.56 paid");
  assert.equal(preview("your code is 482913"), "your code is ••••••");
  assert.equal(preview("charged $1,234.56, coffee 5"), "charged $1,234.56, coffee 5");
});
