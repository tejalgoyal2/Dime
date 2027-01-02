"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { emailForName } from "@/lib/callsign";
import { StillBubble, StillTypingBubble, TejalFace } from "@/components/dime/still-bubble";
import { Wordmark } from "@/components/ui/wordmark";
import { CoinToggle } from "@/components/ui/coin-toggle";
import { inLang, TranslateToggle, type Lang } from "@/components/ui/translate";
import { ScrambleText } from "@/components/ui/scramble";

type Step = "hello" | "name" | "secret" | "invite" | "busy" | "done";
type Msg = { id: number; from: "tejal" | "you"; text: string; en?: string; zh?: string; tone?: "lego" };
type Line = string | { text: string; en: string; zh: string };

const TAKEN = [
  (n: string) => `Bro, ${n} is already famous here. Try another one?`,
  (n: string) => ({ text: `Arey, ${n} pehle se hai. Kuch aur soch.`, en: `Oh no, ${n} is already taken. Think of another one.`, zh: `哎呀，${n} 已经有人用了。换一个吧。` }),
  (n: string) => `My database only has budget for one ${n}. ${n}_pro_max?`,
];

function hello(hour: number) {
  if (hour < 0) return "yooo what's good";
  if (hour < 5) return `yo it's like ${hour === 0 ? 12 : hour}am. what are we doing up 💀`;
  if (hour < 12) return "gm gm. coffee first or receipts first?";
  if (hour < 17) return "yooo whatsuppp";
  if (hour < 22) return "heyyy, evening check-in?";
  return "late night spending era? no judgment. (some judgment)";
}

// 6-7. If you know, you know.
const sixSeven = (s: string) => /^\s*6\s*[-–]?\s*7\s*$|six\s*seven/i.test(s);

const noop = () => () => {};
let seq = 100;

// The thread's spring (stiffness 380, damping 36), sampled for the Web Animations API.
const THREAD_SPRING =
  "linear(0, 0.019, 0.067, 0.133, 0.209, 0.289, 0.369, 0.446, 0.519, 0.585, 0.645, 0.699, 0.746, 0.787, 0.823, 0.854, 0.88, 0.902, 0.921, 0.936, 0.949, 0.959, 0.968, 0.975, 0.981, 0.985, 0.989, 0.992, 0.994, 0.996, 1)";
const loadSupabase = () => import("@/lib/supabase/client");

/**
 * Signing in is a conversation with me (Tejal). I ask, you answer in the
 * reply box, and the answers are the form. Name and secret only.
 */
export default function LoginPage() {
  const router = useRouter();
  const hour = useSyncExternalStore(noop, () => new Date().getHours(), () => -1);
  // Just deleted your account? I say goodbye properly.
  const bye = useSyncExternalStore(noop, () => new URLSearchParams(location.search).has("bye"), () => false);
  const [mode, setMode] = useState<"in" | "new">("in");
  const [step, setStep] = useState<Step>("hello");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [name, setName] = useState("");
  const [secret, setSecret] = useState("");
  const [invite, setInvite] = useState("");
  const [show, setShow] = useState(false);
  const [typing, setTyping] = useState(false);
  // Which language each Hinglish message is showing in.
  const [langs, setLangs] = useState<Record<number, Lang>>({});
  const field = useRef<HTMLInputElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const handle = name.trim();
  const waiting = step === "busy" || step === "done";

  // iMessage-style: when something new lands, the whole thread slides up
  // together. Jump to the bottom, then start the thread offset by however much
  // it grew and spring it back to 0. One transform, so nothing can overlap.
  const list = useRef<HTMLDivElement>(null);
  const lastHeight = useRef<number | null>(null);
  const slide = useRef<Animation | null>(null);
  useLayoutEffect(() => {
    const el = list.current;
    const box = scroller.current;
    if (!el || !box) return;
    const height = el.offsetHeight;
    const grew = lastHeight.current === null ? 0 : height - lastHeight.current;
    lastHeight.current = height;
    box.scrollTop = box.scrollHeight;
    if (!grew) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const now = new DOMMatrixReadOnly(getComputedStyle(el).transform).m42;
    slide.current?.cancel();
    slide.current = el.animate([{ transform: `translateY(${now + grew}px)` }, { transform: "translateY(0)" }], {
      duration: 320,
      easing: THREAD_SPRING,
    });
  }, [msgs.length, typing]);

  // Put the cursor in whichever box is showing.
  useEffect(() => {
    if (step === "name" || step === "secret" || step === "invite") field.current?.focus();
  }, [step]);

  // Fetch the sign-in code while they type the secret, not on first paint.
  useEffect(() => {
    if (step === "secret") void loadSupabase();
  }, [step]);

  const you = (text: string) => setMsgs((m) => [...m, { id: seq++, from: "you", text }]);
  // I "type" for a beat before each reply, like a person would.
  function say(lines: Line[], next?: Step, tone?: "lego") {
    setTyping(true);
    lines.forEach((line, i) => {
      const { text, en, zh } = typeof line === "string" ? { text: line, en: undefined, zh: undefined } : line;
      setTimeout(() => {
        setMsgs((m) => [...m, { id: seq++, from: "tejal", text, en, zh, tone }]);
        if (i === lines.length - 1) {
          setTyping(false);
          if (next) setStep(next);
        }
      }, 520 + i * 640);
    });
  }

  function choose(m: "in" | "new") {
    setMode(m);
    setStep("busy");
    you(m === "in" ? "Yep, sign me in" : "Nope, I'm new here");
    say(
      m === "in"
        ? ["ayyy welcome back. who dis?"]
        : ["ooh, fresh face 👀", "who dis? just a name. no email, no phone, no drama."],
      "name"
    );
  }

  function submitName() {
    if (!handle) return;
    you(handle);
    setStep("busy");
    const vibe = sixSeven(handle)
      ? ["SIX SEVENNN 🤷 okay you're funny."]
      : mode === "in"
        ? [`${handle}! the legend returns.`]
        : [`${handle}. love that for you.`];
    say(
      mode === "in"
        ? [...vibe, "now the secret. i'm not looking 🙈"]
        : [...vibe, "pick a secret, 8+ characters. fr tho, if you forget it i genuinely can't help. everything has its settlements."],
      "secret"
    );
  }

  function submitSecret() {
    // Longer for new accounts; anyone who already has a shorter one still gets in.
    const shortest = mode === "new" ? 8 : 6;
    if (secret.length < shortest) {
      say([`bit short, no? ${shortest} characters at least.`], "secret");
      return;
    }
    you("•".repeat(Math.min(secret.length, 12)));
    if (mode === "new") {
      setStep("busy");
      say(["last thing: the invite code.", "don't have one? Ask a friend (me :D)"], "invite");
    } else go();
  }

  function submitInvite() {
    if (!invite.trim()) return;
    you(invite.trim());
    go();
  }

  async function go() {
    setStep("busy");
    setTyping(true);
    const email = emailForName(handle);
    const fail = (text: Line, back: Step) => {
      setTyping(false);
      say([text], back, "lego");
    };
    try {
      const supabase = (await loadSupabase()).createClient();
      if (mode === "new") {
        const res = await fetch("/api/signup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: handle, secret, code: invite.trim() }),
        });
        if (!res.ok) {
          if (res.status === 409) {
            setName("");
            return fail(TAKEN[Math.floor(Math.random() * TAKEN.length)](handle), "name");
          }
          if (res.status === 400) {
            setName("");
            return fail("keep the name simple: letters, numbers, spaces, dots or dashes.", "name");
          }
          return fail(
            res.status === 429
              ? "ok that's a lot of tries. give it a few minutes?"
              : res.status === 403
                ? "hmm, that code isn't one of mine. ask me for the right one :)"
                : "something broke on my side. try again in a bit?",
            "invite"
          );
        }
        const { error } = await supabase.auth.signInWithPassword({ email, password: secret });
        if (error) return fail(/fetch|network/i.test(error.message) ? "I can't reach my notebook rn. wifi okay?" : error.message, "secret");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password: secret });
        if (error) {
          setSecret("");
          return fail(
            /invalid login/i.test(error.message)
              ? "hmm, that's not it chief. try the secret again?"
              : /fetch|network/i.test(error.message)
                ? "I can't reach my notebook rn. wifi okay?"
                : error.message,
            "secret"
          );
        }
      }
      setTyping(false);
      say([mode === "in" ? "you're in. let's see the damage :D" : `yoink, you're in. welcome to Dime, ${handle}.`], "done");
      setTimeout(() => {
        router.push("/");
        router.refresh();
      }, 1700);
    } catch {
      fail("I can't reach my notebook rn. wifi okay?", mode === "new" ? "invite" : "secret");
    }
  }

  // Picked the wrong door? Switch between signing in and joining any time.
  function switchMode() {
    const next = mode === "in" ? "new" : "in";
    setMode(next);
    setStep("busy");
    setSecret("");
    setInvite("");
    you(next === "in" ? "wait, I already have an account" : "actually, I'm new");
    if (!handle) {
      say(next === "in" ? ["oh hey, welcome back. who dis?"] : ["ooh, fresh face 👀", "who dis? just a name. no email, no phone, no drama."], "name");
    } else {
      say(
        next === "in"
          ? [`${handle}! my bad. now the secret, i'm not looking 🙈`]
          : [`${handle}, love that.`, "pick a secret, 8+ characters. fr tho, if you forget it i genuinely can't help. everything has its settlements."],
        "secret"
      );
    }
  }

  function back() {
    setStep("busy");
    setSecret("");
    you("wait, wrong name");
    say(["no stress. what's the name?"], "name");
  }

  const thread: Msg[] = [
    { id: 1, from: "tejal", text: bye ? "all gone. every receipt, shredded. it was nice knowing you 🫡" : hello(hour) },
    { id: 2, from: "tejal", text: "I'm Tejal, I made Dime. you tell it what you spent, it sorts it into Life and Lego, then roasts you a lil." },
    { id: 3, from: "tejal", text: "so, have we met before?" },
    ...msgs,
  ];

  const box =
    "h-12 min-w-0 flex-1 rounded-[10px] bg-oat px-4 text-[16px] font-medium text-ink outline-none ring-2 ring-transparent transition-shadow placeholder:text-ink-3 focus:ring-ink";

  return (
    <main className="flex min-h-dvh flex-col bg-oat">
      <header className="gutter mx-auto flex w-full max-w-[1200px] items-center justify-between py-4 sm:py-6">
        <Wordmark />
        <CoinToggle />
      </header>

      <section className="gutter mx-auto grid w-full max-w-[1200px] flex-1 grid-cols-1 items-center gap-7 pb-8 sm:gap-10 sm:pb-10 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <h1 className="rise text-[40px] font-semibold leading-[1.04] tracking-[-0.035em] sm:text-[54px]"
          >
            Every cent has a story.
            <br />
            <span className="text-ink-3">Usually a bad one.</span>
          </h1>
          <p style={{ "--y": "10px", "--d": "0.1s" } as React.CSSProperties} className="rise mt-4 max-w-[460px] text-[16px] leading-relaxed text-ink-2 sm:mt-6 sm:text-[18px]"
          >
            Text it what you spent, like you&apos;d text a friend. It sorts everything into{" "}
            <span className="font-semibold text-life">Life</span> (you needed it) and <span className="font-semibold text-lego">Lego</span> (you
            wanted it), keeps the receipt, and tells you the truth.
          </p>
          <SampleReceipt />
        </div>

        {/* The conversation */}
        <div
          style={{ "--y": "16px", "--d": "0.15s" } as React.CSSProperties}
          className="rise flex h-[clamp(420px,calc(100dvh-150px),540px)] flex-col overflow-hidden rounded-[14px] bg-paper shadow-paper sm:h-[600px] lg:col-span-5 lg:col-start-8"
        >
          <div className="flex items-center gap-3 border-b border-line px-4 py-3 sm:px-5 sm:py-3.5">
            <TejalFace size={40} />
            <div className="leading-tight">
              <p className="text-[15px] font-semibold">Tejal</p>
              <p className="text-[13px] text-ink-3">made Dime · usually replies instantly</p>
            </div>
          </div>

          <div ref={scroller} className="scrollbar-none flex flex-1 flex-col overflow-y-auto overscroll-contain px-4 py-4 sm:px-5 sm:py-5">
            <div className="mt-auto" />
            <div ref={list} className="flex flex-col gap-2">
              {thread.map((m, i) => (
                <div
                  key={m.id}
                  className="msg-in"
                  style={
                    {
                      transformOrigin: m.from === "you" ? "100% 100%" : "0% 100%",
                      "--y": m.id < 4 ? "10px" : "0px",
                      "--s": m.id < 4 ? 1 : 0.96,
                      "--d": m.id < 4 ? `${0.35 + i * 0.45}s` : "0s",
                    } as React.CSSProperties
                  }
                >
                  <StillBubble
                    text={inLang(langs[m.id] ?? "orig", m.text, m.en, m.zh)}
                    from={m.from === "you" ? "you" : "dime"}
                    tone={m.tone}
                    className={m.from === "tejal" && !m.tone ? "!bg-oat !shadow-none" : "!shadow-none"}
                  />
                  {m.en && (
                    <TranslateToggle lang={langs[m.id] ?? "orig"} onChange={(l) => setLangs((s) => ({ ...s, [m.id]: l }))} hasZh={!!m.zh} className="mt-1" />
                  )}
                </div>
              ))}
              {typing && <StillTypingBubble className="bg-oat" />}
            </div>
          </div>

          {/* The reply box changes with the question */}
          <form
            className="border-t border-line p-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (step === "name") submitName();
              else if (step === "secret") submitSecret();
              else if (step === "invite") submitInvite();
            }}
          >
            {/* Kept in the form so password managers can pair name and secret. */}
            {step !== "name" && (
              <input aria-hidden tabIndex={-1} readOnly value={name} autoComplete="username" className="pointer-events-none absolute h-0 w-0 opacity-0" />
            )}
            {step === "hello" ? (
              // The two answers settle in once the intro has been said.
              <div className="rise flex w-full gap-2" style={{ "--y": "8px", "--d": "1.6s" } as React.CSSProperties}>
                <button type="button" onClick={() => choose("in")} className="h-12 flex-1 rounded-[10px] bg-ink text-[15px] font-semibold text-paper transition-transform active:scale-[0.98]">
                  Yep, sign me in
                </button>
                <button type="button" onClick={() => choose("new")} className="h-12 flex-1 rounded-[10px] bg-oat text-[15px] font-semibold text-ink transition-transform hover:bg-panel active:scale-[0.98]">
                  Nope, I&apos;m new
                </button>
              </div>
            ) : (
              <>
                {/* One reply box that stays put. While I'm typing it says so,
                    the way a chat app would, and only its contents fade. */}
                <div className="fade-swap flex items-center gap-2">
                  <div className="relative min-w-0 flex-1">
                    {waiting ? (
                      <div key="wait" aria-live="polite" className="fade-swap flex h-12 items-center gap-2.5 rounded-[10px] bg-oat px-4 text-[15px] font-medium text-ink-3">
                        {step === "done" ? "Opening your book…" : "Hang on, I'm replying"}
                      </div>
                    ) : step === "name" ? (
                      <input
                        key="name"
                        ref={field}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        autoComplete="username"
                        autoCapitalize="none"
                        spellCheck={false}
                        maxLength={32}
                        placeholder="Your name"
                        className={`${box} fade-swap w-full`}
                      />
                    ) : step === "secret" ? (
                      <span key="secret" className="fade-swap relative flex">
                        <input
                          ref={field}
                          type={show ? "text" : "password"}
                          value={secret}
                          onChange={(e) => setSecret(e.target.value)}
                          autoComplete={mode === "in" ? "current-password" : "new-password"}
                          placeholder="Your secret"
                          className={`${box} w-full pr-16`}
                        />
                        <button
                          type="button"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => setShow((v) => !v)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-[8px] px-2.5 py-1 text-[13px] font-semibold text-ink-2 hover:bg-panel hover:text-ink pointer-coarse:py-2"
                        >
                          {show ? "hide" : "show"}
                        </button>
                      </span>
                    ) : (
                      <input
                        key="invite"
                        ref={field}
                        value={invite}
                        onChange={(e) => setInvite(e.target.value)}
                        autoCapitalize="none"
                        spellCheck={false}
                        placeholder="Invite code (ask a friend, me :D)"
                        className={`${box} fade-swap w-full`}
                      />
                    )}
                  </div>
                  <Send disabled={waiting || (step === "name" ? !handle : step === "secret" ? !secret : !invite.trim())} />
                </div>
                {/* Always takes its space, so the box never jumps when it appears. */}
                <div
                  aria-hidden={waiting}
                  className={`mt-2 flex h-5 justify-between gap-3 px-1 text-[13px] font-medium text-ink-3 transition-opacity duration-300 ${waiting ? "pointer-events-none opacity-0" : "opacity-100"}`}
                >
                  {step === "secret" && mode === "in" ? (
                    <button type="button" onClick={back} className="min-w-0 truncate text-left transition-colors hover:text-ink pointer-coarse:-my-2 pointer-coarse:py-2">
                      Not {handle}?<span className="max-[400px]:hidden"> Change name</span>
                    </button>
                  ) : (
                    <span />
                  )}
                  <button type="button" onClick={switchMode} className="shrink-0 whitespace-nowrap text-right transition-colors hover:text-ink pointer-coarse:-my-2 pointer-coarse:py-2">
                    {mode === "in" ? "New here? Make an account" : "Have an account? Sign in"}
                  </button>
                </div>
              </>
            )}
          </form>
        </div>
      </section>

      <footer className="gutter mx-auto flex w-full max-w-[1200px] flex-col gap-2 pb-[max(24px,env(safe-area-inset-bottom))] text-[13px] text-ink-3 sm:flex-row sm:items-center sm:justify-between">
        <span>No email. No phone. Just a name and a secret.</span>
        <span className="flex gap-5">
          <a href="https://github.com/tejalgoyal2/Dime" target="_blank" rel="noopener noreferrer" className="hover:text-ink">GitHub</a>
          <a href="https://tgoyal.me" target="_blank" rel="noopener noreferrer" className="hover:text-ink">tgoyal.me</a>
        </span>
      </footer>
    </main>
  );
}

function Send({ disabled }: { disabled: boolean }) {
  return (
    <button
      type="submit"
      aria-label="Send"
      disabled={disabled}
      className="send flex h-12 w-12 shrink-0 items-center justify-center rounded-[10px] bg-ink text-paper"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12h13M13 6l6 6-6 6" />
      </svg>
    </button>
  );
}

const SAMPLE = [
  { name: "Coffee & croissant", amt: "7.25", lego: true },
  { name: "Groceries", amt: "84.20", lego: false },
  { name: "Uber home", amt: "23.40", lego: true },
  { name: "Phone bill", amt: "45.00", lego: false },
];

// What a day in Dime looks like, printed.
function SampleReceipt() {
  return (
    <div
      aria-hidden
      className="receipt-in mt-10 hidden w-[300px] [filter:drop-shadow(0_10px_18px_rgba(20,20,24,.14))] lg:block"
    >
      <div className="torn bg-paper px-5 pb-8 pt-5" style={{ borderRadius: "10px 10px 0 0" }}>
        <p className="text-center text-[12px] font-semibold uppercase tracking-[0.18em] text-ink-3">Today</p>
        <ul className="mt-3 space-y-2 text-[14px]">
          {SAMPLE.map((s, i) => (
            <li key={s.name} className="drop-in flex items-baseline" style={{ "--d": `${0.8 + i * 0.3}s` } as React.CSSProperties}>
              <span className={`mr-2 inline-block h-2 w-2 rounded-full ${s.lego ? "bg-lego" : "bg-life"}`} />
              <span className="font-medium">{s.name}</span>
              <span className="leader" />
              <span className="font-semibold">{s.amt}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 border-t border-dashed border-line-strong pt-3 text-[13px] text-ink-2">
          <HoverTranslate />
        </div>
        <p className="mt-3 text-center text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-3">No refunds</p>
      </div>
    </div>
  );
}

// The receipt's roast is Hinglish; point at it (or tap it) and it decodes
// into English. The whole quote block is the target, so the text changing
// length under the pointer can't make it flicker on and off.
function HoverTranslate() {
  const [en, setEn] = useState(false);
  return (
    <span
      onPointerEnter={(e) => e.pointerType === "mouse" && setEn(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setEn(false)}
      onClick={() => setEn((v) => !v)}
      data-flip
      className="pointer-events-auto block cursor-default"
    >
      <ScrambleText text={en ? "“Croissant for $7? Bro, are you in Paris or something?”" : "“Croissant for $7? Bhai, Paris mein ho kya?”"} />
      <span className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-ink-3">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="m5 8 6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6" />
        </svg>
        {en ? "English" : "hover to translate"}
      </span>
    </span>
  );
}
