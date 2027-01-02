# Auto-log: let your phone do the logging

Opening an app to type "coffee 5" is already one step too many. The fix: let your phone send Dime what you spent while you get on with your life.

Every setup below does the same thing: send a bit of text to one URL with your token. Dime reads it, works out the item, price, Life or Lego, and logs it quietly. No reply, no pop-up, no roast. The roasts are for when you open the app.

## First: get your token

1. Open [dime.tgoyal.me](https://dime.tgoyal.me), tap your avatar (top right) → **Auto-log**.
2. Tap **Create a token** and copy it. It looks like `dime_` followed by a lot of gibberish.
3. Put it somewhere safe. Dime only stores a fingerprint of it, so it's shown exactly once. Lose it? Revoke it and make a new one, no drama.

Treat it like a password: anyone with it can add expenses to your account (they can't read anything, but still).

You'll need two things in every recipe:

- **URL:** `https://dime.tgoyal.me/api/ingest`
- **Header:** name `Authorization`, value = your token, pasted exactly as Dime gave it (`dime_…`). That's it. Writing `Bearer ` in front also works, so you can't get this one wrong.

---

## iPhone

Everything here uses the **Shortcuts** app, which is already on your phone.

**Where automations live (iOS 27).** Make a new shortcut (or open one), tap **Edit**, then **Automation**, and pick what should set it off. On iOS 26 and earlier it's the **Automation** tab, then **+**.

**The two settings that decide whether it actually runs:**

1. Tap the **ⓘ** button → **Privacy** → turn on **Allow Running When Locked**. Bank alerts arrive while your phone is in your pocket.
2. If you see an option to ask or confirm before running, turn it off (on iOS 26: **Run Immediately**).

### 1. "Hey Siri, log expense"

The everyday one. Say it, then say what you bought.

1. Shortcuts → **+** (new shortcut). Name it **Log expense**.
2. Add **Ask for Input**. Type: Text. Prompt: *what'd you get?*
3. Add **Get Contents of URL**.
   - URL: `https://dime.tgoyal.me/api/ingest`
   - Tap the arrow to show more. Method: **POST**
   - Headers: add `Authorization` → your token (`dime_…`)
   - Request Body: **JSON**. Add a field: key `text`, value: the **Provided Input** variable.
4. Done. Now: "Hey Siri, log expense" → "uber home 18". Logged.

Bonus: add it to your Home Screen or Action button for one-tap logging.

### 2 and 3. Your bank's alerts (texts or app notifications)

The same steps as Dime's **Auto-log** screen, which has copy buttons for the three things you paste.

1. In Dime: avatar → **Auto-log** → **Create a token**. Copy it.
2. In **Shortcuts**: **+** → **Edit** → **Automation**.
   - **Texts:** choose **Message**. In **Message Contains**, type one word that is in every purchase text from your bank (check a few: card, debit and online purchases can be worded differently). Leave **Sender** empty, since bank short codes can't be picked there.
   - **App notifications (iOS 27):** choose **Notification** and pick your bank's app. Then add a **Text** action holding the notification's **Title** and **Body**.
3. Add **Replace Text**. This takes account and card numbers out before anything leaves your phone. **Find Text:**

   ```
   (?:[*•]+|\b[xX]{2,})[ -]?\d+|(?<![$\d.,])(?<!\$ )\d{3,}(?!\d|[.,]\d)
   ```

   Leave **Replacement Text** empty. Search **Shortcut Input** (texts) or **Text** (notifications). Tap the arrow and turn on **Regular Expression**.
4. Add **Get Contents of URL**: `https://dime.tgoyal.me/api/ingest?reply=1`. Tap the arrow.
   - **Method:** POST
   - **Headers:** `Authorization` → your token
   - **Request Body:** JSON, with two Text fields: `text` = **Updated Text**, and `source` = `sms` or `notification`.
5. Add **Show Notification** with **Contents of URL**.
6. Tap **ⓘ** → **Privacy** → turn on **Allow Running When Locked**. Tap **Done**.
7. **Test it.** Texts: text yourself your word and a price, like `RBC $1.23 purchase at TEST`. Notifications: buy something small with your phone locked. You should get "Logged …".

Don't press Play in the editor: that runs the shortcut with no message, so Dime says "no message text came through". If your bank app is locked behind Face ID, its notifications aren't passed to Shortcuts. Apple's guide doesn't yet list notifications among the automations that can always run on their own, so see yours work once.

### 4. Tap to pay, logged automatically (Apple Pay)

Every time you tap your phone or watch to pay, Dime logs it.

1. New shortcut → **Edit** → **Automation** → **Transaction**.
2. Pick your cards.
3. Add **Get Contents of URL**, set up like above.
4. For the `text` value, tap the variables and build: **Shortcut Input → Merchant**, a space, then **Shortcut Input → Amount**. It ends up like "Starbucks $6.45".

This only fires for Apple Pay in person. Online and card-swipe purchases still need another recipe.

**Pick one alert source per card.** A tap-to-pay, the bank's text and the app's notification for one coffee are worded differently, so Dime can't tell they're the same purchase.

---

## Android

### 1. Bank texts or bank app notifications (MacroDroid)

[MacroDroid](https://play.google.com/store/apps/details?id=com.arlosoft.macrodroid) is free and doesn't need root.

1. New macro → Trigger: **SMS Received**. Set the sender to your bank, or "content contains" `debited` / `charged`.
   - Bank only sends app notifications? Use **Notification Received** and pick your bank's app instead.
2. Action: **HTTP Request**.
   - Method **POST**, URL `https://dime.tgoyal.me/api/ingest`
   - Header: `Authorization` → your token (`dime_…`)
   - Body (content type `application/json`): `{"text": "[sms_message]", "source": "sms"}`
   - For notifications: `{"text": "[notification]", "source": "notification"}`
3. Save. Buy something. Watch it show up.

Tasker works too if you already live in Tasker; same idea, an **HTTP Request** action.

### 2. A "log expense" button on your home screen

[HTTP Shortcuts](https://play.google.com/store/apps/details?id=ch.rmy.android.http_shortcuts) (free, open source) makes a home-screen button that asks you what you bought:

1. New shortcut → method **POST**, URL as above, header `Authorization`.
2. Add a variable of type **Text input** called `what`.
3. Body: `{"text": "{{what}}"}`. Put the shortcut on your home screen.

Google Assistant can open that shortcut by name too.

---

## Something didn't show up?

Open Dime → avatar → **Auto-log**. **What your phone sent** lists the last 20 things that arrived, for 7 days.

| What you see | What it means | What to do |
|---|---|---|
| Nothing for that purchase | The phone never sent it | Check that the automation is on, **Allow Running When Locked** is on, the filter word is really in that alert, and that the bank sent the alert the way you expect (text or notification) |
| **Skipped** | It arrived, but didn't read as a purchase | The preview shows what arrived. If the amount is missing from it, the shortcut is sending the wrong variable |
| **Repeat** | The same words arrived twice within 10 minutes | Nothing: it was logged the first time |
| **Failed** | It arrived and something went wrong | The line says what. Log that one by hand |

If the list stays empty even for a test, the token or URL is wrong: a bad token can't be matched to you, so it can't be listed.

---

## Everything else

### Terminal

Put this in your `.zshrc` or `.bashrc` and never leave the keyboard again:

```bash
dime() { curl -s -X POST https://dime.tgoyal.me/api/ingest -H "Authorization: dime_…" -d "$*"; }
```

```bash
dime pad thai 16
```

### Raycast (Mac)

Make a script command (`~/raycast/dime.sh`, then add the folder in Raycast → Extensions → Script Commands):

```bash
#!/bin/bash
# @raycast.schemaVersion 1
# @raycast.title Log expense
# @raycast.mode silent
# @raycast.argument1 { "type": "text", "placeholder": "coffee 5" }
curl -s -X POST https://dime.tgoyal.me/api/ingest -H "Authorization: dime_…" -d "$1"
```

### Email receipts, Zapier, Make, n8n, your own script

Anything that can send a POST request works. Point it at the URL with the header, and send the email subject or body as `text` with `"source": "email"`.

---

## The fine print (for nerds)

**Request.** `POST /api/ingest` with `Authorization: dime_…` (or `Authorization: Bearer dime_…`). Body is either plain text or JSON:

```json
{ "text": "Your Visa *4417 was charged $14.85 at BLUE BOTTLE", "source": "sms", "date": "2026-10-29" }
```

- `text` (required): the note or the alert. Only the first 1500 characters are read. `message`, `body` and `content` work as names too.
- A typed note can hold several purchases (`coffee 5, bagel 3` logs both). A bank alert is always one.
- `source` (optional): `api` (default), `shortcut`, `sms`, `email` or `notification`. Only `sms`, `email` and `notification` get de-duplicated (the same words within 10 minutes), because two "coffee 5"s in a day are two coffees.
- `date` (optional): `YYYY-MM-DD`, to log something from another day.

**Response.** Success is an empty `204 No Content`. The `X-Dime-Status` header says `logged`, `duplicate` or `ignored` (not a purchase). With `?reply=1` you get `200` and one line of text instead, and errors come back as text too.

Errors come back as JSON (`{ "error", "code", "retryAfter" }`):

| Status | Means |
|---|---|
| 400 | No `text` in the body. In Shortcuts this is what you get from pressing Play with no message |
| 401 | Token missing, wrong, or revoked |
| 413 | Message too long (8 KB max) |
| 422 | Couldn't find a purchase in that |
| 429 | Slow down (see the limits) |
| 500 | Dime's database or rate limiter is down. Try again later |

**Limits**, so nobody can run up the bill: 30 requests a minute per IP, 12 a minute per token, and 300 AI reads per person per day (shared with the app).

**Privacy.** The Replace Text step above removes account and card numbers on your phone. Dime blanks any it still finds in alerts, then sends the text to Google's Gemini (or Groq, if Gemini is busy) to work out the item and price. A message with no number in it is never sent. On Gemini's free tier, Google may use what's sent to improve its products and reviewers may read it. Dime keeps a fingerprint of each logged alert to spot repeats, and for 7 days the first line of what arrived (codes and long numbers blanked) for the activity list. It doesn't keep the full message.

**Sorting.** If you've flipped something to Life or Lego before, auto-logged expenses with the same name follow your call.

`/api/quick-add` is the old endpoint. It still works and does the same thing.
