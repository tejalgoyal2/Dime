"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { formatDistanceToNowStrict, parseISO } from "date-fns";
import { Check, Copy, RotateCw, Trash2, Zap } from "lucide-react";
import { Pills } from "@/components/ui/pills";
import { useExpenses } from "@/components/providers/expenses-provider";
import { useToast } from "@/components/providers/toast-provider";
import { Tray } from "@/components/ui/tray";
import { Button } from "@/components/ui/button";
import type { AutologEvent } from "@/lib/activity";
import { PHONE_STRIP } from "@/lib/alerts";

type Token = { id: string; name: string; prefix: string; created_at: string; last_used_at: string | null };
type Platform = "iphone" | "android" | "other";
type Alerts = "texts" | "app";

const OUTCOME: Record<AutologEvent["outcome"], { label: string; dot: string }> = {
  logged: { label: "Logged", dot: "bg-[#2fbf71]" },
  duplicate: { label: "Repeat", dot: "bg-ink-3" },
  ignored: { label: "Skipped", dot: "bg-ink-3" },
  failed: { label: "Failed", dot: "bg-danger" },
};

const SAMPLE = "RBC: Your Visa card ending 4417 was charged $14.85 at BLUE BOTTLE COFFEE TORONTO on Oct 25.";

function CopyField({ label, value, secret }: { label?: string; value: string; secret?: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <div>
      {label && <p className="mb-1 px-1 text-[12px] font-medium text-ink-3">{label}</p>}
      <button
        onClick={async () => {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1400);
        }}
        className="flex w-full items-center gap-2 rounded-[8px] bg-sunken px-3.5 py-2.5 text-left transition-transform active:scale-[0.99]"
      >
        <code className={`min-w-0 flex-1 truncate text-[13px] ${secret ? "font-semibold" : ""}`}>{value}</code>
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key={String(copied)} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }}>
            {copied ? <Check size={15} className="text-[#2fbf71]" /> : <Copy size={15} className="text-ink-3" />}
          </motion.span>
        </AnimatePresence>
      </button>
    </div>
  );
}

function Steps({ items }: { items: React.ReactNode[] }) {
  return (
    <ol className="space-y-2.5">
      {items.map((s, i) => (
        <li key={i} className="flex gap-3 text-[14px] leading-snug">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-[12px] font-semibold text-paper">{i + 1}</span>
          <div className="min-w-0 flex-1 space-y-2 pt-0.5 text-ink-2">{s}</div>
        </li>
      ))}
    </ol>
  );
}

const B = ({ children }: { children: React.ReactNode }) => <span className="font-medium text-ink">{children}</span>;

const pills = {
  className: "rounded-[10px] bg-sunken p-1",
  buttonClassName: "h-9 flex-1 rounded-[8px] text-[14px] font-medium",
  markerClassName: "bg-paper shadow-paper",
  activeClassName: "text-ink",
  idleClassName: "text-ink-2 hover:text-ink",
};

/** The last things the phone sent, so a missing expense can be traced. */
function Activity({ events, onReload }: { events: AutologEvent[] | null; onReload: () => void }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between px-1">
        <p className="text-[12px] font-medium text-ink-3">What your phone sent (last 7 days)</p>
        <button onClick={onReload} aria-label="Check again" className="flex h-7 w-7 items-center justify-center rounded-[8px] text-ink-3 hover:bg-sunken hover:text-ink active:scale-90">
          <RotateCw size={13} />
        </button>
      </div>
      {!events?.length ? (
        <p className="rounded-[10px] bg-sunken px-4 py-3 text-[13px] leading-snug text-ink-2">
          {events ? "Nothing yet. If you bought something and it isn't here, your phone never sent it: check the automation." : "Loading…"}
        </p>
      ) : (
        <ul className="overflow-hidden rounded-[10px] bg-sunken">
          {events.map((e, i) => (
            <li key={`${e.at}-${i}`} className="border-b border-line px-4 py-2.5 last:border-b-0">
              <span className="flex items-center gap-2">
                <span className={`h-2 w-2 shrink-0 rounded-full ${OUTCOME[e.outcome].dot}`} />
                <span className="text-[13px] font-medium">{OUTCOME[e.outcome].label}</span>
                <span className="ml-auto text-[12px] text-ink-3">{formatDistanceToNowStrict(parseISO(e.at), { addSuffix: true })}</span>
              </span>
              <span className="mt-0.5 block text-[13px] leading-snug text-ink-2 first-letter:uppercase">{e.note}</span>
              {e.preview && <span className="mt-0.5 block break-words text-[12px] leading-snug text-ink-3">“{e.preview}”</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function AutologTray({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { toast } = useToast();
  const { refresh } = useExpenses();
  const [tokens, setTokens] = useState<Token[] | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [fresh, setFresh] = useState<string | null>(null);
  const [platform, setPlatform] = useState<Platform>("iphone");
  const [busy, setBusy] = useState(false);
  const [test, setTest] = useState<string | null>(null);
  const [alerts, setAlerts] = useState<Alerts>("texts");
  const [events, setEvents] = useState<AutologEvent[] | null>(null);
  const endpoint = typeof window === "undefined" ? "/api/ingest" : `${window.location.origin}/api/ingest`;

  const load = useCallback(() => {
    fetch("/api/tokens")
      .then(async (r) => {
        if (!r.ok) throw new Error();
        setTokens((await r.json()) as Token[]);
        setUnavailable(false);
      })
      .catch(() => setUnavailable(true));
  }, []);

  const loadEvents = useCallback(() => {
    fetch("/api/activity")
      .then(async (r) => setEvents(r.ok ? ((await r.json()) as AutologEvent[]) : []))
      .catch(() => setEvents([]));
  }, []);

  useEffect(() => {
    if (!open) return;
    load();
    loadEvents();
  }, [open, load, loadEvents]);

  async function create() {
    setBusy(true);
    const r = await fetch("/api/tokens", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: platform === "android" ? "Android" : platform === "iphone" ? "iPhone" : "Automation" }),
    }).catch(() => null);
    setBusy(false);
    if (!r?.ok) return toast("Couldn't create a token", "error");
    const t = (await r.json()) as Token & { token: string };
    setFresh(t.token);
    load();
  }

  async function revoke(id: string) {
    setTokens((ts) => ts?.filter((t) => t.id !== id) ?? null);
    const r = await fetch("/api/tokens", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) });
    if (!r.ok) {
      toast("Couldn't revoke that", "error");
      load();
    }
  }

  async function sendTest() {
    if (!fresh) return;
    setTest("…");
    const r = await fetch("/api/ingest", {
      method: "POST",
      headers: { Authorization: `Bearer ${fresh}`, "Content-Type": "application/json" },
      body: JSON.stringify({ text: SAMPLE, source: "sms" }),
    }).catch(() => null);
    // Success is an empty 204 with the outcome in a header; errors are JSON.
    const status = r?.headers.get("X-Dime-Status");
    const d = r && !r.ok ? ((await r.json().catch(() => null)) as { error?: string } | null) : null;
    setTest(status === "logged" ? "Logged it. Check your receipt." : status === "duplicate" ? "Already had that one." : status === "ignored" ? "Not a purchase, so I skipped it." : d?.error ?? "No response");
    if (r?.ok) refresh();
    // The list is written just after the reply; give it a moment.
    setTimeout(loadEvents, 600);
  }

  const shownToken = fresh ?? "dime_••••••••••••";
  const texts = alerts === "texts";

  const tokenBlock = fresh ? (
    <div className="space-y-2">
      <CopyField label="Your token (shown once, copy it now)" value={fresh} secret />
      <div className="flex items-center gap-2">
        <Button size="sm" variant="secondary" onClick={sendTest}>
          Send a test alert
        </Button>
        {test && <span className="text-[13px] text-ink-2">{test}</span>}
      </div>
    </div>
  ) : (
    <Button onClick={create} disabled={busy} className="w-full" size="lg">
      <Zap size={15} fill="currentColor" /> Create a token
    </Button>
  );

  // Every button is named as Shortcuts names it, in the order you meet them.
  const iphoneSteps = [
    <>
      <p>Make your token.</p>
      {tokenBlock}
    </>,
    texts ? (
      <>Open <B>Shortcuts</B> → <B>+</B> → <B>Edit</B> → <B>Automation</B> → <B>Message</B>.</>
    ) : (
      <>Open <B>Shortcuts</B> → <B>+</B> → <B>Edit</B> → <B>Automation</B> → <B>Notification</B>, and pick your bank&apos;s app.</>
    ),
    texts ? (
      <>In <B>Message Contains</B>, type one word that is in every purchase text from your bank. Leave <B>Sender</B> empty.</>
    ) : (
      <>Add the action <B>Text</B>. Put the notification&apos;s <B>Title</B> and <B>Body</B> in it.</>
    ),
    <>
      <p>Add the action <B>Replace Text</B>. This removes account and card numbers before anything leaves your phone. Paste this into <B>Find Text</B>:</p>
      <CopyField value={PHONE_STRIP} />
      <p>
        Leave <B>Replacement Text</B> empty. For the text to search, choose <B>{texts ? "Shortcut Input" : "Text"}</B>. Tap the arrow and turn on <B>Regular Expression</B>.
      </p>
    </>,
    <>
      <p>Add <B>Get Contents of URL</B> and paste this URL:</p>
      <CopyField value={`${endpoint}?reply=1`} />
      <p>Tap the arrow and set <B>Method</B> to <B>POST</B>.</p>
    </>,
    <>Under <B>Headers</B>, add <code>Authorization</code> and paste your token next to it.</>,
    <>
      Set <B>Request Body</B> to <B>JSON</B>. Add two Text fields: <code>text</code> = <B>Updated Text</B>, and <code>source</code> = <code>{texts ? "sms" : "notification"}</code>.
    </>,
    <>Add <B>Show Notification</B> and set it to <B>Contents of URL</B>.</>,
    <>Tap <B>ⓘ</B> → <B>Privacy</B> → turn on <B>Allow Running When Locked</B>. Tap <B>Done</B>.</>,
    texts ? (
      <>
        Test: text yourself your word and a price, like <code>RBC $1.23 purchase at TEST</code>. You should get “Logged …”. Then delete that expense.
      </>
    ) : (
      <>Test: buy something small with your phone locked. You should get “Logged …”.</>
    ),
  ];

  return (
    <Tray open={open} onClose={onClose} title="Auto-log" icon={<Zap size={18} />}>
      <div className="space-y-5">
        <p className="text-[15px] leading-snug text-ink-2">
          Your phone passes each bank alert to Dime and it logs itself. OTPs, refunds and deposits are skipped.
        </p>

        {unavailable ? (
          <div className="rounded-[10px] bg-sunken p-4 text-[14px] leading-snug text-ink-2">
            <p className="font-medium text-ink">Almost there. The server needs a one-time setup:</p>
            <p className="mt-1">
              run <code>supabase/migrations/002_dashboard_autolog.sql</code> in Supabase and add the{" "}
              <code>SUPABASE_SERVICE_ROLE_KEY</code> secret to Cloudflare.
            </p>
          </div>
        ) : (
          <>
            <Pills
              label="Your phone"
              value={platform}
              onChange={setPlatform}
              options={[
                { value: "iphone", label: "iPhone" },
                { value: "android", label: "Android" },
                { value: "other", label: "Anything" },
              ]}
              {...pills}
            />

            {platform === "iphone" && (
              <div className="space-y-3">
                <Pills
                  label="Where your bank alerts you"
                  value={alerts}
                  onChange={setAlerts}
                  options={[
                    { value: "texts", label: "Text messages" },
                    { value: "app", label: "App notifications" },
                  ]}
                  {...pills}
                />
                <Steps items={iphoneSteps} />
                <p className="px-1 text-[13px] leading-snug text-ink-3">
                  Set up texts or app notifications for a card, not both, or it logs twice. App notifications need iOS 27.
                </p>
              </div>
            )}
            {platform !== "iphone" && (
              <div className="space-y-3">
                <CopyField label="Endpoint" value={endpoint} />
                {tokenBlock}
              </div>
            )}
            {platform === "android" && (
              <Steps
                items={[
                  <>Install <B>MacroDroid</B> (free) or Tasker.</>,
                  <>Trigger: <B>SMS Received</B> containing <B>charged</B>/<B>debited</B>. Or <B>Notification Received</B> from your bank&apos;s app.</>,
                  <>Action: <B>HTTP Request</B>, POST to the endpoint, header <B>Authorization</B> = your token, pasted as is.</>,
                  <>Body: <code>{'{"text": "[sms_message]"}'}</code> (or <code>[notification]</code>), content type JSON.</>,
                ]}
              />
            )}
            {platform === "other" && (
              <div className="space-y-2">
                <p className="text-[14px] text-ink-2">
                  Anything that can make a web request works: Zapier, IFTTT, an email rule, a script.
                </p>
                <pre className="overflow-x-auto rounded-[8px] bg-sunken p-3.5 text-[12px] leading-relaxed">{`curl -X POST ${endpoint} \\
  -H "Authorization: ${shownToken}" \\
  -H "Content-Type: application/json" \\
  -d '{"text": "Card charged $14.85 at Blue Bottle", "source": "api"}'`}</pre>
              </div>
            )}

            <a
              href="https://github.com/tejalgoyal2/Dime/blob/main/docs/auto-log.md"
              target="_blank"
              rel="noopener noreferrer"
              className="block text-[14px] font-medium text-ink-2 underline decoration-line-strong underline-offset-4 hover:text-ink"
            >
              More ways: Apple Pay, Siri, Raycast, the terminal →
            </a>

            <Activity events={events} onReload={loadEvents} />

            {tokens && tokens.length > 0 && (
              <div>
                <p className="mb-1.5 px-1 text-[12px] font-medium text-ink-3">Active tokens</p>
                <ul className="overflow-hidden rounded-[10px] bg-sunken">
                  {tokens.map((t) => (
                    <li key={t.id} className="flex items-center gap-3 border-b border-line px-4 py-2.5 last:border-b-0">
                      <span className="min-w-0 flex-1">
                        <span className="block text-[14px] font-medium">{t.name}</span>
                        <span className="text-[12px] text-ink-3">
                          {t.prefix}… ·{" "}
                          {t.last_used_at ? `used ${formatDistanceToNowStrict(parseISO(t.last_used_at), { addSuffix: true })}` : "never used"}
                        </span>
                      </span>
                      <button onClick={() => revoke(t.id)} aria-label={`Revoke ${t.name}`} className="flex h-8 w-8 items-center justify-center rounded-[8px] text-danger hover:bg-surface active:scale-90">
                        <Trash2 size={15} />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>
    </Tray>
  );
}
