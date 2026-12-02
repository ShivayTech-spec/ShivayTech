"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, PointerEvent } from "react";

/**
 * ShivayTech – How We Work  (v7: "Mission Control", human edition, mobile-optimised)
 * Single file, CSS embedded. Drop into components/sections/HowWeWork.tsx and render <HowWeWork />.
 * All class names use the "hw" prefix so they can't clash with other sections.
 *
 *  - Desktop: pinned scroll story, mouse tilts the project window. Phone/tablet: swipe or tap, no pinning.
 *  - Project window rebuilds itself per stage; flight route, dial, typed mission log, journey bar.
 *  - Website / Marketing / Both switch, "You bring" checklist and readiness meter.
 *  - Play tour, arrow keys, swipe, optional sound (off by default), copyable stage links (#hw-s1 ... #hw-s6).
 *  - Mission planner (path, pages, extras -> rough timeline + copyable brief).
 *  - Promise cards (tilt, glare, flip), "us vs the usual way" table, handwritten team note.
 *  - Searchable, filterable FAQ (press "/" to search) with an "ask us" card.
 *  - Starfield background that streaks when you scroll, and a call-to-action outro at the end.
 *  - Choices (path, ticks, planner) are remembered in this browser.
 *
 * Optional: add <link href="https://fonts.googleapis.com/css2?family=Caveat:wght@600&display=swap" rel="stylesheet">
 * to your layout head for the handwriting font. Without it a cursive fallback is used.
 *
 * EDIT THE DATA BLOCK. All wording, day estimates, the WhatsApp number and log lines are PLACEHOLDERS: check them before publishing.
 */

/* ============================== DATA ============================== */

type Mode = "web" | "mkt" | "both";
type Days = [number, number]; // [min, max] working days. [0, 0] = ongoing

const MODES: { id: Mode; label: string }[] = [
  { id: "web", label: "Website" },
  { id: "mkt", label: "Marketing" },
  { id: "both", label: "Both" },
];

const STEPS: {
  title: string;
  label: string;
  code: string;
  text: string;
  icon: string;
  need: string[];
  log: string[];
  days: Record<Mode, Days>;
  deliver: Record<Mode, string[]>;
}[] = [
  {
    title: "First, we just talk",
    label: "Chat",
    code: "Day 1",
    text: "A friendly call, no slides and no sales script. You tell us about your business and we ask the slightly nosy questions that make the site actually work.",
    icon: "M10.5 18 a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15 Z M16 16 L21 21",
    need: ["What you sell", "Who buys it", "A site you love"],
    log: ["Kettle on, call started", "Goals written on a real notepad", "Quote sent, no fine print"],
    days: { web: [1, 1], mkt: [1, 1], both: [1, 1] },
    deliver: {
      web: ["A one-page plain-English brief", "Page and feature list", "A fixed quote"],
      mkt: ["Your goals in plain words", "A look at your search and ads today", "A simple channel plan"],
      both: ["One brief for site and growth", "Quick audit of where you stand", "One scope, one quote"],
    },
  },
  {
    title: "We sketch the route",
    label: "Plan",
    code: "Day 2",
    text: "Pages, keywords and the path a visitor takes, drawn out so every section has a job. You see it before we design anything.",
    icon: "M4 6 L9 4 L15 6 L20 4 V18 L15 20 L9 18 L4 20 Z M9 4 V18 M15 6 V20",
    need: ["Thoughts on the sketch", "Any text or photos you have"],
    log: ["Sitemap drawn, then redrawn", "Keywords picked by hand", "Tracking agreed"],
    days: { web: [1, 1], mkt: [1, 2], both: [1, 2] },
    deliver: {
      web: ["Sitemap and page structure", "Rough wireframes", "A short content checklist"],
      mkt: ["Keyword and competitor notes", "Ad and audience structure", "Tracking plan"],
      both: ["A sitemap built around real searches", "Wireframes with enquiry points", "Tracking from day one"],
    },
  },
  {
    title: "We make it look like you",
    label: "Design",
    code: "Days 3–5",
    text: "Your colours, your tone, your layout. You see real designs on real screen sizes before a single line of code gets written.",
    icon: "M12 3 a9 9 0 1 0 0 18 c1.5 0 2-1 1.5-2.2 -.5-1.2 .2-2.3 1.6-2.3 H17 a4 4 0 0 0 4-4 C21 6.5 17 3 12 3 Z",
    need: ["Logo and colours", "Honest feedback"],
    log: ["Fonts argued over, winner chosen", "Homepage shared with you", "Your notes folded in"],
    days: { web: [2, 3], mkt: [2, 3], both: [2, 3] },
    deliver: {
      web: ["Homepage and inner page designs", "Mobile layouts", "Two rounds of changes"],
      mkt: ["Ad creatives and banners", "Business Profile visuals", "Landing page copy"],
      both: ["Site and ads in one look", "Mobile layouts", "Two rounds of changes"],
    },
  },
  {
    title: "We build it properly",
    label: "Build",
    code: "Days 5–8",
    text: "Hand-coded, quick on a phone, with SEO and analytics wired in as we go instead of squeezed in on the last day.",
    icon: "M8 7 L3 12 L8 17 M16 7 L21 12 L16 17 M14 4 L10 20",
    need: ["Final text", "One person who can say yes"],
    log: ["Pages coded, tested on a real phone", "Speed checked, then checked again", "Forms send to your inbox"],
    days: { web: [2, 4], mkt: [2, 3], both: [3, 5] },
    deliver: {
      web: ["A fast, responsive site", "SEO and speed set up", "Forms and analytics working"],
      mkt: ["Campaigns built and tracked", "Conversion tracking tested", "Business Profile tidied up"],
      both: ["A fast, responsive site", "Campaigns ready behind it", "Tracking tested end to end"],
    },
  },
  {
    title: "We go live together",
    label: "Launch",
    code: "Day 7–10",
    text: "We test everything on real devices, fix what we find, then press the button with you on the call. Campaigns switch on once the site is ready.",
    icon: "M12 3 C16 6 17 10 15 15 H9 C7 10 8 6 12 3 Z M9 15 L6 18 L9 18 M15 15 L18 18 L15 18 M12 18 V22",
    need: ["Your thumbs up"],
    log: ["Checked on four phones and three browsers", "Domain connected, site live", "Small celebration, off-screen"],
    days: { web: [1, 1], mkt: [1, 1], both: [1, 1] },
    deliver: {
      web: ["Device and browser testing", "Domain and hosting set up", "Launch checklist signed off"],
      mkt: ["Campaigns switched on", "Budget and bids double-checked", "Live tracking confirmed"],
      both: ["Site tested and live", "Campaigns switched on", "Live tracking confirmed"],
    },
  },
  {
    title: "We stick around",
    label: "Grow",
    code: "After launch",
    text: "A launch is a beginning. We keep fixing, tuning and reporting, in plain English, so you can see what's actually working.",
    icon: "M4 19 V5 M4 19 H20 M8 15 L12 10 L15 13 L20 7",
    need: ["A monthly catch-up"],
    log: ["Monthly report sent, no jargon", "Slow page spotted and fixed", "Next idea on the list"],
    days: { web: [0, 0], mkt: [0, 0], both: [0, 0] },
    deliver: {
      web: ["Updates and small fixes", "Backups and monitoring", "A real person to message"],
      mkt: ["A monthly report you can read", "Ongoing SEO and ad tuning", "Review replies handled"],
      both: ["Site care plus marketing", "A monthly report you can read", "Steady tuning of site and ads"],
    },
  },
];

/* Mission planner: extras nudge the timeline a little. PLACEHOLDER numbers, keep them small so "7 to 10 days" stays honest. */
const ADDONS: {
  id: string;
  label: string;
  icon: string;
  modes: Mode[];
  add: Partial<Record<"strategy" | "design" | "build", Days>>;
}[] = [
  { id: "store", label: "Online store", icon: "M4 8 L5.5 4 H18.5 L20 8 M4 8 V20 H20 V8 M4 8 H20 M9 12 a3 3 0 0 0 6 0", modes: ["web", "both"], add: { design: [1, 1], build: [2, 4] } },
  { id: "blog", label: "Blog or news", icon: "M5 4 H19 V20 H5 Z M8 9 H16 M8 13 H16 M8 17 H12", modes: ["web", "both"], add: { build: [0, 1] } },
  { id: "forms", label: "Booking or enquiry forms", icon: "M4 6 H20 V18 H4 Z M4 7 L12 13 L20 7", modes: ["web", "both"], add: { build: [0, 1] } },
  { id: "lang", label: "Two languages", icon: "M12 3 a9 9 0 1 0 0 18 a9 9 0 0 0 0-18 Z M3 12 H21 M12 3 C8 8 8 16 12 21 M12 3 C16 8 16 16 12 21", modes: ["web", "both"], add: { design: [1, 1], build: [1, 3] } },
  { id: "whats", label: "WhatsApp chat button", icon: "M4 20 L5.5 15.5 a8 8 0 1 1 3 3 Z", modes: ["web", "both"], add: { build: [0, 1] } },
  { id: "gbp", label: "Business Profile setup", icon: "M12 21 C7 15 5 12 5 9 a7 7 0 0 1 14 0 C19 12 17 15 12 21 Z M12 11.5 a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5 Z", modes: ["mkt", "both"], add: { strategy: [0, 1] } },
  { id: "brand", label: "Logo and brand refresh", icon: "M12 3 L14.6 9 L21 9.6 L16.2 13.9 L17.6 20.3 L12 17 L6.4 20.3 L7.8 13.9 L3 9.6 L9.4 9 Z", modes: ["web", "mkt", "both"], add: { design: [1, 2] } },
];

const SERVICES_BY_MODE: Record<Mode, string[]> = {
  web: ["Web Development", "Web Maintenance"],
  mkt: ["SEO Optimization", "Google Ads", "Meta Ads", "Google Business Profile"],
  both: ["Web Development", "SEO Optimization", "Google Ads", "Meta Ads", "Google Business Profile", "Web Maintenance"],
};

const PROMISES = [
  { title: "No surprises", text: "You'll know what's happening and when, in writing.", more: "Before we start you get the plan, who does what and the launch date. If something slips, you hear it from us first, not on launch day.", icon: "M12 7 V12 L15 14 M12 3 a9 9 0 1 0 0 18 a9 9 0 0 0 0-18 Z" },
  { title: "You see it as we go", text: "Work in progress, not a big reveal at the end.", more: "We share early drafts and quick screen recordings, so changes are cheap and you never wonder what we're up to.", icon: "M4 12 H10 L13 5 L17 19 L20 12 H22" },
  { title: "It's all yours", text: "Domain, hosting and ad accounts stay in your name.", more: "Everything is set up under your account from day one. If you ever want to leave, you take it all with you. No hostage-taking.", icon: "M12 3 L20 6 V12 C20 17 16.5 20.5 12 22 C7.5 20.5 4 17 4 12 V6 Z" },
  { title: "A real person answers", text: "Message us after launch and a human replies.", more: "No ticket numbers or chatbots. You get a name, a number and an honest answer, usually the same working day.", icon: "M4 13 a8 8 0 0 1 16 0 V17 a2 2 0 0 1-2 2 H16 V13 H20 M4 13 H8 V19 H6 a2 2 0 0 1-2-2 Z" },
];

const FAQ: { id: string; tag: string; q: string; a: string; hot?: boolean }[] = [
  { id: "live-time", tag: "Timing", hot: true, q: "How fast can my website be live?", a: "Most websites go live in 7 to 10 working days from our first call. Bigger sites, a shop or a second language can take a little longer, and we'll tell you honestly before we start. Quick replies from you keep things moving." },
  { id: "slow-down", tag: "Timing", q: "What could slow things down?", a: "Almost always it's waiting for text, photos or feedback. Send us what you have, even rough, and we'll shape it. We'll also tell you early if something looks like it will push the date." },
  { id: "not-sure", tag: "Getting started", q: "I'm not sure what I need. Is that okay?", a: "Completely. Most people start there. The first call is for working it out together, and you'll leave with a clear plan whether or not you hire us." },
  { id: "what-needed", tag: "Getting started", q: "What do I need to give you?", a: "Less than you think: what you sell, who buys it, a site you like, your logo and colours if you have them, and final text. The \"You bring\" list in each stage above shows exactly what and when." },
  { id: "content", tag: "Getting started", q: "Do I need to have my content ready?", a: "No. Bring whatever you have, even a rough Word file or some phone photos. We can write, edit and source the rest with you." },
  { id: "start-small", tag: "Getting started", q: "Can I start small and add more later?", a: "Yes, and it's often the smartest move. Start with the website or one marketing channel and grow when you're ready. Nothing we build locks you in." },
  { id: "redesign", tag: "Getting started", q: "Can you fix or redesign my existing site?", a: "Yes. We'll look at what's working first, keep it, and fix what isn't. A redesign doesn't have to mean starting from zero." },
  { id: "pricing", tag: "Money", hot: true, q: "How does pricing work?", a: "After the first call you get a fixed quote in writing, so there's no hourly clock running. If the scope changes, we talk about it before any extra cost appears." },
  { id: "hidden-costs", tag: "Money", q: "Are there hidden costs?", a: "No. The quote lists everything. The usual running costs, like a domain, hosting or ad spend, are explained up front and paid in your name." },
  { id: "ad-spend", tag: "Money", q: "Who pays for the ads?", a: "Ad spend goes straight from your own Google or Meta account to them. Our fee is separate and written in the quote, so you always see where the money goes." },
  { id: "ownership", tag: "Ownership", hot: true, q: "Will I own my website and accounts?", a: "Yes. Your domain, hosting, ad accounts and Business Profile all stay in your name. We're guests in them, never the landlord." },
  { id: "self-edit", tag: "Ownership", q: "Can I edit the site myself afterwards?", a: "If you'd like to, yes. We can set it up so you change text and photos yourself, and we'll show you how in a short walkthrough." },
  { id: "seo-time", tag: "Marketing", q: "How long does SEO take to work?", a: "SEO is gradual. Most sites start to see movement after a few months, and it keeps building from there. We'll set realistic expectations up front and show progress in your monthly report." },
  { id: "rankings", tag: "Marketing", q: "Can you guarantee first-page rankings?", a: "No, and be careful with anyone who does. Nobody controls Google. What we can promise is honest work, clear tracking and reports you can actually read." },
  { id: "after-launch", tag: "Support", q: "What happens after launch?", a: "You choose. Take it over fully, or let us look after updates, backups, SEO and ads with a simple monthly report." },
  { id: "changes", tag: "Support", q: "How many rounds of changes do I get?", a: "Design includes two rounds of changes. Small tweaks after launch are easy, and for bigger additions we'll quote clearly before starting." },
  { id: "contact", tag: "Support", q: "How will we stay in touch?", a: "Whichever you prefer: WhatsApp, email or a quick call. You'll get a short update at the end of each stage, and we normally reply the same working day." },
];
const TAGS = ["All", ...Array.from(new Set(FAQ.map((f) => f.tag)))];
const FAQ_LIMIT = 9; // the first 9 questions show; the rest appear on "See all"

/* "us vs the usual way" table */
const VS: [string, string][] = [
  ["Plain-English updates, shared as we go", "Silence, then a big reveal"],
  ["A fixed quote in writing", "Hourly billing and surprise extras"],
  ["Everything in your name", "Your site tied to their hosting"],
  ["Live in 7 to 10 days for most sites", "Months of back and forth"],
  ["A real person after launch", "Support tickets and waiting"],
];

const AUTOPLAY_MS = 5200;
const SWIPE_PX = 48;
const N = STEPS.length;
const TOTAL_NEEDS = STEPS.reduce((n, s) => n + s.need.length, 0);
const STORE_KEY = "shivaytech-how-we-work";
const NOTE_FREQ = [392, 440, 494, 523, 587, 659];
const QUOTE_HREF = "#contact"; // change to your quote form anchor or page
const WHATSAPP_HREF = "https://wa.me/910000000000"; // PLACEHOLDER: put your number here
const SEG = ["#2b6fd6", "#3b86f0", "#4fa0ff", "#6fbaff", "#8fdcff"];
const LITE_MQ = "(max-width: 1023.98px), (hover: none)"; // phones, tablets, touch devices

const ICONS = {
  play: "M7 4 L19 12 L7 20 Z",
  pause: "M8 5 V19 M16 5 V19",
  soundOn: "M4 9 H8 L13 5 V19 L8 15 H4 Z M16 9 a4 4 0 0 1 0 6 M18.5 6.5 a8 8 0 0 1 0 11",
  soundOff: "M4 9 H8 L13 5 V19 L8 15 H4 Z M17 9 L22 15 M22 9 L17 15",
  link: "M10 14 a4 4 0 0 0 5.7 0 l3-3 a4 4 0 0 0-5.7-5.7 l-1 1 M14 10 a4 4 0 0 0-5.7 0 l-3 3 a4 4 0 0 0 5.7 5.7 l1-1",
  check: "M5 12 L10 17 L19 7",
  copy: "M9 9 H19 V19 H9 Z M5 15 V5 H15",
  close: "M6 6 L18 18 M18 6 L6 18",
  prev: "M15 5 L8 12 L15 19",
  next: "M9 5 L16 12 L9 19",
};

/* ============================== HELPERS ============================== */

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const v = (o: Record<string, string | number>) => o as CSSProperties;
const pad = (n: number) => String(n).padStart(2, "0");
const prefersReduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function planFor(mode: Mode, pages: number, add: Record<string, boolean>) {
  const per: Days[] = STEPS.slice(0, 5).map((s) => [s.days[mode][0], s.days[mode][1]] as Days);
  const extra = mode === "mkt" ? 0 : Math.max(0, pages - 8);
  per[2][0] += Math.round(extra * 0.1);
  per[2][1] += Math.round(extra * 0.2);
  per[3][0] += Math.round(extra * 0.15);
  per[3][1] += Math.round(extra * 0.3);
  const slot = { strategy: 1, design: 2, build: 3 } as const;
  for (const a of ADDONS) {
    if (!add[a.id] || !a.modes.includes(mode)) continue;
    (Object.keys(a.add) as (keyof typeof slot)[]).forEach((k) => {
      const d = a.add[k];
      if (!d) return;
      per[slot[k]][0] += d[0];
      per[slot[k]][1] += d[1];
    });
  }
  const total: Days = [per.reduce((n, d) => n + d[0], 0), per.reduce((n, d) => n + d[1], 0)];
  return { per, total };
}

function Icon({ d, className, pl }: { d: string; className?: string; pl?: boolean }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <path d={d} pathLength={pl ? 1 : undefined} />
    </svg>
  );
}

/* number that glides to its new value */
function Num({ value }: { value: number }) {
  const [n, setN] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const a = from.current;
    const b = value;
    if (a === b) return;
    if (prefersReduced()) {
      from.current = b;
      setN(b);
      return;
    }
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min((t - t0) / 520, 1);
      const x = a + (b - a) * (1 - Math.pow(1 - p, 3));
      from.current = x;
      setN(Math.round(x));
      if (p < 1) raf = requestAnimationFrame(step);
      else from.current = b;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{n}</>;
}

/* three-way switch: radio semantics, arrow keys, roving tab stop */
function ModeSwitch({ mode, setMode, small }: { mode: Mode; setMode: (m: Mode) => void; small?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const idx = MODES.findIndex((m) => m.id === mode);
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    e.stopPropagation();
    const j = (idx + d + MODES.length) % MODES.length;
    setMode(MODES[j].id);
    requestAnimationFrame(() => ref.current?.querySelectorAll<HTMLButtonElement>("button")[j]?.focus());
  };
  return (
    <div ref={ref} className={`hw-mode${small ? " hw-mode--sm" : ""}`} role="radiogroup" aria-label="Choose what you need" onKeyDown={onKey}>
      <span className="hw-mode__thumb" style={{ transform: `translateX(${idx * 100}%)` }} />
      {MODES.map((m) => (
        <button key={m.id} type="button" role="radio" aria-checked={mode === m.id} tabIndex={mode === m.id ? 0 : -1} className={mode === m.id ? "is-on" : ""} onClick={() => setMode(m.id)}>
          {m.label}
        </button>
      ))}
    </div>
  );
}

/* types the mission log out, one line after another */
function useTyped(lines: string[], run: boolean, instant: boolean) {
  const key = lines.join("\n");
  const total = lines.reduce((a, l) => a + l.length + 10, 0);
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(instant ? total : 0);
  }, [key, total, instant]);
  const fin = n >= total;
  useEffect(() => {
    if (instant || !run || fin) return;
    const id = window.setInterval(() => setN((x) => x + 1), 26);
    return () => window.clearInterval(id);
  }, [instant, run, fin]);
  let left = n;
  let found = false;
  return lines.map((l) => {
    const take = clamp(left, 0, l.length);
    left -= l.length + 10;
    const typing = !fin && !found && take < l.length;
    if (typing) found = true;
    return { text: l.slice(0, take), typing };
  });
}

/* the typing state lives here, so each typed character re-renders only this tiny list and not the whole section */
const MissionLog = memo(function MissionLog({ lines, run, instant }: { lines: string[]; run: boolean; instant: boolean }) {
  const log = useTyped(lines, run, instant);
  return (
    <ul className="hw-log" aria-hidden="true">
      {log.map((l, i) => (
        <li key={i} className={l.typing ? "is-typing" : ""} style={l.text || l.typing ? undefined : { visibility: "hidden" }}>
          {l.text || "\u00a0"}
        </li>
      ))}
    </ul>
  );
});

/* ============================== SKY ============================== */
/* Sticky canvas the size of the viewport. Blue and white stars twinkle and stretch into streaks when you scroll fast.
   On phones: fewer stars, no glow blur, 30fps cap, ignores height-only resizes (browser bars) so scrolling never rebuilds it. */

function Sky({ run, reduced }: { run: boolean; reduced: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const ctrl = useRef<{ start: () => void; stop: () => void } | null>(null);

  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    const mq = window.matchMedia(LITE_MQ);
    let lite = mq.matches;
    const dpr = Math.min(window.devicePixelRatio || 1, lite ? 1.5 : 2);
    type Star = { x: number; y: number; z: number; r: number; a: number; s: number; blue: boolean };
    let stars: Star[] = [];
    let w = 0;
    let h = 0;
    let lastW = 0;
    let lastT = 0;
    let raf = 0;
    let last = window.scrollY;
    let vel = 0;

    const paint = (animate: boolean, k: number) => {
      ctx.clearRect(0, 0, w, h);
      for (const st of stars) {
        if (animate) {
          st.a += st.s * k;
          st.y -= vel * st.z * 0.5;
          if (st.y < -80) st.y = h + 80;
          if (st.y > h + 80) st.y = -80;
        }
        const tw = 0.55 + Math.sin(st.a) * 0.45;
        const col = st.blue ? `rgba(90,175,255,${0.35 + tw * 0.55})` : `rgba(220,232,255,${0.2 + tw * 0.7})`;
        if (animate && Math.abs(vel) > 4) {
          const len = Math.min(Math.abs(vel) * st.z * 2.2, 70) * (vel > 0 ? 1 : -1);
          ctx.strokeStyle = col;
          ctx.lineWidth = st.r;
          ctx.beginPath();
          ctx.moveTo(st.x, st.y);
          ctx.lineTo(st.x, st.y + len);
          ctx.stroke();
        } else {
          if (!lite) {
            if (st.blue) {
              ctx.shadowBlur = 12;
              ctx.shadowColor = "rgba(40,140,255,0.9)";
            } else {
              ctx.shadowBlur = 0;
            }
          }
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(st.x, st.y, lite && st.blue ? st.r * 1.25 : st.r, 0, Math.PI * 2);
          ctx.fill();
          if (!lite) ctx.shadowBlur = 0;
        }
      }
    };

    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      if (lite && t - lastT < 32) return; // ~30fps on phones
      lastT = t;
      const dy = window.scrollY - last;
      last = window.scrollY;
      vel += (dy - vel) * 0.18;
      paint(true, lite ? 2 : 1);
    };

    const resize = () => {
      lite = mq.matches;
      const nw = cv.clientWidth;
      // mobile browser bars growing/shrinking while you scroll only change the height: ignore that
      if (lite && lastW && Math.abs(nw - lastW) < 1) return;
      lastW = nw;
      w = nw;
      h = cv.clientHeight;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(lite ? 110 : 100000, Math.floor((w * h) / (lite ? 10000 : 5200)));
      stars = Array.from({ length: count }, () => {
        const blue = Math.random() < 0.22;
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          z: Math.random() * 0.8 + 0.2,
          r: blue ? Math.random() * 1.7 + 0.6 : Math.random() * 1.1 + 0.2,
          a: Math.random() * Math.PI * 2,
          s: Math.random() * 0.02 + 0.006,
          blue,
        };
      });
      paint(false, 1);
    };

    ctrl.current = {
      start: () => {
        if (raf || reduced) return;
        last = window.scrollY;
        vel = 0;
        raf = requestAnimationFrame(frame);
      },
      stop: () => {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
      },
    };

    const ro = new ResizeObserver(resize);
    ro.observe(cv);
    resize();
    return () => {
      ctrl.current?.stop();
      ctrl.current = null;
      ro.disconnect();
    };
  }, [reduced]);

  // start / stop the loop without rebuilding the stars
  useEffect(() => {
    if (run && !reduced) ctrl.current?.start();
    else ctrl.current?.stop();
  }, [run, reduced]);

  return <canvas ref={ref} />;
}

/* ============================== DIAL ============================== */

const Dial = memo(function Dial({ stage }: { stage: number }) {
  return (
    <div className="hw-dial" aria-hidden="true">
      <svg viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="46" className="d-ring" />
        <g className="d-ticks" style={{ transform: `rotate(${-stage * 60}deg)` }}>
          {Array.from({ length: 12 }, (_, i) => (
            <line key={i} x1="50" y1="8" x2="50" y2={i % 2 ? 13 : 17} transform={`rotate(${i * 30} 50 50)`} />
          ))}
          {Array.from({ length: N }, (_, i) => (
            <circle key={i} cx="50" cy="26" r="3" className={i <= stage ? "on" : ""} transform={`rotate(${i * 60} 50 50)`} />
          ))}
        </g>
        <path d="M50 3 L55 12 L45 12 Z" className="d-needle" />
      </svg>
      <span>{pad(stage + 1)}</span>
    </div>
  );
});

/* ============================== PROJECT WINDOW ============================== */
/* Rebuilds itself as the stage changes. Pure CSS: r0..r5 = reached, c0..c5 = current. */

const CODE_LINES = [
  { w: 62, c: "#7bbcff" },
  { w: 44, c: "#bfe0ff" },
  { w: 78, c: "#5aa9ff" },
  { w: 36, c: "#9fd0ff" },
  { w: 70, c: "#7bbcff" },
  { w: 52, c: "#bfe0ff" },
  { w: 84, c: "#5aa9ff" },
  { w: 40, c: "#9fd0ff" },
  { w: 58, c: "#7bbcff" },
];
const NOTES = ["Goals", "Audience", "Budget", "Deadline"];
const BARS = [34, 48, 42, 66, 82, 100];
const TOASTS = ["New enquiry", "Call from Google", "Form submitted"];
const CONFETTI = Array.from({ length: 18 }, (_, i) => {
  const a = (i / 18) * Math.PI * 2;
  const r = 16 + (i % 4) * 5;
  return { x: Math.cos(a) * r, y: Math.sin(a) * r - 6, r: (i * 47) % 360 };
});

const Mock = memo(function Mock({ stage, mode }: { stage: number; mode: Mode }) {
  const cls = ["hwm", ...Array.from({ length: stage + 1 }, (_, i) => `r${i}`), `c${stage}`].join(" ");
  const url = mode === "mkt" ? "ads.google.com" : "yourbusiness.com";
  return (
    <div className={cls} aria-hidden="true">
      <span key={stage} className="hwm__shock" />
      <div className="hwm__win">
        <div className="hwm__bar">
          <i />
          <i />
          <i />
          <span className="hwm__url">
            <svg className="hwm__lock" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <rect x="5" y="11" width="14" height="9" rx="2" />
              <path d="M8 11 V8 a4 4 0 0 1 8 0 V11" />
            </svg>
            {url}
          </span>
        </div>

        <div className="hwm__body">
          <div className="b nav" style={v({ "--d": "0s", "--d2": "0s" })}>
            <span className="logo" />
            <span className="lk" />
            <span className="lk" />
            <span className="lk" />
          </div>
          <div className="b t1" style={v({ "--d": ".08s", "--d2": ".1s" })} />
          <div className="b t2" style={v({ "--d": ".16s", "--d2": ".2s" })} />
          <div className="b p1" style={v({ "--d": ".24s", "--d2": ".3s" })} />
          <div className="b cta" style={v({ "--d": ".32s", "--d2": ".4s" })} />
          <div className="b img" style={v({ "--d": ".2s", "--d2": ".25s" })}>
            <span className="orb" />
          </div>
          <div className="b cd c-a" style={v({ "--d": ".4s", "--d2": ".5s" })} />
          <div className="b cd c-b" style={v({ "--d": ".48s", "--d2": ".6s" })} />
          <div className="b cd c-c" style={v({ "--d": ".56s", "--d2": ".7s" })} />

          <div className="l-notes">
            {NOTES.map((n, i) => (
              <span key={n} className={`note n${i}`}>
                {n}
              </span>
            ))}
            <span className="qm">?</span>
          </div>

          <svg className="l-map" viewBox="0 0 100 60" preserveAspectRatio="none">
            <path className="mp" pathLength={1} d="M8 46 C22 10 36 52 50 30 S80 8 92 22" />
            {[8, 28, 50, 72, 92].map((x, i) => (
              <circle key={x} className="mn" style={v({ "--i": i })} cx={x} cy={[46, 24, 30, 16, 22][i]} r="2.4" />
            ))}
          </svg>

          <div className="l-cursor">
            <svg viewBox="0 0 24 24">
              <path d="M5 3 L19 12 L12 13.5 L9 20 Z" fill="#eaf6ff" stroke="#2b8cff" strokeWidth="1.4" strokeLinejoin="round" />
            </svg>
            <span className="click" />
          </div>

          <div className="l-code">
            <div className="l-code__lines">
              {CODE_LINES.map((l, i) => (
                <span key={i} className="cl" style={v({ "--i": i, "--w": `${l.w}%`, "--c": l.c })} />
              ))}
            </div>
            <div className="l-build">
              <b />
            </div>
            <div className="l-checks">
              {["Responsive", "Fast", "SEO ready"].map((c, i) => (
                <span key={c} className="chk" style={v({ "--i": i })}>
                  ✓ {c}
                </span>
              ))}
            </div>
          </div>

          <div className="l-live">
            <i /> LIVE
          </div>
          <div className="l-rocket">
            <svg viewBox="0 0 24 48">
              <path d="M12 2 C17 8 18 18 15 30 H9 C6 18 7 8 12 2 Z" fill="#e6f4ff" stroke="#2b8cff" strokeWidth="1.2" />
              <circle cx="12" cy="14" r="2.6" fill="#2b8cff" />
              <path d="M9 30 L5 38 L9 35 Z M15 30 L19 38 L15 35 Z" fill="#5aa9ff" />
              <path className="fl" d="M10 32 L12 46 L14 32 Z" fill="#7fd6ff" />
            </svg>
          </div>

          <div className="cf">
            {CONFETTI.map((c, i) => (
              <i
                key={i}
                style={v({
                  "--i": String(i),
                  "--x": `${c.x.toFixed(3)}cqw`,
                  "--y": `${c.y.toFixed(3)}cqw`,
                  "--r": `${c.r}deg`,
                })}
              />
            ))}
          </div>

          <div className="l-growth">
            <div className="l-growth__top">
              <span>Enquiries</span>
              <em>Illustrative data</em>
            </div>
            <div className="l-growth__chart">
              {BARS.map((h, i) => (
                <span key={i} className="gb" style={v({ "--i": i, "--h": `${h}%` })} />
              ))}
              <svg viewBox="0 0 100 60" preserveAspectRatio="none">
                <path className="gl" pathLength={1} d="M2 46 L22 38 L42 41 L62 24 L82 14 L98 4" fill="none" />
              </svg>
              <span className="pin" />
            </div>
          </div>
          <div className="l-toasts">
            {TOASTS.map((t, i) => (
              <span key={t} className="toast" style={v({ "--i": i })}>
                <i /> {t}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
});

/* ============================== PROMISE CARD ============================== */
/* 3D tilt + moving glare on hover, click / tap / Enter to flip and read more. */

const PromCard = memo(function PromCard({ p, i }: { p: (typeof PROMISES)[number]; i: number }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const tiltRef = useRef<HTMLDivElement>(null);
  const frontBtn = useRef<HTMLButtonElement>(null);
  const backBtn = useRef<HTMLButtonElement>(null);
  const raf = useRef(0);
  const first = useRef(true);
  const [flip, setFlip] = useState(false);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  // the face that was focused becomes hidden when the card flips, so hand focus to the visible one
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const a = document.activeElement;
    if (a && a !== document.body && !rootRef.current?.contains(a)) return;
    (flip ? backBtn.current : frontBtn.current)?.focus({ preventScroll: true });
  }, [flip]);

  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    const el = tiltRef.current;
    if (!el) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      el.style.setProperty("--rx", `${((0.5 - y / r.height) * 10).toFixed(2)}deg`);
      el.style.setProperty("--ry", `${((x / r.width - 0.5) * 12).toFixed(2)}deg`);
      el.style.setProperty("--gx", `${(x - 90).toFixed(0)}px`);
      el.style.setProperty("--gy", `${(y - 90).toFixed(0)}px`);
    });
  };
  const leave = () => {
    cancelAnimationFrame(raf.current);
    const el = tiltRef.current;
    if (!el) return;
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
  };

  // keep the outer className constant so the reveal class added by the observer is never overwritten
  return (
    <div ref={rootRef} className="hw-prom hw-rv" style={v({ "--d": `${i * 0.09}s` })} onPointerMove={move} onPointerLeave={leave} onClick={() => setFlip((f) => !f)}>
      <div ref={tiltRef} className="hw-prom__tilt">
        <div className={`hw-prom__in${flip ? " is-flip" : ""}`}>
          <div className="hw-prom__face hw-prom__front">
            <span className="hw-prom__glare" />
            <span className="hw-prom__ic">
              <Icon d={p.icon} pl />
            </span>
            <h4>{p.title}</h4>
            <p>{p.text}</p>
            <button ref={frontBtn} type="button" className="hw-prom__more" aria-expanded={flip}>
              See how it works <i />
            </button>
          </div>
          <div className="hw-prom__face hw-prom__back">
            <span className="hw-prom__num">{pad(i + 1)}</span>
            <h4>{p.title}</h4>
            <p>{p.more}</p>
            <button ref={backBtn} type="button" className="hw-prom__more" aria-expanded={flip}>
              Back <i />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
});

/* ============================== HUMAN TOUCHES ============================== */

/* a handwritten note from the team */
function TeamNote() {
  return (
    <aside className="hw-note hw-rv" aria-label="A note from the team">
      <span className="hw-note__tape" aria-hidden="true" />
      <p className="hw-hand">Hey, thanks for reading this far.</p>
      <p>
        We&apos;re a small team, so the person you talk to on day one is the same person who builds your site. We&apos;d rather explain things simply and finish on time than impress you with jargon. If anything on this page isn&apos;t clear, just ask us.
      </p>
      <p className="hw-hand hw-sign">The ShivayTech team</p>
    </aside>
  );
}

/* us vs the usual way */
function Compare() {
  return (
    <div className="hw-vs hw-rv" role="table" aria-label="Working with us compared with the usual way">
      <div className="hw-vs__r hw-vs__h" role="row">
        <span role="columnheader">Working with us</span>
        <span role="columnheader">The usual way</span>
      </div>
      {VS.map(([a, b]) => (
        <div key={a} className="hw-vs__r" role="row">
          <span role="cell">
            <Icon d={ICONS.check} /> {a}
          </span>
          <span role="cell">{b}</span>
        </div>
      ))}
    </div>
  );
}

const escRe = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function Hl({ t, q }: { t: string; q: string }) {
  const k = q.trim();
  if (!k) return <>{t}</>;
  const parts = t.split(new RegExp(`(${escRe(k)})`, "gi"));
  return <>{parts.map((x, n) => (n % 2 ? <mark key={n}>{x}</mark> : x))}</>;
}

/* ============================== SECTION ============================== */

export default function HowWeWork() {
  const [stage, setStage] = useState(0);
  const [mode, setMode] = useState<Mode>("web");
  const [ticks, setTicks] = useState<Record<string, boolean>>({});
  const [pages, setPages] = useState(5);
  const [add, setAdd] = useState<Record<string, boolean>>({});
  const [playing, setPlaying] = useState(false);
  const [sound, setSound] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [mqReady, setMqReady] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [inView, setInView] = useState(true);
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState("");
  const [q, setQ] = useState("");
  const [tag, setTag] = useState("All");
  const [open, setOpen] = useState<string[]>([]);
  const [showAll, setShowAll] = useState(false);

  const rootRef = useRef<HTMLElement>(null);
  const storyRef = useRef<HTMLDivElement>(null);
  const tiltRef = useRef<HTMLDivElement>(null);
  const faqRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const audioRef = useRef<AudioContext | null>(null);
  const tiltRaf = useRef(0);
  const toastT = useRef(0);
  const sw = useRef<{ x: number; y: number } | null>(null);
  const hashDone = useRef(false);
  const prevStage = useRef(0);
  const stageRef = useRef(0);
  stageRef.current = stage;

  /* ---- restore + save choices ---- */
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORE_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        if (s && (s.mode === "web" || s.mode === "mkt" || s.mode === "both")) setMode(s.mode);
        if (s && s.ticks && typeof s.ticks === "object") {
          const t: Record<string, boolean> = {};
          STEPS.forEach((st, i) => st.need.forEach((_, j) => (t[`${i}-${j}`] = s.ticks[`${i}-${j}`] === true)));
          setTicks(t);
        }
        if (s && typeof s.pages === "number") setPages(clamp(Math.round(s.pages), 1, 30));
        if (s && s.add && typeof s.add === "object") {
          const a: Record<string, boolean> = {};
          ADDONS.forEach((x) => (a[x.id] = s.add[x.id] === true));
          setAdd(a);
        }
      }
    } catch {
      /* storage blocked: carry on without it */
    }
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(STORE_KEY, JSON.stringify({ mode, ticks, pages, add }));
    } catch {
      /* ignore */
    }
  }, [ready, mode, ticks, pages, add]);

  /* ---- media queries: pinning only on big, mouse-driven screens without reduced motion ---- */
  useEffect(() => {
    const mr = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mp = window.matchMedia("(min-width: 1024px) and (min-height: 680px) and (hover: hover)");
    const sync = () => {
      setReduced(mr.matches);
      setPinned(mp.matches && !mr.matches);
      setMqReady(true);
    };
    sync();
    mr.addEventListener("change", sync);
    mp.addEventListener("change", sync);
    return () => {
      mr.removeEventListener("change", sync);
      mp.removeEventListener("change", sync);
    };
  }, []);

  /* ---- on / off screen ---- */
  useEffect(() => {
    const el = rootRef.current;
    if (!el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin: "120px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  /* ---- reveal on scroll ---- */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const els = root.querySelectorAll<HTMLElement>(".hw-rv");
    if (reduced || !("IntersectionObserver" in window)) {
      els.forEach((e) => e.classList.add("is-in"));
      return;
    }
    const io = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          }
        }),
      { threshold: 0.15 }
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [reduced]);

  /* ---- #hw-q-<id> opens and scrolls to a question ---- */
  useEffect(() => {
    const go = () => {
      const m = /^#hw-q-([a-z0-9-]+)$/.exec(window.location.hash);
      if (!m || !FAQ.some((f) => f.id === m[1])) return;
      const id = m[1];
      setQ("");
      setTag("All");
      setShowAll(true);
      setOpen((o) => (o.includes(id) ? o : [...o, id]));
      window.setTimeout(() => document.getElementById(`hw-q-${id}`)?.scrollIntoView({ block: "center", behavior: prefersReduced() ? "auto" : "smooth" }), 80);
    };
    go();
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
  }, []);

  /* ---- pinned story: scroll position picks the stage ---- */
  useEffect(() => {
    if (!pinned) return;
    let raf = 0;
    const calc = () => {
      raf = 0;
      const el = storyRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      if (span <= 0) return;
      const p = clamp(-r.top / span, 0, 0.9999);
      const s = Math.floor(p * N);
      if (s !== stageRef.current) setStage(s);
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(calc);
    };
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on, { passive: true });
    on();
    return () => {
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [pinned]);

  const goTo = useCallback(
    (i: number, smooth = true) => {
      const n = clamp(i, 0, N - 1);
      const el = storyRef.current;
      if (pinned && el) {
        // in the pinned story the scroll handler sets the stage, so just scroll there
        const top = el.getBoundingClientRect().top + window.scrollY;
        const span = el.offsetHeight - window.innerHeight;
        window.scrollTo({ top: top + (span * (n + 0.5)) / N, behavior: smooth && !reduced ? "smooth" : "auto" });
      } else {
        setStage(n);
      }
    },
    [pinned, reduced]
  );
  const pick = (i: number) => {
    setPlaying(false);
    goTo(i);
  };

  /* ---- open straight on a stage from #hw-s1 ... #hw-s6 ---- */
  useEffect(() => {
    if (!mqReady) return;
    const apply = () => {
      const m = /^#hw-s([1-6])$/.exec(window.location.hash);
      if (!m) return;
      const i = Number(m[1]) - 1;
      if (pinned) goTo(i, false);
      else {
        setStage(i);
        rootRef.current?.scrollIntoView();
      }
    };
    if (!hashDone.current) {
      hashDone.current = true;
      apply();
    }
    window.addEventListener("hashchange", apply);
    return () => window.removeEventListener("hashchange", apply);
  }, [mqReady, pinned, goTo]);

  /* ---- play tour ---- */
  useEffect(() => {
    if (!playing || !inView) return;
    const stop = () => setPlaying(false);
    const id = window.setInterval(() => {
      if (stageRef.current >= N - 1) setPlaying(false);
      else goTo(stageRef.current + 1);
    }, AUTOPLAY_MS);
    window.addEventListener("wheel", stop, { passive: true });
    window.addEventListener("touchmove", stop, { passive: true });
    return () => {
      window.clearInterval(id);
      window.removeEventListener("wheel", stop);
      window.removeEventListener("touchmove", stop);
    };
  }, [playing, inView, goTo]);

  /* ---- sound: soft blip per stage, chime on launch ---- */
  const blip = useCallback(
    (i: number) => {
      const c = audioRef.current;
      if (!sound || !c) return;
      try {
        const t = c.currentTime;
        const notes = i === 4 ? [523, 659, 784, 1047] : [NOTE_FREQ[i]];
        notes.forEach((f, k) => {
          const o = c.createOscillator();
          const g = c.createGain();
          const at = t + k * 0.09;
          o.type = i === 4 ? "triangle" : "sine";
          o.frequency.value = f;
          g.gain.setValueAtTime(0.0001, at);
          g.gain.exponentialRampToValueAtTime(0.06, at + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, at + (i === 4 ? 0.5 : 0.18));
          o.connect(g);
          g.connect(c.destination);
          o.start(at);
          o.stop(at + 0.55);
        });
      } catch {
        /* audio can fail silently */
      }
    },
    [sound]
  );
  useEffect(() => {
    if (prevStage.current === stage) return;
    prevStage.current = stage;
    blip(stage);
  }, [stage, blip]);
  const toggleSound = () => {
    if (!sound && !audioRef.current) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC) audioRef.current = new AC();
    }
    if (!sound) audioRef.current?.resume();
    setSound((s) => !s);
  };
  useEffect(
    () => () => {
      audioRef.current?.close().catch(() => undefined);
      window.clearTimeout(toastT.current);
      cancelAnimationFrame(tiltRaf.current);
    },
    []
  );

  useEffect(() => {
    const h = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.target as HTMLElement).closest("input, textarea, [contenteditable]")) return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  /* ---- copy helpers ---- */
  const copy = useCallback(async (text: string, msg: string) => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand("copy");
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }
    setToast(ok ? msg : "Could not copy. Select the text and copy it by hand.");
    window.clearTimeout(toastT.current);
    toastT.current = window.setTimeout(() => setToast(""), 2200);
  }, []);
  const copyLink = () => copy(`${window.location.origin}${window.location.pathname}#hw-s${stage + 1}`, "Link to this stage copied");

  /* ---- pointer: mouse tilt, touch swipe ---- */
  const onTilt = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || reduced) return;
    const el = tiltRef.current;
    if (!el) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    cancelAnimationFrame(tiltRaf.current);
    tiltRaf.current = requestAnimationFrame(() => {
      el.style.setProperty("--tx", `${(-y * 8).toFixed(2)}deg`);
      el.style.setProperty("--ty", `${(x * 10).toFixed(2)}deg`);
    });
  };
  const offTilt = () => {
    cancelAnimationFrame(tiltRaf.current);
    const el = tiltRef.current;
    if (!el) return;
    el.style.setProperty("--tx", "0deg");
    el.style.setProperty("--ty", "0deg");
  };
  const swDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse") return;
    sw.current = { x: e.clientX, y: e.clientY };
  };
  const swUp = (e: PointerEvent<HTMLDivElement>) => {
    const s0 = sw.current;
    sw.current = null;
    if (!s0) return;
    const dx = e.clientX - s0.x;
    const dy = e.clientY - s0.y;
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.3) pick(stageRef.current + (dx < 0 ? 1 : -1));
  };
  const onStoryKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    if ((e.target as HTMLElement).closest("input, [role=radiogroup]")) return;
    e.preventDefault();
    pick(stageRef.current + (e.key === "ArrowRight" ? 1 : -1));
  };

  /* ---- derived ---- */
  const s = STEPS[stage];
  const done = STEPS.reduce((n, st, i) => n + st.need.filter((_, j) => ticks[`${i}-${j}`]).length, 0);
  const plan = useMemo(() => planFor(mode, pages, add), [mode, pages, add]);
  const avg = plan.per.map((d) => (d[0] + d[1]) / 2);
  const avgSum = avg.reduce((a, b) => a + b, 0) || 1;
  const weights = STEPS.map((st, i) => (i === N - 1 ? 3 : Math.max(3, (st.days[mode][0] + st.days[mode][1]) / 2)));
  const addons = ADDONS.filter((a) => a.modes.includes(mode));

  const brief = () => {
    const extras = addons.filter((a) => add[a.id]).map((a) => a.label);
    return [
      "Hi ShivayTech, here's what I'm after:",
      `Path: ${MODES.find((m) => m.id === mode)?.label}`,
      mode !== "mkt" ? `Pages: about ${pages}` : "",
      `Extras: ${extras.length ? extras.join(", ") : "none"}`,
      `Services: ${SERVICES_BY_MODE[mode].join(", ")}`,
      `Rough launch window: ${plan.total[0]}–${plan.total[1]} working days`,
      "After launch: happy to chat about ongoing support",
    ]
      .filter(Boolean)
      .join("\n");
  };

  /* ---- FAQ ---- */
  const ql = q.trim().toLowerCase();
  const hit = (f: (typeof FAQ)[number]) => !ql || f.q.toLowerCase().includes(ql) || f.a.toLowerCase().includes(ql) || f.tag.toLowerCase().includes(ql);
  const shown = FAQ.filter((f) => (tag === "All" || f.tag === tag) && hit(f));
  const canMore = tag === "All" && !ql && shown.length > FAQ_LIMIT; // limit only when not searching or filtering
  const list = canMore && !showAll ? shown.slice(0, FAQ_LIMIT) : shown;
  const tagCount = (t: string) => FAQ.filter((f) => (t === "All" || f.tag === t) && hit(f)).length;
  const allOpen = list.length > 0 && list.every((f) => open.includes(f.id));
  const toggleAll = () => setOpen(allOpen ? open.filter((id) => !list.some((f) => f.id === id)) : Array.from(new Set([...open, ...list.map((f) => f.id)])));
  const toggleOne = (id: string) => setOpen((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]));
  const toggleMore = () => {
    if (showAll) {
      setShowAll(false);
      document.getElementById("hw-faq")?.scrollIntoView({ behavior: prefersReduced() ? "auto" : "smooth", block: "start" });
    } else setShowAll(true);
  };
  const onSearch = (val: string) => {
    setQ(val);
    const k = val.trim().toLowerCase();
    setOpen(k ? FAQ.filter((f) => f.a.toLowerCase().includes(k)).map((f) => f.id) : []);
  };
  const onFaqKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    const btns = Array.from(faqRef.current?.querySelectorAll<HTMLButtonElement>(".hw-fq__q") ?? []);
    const i = btns.indexOf(e.target as HTMLButtonElement);
    if (i < 0) return;
    e.preventDefault();
    const j = e.key === "Home" ? 0 : e.key === "End" ? btns.length - 1 : clamp(i + (e.key === "ArrowDown" ? 1 : -1), 0, btns.length - 1);
    btns[j]?.focus();
  };

  let off = 0;

  return (
    <section id="how-we-work" ref={rootRef} className={`hw${ready ? " is-js" : ""}${inView ? "" : " is-off"}${pinned ? " is-pinned" : ""}`} aria-labelledby="hw-title">
      <style dangerouslySetInnerHTML={{ __html: CSS + CSS2 + CSS3 + CSS4 + CSS5 + CSS6 + CSS7 }} />
      <div className="hw-sky" aria-hidden="true">
        <Sky run={inView} reduced={reduced} />
      </div>
      <div className="hw-glow" aria-hidden="true" />

      <div className="hw-wrap">
        <header className="hw-head">
          <h2 id="hw-title" className="hw-h">
            How we work
          </h2>
          <p>No mystery, no jargon. Every project follows the same six friendly steps. Pick your path and see what happens, from the first chat to long-term growth.</p>
        </header>
      </div>

      {/* ---------- story ---------- */}
      <div className="hw-story" ref={storyRef} style={v({ "--n": N })} onKeyDown={onStoryKey}>
        <div className="hw-pin">
          <div className="hw-wrap">
            <div className="hw-bar">
              <ModeSwitch mode={mode} setMode={setMode} small />
              <span className="hw-time">
                {mode === "mkt" ? "Campaigns live in about " : "Most sites live in "}
                <b>{mode === "both" ? "2 weeks" : "7–10 days"}</b>
              </span>
              <span className="hw-bar__sp" />
              <button type="button" className="hw-chip" onClick={() => setPlaying((p) => !p)}>
                <Icon d={playing ? ICONS.pause : ICONS.play} /> {playing ? "Pause tour" : "Play tour"}
              </button>
              <button type="button" className="hw-chip" aria-pressed={sound} onClick={toggleSound}>
                <Icon d={sound ? ICONS.soundOn : ICONS.soundOff} /> Sound
              </button>
              <button type="button" className="hw-chip" onClick={copyLink}>
                <Icon d={ICONS.link} /> Copy link to this stage
              </button>
            </div>

            <div className="hw-grid">
              {/* route */}
              <div className="hw-col hw-col--l">
                <ol className="hw-route" style={v({ "--s": stage })} aria-label="Project stages">
                  {STEPS.map((st, i) => (
                    <li key={st.label}>
                      <button type="button" className={`hw-node${i === stage ? " is-on" : i < stage ? " is-done" : ""}`} aria-current={i === stage ? "step" : undefined} onClick={() => pick(i)}>
                        <span className="hw-node__dot">
                          <Icon d={st.icon} />
                        </span>
                        <span>
                          <b>{st.label}</b>
                          <small>{st.code}</small>
                        </span>
                        <span className="hw-tip">
                          <strong>{st.title}</strong>
                          <span>{st.deliver[mode][0]}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                  <li className="hw-ship" aria-hidden="true">
                    <svg viewBox="0 0 24 48">
                      <path d="M12 2 C17 8 18 18 15 30 H9 C6 18 7 8 12 2 Z" fill="#e6f4ff" stroke="#2b8cff" strokeWidth="1.4" />
                      <circle cx="12" cy="14" r="2.6" fill="#2b8cff" />
                      <path d="M9 30 L5 38 L9 35 Z M15 30 L19 38 L15 35 Z" fill="#5aa9ff" />
                    </svg>
                  </li>
                </ol>

                <div className={`hw-ready${done === TOTAL_NEEDS ? " is-full" : ""}`}>
                  <div className="hw-ready__top">
                    <span>Ready for launch</span>
                    <span>
                      {done} of {TOTAL_NEEDS}
                    </span>
                  </div>
                  <div className="hw-meter" role="progressbar" aria-label="Items you have ready" aria-valuemin={0} aria-valuemax={TOTAL_NEEDS} aria-valuenow={done}>
                    <i style={v({ "--p": done / TOTAL_NEEDS })} />
                  </div>
                  <span className="hw-badge" aria-hidden={done !== TOTAL_NEEDS}>
                    <Icon d={ICONS.check} /> Mission ready
                  </span>
                </div>
              </div>

              {/* project window */}
              <div className="hw-col hw-col--m">
                <div className="hw-stage" onPointerMove={onTilt} onPointerLeave={offTilt} onPointerDown={swDown} onPointerUp={swUp} onPointerCancel={() => (sw.current = null)}>
                  <div className="hw-tilt" ref={tiltRef}>
                    <Mock stage={stage} mode={mode} />
                  </div>
                </div>

                <div className="hw-nav">
                  <button type="button" className="hw-ib" aria-label="Previous stage" disabled={stage === 0} onClick={() => pick(stage - 1)}>
                    <Icon d={ICONS.prev} />
                  </button>
                  <span className="hw-nav__n">
                    {pad(stage + 1)} / {pad(N)}
                  </span>
                  <button type="button" className="hw-ib" aria-label="Next stage" disabled={stage === N - 1} onClick={() => pick(stage + 1)}>
                    <Icon d={ICONS.next} />
                  </button>
                </div>

                <div className="hw-jr" role="group" aria-label="Project stages">
                  {STEPS.map((st, i) => (
                    <button key={st.label} type="button" className={i === stage ? "is-on" : i < stage ? "is-done" : ""} style={v({ "--g": weights[i] })} title={st.label} onClick={() => pick(i)}>
                      <span className="hw-jr__b" />
                      <small>{st.label}</small>
                    </button>
                  ))}
                </div>
              </div>

              {/* details */}
              <div className="hw-col hw-col--r">
                <div className="hw-card hw-det">
                  <div className="hw-det__top">
                    <Dial stage={stage} />
                    <div>
                      <span className="hw-code">{s.code}</span>
                      <h3>{s.title}</h3>
                    </div>
                  </div>
                  <div key={stage} className="hw-det__body">
                    <p>{s.text}</p>
                    <div>
                      <h4 className="hw-h4">What you get</h4>
                      <ul className="hw-ul">
                        {s.deliver[mode].map((d) => (
                          <li key={d}>
                            <Icon d={ICONS.check} /> {d}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h4 className="hw-h4">You bring</h4>
                      {s.need.map((n, j) => (
                        <label key={n} className="hw-need">
                          <input type="checkbox" checked={!!ticks[`${stage}-${j}`]} onChange={(e) => setTicks((t) => ({ ...t, [`${stage}-${j}`]: e.target.checked }))} />
                          {n}
                        </label>
                      ))}
                    </div>
                  </div>
                  <div>
                    <h4 className="hw-h4">Mission log</h4>
                    <MissionLog lines={s.log} run={inView} instant={reduced} />
                  </div>
                </div>
              </div>
            </div>
            <p className="hw-sr" role="status" aria-live="polite">
              Stage {stage + 1} of {N}: {s.title}
            </p>
          </div>
        </div>
      </div>

      {/* ---------- planner ---------- */}
      <div className="hw-wrap hw-sec">
        <h3 className="hw-h hw-h--s">Plan your mission</h3>
        <p className="hw-sub">Pick a path, the size of your site and any extras to see a rough launch window.</p>
        <div className="hw-plan">
          <div className="hw-card hw-ctl">
            <div className="hw-field">
              <span className="hw-lbl">What do you need?</span>
              <ModeSwitch mode={mode} setMode={setMode} />
            </div>
            {mode !== "mkt" && (
              <div className="hw-field">
                <label htmlFor="hw-pages" className="hw-lbl">
                  Pages on your site: <b>{pages}</b>
                </label>
                <input id="hw-pages" className="hw-range" type="range" min={1} max={30} value={pages} aria-valuetext={`${pages} pages`} onChange={(e) => setPages(Number(e.target.value))} />
              </div>
            )}
            <div className="hw-field">
              <span className="hw-lbl">Extras</span>
              <div className="hw-chips">
                {addons.map((a) => (
                  <button key={a.id} type="button" className="hw-chip" aria-pressed={!!add[a.id]} onClick={() => setAdd((x) => ({ ...x, [a.id]: !x[a.id] }))}>
                    <Icon d={a.icon} /> {a.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="hw-field">
              <span className="hw-lbl">Services on this path</span>
              <ul className="hw-svc">
                {SERVICES_BY_MODE[mode].map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="hw-card hw-res">
            <p className="hw-sr" role="status" aria-live="polite">
              Estimate: {plan.total[0]} to {plan.total[1]} working days before launch.
            </p>
            <div className="hw-res__n">
              <span className="hw-total">
                <Num value={plan.total[0]} />–<Num value={plan.total[1]} />
              </span>
              <span>working days to launch</span>
            </div>
            <div className="hw-seg" aria-hidden="true">
              {plan.per.map((d, i) => {
                const frac = avg[i] / avgSum;
                const o = off;
                off += frac;
                return <i key={STEPS[i].label} style={{ transform: `translateX(${o * 100}%) scaleX(${frac})`, background: SEG[i] }} />;
              })}
            </div>
            <ul className="hw-legend">
              {plan.per.map((d, i) => (
                <li key={STEPS[i].label}>
                  <span>
                    <i className="hw-sw" style={{ background: SEG[i] }} />
                    {STEPS[i].label}
                  </span>
                  <span>{i < 2 ? "Quick" : i < 4 ? "The main work" : "Final checks"}</span>
                </li>
              ))}
              <li>
                <span>
                  <i className="hw-sw hw-sw--g" />
                  {STEPS[5].label}
                </span>
                <span>Ongoing</span>
              </li>
            </ul>
            <p className="hw-fine">A rough guide only. The written timeline you get after our first chat is the one that counts.</p>
            <div className="hw-actions">
              <button type="button" className="hw-btn" onClick={() => copy(brief(), "Brief copied")}>
                <Icon d={ICONS.copy} /> Copy brief
              </button>
              <a className="hw-btn hw-btn--ghost" href={QUOTE_HREF}>
                Get a quote
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* ---------- promises ---------- */}
      <div className="hw-wrap hw-sec">
        <h3 className="hw-h hw-h--s">What you can count on</h3>
        <p className="hw-sub">Tap a card to see how each promise works in real life.</p>
        <div className="hw-proms">
          {PROMISES.map((p, i) => (
            <PromCard key={p.title} p={p} i={i} />
          ))}
        </div>
      </div>

      {/* ---------- us vs the usual way + note ---------- */}
      <div className="hw-wrap hw-sec">
        <h3 className="hw-h hw-h--s">Why people enjoy working with us</h3>
        <p className="hw-sub">The small things that make a big difference.</p>
        <div className="hw-two">
          <Compare />
          <TeamNote />
        </div>
      </div>

      {/* ---------- FAQ ---------- */}
      <div className="hw-wrap hw-sec" id="hw-faq">
        <h3 className="hw-h hw-h--s">Questions people ask</h3>
        <p className="hw-sub">Quick, honest answers. Can&apos;t spot yours? Search, or just ask us.</p>
        <div className="hw-fq">
          <aside className="hw-fq__side">
            <div className="hw-fq__tags" role="group" aria-label="Filter by topic">
              {TAGS.map((t) => (
                <button key={t} type="button" className="hw-fq__tag" aria-pressed={tag === t} onClick={() => setTag(t)}>
                  <span>{t}</span>
                  <em>{tagCount(t)}</em>
                </button>
              ))}
            </div>
            <div className="hw-card hw-fq__ask">
              <h4>Still wondering?</h4>
              <p>Ask us directly. There&apos;s no such thing as a silly question, and a real person replies, usually the same working day.</p>
              <div className="hw-actions">
                <a className="hw-btn" href={QUOTE_HREF}>
                  Ask us
                </a>
                <a className="hw-btn hw-btn--ghost" href={WHATSAPP_HREF}>
                  WhatsApp
                </a>
              </div>
            </div>
          </aside>

          <div className="hw-fq__main">
            <div className="hw-faqbar">
              <div className="hw-search">
                <input
                  ref={searchRef}
                  type="search"
                  value={q}
                  placeholder="Search the questions (press /)"
                  aria-label="Search the questions"
                  onChange={(e) => onSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") onSearch("");
                  }}
                />
                {q && (
                  <button type="button" aria-label="Clear search" onClick={() => onSearch("")}>
                    <Icon d={ICONS.close} />
                  </button>
                )}
              </div>
              <button type="button" className="hw-chip" onClick={toggleAll} disabled={!list.length}>
                {allOpen ? "Collapse all" : "Expand all"}
              </button>
            </div>
            <p className="hw-count" role="status" aria-live="polite">
              Showing {shown.length} of {FAQ.length} questions
            </p>

            <div className="hw-fq__list" ref={faqRef} onKeyDown={onFaqKey}>
              {list.map((f, n) => {
                const on = open.includes(f.id);
                const fresh = canMore && n >= FAQ_LIMIT; // revealed by "See all"
                return (
                  <div
                    key={f.id}
                    className={`hw-fq__it${on ? " is-open" : ""}${fresh ? " hw-new" : ""}`}
                    style={fresh ? v({ "--k": `${(n - FAQ_LIMIT) * 0.06}s` }) : undefined}
                    onPointerMove={(e) => {
                      if (e.pointerType !== "mouse") return;
                      const r = e.currentTarget.getBoundingClientRect();
                      e.currentTarget.style.setProperty("--mx", `${Math.round(e.clientX - r.left)}px`);
                      e.currentTarget.style.setProperty("--my", `${Math.round(e.clientY - r.top)}px`);
                    }}
                  >
                    <span className="hw-fq__rail" aria-hidden="true" />
                    <h4>
                      <button type="button" className="hw-fq__q" id={`hw-q-${f.id}`} aria-expanded={on} aria-controls={`hw-a-${f.id}`} onClick={() => toggleOne(f.id)}>
                        <span className="hw-fq__n" aria-hidden="true">
                          {pad(n + 1)}
                        </span>
                        <span className="hw-fq__t">
                          <span>
                            <Hl t={f.q} q={q} />
                          </span>
                          {f.hot && <em className="hw-fq__hot">Popular</em>}
                        </span>
                        <i aria-hidden="true" />
                      </button>
                    </h4>
                    <div className="hw-fq__pan" id={`hw-a-${f.id}`} role="region" aria-labelledby={`hw-q-${f.id}`}>
                      <div>
                        <p>
                          <Hl t={f.a} q={q} />
                        </p>
                        <div className="hw-fq__acts">
                          <span className="hw-fq__chip">{f.tag}</span>
                          <button type="button" className="hw-link" onClick={() => copy(`${f.q}\n${f.a}`, "Answer copied")}>
                            <Icon d={ICONS.copy} /> Copy answer
                          </button>
                          <button type="button" className="hw-link" onClick={() => copy(`${window.location.origin}${window.location.pathname}#hw-q-${f.id}`, "Link to this question copied")}>
                            <Icon d={ICONS.link} /> Copy link
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
              {!shown.length && (
                <div className="hw-card hw-empty">
                  <p>No question matches that search. Try a shorter word or clear the filters.</p>
                  <button
                    type="button"
                    className="hw-btn hw-btn--ghost"
                    onClick={() => {
                      onSearch("");
                      setTag("All");
                    }}
                  >
                    Clear search and filters
                  </button>
                </div>
              )}
            </div>
            {canMore && (
              <div className="hw-more">
                <button type="button" className="hw-seeall" aria-expanded={showAll} aria-controls="hw-faq" onClick={toggleMore}>
                  {showAll ? "Show fewer questions" : `See all ${shown.length} questions`}
                  <Icon d="M6 9 L12 15 L18 9" />
                </button>
                {!showAll && <small>{shown.length - FAQ_LIMIT} more answers waiting</small>}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ---------- ending transition + call to action ---------- */}
      <div className="hw-outro hw-rv">
        <svg className="hw-outro__star" viewBox="0 0 100 100" aria-hidden="true">
          <defs>
            <linearGradient id="hw-outro-g" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#d6ecff" />
              <stop offset="1" stopColor="#2b8cff" />
            </linearGradient>
          </defs>
          <path d="M50 4 C53 36 64 47 96 50 C64 53 53 64 50 96 C47 64 36 53 4 50 C36 47 47 36 50 4 Z" fill="url(#hw-outro-g)" />
        </svg>
        <h2 className="hw-outro__title">Ready to start your project?</h2>
        <p className="hw-outro__text">
          You&apos;ve seen all six steps. The only one left is the first chat. Tell us what you&apos;re building and we&apos;ll reply within one working day.
        </p>
        <div className="hw-actions hw-outro__actions">
          <a className="hw-btn" href={QUOTE_HREF}>
            Start with a chat
          </a>
          <a className="hw-btn hw-btn--ghost" href={WHATSAPP_HREF}>
            WhatsApp us
          </a>
        </div>
      </div>

      <div className={`hw-toast${toast ? " is-on" : ""}`} role="status" aria-live="polite">
        {toast}
      </div>
    </section>
  );
}

/* ============================== CSS ============================== */

const CSS = `
.hw{--ink:#eaf4ff;--mute:#93aacb;--line:rgba(120,170,255,.2);--blue:#2b8cff;--sky:#7fd6ff;--amber:#ffb454;--card:rgba(11,25,54,.8);position:relative;color:var(--ink);background:linear-gradient(180deg,#050b1c,#07132d 55%,#050b1c);overflow-x:clip;font-family:inherit;line-height:1.5;padding:clamp(56px,9vw,110px) 0 clamp(56px,8vw,100px)}
.hw *,.hw *::before,.hw *::after{box-sizing:border-box}
:where(.hw) button{font:inherit;color:inherit;cursor:pointer;background:none;border:0;padding:0}
.hw button:disabled{cursor:default;opacity:.4}
.hw :focus-visible{outline:2px solid var(--sky);outline-offset:3px;border-radius:6px}
.hw-sky{position:absolute;inset:0;pointer-events:none;z-index:0}
.hw-sky canvas{position:sticky;top:0;display:block;width:100%;height:100vh}
.hw-glow{position:absolute;inset:0;pointer-events:none;z-index:0;background:radial-gradient(60% 40% at 15% 8%,rgba(43,140,255,.22),transparent 70%),radial-gradient(50% 35% at 90% 38%,rgba(90,80,255,.14),transparent 70%),radial-gradient(60% 40% at 30% 92%,rgba(43,140,255,.16),transparent 70%)}
.hw-wrap{position:relative;z-index:1;width:min(1240px,100% - 32px);margin-inline:auto}
.hw-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
.hw.is-off *,.hw.is-off *::before,.hw.is-off *::after{animation-play-state:paused!important}

.hw-head{padding-bottom:clamp(20px,3vw,32px);max-width:700px}
.hw-h{font-size:clamp(2rem,4.6vw,3.4rem);line-height:1.05;letter-spacing:-.02em;margin:0 0 12px;font-weight:700}
.hw-h--s{font-size:clamp(1.5rem,3vw,2.1rem)}
.hw-head p,.hw-sub{color:var(--mute);margin:0 0 20px;font-size:clamp(1rem,1.5vw,1.12rem);max-width:58ch}
.hw-sec{padding-top:clamp(56px,8vw,96px)}

/* toolbar + shared bits */
.hw-story{position:relative;z-index:1}
.hw.is-pinned .hw-story{height:calc(100vh + var(--n)*60vh)}
.hw.is-pinned .hw-pin{position:sticky;top:0;height:100vh;display:flex;align-items:center}
.hw-pin>.hw-wrap{padding-block:12px}
.hw-bar{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;margin-bottom:16px}
.hw-bar__sp{flex:1}
.hw-time{font-size:.875rem;color:var(--mute)}
.hw-time b{color:var(--ink);font-weight:600}
.hw-chip{display:inline-flex;align-items:center;gap:8px;min-height:36px;padding:0 14px;border:1px solid var(--line);border-radius:999px;background:rgba(10,22,48,.75);font-size:.875rem;transition:border-color .2s,background-color .2s}
.hw-chip:hover:not(:disabled){border-color:rgba(127,214,255,.6)}
.hw-chip[aria-pressed=true]{border-color:var(--sky);background:rgba(43,140,255,.25)}
.hw-chip svg{width:16px;height:16px;flex:none}
.hw-card{border:1px solid var(--line);border-radius:16px;background:var(--card);padding:clamp(14px,1.6vw,22px)}
.hw-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:0 20px;border-radius:999px;font-weight:600;background:var(--blue);color:#fff!important;text-decoration:none;transition:background-color .2s,border-color .2s}
.hw-btn:hover{background:#4a9eff}
.hw-btn svg{width:18px;height:18px}
.hw-btn--ghost{background:transparent;border:1px solid var(--line)}
.hw-btn--ghost:hover{background:rgba(43,140,255,.15);border-color:var(--sky)}
.hw-ib{width:40px;height:40px;border-radius:50%;border:1px solid var(--line);display:grid;place-items:center;background:rgba(10,22,48,.75)}
.hw-ib svg{width:18px;height:18px}
.hw-ib:hover:not(:disabled){border-color:var(--sky)}

/* mode switch */
.hw-mode{position:relative;display:inline-grid;grid-template-columns:repeat(3,1fr);padding:4px;border-radius:999px;background:rgba(8,18,40,.9);border:1px solid var(--line)}
.hw-mode__thumb{position:absolute;left:4px;top:4px;bottom:4px;width:calc((100% - 8px)/3);border-radius:999px;background:var(--blue);transition:transform .35s cubic-bezier(.5,0,.2,1)}
.hw-mode button{position:relative;z-index:1;padding:9px 20px;border-radius:999px;font-size:.92rem;font-weight:600;color:var(--mute);white-space:nowrap;transition:color .2s}
.hw-mode button.is-on{color:#fff}
.hw-mode--sm button{padding:7px 16px;font-size:.86rem}

/* layout */
.hw-grid{display:grid;gap:clamp(14px,2vw,28px);grid-template-columns:1fr}
.hw-col--m{order:-1;min-width:0}
@media (min-width:1024px){
 .hw-grid{grid-template-columns:minmax(190px,220px) minmax(0,1fr) minmax(290px,340px);align-items:start}
 .hw-col--m{order:0}
}

/* route */
.hw-route{list-style:none;margin:0;padding:0;position:relative;display:grid;grid-auto-rows:1fr;--s:0}
.hw-route::before,.hw-route::after{content:"";position:absolute;left:21px;top:calc(100%/12);bottom:calc(100%/12);width:2px;margin-left:-1px;background:var(--line)}
.hw-route::after{background:linear-gradient(var(--blue),var(--sky));transform-origin:top;transform:scaleY(calc(var(--s)/5));transition:transform .7s cubic-bezier(.6,.1,.2,1)}
.hw-route li{position:relative;display:flex}
.hw-node{position:relative;z-index:1;display:flex;align-items:center;gap:12px;width:100%;min-height:50px;padding:4px 0;text-align:left}
.hw-node__dot{flex:none;width:42px;height:42px;border-radius:50%;display:grid;place-items:center;background:#0a1a3a;border:1px solid var(--line);color:var(--mute);transition:border-color .3s,color .3s,background-color .3s}
.hw-node__dot svg{width:20px;height:20px}
.hw-node.is-done .hw-node__dot{color:var(--sky);border-color:rgba(127,214,255,.5)}
.hw-node.is-on .hw-node__dot{background:var(--blue);border-color:var(--sky);color:#fff}
.hw-node b{display:block;font-weight:600;font-size:.95rem;line-height:1.2}
.hw-node small{color:var(--mute);font-size:.78rem}
.hw-node.is-on small{color:var(--sky)}
.hw-tip{position:absolute;left:calc(100% + 6px);top:50%;z-index:6;width:230px;display:grid;gap:2px;padding:10px 12px;border-radius:10px;background:#0e2a5c;border:1px solid rgba(127,214,255,.35);font-size:.82rem;opacity:0;visibility:hidden;transform:translateY(-50%) translateX(-4px);transition:opacity .2s,transform .2s,visibility 0s .2s;pointer-events:none}
.hw-tip span{color:var(--mute)}
@media (hover:hover){.hw-node:hover .hw-tip,.hw-node:focus-visible .hw-tip{opacity:1;visibility:visible;transform:translateY(-50%);transition-delay:0s}}
.hw-ship{position:absolute!important;left:0;top:0;width:100%;height:calc(100%/6);transform:translateY(calc(var(--s)*100%));transition:transform .7s cubic-bezier(.6,.1,.2,1);pointer-events:none;z-index:2}
.hw-ship svg{position:absolute;left:21px;top:calc(50% - 46px);width:14px;height:28px;margin-left:-7px;transform:rotate(180deg)}
@media (max-width:1023.98px){
 .hw-route{grid-auto-flow:column;grid-auto-rows:auto;grid-template-columns:repeat(6,1fr)}
 .hw-route::before,.hw-route::after{left:calc(100%/12);right:calc(100%/12);top:21px;bottom:auto;width:auto;height:2px;margin:0}
 .hw-route::after{transform-origin:left;transform:scaleX(calc(var(--s)/5))}
 .hw-node{flex-direction:column;gap:4px;text-align:center;min-height:0;align-items:center}
 .hw-node small,.hw-tip{display:none}
 .hw-node b{font-size:.72rem}
 .hw-ship{width:calc(100%/6);height:100%;transform:translateX(calc(var(--s)*100%))}
 .hw-ship svg{left:calc(50% - 40px);top:7px;margin:0;transform:rotate(90deg)}
}

/* readiness */
.hw-ready{display:grid;gap:8px;margin-top:18px}
.hw-ready__top{display:flex;justify-content:space-between;font-size:.85rem;color:var(--mute)}
.hw-meter{height:6px;border-radius:99px;background:rgba(127,190,255,.15);overflow:hidden}
.hw-meter i{display:block;height:100%;background:linear-gradient(90deg,var(--blue),var(--sky));transform-origin:left;transform:scaleX(var(--p,0));transition:transform .5s}
.hw-badge{justify-self:start;display:inline-flex;align-items:center;gap:6px;color:#1b1200;background:var(--amber);font-weight:700;border-radius:99px;padding:3px 12px 3px 8px;font-size:.8rem;opacity:0;transform:scale(.85);transition:opacity .3s,transform .3s}
.hw-badge svg{width:14px;height:14px}
.hw-ready.is-full .hw-badge{opacity:1;transform:none}

/* window area */
.hw-stage{touch-action:pan-y}
.hw-tilt{width:100%;max-width:780px;margin-inline:auto;transform:perspective(1100px) rotateX(var(--tx,0deg)) rotateY(var(--ty,0deg));transition:transform .25s ease-out;will-change:transform}
.hw.is-pinned .hw-tilt{max-width:min(100%,calc((100vh - 250px)*1.6))}
.hw-nav{display:flex;align-items:center;justify-content:center;gap:16px;margin-top:14px}
.hw-nav__n{font-weight:600;min-width:5ch;text-align:center;font-variant-numeric:tabular-nums}
.hw-jr{display:flex;gap:4px;margin-top:12px}
.hw-jr button{flex:var(--g) 1 0;min-width:0;display:grid;gap:5px;text-align:left}
.hw-jr__b{display:block;height:6px;border-radius:99px;background:rgba(127,190,255,.2);transition:background-color .3s}
.hw-jr .is-done .hw-jr__b{background:rgba(127,214,255,.6)}
.hw-jr .is-on .hw-jr__b{background:var(--sky)}
.hw-jr small{font-size:.7rem;color:var(--mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hw-jr .is-on small{color:var(--ink)}

/* details */
.hw-det{display:flex;flex-direction:column;gap:14px}
.hw-det__top{display:flex;gap:14px;align-items:center}
.hw-code{font-size:.8rem;color:var(--sky);font-weight:600}
.hw-det h3{margin:2px 0 0;font-size:1.3rem;line-height:1.15;letter-spacing:-.01em}
.hw-det__body{display:grid;gap:14px;animation:hw-in .35s ease-out}
.hw-det p{margin:0;color:var(--mute);font-size:.95rem}
.hw-h4{margin:0 0 6px;font-size:.84rem;font-weight:600;color:var(--sky)}
.hw-ul{list-style:none;margin:0;padding:0;display:grid;gap:6px;font-size:.9rem}
.hw-ul li{display:flex;gap:8px;align-items:flex-start}
.hw-ul svg{flex:none;width:16px;height:16px;margin-top:3px;color:var(--sky)}
.hw-need{display:flex;align-items:center;gap:10px;font-size:.9rem;cursor:pointer;padding:3px 0}
.hw-need input{appearance:none;-webkit-appearance:none;flex:none;width:18px;height:18px;margin:0;border-radius:5px;border:1.5px solid var(--mute);display:grid;place-content:center;cursor:pointer;transition:background-color .2s,border-color .2s}
.hw-need input::after{content:"";width:9px;height:5px;border-left:2px solid #fff;border-bottom:2px solid #fff;transform:rotate(-45deg) scale(0);margin-top:-2px;transition:transform .15s}
.hw-need input:checked{background:var(--blue);border-color:var(--blue)}
.hw-need input:checked::after{transform:rotate(-45deg) scale(1)}
.hw-log{list-style:none;margin:0;padding:10px 12px;display:grid;gap:3px;min-height:5.9em;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:.78rem;color:#bcd4f5;background:rgba(3,9,22,.75);border:1px solid var(--line);border-radius:10px}
.hw-log li::before{content:"> ";color:var(--sky)}
.hw-log .is-typing::after{content:"";display:inline-block;width:.5em;height:1em;margin-left:2px;vertical-align:-2px;background:var(--sky);animation:hw-blink 1s steps(2) infinite}
.hw-dial{position:relative;flex:none;width:84px;height:84px}
.hw-dial svg{width:100%;height:100%;display:block}
.hw-dial .d-ring{fill:none;stroke:var(--line);stroke-width:1.5}
.hw-dial .d-ticks{transition:transform .8s cubic-bezier(.5,0,.2,1);transform-origin:50px 50px}
.hw-dial line{stroke:var(--mute);stroke-width:1.4;stroke-linecap:round}
.hw-dial circle{fill:#1a3563}
.hw-dial circle.on{fill:var(--sky)}
.hw-dial .d-needle{fill:var(--amber)}
.hw-dial span{position:absolute;inset:0;display:grid;place-items:center;font-weight:700;font-size:1.05rem;font-variant-numeric:tabular-nums}

/* planner */
.hw-plan{display:grid;gap:20px}
@media (min-width:900px){.hw-plan{grid-template-columns:1.1fr 1fr;align-items:start}}
.hw-ctl{display:grid;gap:22px}
.hw-field{display:grid;gap:10px;justify-items:start}
.hw-field>*{max-width:100%}
.hw-lbl{font-size:.92rem;font-weight:600}
.hw-lbl b{color:var(--sky)}
.hw-range{width:100%;accent-color:var(--blue)}
.hw-chips{display:flex;flex-wrap:wrap;gap:8px}
.hw-svc{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:6px 14px;color:var(--mute);font-size:.9rem}
.hw-res{display:grid;gap:16px}
.hw-res__n{display:grid;gap:4px}
.hw-total{font-size:clamp(2.4rem,5vw,3.4rem);font-weight:700;letter-spacing:-.02em;line-height:1;font-variant-numeric:tabular-nums}
.hw-res__n>span:last-child{color:var(--mute)}
.hw-seg{position:relative;height:12px;border-radius:99px;background:rgba(127,190,255,.12);overflow:hidden}
.hw-seg i{position:absolute;left:0;top:0;bottom:0;width:100%;transform-origin:left;transition:transform .6s cubic-bezier(.6,.1,.2,1)}
.hw-legend{list-style:none;margin:0;padding:0;display:grid;gap:5px;font-size:.88rem;color:var(--mute)}
.hw-legend li{display:flex;justify-content:space-between;gap:12px}
.hw-legend li span:first-child{display:flex;align-items:center;gap:8px;color:var(--ink)}
.hw-sw{display:inline-block;width:10px;height:10px;border-radius:3px}
.hw-sw--g{background:transparent;border:1.5px dashed var(--sky)}
.hw-fine{margin:0;font-size:.82rem;color:var(--mute)}
.hw-actions{display:flex;flex-wrap:wrap;gap:10px}

/* promises */
.hw-proms{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(230px,1fr))}
.hw-rv{transition:opacity .7s var(--d,0s),transform .7s var(--d,0s)}
.hw.is-js .hw-rv:not(.is-in){opacity:0;transform:translateY(14px)}
.hw-prom{perspective:900px;cursor:pointer;display:grid;min-height:240px}
.hw-prom__tilt{display:grid;transform:rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg));transition:transform .2s ease-out;transform-style:preserve-3d}
.hw-prom__in{display:grid;transform-style:preserve-3d;transition:transform .7s cubic-bezier(.3,1.2,.4,1)}
.hw-prom__in.is-flip{transform:rotateY(180deg)}
.hw-prom__face{grid-area:1/1;position:relative;overflow:hidden;display:flex;flex-direction:column;gap:10px;padding:22px;text-align:left;border-radius:16px;border:1px solid var(--line);background:var(--card);backface-visibility:hidden;-webkit-backface-visibility:hidden;transition:border-color .25s}
.hw-prom:hover .hw-prom__face{border-color:rgba(127,214,255,.55)}
.hw-prom__back{transform:rotateY(180deg);background:linear-gradient(160deg,#10305f,#0a1c3f);visibility:hidden;transition:visibility 0s .35s,border-color .25s}
.hw-prom__in.is-flip .hw-prom__back{visibility:visible;transition-delay:0s}
.hw-prom__in.is-flip .hw-prom__front{visibility:hidden;transition:visibility 0s .35s,border-color .25s}
.hw-prom__glare{position:absolute;left:0;top:0;width:180px;height:180px;border-radius:50%;background:radial-gradient(circle,rgba(127,214,255,.22),transparent 65%);transform:translate(var(--gx,-200px),var(--gy,-200px));opacity:0;transition:opacity .25s;pointer-events:none}
.hw-prom:hover .hw-prom__glare{opacity:1}
.hw-prom__ic{width:46px;height:46px;border-radius:12px;display:grid;place-items:center;background:rgba(43,140,255,.16);color:var(--sky)}
.hw-prom__ic svg{width:24px;height:24px}
.hw-prom__ic path{stroke-dasharray:1;stroke-dashoffset:0;transition:stroke-dashoffset 1.1s .25s ease-out}
.hw.is-js .hw-rv:not(.is-in) .hw-prom__ic path{stroke-dashoffset:1}
.hw-prom h4{margin:6px 0 0;font-size:1.1rem;line-height:1.2}
.hw-prom p{margin:0;color:var(--mute);font-size:.93rem}
.hw-prom__num{font-size:2rem;font-weight:700;line-height:1;color:rgba(127,214,255,.45);font-variant-numeric:tabular-nums}
.hw-prom__more{margin-top:auto;align-self:flex-start;display:inline-flex;align-items:center;gap:8px;color:var(--sky);font-size:.88rem;font-weight:600}
.hw-prom__more i{width:7px;height:7px;border-right:2px solid currentColor;border-top:2px solid currentColor;transform:rotate(45deg)}

/* FAQ shared bits (search bar, links, empty state, toast) */
.hw-faqbar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:12px}
.hw-search{position:relative;flex:1 1 240px}
.hw-search input{width:100%;height:44px;padding:0 44px 0 14px;border-radius:12px;border:1px solid var(--line);background:rgba(8,18,40,.85);color:var(--ink);font:inherit}
.hw-search input::placeholder{color:#7189ad}
.hw-search button{position:absolute;right:6px;top:6px;width:32px;height:32px;display:grid;place-items:center;border-radius:8px;color:var(--mute)}
.hw-search svg{width:16px;height:16px}
.hw-count{margin:0 0 14px;font-size:.84rem;color:var(--mute)}
.hw-link{display:inline-flex;align-items:center;gap:6px;font-size:.84rem;color:var(--sky);font-weight:600}
.hw-link svg{width:14px;height:14px}
.hw-empty{display:grid;gap:12px;justify-items:start}
.hw-empty p{margin:0;color:var(--mute)}
.hw-toast{position:fixed;left:50%;bottom:24px;z-index:50;transform:translate(-50%,16px);opacity:0;pointer-events:none;background:#eaf4ff;color:#07132c;padding:10px 18px;border-radius:99px;font-size:.9rem;font-weight:600;transition:opacity .25s,transform .25s}
.hw-toast.is-on{opacity:1;transform:translate(-50%,0)}

/* ---------- project window scenes ---------- */
.hwm{position:relative;width:100%;container-type:inline-size}
.hwm__win{position:relative;border-radius:14px;overflow:hidden;background:#07132c;border:1px solid rgba(127,190,255,.28);box-shadow:0 30px 70px -20px rgba(0,0,0,.65),0 0 60px -10px rgba(43,140,255,.35)}
.hwm__bar{display:flex;align-items:center;gap:6px;height:clamp(24px,5.5cqw,34px);padding:0 12px;background:#0c1f44;border-bottom:1px solid rgba(127,190,255,.16)}
.hwm__bar i{width:8px;height:8px;border-radius:50%;background:#2a4676}
.hwm__bar i:nth-child(1){background:#ff6b6b}
.hwm__bar i:nth-child(2){background:#ffbe55}
.hwm__bar i:nth-child(3){background:#4cd38a}
.hwm__url{margin-left:10px;flex:1;max-width:60%;display:flex;align-items:center;gap:6px;height:70%;padding:0 10px;border-radius:999px;background:#07132c;font-size:clamp(9px,2.2cqw,12px);color:#a9c3e8;white-space:nowrap;overflow:hidden}
.hwm__lock{width:10px;height:10px;flex:none}
.hwm__body{position:relative;aspect-ratio:16/10;overflow:hidden;background:radial-gradient(80% 90% at 70% 10%,#0e2a5c,#07132c)}
.hwm__shock{position:absolute;left:50%;top:50%;width:20%;aspect-ratio:1;border-radius:50%;border:2px solid #7fd6ff;z-index:6;pointer-events:none;opacity:0;transform:translate(-50%,-50%);animation:hw-shock .9s ease-out}

/* website blocks: dashed outline at strategy, filled at design */
.hwm .b{position:absolute;opacity:0;border-radius:6px;border:1px dashed rgba(127,190,255,.55);background:transparent;transition:opacity .5s var(--d),background-color .6s var(--d2),border-color .6s var(--d2)}
.hwm.r1 .b{opacity:.75}
.hwm.r2 .b{border-color:transparent}
.hwm .nav{left:4%;top:4%;width:92%;height:9%;display:flex;align-items:center;gap:3%;padding:0 2%}
.hwm .logo{width:6%;aspect-ratio:1;border-radius:50%;background:rgba(127,190,255,.3);transition:background-color .6s}
.hwm .lk{width:8%;height:22%;border-radius:99px;background:rgba(127,190,255,.25);transition:background-color .6s}
.hwm .nav .lk:nth-child(2){margin-left:auto}
.hwm.r2 .nav{background:rgba(255,255,255,.06)}
.hwm.r2 .logo{background:linear-gradient(135deg,#2b8cff,#7fd6ff)}
.hwm.r2 .lk{background:#9fc3f0}
.hwm .t1{left:6%;top:20%;width:44%;height:7%}
.hwm .t2{left:6%;top:29.5%;width:34%;height:7%}
.hwm .p1{left:6%;top:41%;width:40%;height:4%}
.hwm .cta{left:6%;top:50%;width:16%;height:8%;border-radius:99px}
.hwm .img{left:54%;top:20%;width:40%;height:38%;overflow:hidden}
.hwm .cd{top:68%;width:28%;height:24%}
.hwm .c-a{left:6%}
.hwm .c-b{left:36%}
.hwm .c-c{left:66%}
.hwm.r2 .t1{background:#eaf4ff}
.hwm.r2 .t2{background:#7fd6ff}
.hwm.r2 .p1{background:#5f84b8}
.hwm.r2 .cta{background:linear-gradient(90deg,#2b8cff,#4fb4ff)}
.hwm.r2 .img{background:linear-gradient(145deg,#12408f,#0a1d46)}
.hwm.r2 .cd{background:rgba(255,255,255,.07);border-color:rgba(127,190,255,.2)}
.hwm .orb{position:absolute;left:50%;top:50%;width:46%;aspect-ratio:1;margin:-23% 0 0 -23%;border-radius:50%;background:radial-gradient(circle at 35% 30%,#bfe6ff,#2b8cff 55%,#0a2a66);opacity:0;transition:opacity .6s .3s}
.hwm.r2 .orb{opacity:1}
.hwm.c5 .b{opacity:.2}

/* 0 discover: sticky notes */
.hwm .l-notes{position:absolute;inset:0;opacity:0;transition:opacity .4s;pointer-events:none}
.hwm.c0 .l-notes{opacity:1}
.hwm .note{position:absolute;display:grid;place-items:center;width:20%;aspect-ratio:1;padding:2%;text-align:center;font-size:clamp(9px,2.6cqw,15px);font-weight:600;color:#14213d;background:#ffd86b;border-radius:3px;box-shadow:0 8px 16px rgba(0,0,0,.35);transform:rotate(var(--rot,0deg))}
.hwm .n0{left:8%;top:14%;--rot:-5deg}
.hwm .n1{left:30%;top:38%;background:#9fe3ff;--rot:4deg}
.hwm .n2{left:56%;top:12%;background:#ffb7c5;--rot:-3deg}
.hwm .n3{left:72%;top:48%;background:#b9f2b0;--rot:6deg}
.hwm.c0 .note{animation:hw-pop .5s cubic-bezier(.3,1.5,.5,1) backwards}
.hwm.c0 .n1{animation-delay:.15s}
.hwm.c0 .n2{animation-delay:.3s}
.hwm.c0 .n3{animation-delay:.45s}
.hwm .qm{position:absolute;left:46%;top:62%;font-size:clamp(28px,12cqw,80px);font-weight:700;color:#7fd6ff;line-height:1;animation:hw-bob 2.4s ease-in-out infinite}

/* 1 strategy: route map */
.hwm .l-map{position:absolute;left:4%;top:6%;width:92%;height:88%;opacity:0;transition:opacity .4s;overflow:visible}
.hwm.c1 .l-map{opacity:1}
.hwm .mp{fill:none;stroke:#7fd6ff;stroke-width:1.2;stroke-linecap:round;stroke-dasharray:1;stroke-dashoffset:0}
.hwm.c1 .mp{animation:hw-draw 1.4s ease-out backwards}
.hwm .mn{fill:#07132c;stroke:#7fd6ff;stroke-width:1.2;transform-box:fill-box;transform-origin:center}
.hwm.c1 .mn{animation:hw-dot .4s calc(.2s + var(--i)*.25s) backwards}

/* 2 design: cursor */
.hwm .l-cursor{position:absolute;left:0;top:0;width:6%;opacity:0;z-index:4;transform:translate(400%,312%)}
.hwm .l-cursor svg{display:block;width:100%}
.hwm .click{position:absolute;left:10%;top:10%;width:100%;aspect-ratio:1;border-radius:50%;border:2px solid #7fd6ff;opacity:0}
.hwm.c2 .l-cursor{opacity:1;animation:hw-cur 4.2s ease-in-out infinite}
.hwm.c2 .click{animation:hw-click 4.2s infinite}

/* 3 build: code */
.hwm .l-code{position:absolute;inset:0;z-index:3;display:grid;grid-template-columns:1.25fr 1fr;grid-template-rows:1fr auto;gap:4%;padding:5%;background:rgba(5,12,28,.95);opacity:0;visibility:hidden;transition:opacity .4s,visibility 0s .4s}
.hwm.c3 .l-code{opacity:1;visibility:visible;transition:opacity .4s,visibility 0s}
.hwm .l-code__lines{grid-column:1;grid-row:1;display:flex;flex-direction:column;justify-content:space-around}
.hwm .cl{display:block;height:6%;min-height:4px;width:var(--w);border-radius:99px;background:var(--c);opacity:.9;transform-origin:left center}
.hwm.c3 .cl{animation:hw-type .7s calc(.15s + var(--i)*.22s) ease-out backwards}
.hwm .l-build{grid-column:1/-1;grid-row:2;height:8px;border-radius:99px;background:rgba(127,190,255,.15);overflow:hidden}
.hwm .l-build b{display:block;height:100%;background:linear-gradient(90deg,#2b8cff,#7fd6ff);transform-origin:left}
.hwm.c3 .l-build b{animation:hw-fill 2.4s .3s ease-in-out backwards}
.hwm .l-checks{grid-column:2;grid-row:1;display:flex;flex-direction:column;justify-content:center;gap:10%}
.hwm .chk{font-size:clamp(9px,2.6cqw,14px);color:#bfe0ff}
.hwm.c3 .chk{animation:hw-chk .4s calc(1s + var(--i)*.5s) backwards}

/* 4 launch */
.hwm .l-live{position:absolute;left:6%;top:14%;z-index:2;display:flex;align-items:center;gap:.5em;font-size:clamp(8px,2.4cqw,12px);font-weight:700;letter-spacing:.04em;color:#9bffc4;opacity:0;transition:opacity .4s}
.hwm.r4 .l-live{opacity:1}
.hwm .l-live i{position:relative;width:.7em;height:.7em;border-radius:50%;background:#4cd38a}
.hwm .l-live i::after{content:"";position:absolute;inset:0;border-radius:50%;border:2px solid #4cd38a;animation:hw-ring 1.6s infinite}
.hwm .l-rocket{position:absolute;left:46%;bottom:-24%;width:8%;opacity:0;z-index:5}
.hwm .l-rocket svg{display:block;width:100%}
.hwm .fl{transform-box:fill-box;transform-origin:50% 0}
.hwm.c4 .l-rocket{animation:hw-fly 1.9s .15s cubic-bezier(.5,0,.8,.4) both}
.hwm.c4 .fl{animation:hw-flame .12s infinite alternate}
.hwm .cf{position:absolute;left:50%;top:50%;width:0;height:0;z-index:5;pointer-events:none}
.hwm .cf i{position:absolute;width:1.4cqw;height:2.4cqw;border-radius:1px;opacity:0;background:#7fd6ff}
.hwm .cf i:nth-child(3n+1){background:#ffb454}
.hwm .cf i:nth-child(3n+2){background:#2b8cff}
.hwm.c4 .cf i{animation:hw-conf 1.3s calc(.55s + var(--i)*.015s) ease-out both}

/* 5 grow */
.hwm .l-growth{position:absolute;left:6%;right:6%;top:8%;bottom:10%;z-index:3;display:flex;flex-direction:column;padding:3% 4%;border-radius:10px;background:rgba(6,16,36,.95);border:1px solid rgba(127,190,255,.25);opacity:0;visibility:hidden;transition:opacity .4s,visibility 0s .4s}
.hwm.c5 .l-growth{opacity:1;visibility:visible;transition:opacity .4s,visibility 0s}
.hwm .l-growth__top{display:flex;justify-content:space-between;align-items:baseline;font-size:clamp(9px,2.8cqw,15px);font-weight:600}
.hwm .l-growth__top em{font-style:normal;font-weight:400;color:#8fa8c9;font-size:.8em}
.hwm .l-growth__chart{position:relative;flex:1;display:flex;align-items:flex-end;gap:3%;margin-top:3%}
.hwm .gb{flex:1;height:var(--h);border-radius:3px 3px 0 0;background:linear-gradient(#2b8cff,#12408f);transform-origin:bottom}
.hwm.c5 .gb{animation:hw-rise .7s calc(.2s + var(--i)*.12s) cubic-bezier(.2,.9,.3,1) backwards}
.hwm .l-growth__chart svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.hwm .gl{stroke:#ffb454;stroke-width:1.4;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:1;stroke-dashoffset:0}
.hwm.c5 .gl{animation:hw-draw 1.4s .9s ease-out backwards}
.hwm .pin{position:absolute;right:calc(2% - 1.2cqw);top:calc(6.7% - 1.2cqw);width:2.4cqw;aspect-ratio:1;border-radius:50%;background:#ffb454}
.hwm .pin::after{content:"";position:absolute;inset:0;border-radius:50%;border:2px solid #ffb454;opacity:0}
.hwm.c5 .pin::after{animation:hw-ring 1.6s 2s infinite}
.hwm .l-toasts{position:absolute;left:9%;top:24%;z-index:4;display:flex;flex-direction:column;gap:6px;align-items:flex-start}
.hwm .toast{display:flex;align-items:center;gap:6px;padding:.45em .9em;border-radius:99px;background:#0e2a5c;border:1px solid rgba(127,190,255,.3);font-size:clamp(8px,2.4cqw,13px);opacity:0}
.hwm .toast i{width:6px;height:6px;border-radius:50%;background:#4cd38a}
.hwm.c5 .toast{opacity:1;animation:hw-toast .5s calc(1.2s + var(--i)*.7s) backwards}

/* keyframes: "from" frames only, so with animations off every scene shows its finished state */
@keyframes hw-in{from{opacity:0;transform:translateY(6px)}}
@keyframes hw-blink{50%{opacity:0}}
@keyframes hw-pop{from{opacity:0;transform:rotate(var(--rot)) scale(.4) translateY(20%)}}
@keyframes hw-bob{50%{transform:translateY(-8%)}}
@keyframes hw-draw{from{stroke-dashoffset:1}}
@keyframes hw-dot{from{opacity:0;transform:scale(0)}}
@keyframes hw-type{from{transform:scaleX(0)}}
@keyframes hw-fill{from{transform:scaleX(0)}}
@keyframes hw-chk{from{opacity:0;transform:translateX(-12px)}}
@keyframes hw-rise{from{transform:scaleY(0)}}
@keyframes hw-toast{from{opacity:0;transform:translateX(-30%)}}
@keyframes hw-shock{from{opacity:.8;transform:translate(-50%,-50%) scale(.2)}to{opacity:0;transform:translate(-50%,-50%) scale(4.5)}}
@keyframes hw-ring{from{opacity:.9;transform:scale(1)}to{opacity:0;transform:scale(3)}}
@keyframes hw-flame{from{transform:scaleY(.7)}to{transform:scaleY(1.25)}}
@keyframes hw-fly{0%{opacity:1;transform:translateY(0)}85%{opacity:1}100%{opacity:0;transform:translateY(-420%)}}
@keyframes hw-conf{0%{opacity:1;transform:translate(0,0) rotate(0)}100%{opacity:0;transform:translate(var(--x),var(--y)) rotate(var(--r))}}
@keyframes hw-cur{0%,100%{transform:translate(133%,229%)}25%{transform:translate(400%,312%)}50%{transform:translate(233%,542%)}80%{transform:translate(1100%,417%)}}
@keyframes hw-click{0%,48%{opacity:0;transform:scale(.3)}50%{opacity:1;transform:scale(.3)}60%{opacity:0;transform:scale(1.8)}100%{opacity:0}}

@media (prefers-reduced-motion:reduce){
 .hw *,.hw *::before,.hw *::after{animation:none!important;transition-duration:.01ms!important;transition-delay:0s!important}
}
`;

/* human-touch additions: handwritten note and comparison table */
const CSS2 = `
.hw-hand{font-family:"Caveat","Segoe Script","Bradley Hand",cursive;font-size:1.5rem;line-height:1.2;color:var(--amber)!important;margin:0}
.hw-two{display:grid;gap:22px;align-items:start}
@media (min-width:900px){.hw-two{grid-template-columns:1.2fr 1fr}}
.hw-note{position:relative;display:grid;gap:12px;padding:26px 24px;border-radius:6px;background:#fff6dc;color:#2a2110;transform:rotate(-1.6deg);box-shadow:0 16px 30px -12px rgba(0,0,0,.55)}
.hw-note p{margin:0;color:#4a3b1c;font-size:.98rem}
.hw-note .hw-hand{color:#a2580a!important}
.hw-sign{text-align:right;font-size:1.7rem}
.hw-note__tape{position:absolute;left:50%;top:-12px;width:90px;height:24px;margin-left:-45px;background:rgba(127,214,255,.55);transform:rotate(3deg)}
.hw.is-js .hw-note.hw-rv:not(.is-in){transform:rotate(-1.6deg) translateY(14px)}
.hw-vs{display:grid;border:1px solid var(--line);border-radius:16px;background:var(--card);overflow:hidden}
.hw-vs__r{display:grid;grid-template-columns:1.2fr 1fr;gap:14px;padding:14px 18px;border-top:1px solid var(--line);font-size:.93rem}
.hw-vs__r span:first-child{display:flex;gap:8px;align-items:flex-start}
.hw-vs__r span:last-child{color:var(--mute)}
.hw-vs__r svg{flex:none;width:16px;height:16px;margin-top:4px;color:var(--sky)}
.hw-vs__h{border-top:0;font-weight:700;background:rgba(43,140,255,.14)}
@media (max-width:560px){.hw-vs__r{grid-template-columns:1fr}}
`;

/* black theme + FAQ layout */
const CSS3 = `
.hw{--ink:#f4f4f5;--mute:#a1a1aa;--line:rgba(255,255,255,.14);--card:rgba(14,14,16,.88);background:linear-gradient(180deg,#000,#050506 55%,#000)}
.hw-glow{background:radial-gradient(60% 40% at 15% 8%,rgba(43,140,255,.09),transparent 70%),radial-gradient(50% 35% at 90% 38%,rgba(90,80,255,.06),transparent 70%),radial-gradient(60% 40% at 30% 92%,rgba(43,140,255,.07),transparent 70%)}
.hw-node__dot{background:#111113}
.hw-chip,.hw-ib{background:rgba(18,18,20,.85)}
.hw-mode{background:rgba(12,12,14,.95)}
.hw-tip{background:#18181b;border-color:rgba(255,255,255,.2)}
.hw-log{background:rgba(0,0,0,.75)}
.hw-search input{background:rgba(12,12,14,.9)}
.hw-search input::placeholder{color:#71717a}
.hw-prom__back{background:linear-gradient(160deg,#1c1c20,#0d0d0f)}
.hw-dial circle{fill:#2a2a30}
.hw-meter,.hw-seg{background:rgba(255,255,255,.1)}
.hw-jr__b{background:rgba(255,255,255,.14)}
.hw-vs__h{background:rgba(255,255,255,.06)}
.hwm__win{background:#09090b;border-color:rgba(255,255,255,.18);box-shadow:0 30px 70px -20px rgba(0,0,0,.9),0 0 50px -15px rgba(43,140,255,.25)}
.hwm__bar{background:#131316;border-bottom-color:rgba(255,255,255,.1)}
.hwm__url{background:#09090b}
.hwm__body{background:radial-gradient(80% 90% at 70% 10%,#15151a,#09090b)}
.hwm .mn{fill:#09090b}
.hwm .l-code{background:rgba(6,6,8,.96)}
.hwm .l-growth{background:rgba(8,8,10,.96);border-color:rgba(255,255,255,.14)}
.hwm .toast{background:#17171a;border-color:rgba(255,255,255,.18)}
.hwm .l-build{background:rgba(255,255,255,.1)}
.hwm.r2 .img{background:linear-gradient(145deg,#12408f,#0a0a14)}
.hwm.r2 .cd{background:rgba(255,255,255,.05)}

/* FAQ */
.hw-fq{display:grid;gap:22px;align-items:start}
@media (min-width:900px){.hw-fq{grid-template-columns:250px minmax(0,1fr)}.hw-fq__side{position:sticky;top:24px}}
.hw-fq__side{display:grid;gap:16px;min-width:0}
.hw-fq__tags{display:flex;gap:8px;overflow-x:auto;padding-bottom:4px;scrollbar-width:none}
.hw-fq__tags::-webkit-scrollbar{display:none}
@media (min-width:900px){.hw-fq__tags{flex-direction:column;overflow:visible;gap:4px;padding:0}}
.hw-fq__tag{flex:none;display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 14px;border-radius:12px;border:1px solid transparent;color:var(--mute);font-size:.92rem;font-weight:600;white-space:nowrap;transition:background-color .2s,color .2s,border-color .2s}
.hw-fq__tag:hover{color:var(--ink);background:rgba(255,255,255,.05)}
.hw-fq__tag[aria-pressed=true]{color:#fff;background:rgba(43,140,255,.18);border-color:rgba(127,214,255,.45)}
.hw-fq__tag em{font-style:normal;font-size:.78rem;min-width:22px;text-align:center;padding:1px 7px;border-radius:99px;background:rgba(255,255,255,.1)}
.hw-fq__ask h4{margin:0 0 6px;font-size:1.05rem}
.hw-fq__ask p{margin:0 0 14px;color:var(--mute);font-size:.92rem}
.hw-fq__main{min-width:0}
.hw-fq__list{display:grid;gap:10px}
.hw-fq__it h4{margin:0;font-size:1rem}
.hw-fq__q{display:flex;width:100%;align-items:center;gap:14px;padding:16px 18px;text-align:left;font-weight:600}
.hw-fq__n{flex:none;font-size:.8rem;color:var(--sky);font-variant-numeric:tabular-nums;opacity:.8}
.hw-fq__t{flex:1;display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px}
.hw-fq__hot{font-style:normal;font-size:.7rem;font-weight:700;color:#1b1200;background:var(--amber);border-radius:99px;padding:2px 9px}
.hw-fq__q i{position:relative;flex:none;width:14px;height:14px}
.hw-fq__q i::before,.hw-fq__q i::after{content:"";position:absolute;left:0;top:6px;width:14px;height:2px;border-radius:2px;background:var(--sky);transition:transform .25s}
.hw-fq__q i::after{transform:rotate(90deg)}
.hw-fq__it.is-open .hw-fq__q i::after{transform:rotate(0)}
.hw-fq__pan{display:grid;grid-template-rows:0fr;visibility:hidden;transition:grid-template-rows .3s ease,visibility 0s .3s}
.hw-fq__it.is-open .hw-fq__pan{grid-template-rows:1fr;visibility:visible;transition:grid-template-rows .3s ease,visibility 0s}
.hw-fq__pan>div{overflow:hidden}
.hw-fq__acts{display:flex;flex-wrap:wrap;align-items:center;gap:8px 18px}
.hw-fq__chip{font-size:.74rem;color:var(--mute);border:1px solid var(--line);border-radius:99px;padding:2px 10px}
.hw-fq mark{background:rgba(255,180,84,.35);color:inherit;border-radius:3px;padding:0 2px}
`;

/* FAQ: transmission log look */
const CSS4 = `
.hw-fq__list{gap:12px}
.hw-fq__it{position:relative;overflow:hidden;isolation:isolate;border-radius:18px;border:1px solid var(--line);background:linear-gradient(180deg,rgba(22,22,27,.92),rgba(9,9,11,.92));transition:border-color .3s,transform .3s,box-shadow .3s}
.hw-fq__it::before{content:"";position:absolute;inset:0;z-index:-1;background:radial-gradient(340px circle at var(--mx,50%) var(--my,0%),rgba(79,160,255,.17),transparent 62%);opacity:0;transition:opacity .3s}
.hw-fq__it:hover::before,.hw-fq__it.is-open::before{opacity:1}
.hw-fq__it:hover{transform:translateY(-2px);border-color:rgba(127,214,255,.4)}
.hw-fq__it.is-open{transform:none;border-color:rgba(127,214,255,.55);background:linear-gradient(180deg,rgba(24,28,38,.95),rgba(9,10,14,.95));box-shadow:0 24px 60px -28px rgba(43,140,255,.6)}
.hw-fq__rail{position:absolute;left:0;top:0;bottom:0;width:3px;background:linear-gradient(var(--sky),var(--blue) 60%,transparent);transform:scaleY(0);transform-origin:top;transition:transform .5s cubic-bezier(.5,0,.2,1)}
.hw-fq__it.is-open .hw-fq__rail{transform:scaleY(1)}

.hw-fq__q{gap:16px;padding:18px 20px}
.hw-fq__n{width:2ch;font-size:1.7rem;font-weight:800;line-height:1;letter-spacing:-.03em;opacity:1;color:transparent;-webkit-text-stroke:1px rgba(127,214,255,.55);transition:color .3s,-webkit-text-stroke-color .3s}
.hw-fq__it:hover .hw-fq__n{-webkit-text-stroke-color:var(--sky)}
.hw-fq__it.is-open .hw-fq__n{color:var(--sky);-webkit-text-stroke-color:var(--sky);text-shadow:0 0 18px rgba(127,214,255,.55)}
.hw-fq__t{font-size:1.02rem;line-height:1.35}

.hw-fq__hot{display:inline-flex;align-items:center;gap:6px;font-size:.68rem;letter-spacing:.04em;text-transform:uppercase;padding:3px 10px 3px 8px}
.hw-fq__hot::before{content:"";width:6px;height:6px;border-radius:50%;background:#1b1200;animation:hw-blink 1.6s steps(2) infinite}

.hw-fq__q i{width:34px;height:34px;border-radius:50%;border:1px solid var(--line);background:rgba(255,255,255,.04);transition:background-color .3s,border-color .3s,transform .4s cubic-bezier(.3,1.4,.5,1)}
.hw-fq__q i::before,.hw-fq__q i::after{left:10px;top:16px;width:14px;background:var(--sky);transition:transform .3s,background-color .3s}
.hw-fq__it:hover .hw-fq__q i{border-color:rgba(127,214,255,.6)}
.hw-fq__it.is-open .hw-fq__q i{background:var(--blue);border-color:var(--sky);transform:rotate(180deg)}
.hw-fq__it.is-open .hw-fq__q i::before,.hw-fq__it.is-open .hw-fq__q i::after{background:#fff}

.hw-fq__pan>div{padding:0 22px 0 76px}
.hw-fq__it.is-open .hw-fq__pan>div{padding-bottom:20px}
@media (max-width:560px){.hw-fq__pan>div{padding-left:20px}.hw-fq__n{font-size:1.3rem}}
.hw-fq__pan p{margin:0 0 14px;padding-top:2px;color:#c3c3cc;font-size:.97rem;line-height:1.7}
.hw-fq__acts{gap:8px}
.hw-fq__chip{display:inline-flex;align-items:center;gap:6px;color:var(--sky);border-color:rgba(127,214,255,.35);background:rgba(43,140,255,.1);padding:4px 12px}
.hw-fq__chip::before{content:"";width:5px;height:5px;border-radius:50%;background:var(--sky)}
.hw-fq__acts .hw-link{padding:4px 12px;border:1px solid var(--line);border-radius:99px;transition:border-color .2s,background-color .2s}
.hw-fq__acts .hw-link:hover{border-color:var(--sky);background:rgba(43,140,255,.14)}

/* sidebar */
.hw-fq__tag{position:relative;overflow:hidden}
.hw-fq__tag::before{content:"";position:absolute;left:0;top:20%;bottom:20%;width:3px;border-radius:3px;background:var(--sky);box-shadow:0 0 12px var(--sky);transform:scaleY(0);transition:transform .3s}
.hw-fq__tag[aria-pressed=true]::before{transform:scaleY(1)}
@media (max-width:899.98px){.hw-fq__tag::before{display:none}}

/* "still wondering" card with a slowly turning border */
@property --hwa{syntax:"<angle>";initial-value:0deg;inherits:false}
.hw-fq__ask{position:relative;border:1px solid transparent;background:linear-gradient(var(--card),var(--card)) padding-box,conic-gradient(from var(--hwa),rgba(255,255,255,.08),var(--sky),var(--blue),rgba(255,255,255,.08) 60%) border-box;animation:hw-spin 6s linear infinite}
@keyframes hw-spin{to{--hwa:360deg}}
`;

/* ending transition: call-to-action outro */
const CSS5 = `
.hw-outro{position:relative;z-index:1;min-height:100vh;margin-top:clamp(48px,8vw,96px);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:60px 16px;background:radial-gradient(520px 280px at 50% 46%,rgba(43,140,255,.16),transparent 70%)}
.hw-outro__star{width:64px;height:64px;margin-bottom:clamp(24px,5vh,48px);filter:drop-shadow(0 0 16px rgba(80,160,255,.9));animation:hw-outro-bob 3.2s ease-in-out infinite}
.hw-outro__title{margin:0 0 26px;max-width:900px;font-size:clamp(2.6rem,7vw,5.5rem);line-height:1.06;font-weight:700;letter-spacing:-.02em;text-wrap:balance;background:linear-gradient(180deg,#ffffff 20%,#8196b6 100%);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 0 28px rgba(43,140,255,.25))}
.hw-outro__text{margin:0 0 clamp(28px,6vh,48px);max-width:34em;font-size:clamp(1rem,1.7vw,1.3rem);line-height:1.7;color:#8fa6c8}
.hw-outro__actions{justify-content:center}
@keyframes hw-outro-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(8px)}}
`;

const CSS6 = `
/* FAQ spacing (stronger selectors beat the .hw button reset) */
.hw .hw-fq__q{gap:14px;padding:18px 22px}
.hw .hw-fq__n{width:44px;font-size:1.6rem}
.hw .hw-fq__t{font-size:1.02rem}
.hw .hw-fq__q i{width:26px;height:26px}
.hw .hw-fq__q i::before,.hw .hw-fq__q i::after{left:6px;top:12px;width:12px}
.hw .hw-fq__pan>div{padding:0 22px 0 80px}
.hw .hw-fq__it.is-open .hw-fq__pan>div{padding-bottom:20px}
.hw .hw-fq__tag{padding:10px 14px}
.hw .hw-fq__acts .hw-link{padding:4px 12px}
@media (max-width:560px){
 .hw .hw-fq__q{gap:12px;padding:16px 18px}
 .hw .hw-fq__pan>div{padding:0 18px}
 .hw .hw-fq__it.is-open .hw-fq__pan>div{padding-bottom:18px}
 .hw .hw-fq__n{width:30px;font-size:1.2rem}
}

/* "See all" */
.hw-new{animation:hw-fq-in .55s cubic-bezier(.2,.7,.2,1) backwards;animation-delay:var(--k,0s)}
@keyframes hw-fq-in{from{opacity:0;transform:translateY(18px)}}
.hw-more{display:flex;flex-direction:column;align-items:center;gap:10px;margin-top:20px}
.hw-more small{font-size:.8rem;color:var(--mute);font-weight:600}
.hw .hw-seeall{display:inline-flex;align-items:center;gap:10px;min-height:48px;padding:0 26px;border-radius:999px;border:1px solid rgba(127,214,255,.45);background:rgba(43,140,255,.14);color:#fff;font-size:.95rem;font-weight:700;transition:background-color .25s,border-color .25s,box-shadow .25s,transform .2s}
.hw .hw-seeall:hover{background:rgba(43,140,255,.28);border-color:var(--sky);box-shadow:0 0 32px rgba(43,140,255,.4);transform:translateY(-2px)}
.hw-seeall svg{width:16px;height:16px;transition:transform .4s cubic-bezier(.2,.9,.3,1.4)}
.hw-seeall[aria-expanded=true] svg{transform:rotate(180deg)}
`;

/* ====================================================================
   MOBILE: responsive layout, touch scrolling and performance.
   Everything is inside media queries, so the desktop view is untouched.
   ==================================================================== */
const CSS7 = `
/* ---------- tablets and phones ---------- */
@media (max-width:1023.98px){
 .hw{-webkit-tap-highlight-color:transparent;-webkit-text-size-adjust:100%;text-size-adjust:100%}
 .hw button,.hw a,.hw label,.hw summary{touch-action:manipulation}

 /* the star canvas follows the small viewport so browser bars never resize it */
 @supports (height:100svh){.hw-sky canvas{height:100svh}}

 /* nothing to tilt with a finger: drop the 3D transform layer */
 .hw-tilt{transform:none;transition:none;will-change:auto}
 .hw-stage{touch-action:pan-y}

 /* bigger touch targets */
 .hw-chip{min-height:44px;padding:0 16px}
 .hw-ib{width:46px;height:46px}
 .hw-node{min-height:56px}
 .hw-need{padding:9px 0}
 .hw-need input{width:22px;height:22px}
 .hw-need input::after{width:11px;height:6px}
 .hw-search input{font-size:16px}
 .hw-range{height:32px}
 .hw-fq__tag{min-height:44px}
 .hw-fq__acts .hw-link{min-height:36px}

 /* render below-the-fold blocks only when they get close to the screen */
 .hw-sec{content-visibility:auto;contain-intrinsic-size:auto 760px}

 /* cheaper paint: no filters, glows or endless gradients */
 .hw-outro__title{filter:none}
 .hw-outro__star{filter:none;animation:none}
 .hw-fq__ask{animation:none;background:linear-gradient(var(--card),var(--card)) padding-box,linear-gradient(135deg,rgba(255,255,255,.1),var(--sky),var(--blue)) border-box}
 .hw-fq__it::before{display:none}
 .hw-fq__it.is-open{box-shadow:0 14px 34px -22px rgba(43,140,255,.6)}
 .hw-fq__hot::before{animation:none}
 .hwm__win{box-shadow:0 16px 36px -18px rgba(0,0,0,.8)}
 .hw-glow{background:radial-gradient(70% 36% at 15% 6%,rgba(43,140,255,.09),transparent 70%),radial-gradient(70% 30% at 85% 70%,rgba(43,140,255,.06),transparent 70%)}
 .hw-note{box-shadow:0 10px 20px -12px rgba(0,0,0,.55)}

 /* faster, lighter reveal */
 .hw-rv{transition-duration:.45s}
 .hw.is-js .hw-rv:not(.is-in){transform:translateY(10px)}
 .hw.is-js .hw-note.hw-rv:not(.is-in){transform:rotate(-1.6deg) translateY(10px)}

 /* touch scroll for the topic strip */
 .hw-fq__tags{overflow-x:auto;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch;scroll-snap-type:x proximity;margin-inline:-16px;padding-inline:16px;scroll-padding-inline:16px}
 .hw-fq__tag{scroll-snap-align:start}

 .hw-outro{min-height:min(100svh,640px);padding:72px 16px calc(88px + env(safe-area-inset-bottom,0px))}
 .hw-toast{bottom:calc(18px + env(safe-area-inset-bottom,0px));max-width:calc(100% - 32px);text-align:center}
}

/* ---------- touch screens: no sticky hover effects ---------- */
@media (hover:none){
 .hw-btn:hover{background:var(--blue)}
 .hw-btn--ghost:hover{background:transparent;border-color:var(--line)}
 .hw-chip:hover:not(:disabled){border-color:var(--line)}
 .hw-chip[aria-pressed=true]:hover{border-color:var(--sky)}
 .hw-ib:hover:not(:disabled){border-color:var(--line)}
 .hw-fq__it:hover{transform:none;border-color:var(--line)}
 .hw-fq__it.is-open:hover{border-color:rgba(127,214,255,.55)}
 .hw-fq__it:hover .hw-fq__n{-webkit-text-stroke-color:rgba(127,214,255,.55)}
 .hw-fq__it:hover .hw-fq__q i{border-color:var(--line)}
 .hw-fq__acts .hw-link:hover{border-color:var(--line);background:transparent}
 .hw-fq__tag:hover{color:var(--mute);background:transparent}
 .hw-fq__tag[aria-pressed=true]:hover{color:#fff;background:rgba(43,140,255,.18)}
 .hw .hw-seeall:hover{transform:none;box-shadow:none;background:rgba(43,140,255,.14);border-color:rgba(127,214,255,.45)}
 .hw-prom:hover .hw-prom__face{border-color:var(--line)}
 .hw-prom:hover .hw-prom__glare{opacity:0}
 .hw-btn:active,.hw-chip:active,.hw-ib:active:not(:disabled){opacity:.82}
}

/* ---------- large phones ---------- */
@media (max-width:640px){
 .hw{padding-top:48px;padding-bottom:40px}
 .hw-wrap{width:min(1240px,100% - 28px)}
 .hw-head{padding-bottom:16px}
 .hw-sec{padding-top:48px}

 /* toolbar: switch full width, hint line, then chips */
 .hw-bar{gap:8px}
 .hw-bar>.hw-mode{width:100%}
 .hw-bar>.hw-mode button{padding:11px 8px;text-align:center;font-size:.9rem}
 .hw-bar__sp{display:none}
 .hw-time{order:2;width:100%}
 .hw-bar>.hw-chip{order:3;flex:1 1 auto;justify-content:center;padding:0 12px}

 /* stage window */
 .hwm__bar{padding:0 8px;gap:4px}
 .hwm__url{margin-left:6px;max-width:none}
 .hw-nav{gap:20px;margin-top:12px}
 .hw-jr{margin-top:10px}

 /* cards and planner */
 .hw-card{padding:16px;border-radius:14px}
 .hw-det h3{font-size:1.2rem}
 .hw-dial{width:72px;height:72px}
 .hw-ctl{gap:18px}
 .hw-mode{display:grid;width:100%}
 .hw-mode button{padding:11px 8px;text-align:center;font-size:.9rem}
 .hw-chips{gap:8px}
 .hw-actions>.hw-btn{flex:1 1 140px}
 .hw-total{font-size:2.5rem}
 .hw-legend{font-size:.84rem}

 /* promises */
 .hw-proms{grid-template-columns:1fr;gap:14px}
 .hw-prom{min-height:210px}
 .hw-prom__face{padding:20px}

 /* note and table */
 .hw-note{padding:22px 18px;transform:rotate(-.8deg)}
 .hw.is-js .hw-note.hw-rv:not(.is-in){transform:rotate(-.8deg) translateY(10px)}
 .hw-hand{font-size:1.35rem}
 .hw-sign{font-size:1.5rem}
 .hw-vs__r{padding:12px 14px;gap:6px}
 .hw-vs__h{display:none}
 .hw-vs__r span:last-child::before{content:"Usual way: ";color:var(--amber);font-weight:600}

 /* FAQ */
 .hw-faqbar>.hw-chip{flex:1 1 100%;justify-content:center}
 .hw-fq__it{border-radius:16px}
 .hw .hw-seeall{width:100%;justify-content:center}
 .hw-more{align-self:stretch}

 .hw-outro__actions{width:100%}
 .hw-outro__actions>.hw-btn{flex:1 1 100%}
}

/* ---------- small phones ---------- */
@media (max-width:400px){
 .hw-route::before,.hw-route::after{top:18px}
 .hw-node__dot{width:36px;height:36px}
 .hw-node__dot svg{width:17px;height:17px}
 .hw-node b{font-size:.66rem}
 .hw-ship svg{top:4px}
 .hw-h{font-size:1.85rem}
 .hw-h--s{font-size:1.4rem}
 .hw-fq__t{font-size:.97rem}
}

/* ---------- short landscape phones ---------- */
@media (max-width:1023.98px) and (orientation:landscape) and (max-height:520px){
 .hw-outro{min-height:auto;padding-top:56px;padding-bottom:56px}
}
`;