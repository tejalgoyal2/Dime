import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server.js";
import { world, reset } from "./fakes.mjs";

process.env.GEMINI_API_KEY = "test";
const { logMessage, readBody } = await import("@/lib/ingest");

const item = (name, amount) => ({ name, amount, category: "Food", type: "Want", emoji: "☕" });
const bought = (...items) => ({ is_purchase: true, items });
const coffee = bought(item("Tim Hortons", 4.5));
const ALERT = "RBC: $4.50 purchase on your card ending 4417 at TIM HORTONS";

async function send(payload, options) {
  const body = await readBody(new NextRequest("http://test/api/ingest", { method: "POST", body: JSON.stringify(payload) }));
  const res = await logMessage("user-1", "bucket", body, options);
  await new Promise((r) => setImmediate(r)); // the activity write runs after the reply
  return { status: res.status, outcome: res.headers.get("x-dime-status"), text: res.status === 204 ? "" : await res.text() };
}

test("the same alert twice in a moment logs once; the same words later are a new purchase", async () => {
  reset(coffee);
  mock.timers.enable({ apis: ["Date"], now: new Date("2027-01-04T14:00:00Z") });
  assert.equal((await send({ text: ALERT, source: "sms" })).outcome, "logged");
  mock.timers.tick(20_000);
  assert.equal((await send({ text: ALERT, source: "sms" })).outcome, "duplicate");
  mock.timers.tick(24 * 60 * 60 * 1000); // tomorrow's identical coffee
  assert.equal((await send({ text: ALERT, source: "sms" })).outcome, "logged");
  assert.equal(world.rows.length, 2);
  mock.timers.reset();
});

test("a four-figure amount with a comma is logged", async () => {
  reset(bought(item("Best Buy", 2150.75)));
  assert.equal((await send({ text: "Purchase of $2,150.75 at BEST BUY", source: "notification" })).outcome, "logged");
});

test("the AI never sees card numbers, and the activity list never shows them", async () => {
  reset(coffee);
  await send({ text: ALERT, source: "sms" });
  assert.doesNotMatch(world.prompts[0], /4417/);
  assert.match(world.prompts[0], /\$4\.50/);
  assert.doesNotMatch(world.activity[0].preview, /4417/);
  assert.equal(world.activity[0].note, "Tim Hortons, $4.50");
});

test("a text with no number stops before the AI and its words aren't kept", async () => {
  reset(coffee);
  assert.equal((await send({ text: "are you coming to dinner", source: "sms" })).outcome, "ignored");
  assert.equal(world.prompts.length, 0);
  assert.equal(world.activity[0].preview, "");
});

test("?reply=1 answers in words; without it the reply stays empty", async () => {
  reset(coffee);
  const spoken = await send({ text: ALERT, source: "sms" }, { reply: true });
  assert.deepEqual([spoken.status, spoken.text], [200, "Logged Tim Hortons, $4.50"]);
  reset(coffee);
  assert.equal((await send({ text: ALERT, source: "sms" })).status, 204);
});

test("an empty message is refused and shows up in the activity list", async () => {
  reset(coffee);
  assert.equal((await send({ text: "" })).status, 400);
  assert.equal(world.activity[0].outcome, "failed");
});

test("a typed note with two purchases logs both", async () => {
  reset(bought(item("Coffee", 5), item("Bagel", 3)));
  const res = await send({ text: "coffee 5, bagel 3", source: "shortcut" }, { reply: true });
  assert.equal(res.text, "Logged Coffee, $5.00 + Bagel, $3.00");
  assert.equal(world.rows.length, 2);
});

test("a bank alert is one purchase, even if the AI lists more", async () => {
  reset(bought(item("Tim Hortons", 4.5), item("Card", 4417)));
  await send({ text: ALERT, source: "sms" });
  assert.equal(world.rows.length, 1);
});
