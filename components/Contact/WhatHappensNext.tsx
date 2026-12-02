// components/Contact/WhatHappensNext.tsx
"use client";

import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { SpaceBackdrop } from "@/components/sections/space-backdrop";

/* ================================================================== */
/*  EDIT THESE (placeholders: change to your real process + numbers)   */
/* ================================================================== */

const CONTACT = {
  whatsapp: "910000000000", // <- country code + number, no "+" or spaces
};

type Step = {
  n: string;
  e: string;
  t: string;
  time: string;
  d: string;
  you: string[];
  we: string[];
};

const STEPS: Step[] = [
  {
    n: "01",
    e: "📝",
    t: "You send the brief",
    time: "Today · 1 minute",
    d: "Fill in the form above with your idea. Rough thoughts, a few links, even a single sentence is enough to begin.",
    you: ["Share your idea and goals", "Add your website or Instagram if you have one"],
    we: ["Receive your brief instantly", "Alert the whole team right away"],
  },
  {
    n: "02",
    e: "💬",
    t: "We reply personally",
    time: "Within 24 hours",
    d: "A real person reads your brief and gets back to you on WhatsApp or email. No bots, no auto-replies.",
    you: ["Keep an eye on WhatsApp or email", "Answer a couple of quick questions"],
    we: ["Study your idea in detail", "Suggest the smartest way forward"],
  },
  {
    n: "03",
    e: "📞",
    t: "Free discovery call",
    time: "15 to 30 minutes",
    d: "A relaxed call to understand your vision, your audience and your budget. No pressure, no jargon.",
    you: ["Tell us your vision and budget range", "Share anything you love (or hate)"],
    we: ["Ask the right questions", "Outline pages, features and timeline"],
  },
  {
    n: "04",
    e: "📄",
    t: "Proposal and fixed quote",
    time: "1 to 2 days",
    d: "You get a clear written plan with a fixed price. What you read is what you pay, with no surprises.",
    you: ["Review the plan and pricing", "Ask for any changes you want"],
    we: ["Send a clear written proposal", "Lock in a fixed price and timeline"],
  },
  {
    n: "05",
    e: "🛠️",
    t: "Design and build",
    time: "1 to 4 weeks",
    d: "We design, build and test everything, sharing live previews along the way so you always see progress.",
    you: ["Give feedback on each preview", "Approve the final design"],
    we: ["Design, code and test every page", "Optimise for speed and search"],
  },
  {
    n: "06",
    e: "🚀",
    t: "Launch and grow",
    time: "Day one and beyond",
    d: "We go live together, then stay by your side with support and ideas to help your business keep growing.",
    you: ["Go live and show the world", "Tell us what to improve next"],
    we: ["Launch and double-check everything", "Stay on call for support and growth"],
  },
];

// every step gets its own accent colour (card, node and scene panel)
const ACCENT = [
  { a: "#3b82f6", b: "#60a5fa", rgb: "59,130,246" }, // blue
  { a: "#8b5cf6", b: "#a78bfa", rgb: "139,92,246" }, // violet
  { a: "#06b6d4", b: "#22d3ee", rgb: "6,182,212" }, // cyan
  { a: "#10b981", b: "#34d399", rgb: "16,185,129" }, // emerald
  { a: "#f59e0b", b: "#fbbf24", rgb: "245,158,11" }, // amber
  { a: "#ec4899", b: "#f472b6", rgb: "236,72,153" }, // pink
];

// how the journey splits up (the widths are relative)
const PHASES = [
  { l: "Reply", t: "24h", w: 1.2 },
  { l: "Call", t: "30 min", w: 1.2 },
  { l: "Proposal", t: "1–2 days", w: 2 },
  { l: "Build", t: "1–4 weeks", w: 7 },
  { l: "Launch", t: "Day 1", w: 1.4 },
];

const STATS = [
  { to: 24, suffix: "h", label: "First reply" },
  { to: 30, suffix: " min", label: "Free call" },
  { to: 100, suffix: "%", label: "Fixed pricing" },
  { to: 0, suffix: "", label: "Hidden fees" },
];

const FAQ = [
  {
    q: "Do I have to pay for the first call?",
    a: "No. The discovery call is completely free and comes with no obligation. It's just a conversation to see if we're the right fit.",
  },
  {
    q: "How much will my project cost?",
    a: "It depends on what you need. After the call we send a written proposal with a fixed price, so you always know the full cost before we start.",
  },
  {
    q: "What if I only have a rough idea?",
    a: "That's perfectly fine, and very common. Helping you shape a rough idea into a clear plan is part of what we do.",
  },
  {
    q: "Can I ask for changes while you build?",
    a: "Yes. You see live previews along the way and can give feedback at every stage. Anything outside the agreed plan is quoted first, never added silently.",
  },
  {
    q: "Do you work with clients outside India?",
    a: "Yes. We work with clients everywhere and keep in touch through WhatsApp, email and video calls.",
  },
];

/* floating dust (deterministic so server and client match) */
const DUST = Array.from({ length: 18 }, (_, i) => ({
  l: (i * 53 + 7) % 100,
  s: 2 + (i % 3),
  d: 14 + (i % 5) * 4,
  dl: -(i * 1.9),
}));

/* ================================================================== */
/*  SMALL PIECES                                                       */
/* ================================================================== */

function Chars({ text, start = 0 }: { text: string; start?: number }) {
  let n = start;
  const words = text.split(" ");
  return (
    <>
      {words.map((w, wi) => (
        <React.Fragment key={wi}>
          <span className="wn-w">
            {w.split("").map((ch) => {
              const i = n++;
              return (
                <span key={i} className="wn-c" style={{ "--i": i } as CSSProperties}>
                  {ch}
                </span>
              );
            })}
          </span>
          {wi < words.length - 1 ? " " : null}
        </React.Fragment>
      ))}
    </>
  );
}

function Stat({ to, suffix, label }: { to: number; suffix: string; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const numRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    const num = numRef.current;
    if (!el || !num) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      num.textContent = String(to);
      return;
    }
    let raf = 0;
    let started = false;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || started) return;
        started = true;
        io.disconnect();
        const t0 = performance.now();
        // writes straight to the DOM: zero React re-renders during the count-up
        const step = (t: number) => {
          const p = Math.min(1, (t - t0) / 1600);
          num.textContent = String(Math.round(to * (1 - Math.pow(1 - p, 3))));
          if (p < 1) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      },
      { threshold: 0.5 }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [to]);
  return (
    <div className="wn-stat" ref={ref}>
      <b>
        <span ref={numRef}>0</span>
        {suffix}
      </b>
      <span>{label}</span>
    </div>
  );
}

const Chevron = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m6 9 6 6 6-6" />
  </svg>
);
const Tick = (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 6 9 17l-5-5" />
  </svg>
);
const PlaneIcon = (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M22 2 11 13" />
    <path d="M22 2l-7 20-4-9-9-4 20-7z" />
  </svg>
);

/* ================================================================== */
/*  MINI ANIMATED SCENES (one per step, pure CSS loops)                */
/* ================================================================== */

function SceneSend() {
  return (
    <div className="sc s1">
      <div className="s1-card">
        <i />
        <i />
        <i />
        <b />
      </div>
      <span className="s1-plane">{PlaneIcon}</span>
      <div className="s1-env">
        <svg viewBox="0 0 64 48" width="64" height="48" fill="none" aria-hidden="true">
          <rect x="2" y="4" width="60" height="40" rx="6" fill="#0f1b3d" stroke="#60a5fa" strokeWidth="2" />
          <path d="M4 8l28 20L60 8" stroke="#93c5fd" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="s1-ok">{Tick}</span>
      </div>
      <span className="s1-label">Brief sent ✓</span>
    </div>
  );
}

function SceneChat() {
  return (
    <div className="sc s2">
      <div className="s2-top">
        <span className="s2-av">ST</span>
        <div>
          <b>ShivayTech</b>
          <em>
            <i /> online
          </em>
        </div>
      </div>
      <div className="s2-msgs">
        <div className="s2-b s2-me">Hi! I need a website for my brand 👋</div>
        <div className="s2-slot">
          <span className="s2-typing">
            <i />
            <i />
            <i />
          </span>
          <div className="s2-b s2-them">Hey! Love the idea. Let's talk it through 🙌</div>
        </div>
      </div>
      <span className="s2-chip">⚡ Replied in 2h</span>
    </div>
  );
}

function SceneCall() {
  return (
    <div className="sc s3">
      <span className="s3-live">
        <i /> LIVE · discovery call
      </span>
      <div className="s3-row">
        <span className="s3-av">You</span>
        <div className="s3-wave" aria-hidden="true">
          {Array.from({ length: 15 }, (_, k) => (
            <i key={k} style={{ "--k": k } as CSSProperties} />
          ))}
        </div>
        <span className="s3-av s3-av2">ST</span>
      </div>
      <div className="s3-ctl" aria-hidden="true">
        <span>🎤</span>
        <span>📹</span>
        <span className="s3-end">✕</span>
      </div>
    </div>
  );
}

function SceneQuote() {
  return (
    <div className="sc s4">
      <div className="s4-doc">
        <h6>Proposal</h6>
        <i />
        <i />
        <i />
        <i />
        <u>
          <span />
        </u>
      </div>
      <span className="s4-price">Fixed price</span>
      <span className="s4-stamp">APPROVED</span>
    </div>
  );
}

function SceneBuild() {
  return (
    <div className="sc s5">
      <div className="s5-win">
        <div className="s5-bar">
          <i />
          <i />
          <i />
          <span>
            <b>yourbrand.com</b>
          </span>
        </div>
        <div className="s5-body">
          <div className="s5-hero" />
          <div className="s5-cards">
            {[0, 1, 2].map((k) => (
              <i key={k} style={{ "--k": k } as CSSProperties} />
            ))}
          </div>
          <div className="s5-line" />
        </div>
        <span className="s5-prog" />
      </div>
      <span className="s5-code s5-c1">{"</>"}</span>
      <span className="s5-code s5-c2">{"{ }"}</span>
    </div>
  );
}

function SceneLaunch() {
  return (
    <div className="sc s6">
      {[8, 22, 36, 62, 78, 90].map((l, k) => (
        <i key={k} className="s6-st" style={{ "--l": `${l}%`, "--d": `${-k * 0.27}s` } as CSSProperties} />
      ))}
      <div className="s6-rocket">
        <svg viewBox="0 0 40 70" width="46" height="80" aria-hidden="true">
          <path d="M20 2C28 12 30 26 28 42H12C10 26 12 12 20 2Z" fill="#e0f2fe" />
          <circle cx="20" cy="22" r="5" fill="#2563eb" />
          <path d="M12 34 3 48l9-3zM28 34l9 14-9-3z" fill="#60a5fa" />
          <path d="M14 42h12l-2 6h-8z" fill="#93c5fd" />
        </svg>
        <span className="s6-flame" />
      </div>
      <div className="s6-ground" />
      <div className="s6-chart" aria-hidden="true">
        {[34, 52, 70, 92].map((h, k) => (
          <i key={k} style={{ "--h": `${h}px`, "--k": k } as CSSProperties} />
        ))}
      </div>
      <span className="s6-live">● LIVE</span>
    </div>
  );
}

const SCENES: (() => ReactNode)[] = [
  () => <SceneSend />,
  () => <SceneChat />,
  () => <SceneCall />,
  () => <SceneQuote />,
  () => <SceneBuild />,
  () => <SceneLaunch />,
];

/* ================================================================== */
/*  SECTION                                                            */
/* ================================================================== */

export default function WhatHappensNext() {
  const secRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<(HTMLDivElement | null)[]>([]);
  const tourRef = useRef(-1);
  const inViewRef = useRef(true);
  const activeRef = useRef(-1);

  const [open, setOpen] = useState<number[]>([0]);
  const [active, setActive] = useState(-1); // from scrolling
  const [tour, setTour] = useState(-1); // guided tour step (-1 = off)
  const [faq, setFaq] = useState(-1);

  const cur = tour >= 0 ? tour : active;

  /* reveal once (adds .wn-in) + keep scenes running only while visible (.wn-vis)
     + pause every CSS animation of the section while it is off-screen (.wn-paused) */
  useEffect(() => {
    const root = secRef.current;
    if (!root) return;
    const small = window.matchMedia("(max-width:900px)").matches;
    const revs = Array.from(root.querySelectorAll(".wn-rev"));
    const scenes = Array.from(root.querySelectorAll(".wn-scene-col"));
    const io = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("wn-in");
            io.unobserve(e.target);
          }
        }),
      { threshold: small ? 0.08 : 0.15, rootMargin: small ? "0px 0px -4% 0px" : "0px" }
    );
    revs.forEach((el) => io.observe(el));
    const vis = new IntersectionObserver(
      (es) =>
        es.forEach((e) => e.target.classList.toggle("wn-vis", e.isIntersecting)),
      { threshold: 0.05 }
    );
    scenes.forEach((el) => vis.observe(el));
    const sec = new IntersectionObserver(
      ([e]) => {
        inViewRef.current = e.isIntersecting;
        root.classList.toggle("wn-paused", !e.isIntersecting);
      },
      { threshold: 0, rootMargin: "120px 0px 120px 0px" }
    );
    sec.observe(root);
    return () => {
      io.disconnect();
      vis.disconnect();
      sec.disconnect();
    };
  }, []);

  /* scroll-linked progress: the glowing line fills and the comet travels down it */
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      if (tourRef.current >= 0 || !inViewRef.current) return;
      const anchor = window.innerHeight * 0.55;

      // read everything first, then write (no forced layout)
      const r = track.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (anchor - r.top) / r.height));
      let a = -1;
      const rows = rowRefs.current;
      for (let i = 0; i < rows.length; i++) {
        const el = rows[i];
        if (!el) continue;
        const b = el.getBoundingClientRect();
        if (b.top + b.height * 0.35 < anchor) a = i;
      }

      track.style.setProperty("--p", p.toFixed(4));
      if (a !== activeRef.current) {
        activeRef.current = a;
        setActive(a);
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  /* guided tour: walks through every step automatically */
  useEffect(() => {
    tourRef.current = tour;
    if (tour < 0) return;
    const track = trackRef.current;
    const row = rowRefs.current[tour];
    if (!track || !row) return;

    setOpen([tour]);
    const place = () => {
      const p = (row.offsetTop + row.offsetHeight / 2) / track.offsetHeight;
      track.style.setProperty("--p", Math.min(1, Math.max(0, p)).toFixed(4));
    };
    place();
    const re = window.setTimeout(place, 520);
    row.scrollIntoView({ behavior: "smooth", block: "center" });

    const next = window.setTimeout(() => {
      if (tour >= STEPS.length - 1) {
        activeRef.current = STEPS.length - 1;
        setActive(STEPS.length - 1);
        setTour(-1);
      } else setTour(tour + 1);
    }, 3200);

    const stop = () => setTour(-1);
    window.addEventListener("wheel", stop, { passive: true, once: true });
    window.addEventListener("touchmove", stop, { passive: true, once: true });
    return () => {
      window.clearTimeout(re);
      window.clearTimeout(next);
      window.removeEventListener("wheel", stop);
      window.removeEventListener("touchmove", stop);
    };
  }, [tour]);

  const toggle = useCallback((i: number) => {
    setOpen((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]));
  }, []);

  const allOpen = open.length === STEPS.length;

  return (
    <section ref={secRef} className="wn-sec" id="ct-next">
      <style>{CSS}</style>

      {/* ---------- background ---------- */}
      <div className="wn-bg" aria-hidden="true">
        <SpaceBackdrop lite />
      </div>
      <div className="wn-orb wn-orb1" aria-hidden="true" />
      <div className="wn-orb wn-orb2" aria-hidden="true" />
      <div className="wn-dust" aria-hidden="true">
        {DUST.map((d, i) => (
          <i
            key={i}
            style={
              {
                left: `${d.l}%`,
                width: d.s,
                height: d.s,
                animationDuration: `${d.d}s`,
                animationDelay: `${d.dl}s`,
              } as CSSProperties
            }
          />
        ))}
      </div>
      <div className="wn-shoots" aria-hidden="true">
        <span style={{ "--x": "10%", "--y": "8%", "--dl": "1s" } as CSSProperties} />
        <span style={{ "--x": "52%", "--y": "4%", "--dl": "6s" } as CSSProperties} />
        <span style={{ "--x": "74%", "--y": "16%", "--dl": "10s" } as CSSProperties} />
      </div>

      <div className="wn-wrap">
        {/* ================= HEADER ================= */}
        <header className="wn-head wn-rev">
          <span className="wn-chip">
            <i className="wn-dot" />
            What happens next
          </span>
          <h2 className="wn-h2" aria-label="From hello to launch day">
            <span className="wn-l1" aria-hidden="true">
              <Chars text="From hello to" />
            </span>
            <span className="wn-l2" aria-hidden="true">
              <Chars text="launch day" start={13} />
              <svg className="wn-swoosh" viewBox="0 0 320 14" preserveAspectRatio="none">
                <path d="M3 9C60 1 120 1 170 7S270 11 317 4" />
              </svg>
            </span>
          </h2>
          <p className="wn-lead">
            No mystery, no waiting around wondering. Here is exactly what happens after you hit send,
            step by step.
          </p>

          <div className="wn-tools">
            <button
              type="button"
              className={`wn-btn wn-btn-primary ${tour >= 0 ? "wn-playing" : ""}`}
              onClick={() => setTour(tour >= 0 ? -1 : 0)}
              aria-pressed={tour >= 0}
            >
              <span className="wn-btn-in">
                {tour >= 0 ? (
                  <>
                    <span className="wn-bars" aria-hidden="true">
                      <i />
                      <i />
                      <i />
                    </span>
                    Stop the tour
                  </>
                ) : (
                  <>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.8l-12-7.5A1 1 0 0 0 7 4.5z" />
                    </svg>
                    Play the journey
                  </>
                )}
              </span>
            </button>
            <button
              type="button"
              className="wn-btn wn-btn-ghost"
              onClick={() => setOpen(allOpen ? [] : STEPS.map((_, i) => i))}
            >
              {allOpen ? "Collapse all steps" : "Expand all steps"}
            </button>
          </div>
        </header>

        {/* ================= STATS + PHASE BAR ================= */}
        <div className="wn-sum wn-rev">
          <div className="wn-stats">
            {STATS.map((s) => (
              <Stat key={s.label} {...s} />
            ))}
          </div>

          <div className="wn-phases" aria-label="Typical timeline">
            <div className="wn-ph-bar">
              {PHASES.map((p, i) => (
                <span
                  key={p.l}
                  className="wn-ph"
                  style={{ flexGrow: p.w, "--i": i } as CSSProperties}
                >
                  <i />
                </span>
              ))}
            </div>
            <div className="wn-ph-lab">
              {PHASES.map((p) => (
                <span key={p.l} style={{ flexGrow: p.w } as CSSProperties}>
                  <b>{p.l}</b>
                  <em>{p.t}</em>
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* ================= TIMELINE ================= */}
        <div ref={trackRef} className="wn-track" style={{ "--p": 0 } as CSSProperties}>
          <div className="wn-line" aria-hidden="true">
            <span className="wn-fill" />
            <span className="wn-comet">
              <i />
            </span>
          </div>

          {STEPS.map((s, i) => {
            const flip = i % 2 === 1;
            const on = i <= cur;
            const here = i === cur;
            const isOpen = open.includes(i);
            return (
              <div
                key={s.n}
                ref={(el) => {
                  rowRefs.current[i] = el;
                }}
                className={`wn-row ${flip ? "wn-flip" : ""} ${on ? "wn-on" : ""} ${here ? "wn-cur" : ""}`}
                style={
                  {
                    "--sx": flip ? "46px" : "-46px",
                    "--a": ACCENT[i].a,
                    "--b": ACCENT[i].b,
                    "--rgb": ACCENT[i].rgb,
                  } as CSSProperties
                }
              >
                {/* card */}
                <div className="wn-card-col wn-rev">
                  <article className="wn-card">
                    <span className="wn-card-bar" aria-hidden="true" />
                    <span className="wn-bignum" aria-hidden="true">
                      {s.n}
                    </span>
                    <div className="wn-card-top">
                      <span className="wn-emoji" aria-hidden="true">
                        {s.e}
                      </span>
                      <div className="wn-card-meta">
                        <small>Step {s.n}</small>
                        <span className="wn-time">
                          <i />
                          {s.time}
                        </span>
                      </div>
                    </div>
                    <h3>{s.t}</h3>
                    <p>{s.d}</p>

                    <button
                      type="button"
                      className="wn-more-btn"
                      aria-expanded={isOpen}
                      aria-controls={`wn-more-${i}`}
                      onClick={() => toggle(i)}
                    >
                      {isOpen ? "Hide details" : "Who does what?"}
                      <span className={`wn-chev ${isOpen ? "wn-chev-up" : ""}`}>{Chevron}</span>
                    </button>

                    <div id={`wn-more-${i}`} className={`wn-more ${isOpen ? "wn-more-open" : ""}`}>
                      <div className="wn-more-in">
                        <div className="wn-who">
                          <h5>You</h5>
                          <ul>
                            {s.you.map((x, k) => (
                              <li key={x} style={{ "--k": k } as CSSProperties}>
                                <span>{Tick}</span>
                                {x}
                              </li>
                            ))}
                          </ul>
                        </div>
                        <div className="wn-who wn-who-we">
                          <h5>We</h5>
                          <ul>
                            {s.we.map((x, k) => (
                              <li key={x} style={{ "--k": k + 2 } as CSSProperties}>
                                <span>{Tick}</span>
                                {x}
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>
                  </article>
                </div>

                {/* node on the line */}
                <div className="wn-node-col">
                  <div className="wn-node">
                    <span className="wn-n-wave" />
                    <span className="wn-n-wave wn-n-wave2" />
                    <span className="wn-n-orbit">
                      <i />
                    </span>
                    <span className="wn-n-core">{s.n}</span>
                  </div>
                </div>

                {/* animated scene */}
                <div className="wn-scene-col wn-rev">{SCENES[i]()}</div>
              </div>
            );
          })}

          <div className="wn-end" aria-hidden="true">
            <span>🏁</span>
          </div>
        </div>

        {/* ================= FAQ ================= */}
        <div className="wn-faq wn-rev">
          <div className="wn-faq-head">
            <span className="wn-chip wn-chip-sm">Quick answers</span>
            <h3>Still wondering about something?</h3>
          </div>
          <div className="wn-faq-list">
            {FAQ.map((f, i) => {
              const o = faq === i;
              return (
                <div key={f.q} className={`wn-q ${o ? "wn-q-open" : ""}`} style={{ "--i": i } as CSSProperties}>
                  <button
                    type="button"
                    aria-expanded={o}
                    aria-controls={`wn-a-${i}`}
                    onClick={() => setFaq(o ? -1 : i)}
                  >
                    <span>{f.q}</span>
                    <span className="wn-plus" aria-hidden="true">
                      <i />
                      <i />
                    </span>
                  </button>
                  <div id={`wn-a-${i}`} className="wn-a">
                    <p>{f.a}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ================= FINAL CTA ================= */}
        <div className="wn-cta wn-rev">
          <div className="wn-cta-frame">
            <div className="wn-cta-in">
              <div className="wn-cta-orbits" aria-hidden="true">
                <span>
                  <i />
                </span>
                <span>
                  <i />
                </span>
                <span>
                  <i />
                </span>
              </div>
              <h3>
                Your idea could be <em>live in weeks.</em>
              </h3>
              <p>The first step takes one minute. We take care of the rest.</p>
              <div className="wn-cta-btns">
                <a href="#ct-form" className="wn-btn wn-btn-primary">
                  <span className="wn-btn-in">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M12 19V5M5 12l7-7 7 7" />
                    </svg>
                    Back to the form
                  </span>
                </a>
                <a
                  href={`https://wa.me/${CONTACT.whatsapp}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="wn-btn wn-btn-wa"
                >
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
                  </svg>
                  Chat on WhatsApp
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ================================================================== */
/*  STYLES                                                             */
/* ================================================================== */

const CSS = `
.wn-sec{
  position:relative;width:100%;background:#000;overflow:hidden;isolation:isolate;
  color:#fff;font-family:inherit;
  padding:clamp(72px,9vw,128px) 0 clamp(72px,9vw,120px);
}
.wn-bg{position:absolute;inset:0;z-index:0;pointer-events:none}
.wn-orb{position:absolute;z-index:0;pointer-events:none;border-radius:50%;filter:blur(8px)}
.wn-orb1{width:min(760px,90vw);aspect-ratio:1;left:-14%;top:14%;background:radial-gradient(circle,rgba(37,99,235,.22),transparent 65%);animation:wn-drift 16s ease-in-out infinite}
.wn-orb2{width:min(640px,86vw);aspect-ratio:1;right:-14%;top:52%;background:radial-gradient(circle,rgba(124,58,237,.2),transparent 65%);animation:wn-drift 19s ease-in-out -6s infinite reverse}
@keyframes wn-drift{0%,100%{transform:translate3d(0,0,0) scale(1)}33%{transform:translate3d(46px,-34px,0) scale(1.08)}66%{transform:translate3d(-34px,28px,0) scale(.95)}}

/* every CSS animation sleeps while the section is off-screen */
.wn-paused *,.wn-paused *::before,.wn-paused *::after{animation-play-state:paused!important}

.wn-dust{position:absolute;inset:0;z-index:1;pointer-events:none;overflow:hidden}
.wn-dust i{position:absolute;bottom:-12px;border-radius:50%;background:#93c5fd;box-shadow:0 0 8px #60a5fa;opacity:0;animation:wn-rise linear infinite}
@keyframes wn-rise{0%{opacity:0;transform:translate3d(0,0,0)}10%{opacity:.8}90%{opacity:.5}100%{opacity:0;transform:translate3d(30px,-110vh,0)}}

.wn-shoots{position:absolute;inset:0;z-index:1;pointer-events:none;overflow:hidden}
.wn-shoots span{
  position:absolute;left:var(--x);top:var(--y);width:140px;height:1.5px;opacity:0;
  background:linear-gradient(90deg,rgba(147,197,253,0),#dbeafe);
  transform:translate3d(0,0,0) rotate(30deg);animation:wn-shoot 12s linear infinite;animation-delay:var(--dl);
}
@keyframes wn-shoot{
  0%{opacity:0;transform:translate3d(0,0,0) rotate(30deg)}
  1.5%{opacity:1}
  7%{opacity:0;transform:translate3d(420px,242px,0) rotate(30deg)}
  100%{opacity:0;transform:translate3d(420px,242px,0) rotate(30deg)}
}

.wn-wrap{position:relative;z-index:2;max-width:1240px;margin:0 auto;padding:0 clamp(18px,4.5vw,64px)}

/* reveal */
.wn-rev{opacity:0;transform:translateY(34px);transition:opacity .9s ease,transform 1s cubic-bezier(.2,.7,.2,1)}
.wn-rev.wn-in{opacity:1;transform:none}

/* ---------- header ---------- */
.wn-head{text-align:center;display:flex;flex-direction:column;align-items:center}
.wn-chip{
  display:inline-flex;align-items:center;gap:10px;padding:8px 16px;border-radius:999px;
  font-size:12.5px;font-weight:700;letter-spacing:.02em;color:rgba(255,255,255,.88);
  background:rgba(12,20,44,.7);border:1px solid rgba(255,255,255,.14);
}
.wn-chip-sm{font-size:11.5px;padding:6px 14px;color:#93c5fd}
.wn-dot{width:8px;height:8px;border-radius:50%;background:#34d399;animation:wn-pulse 2s infinite}
@keyframes wn-pulse{0%{box-shadow:0 0 0 0 rgba(52,211,153,.55)}70%{box-shadow:0 0 0 10px rgba(52,211,153,0)}100%{box-shadow:0 0 0 0 rgba(52,211,153,0)}}

.wn-h2{margin:22px 0 18px;font-size:clamp(2.4rem,5.6vw,4.6rem);font-weight:800;letter-spacing:-.035em;line-height:1.05}
.wn-l1,.wn-l2{display:block}
.wn-l2{position:relative;display:inline-block}
.wn-w{display:inline-block;white-space:nowrap}
.wn-c{display:inline-block;opacity:0;transform:translateY(.6em) scale(.9);filter:blur(8px);transform-origin:50% 100%}
.wn-in .wn-c{animation:wn-char .9s cubic-bezier(.2,.8,.2,1) forwards;animation-delay:calc(.2s + var(--i) * .035s)}
@keyframes wn-char{to{opacity:1;transform:none;filter:blur(0)}}
@keyframes wn-char-m{to{opacity:1;transform:none}}
.wn-l1 .wn-c{color:#fafafa}
.wn-l2{filter:drop-shadow(0 0 26px rgba(59,130,246,.35))}
.wn-l2 .wn-c{
  background:linear-gradient(180deg,#fff 0%,#bfdbfe 40%,#3b82f6 100%);
  -webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent;
}
.wn-swoosh{position:absolute;left:0;right:0;bottom:-10px;width:100%;height:12px;overflow:visible}
.wn-swoosh path{fill:none;stroke:url(#none);stroke:#3b82f6;stroke-width:3;stroke-linecap:round;stroke-dasharray:340;stroke-dashoffset:340;filter:drop-shadow(0 0 8px #3b82f6)}
.wn-in .wn-swoosh path{animation:wn-draw 1.2s cubic-bezier(.4,.1,.2,1) 1.1s forwards}
@keyframes wn-draw{to{stroke-dashoffset:0}}

.wn-lead{margin:0 0 28px;max-width:560px;font-size:clamp(15px,1.4vw,18px);line-height:1.7;color:#a1a1aa;font-weight:500}

.wn-tools{display:flex;flex-wrap:wrap;gap:14px;justify-content:center}
.wn-btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;font:inherit;font-size:15px;font-weight:700;text-decoration:none;border-radius:999px;cursor:pointer;border:0}
.wn-btn-primary{
  position:relative;overflow:hidden;isolation:isolate;color:#fff;box-shadow:0 10px 40px rgba(37,99,235,.45);
  transition:transform .2s,box-shadow .3s;
}
.wn-btn-primary:hover{transform:translateY(-2px);box-shadow:0 16px 54px rgba(37,99,235,.65)}
.wn-btn-primary::before{
  content:"";position:absolute;left:50%;top:50%;width:300%;aspect-ratio:1;translate:-50% -50%;z-index:-2;
  background:conic-gradient(from 0deg,transparent 0 60%,#bfdbfe 80%,transparent 100%);animation:wn-rot 3s linear infinite;
}
.wn-btn-primary::after{content:"";position:absolute;inset:2px;border-radius:inherit;z-index:-1;background:linear-gradient(135deg,#1d4ed8,#3b82f6);transition:background .3s}
.wn-btn-primary:hover::after{background:linear-gradient(135deg,#2563eb,#60a5fa)}
.wn-playing::after{background:linear-gradient(135deg,#7c3aed,#3b82f6)!important}
.wn-btn-in{display:flex;align-items:center;gap:10px;padding:16px 28px}
.wn-btn-ghost{padding:16px 26px;color:#dbeafe;border:1px solid rgba(96,165,250,.4);background:rgba(12,20,44,.6);transition:background .2s,border-color .2s,box-shadow .2s}
.wn-btn-ghost:hover{background:rgba(37,99,235,.25);border-color:#93c5fd;box-shadow:0 0 28px rgba(59,130,246,.3)}
.wn-btn-wa{padding:16px 26px;color:#d1fae5;border:1px solid rgba(52,211,153,.45);background:rgba(6,40,30,.4);transition:background .25s,border-color .25s,box-shadow .25s}
.wn-btn-wa:hover{background:rgba(16,185,129,.18);border-color:#6ee7b7;box-shadow:0 0 30px rgba(16,185,129,.25)}
.wn-btn:focus-visible{outline:2px solid #93c5fd;outline-offset:3px}
@keyframes wn-rot{to{rotate:360deg}}
.wn-bars{display:inline-flex;align-items:flex-end;gap:3px;height:14px}
.wn-bars i{width:3px;border-radius:2px;background:#fff;height:100%;transform-origin:bottom;animation:wn-bar .9s ease-in-out infinite}
.wn-bars i:nth-child(2){animation-delay:.15s}.wn-bars i:nth-child(3){animation-delay:.3s}
@keyframes wn-bar{0%,100%{transform:scaleY(.3)}50%{transform:scaleY(1)}}

/* ---------- stats + phases ---------- */
.wn-sum{margin:clamp(40px,5vw,64px) auto clamp(48px,6vw,84px);max-width:980px}
.wn-stats{
  display:grid;grid-template-columns:repeat(4,1fr);
  border:1px solid rgba(96,165,250,.22);border-radius:20px;overflow:hidden;
  background:linear-gradient(180deg,rgba(15,23,42,.72),rgba(2,6,23,.75));
}
.wn-stat{padding:20px 16px;text-align:center;position:relative}
.wn-stat+.wn-stat{border-left:1px solid rgba(96,165,250,.16)}
.wn-stat b{display:block;font-size:clamp(24px,3.2vw,38px);font-weight:800;letter-spacing:-.02em;font-variant-numeric:tabular-nums;
  background:linear-gradient(180deg,#fff,#93c5fd);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent}
.wn-stat span{display:block;margin-top:4px;font-size:12px;color:#8b93a7;font-weight:600}
.wn-stat b span{display:inline;margin:0;font-size:inherit;color:inherit;font-weight:inherit}

.wn-phases{margin-top:26px}
.wn-ph-bar{display:flex;gap:6px}
.wn-ph{position:relative;flex-basis:0;height:10px;border-radius:6px;background:rgba(96,165,250,.14);overflow:hidden}
.wn-ph i{position:absolute;inset:0;border-radius:inherit;transform-origin:left;transform:scaleX(0);background:linear-gradient(90deg,#2563eb,#60a5fa,#a78bfa);box-shadow:0 0 14px rgba(96,165,250,.7)}
.wn-in .wn-ph i{animation:wn-ph 1s cubic-bezier(.2,.7,.2,1) forwards;animation-delay:calc(.5s + var(--i) * .22s)}
.wn-ph i::after{content:"";position:absolute;top:0;bottom:0;width:40%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent);animation:wn-sweep 2.4s linear infinite}
@keyframes wn-ph{to{transform:scaleX(1)}}
@keyframes wn-sweep{from{left:-50%}to{left:120%}}
.wn-ph-lab{display:flex;gap:6px;margin-top:10px}
.wn-ph-lab span{flex-basis:0;text-align:center;min-width:0}
.wn-ph-lab b{display:block;font-size:12.5px;font-weight:700;color:#dbeafe}
.wn-ph-lab em{display:block;font-style:normal;font-size:11px;color:#64748b;font-weight:600;margin-top:1px}

/* ---------- timeline ---------- */
.wn-track{position:relative;padding:8px 0 64px}
.wn-line{position:absolute;left:50%;top:0;bottom:0;width:3px;margin-left:-1.5px;border-radius:3px;z-index:1;
  background:repeating-linear-gradient(180deg,rgba(96,165,250,.28) 0 8px,transparent 8px 16px)}
.wn-fill{
  position:absolute;left:0;top:0;width:100%;height:calc(var(--p) * 100%);border-radius:3px;
  background:linear-gradient(180deg,#3b82f6,#a78bfa,#38bdf8,#3b82f6);background-size:100% 300%;
  box-shadow:0 0 18px rgba(96,165,250,.9);
  transition:height .35s cubic-bezier(.2,.7,.2,1);animation:wn-flow 3s linear infinite;
}
@keyframes wn-flow{to{background-position:0 -300%}}
.wn-comet{position:absolute;left:50%;top:calc(var(--p) * 100%);width:0;height:0;transition:top .35s cubic-bezier(.2,.7,.2,1)}
.wn-comet i{position:absolute;left:-8px;top:-8px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 0 22px 7px rgba(96,165,250,.95)}
.wn-comet i::before{content:"";position:absolute;left:50%;bottom:100%;width:5px;height:84px;margin-left:-2.5px;border-radius:5px;background:linear-gradient(0deg,rgba(147,197,253,.9),transparent)}
.wn-comet i::after{content:"";position:absolute;inset:-9px;border-radius:50%;border:1.5px solid rgba(147,197,253,.7);animation:wn-ping 1.8s ease-out infinite}
@keyframes wn-ping{0%{transform:scale(.6);opacity:.9}100%{transform:scale(1.9);opacity:0}}

.wn-row{position:relative;z-index:2;display:grid;grid-template-columns:minmax(0,1fr) 92px minmax(0,1fr);align-items:center;padding:clamp(18px,2.6vw,34px) 0}
.wn-card-col{grid-column:1;grid-row:1;padding-right:clamp(18px,2.6vw,38px)}
.wn-node-col{grid-column:2;grid-row:1;display:grid;place-items:center}
.wn-scene-col{grid-column:3;grid-row:1;padding-left:clamp(18px,2.6vw,38px)}
.wn-flip .wn-card-col{grid-column:3;padding-right:0;padding-left:clamp(18px,2.6vw,38px)}
.wn-flip .wn-scene-col{grid-column:1;padding-left:0;padding-right:clamp(18px,2.6vw,38px)}
.wn-card-col.wn-rev{transform:translateX(var(--sx))}
.wn-scene-col.wn-rev{transform:translateX(calc(var(--sx) * -1)) scale(.95)}
.wn-card-col.wn-rev.wn-in,.wn-scene-col.wn-rev.wn-in{transform:none}

/* card */
.wn-card{
  position:relative;overflow:hidden;padding:clamp(22px,2.6vw,32px);border-radius:26px;
  background:
    radial-gradient(120% 90% at 0% 0%,rgba(var(--rgb),.16),transparent 55%),
    radial-gradient(80% 60% at 100% 100%,rgba(var(--rgb),.08),transparent 60%),
    linear-gradient(180deg,rgba(16,24,48,.9),rgba(5,9,22,.95));
  border:1px solid rgba(var(--rgb),.22);
  box-shadow:0 24px 70px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.07);
  filter:saturate(.65) brightness(.85);
  transition:border-color .5s,box-shadow .5s,filter .5s,transform .4s cubic-bezier(.2,.7,.2,1);
}
.wn-card-bar{position:absolute;left:0;top:0;right:0;height:3px;z-index:2;opacity:.45;transition:opacity .5s;
  background:linear-gradient(90deg,var(--a),var(--b),transparent 85%)}
.wn-on .wn-card{filter:none;border-color:rgba(var(--rgb),.45)}
.wn-on .wn-card-bar,.wn-cur .wn-card-bar{opacity:1}
.wn-cur .wn-card{
  border-color:rgba(var(--rgb),.85);
  box-shadow:0 24px 80px rgba(0,0,0,.55),0 0 64px rgba(var(--rgb),.32),inset 0 1px 0 rgba(255,255,255,.1);
}
.wn-card:hover{transform:translateY(-5px)}
.wn-cur .wn-card::before{
  content:"";position:absolute;left:50%;top:50%;width:230%;aspect-ratio:1;translate:-50% -50%;z-index:0;opacity:.16;
  background:conic-gradient(from 0deg,transparent 0 55%,var(--a) 75%,var(--b) 88%,transparent 100%);animation:wn-rot 8s linear infinite;
}
.wn-card>*{position:relative;z-index:1}
.wn-card>.wn-card-bar{position:absolute;z-index:2}
.wn-bignum{
  position:absolute!important;right:18px;top:6px;font-size:clamp(64px,8vw,104px);font-weight:900;line-height:1;letter-spacing:-.05em;
  color:transparent;-webkit-text-stroke:1.5px rgba(var(--rgb),.25);pointer-events:none;z-index:0!important;
  transition:-webkit-text-stroke-color .5s;
}
.wn-cur .wn-bignum{-webkit-text-stroke-color:rgba(var(--rgb),.65)}
.wn-card-top{display:flex;align-items:center;gap:14px;margin-bottom:16px}
.wn-emoji{
  flex:none;width:54px;height:54px;border-radius:16px;display:grid;place-items:center;font-size:26px;
  background:linear-gradient(135deg,rgba(var(--rgb),.35),rgba(var(--rgb),.08));
  border:1px solid rgba(var(--rgb),.5);box-shadow:0 8px 24px rgba(var(--rgb),.25);
  transition:transform .5s cubic-bezier(.2,.9,.3,1.5);
}
.wn-card:hover .wn-emoji,.wn-cur .wn-emoji{transform:rotate(-8deg) scale(1.1)}
.wn-card-meta{display:grid;gap:6px;justify-items:start}
.wn-card-meta small{font-size:11px;font-weight:800;letter-spacing:.18em;text-transform:uppercase;color:var(--b)}
.wn-time{display:inline-flex;align-items:center;gap:8px;padding:5px 12px;border-radius:999px;font-size:12px;font-weight:700;color:#e2e8f0;background:rgba(255,255,255,.06);border:1px solid rgba(var(--rgb),.35)}
.wn-time i{width:7px;height:7px;border-radius:50%;background:var(--b);animation:wn-blink 1.6s ease-in-out infinite}
@keyframes wn-blink{0%,100%{opacity:.35}50%{opacity:1;box-shadow:0 0 10px var(--b)}}
.wn-card h3{margin:0 0 10px;font-size:clamp(21px,2.3vw,28px);font-weight:800;letter-spacing:-.025em;color:#f8fafc}
.wn-card p{margin:0;font-size:14.5px;line-height:1.75;color:#a3afc2;font-weight:500}

.wn-more-btn{
  display:inline-flex;align-items:center;gap:8px;margin-top:18px;padding:9px 16px;border-radius:999px;
  font:inherit;font-size:13px;font-weight:700;color:var(--b);cursor:pointer;
  background:rgba(var(--rgb),.12);border:1px solid rgba(var(--rgb),.4);
  transition:background .2s,color .2s,border-color .2s,transform .2s;
}
.wn-more-btn:hover{background:rgba(var(--rgb),.28);color:#fff;border-color:var(--b);transform:translateY(-1px)}
.wn-more-btn:focus-visible{outline:2px solid var(--b);outline-offset:2px}
.wn-chev{display:grid;transition:transform .4s cubic-bezier(.2,.9,.3,1.4)}
.wn-chev-up{transform:rotate(180deg)}
.wn-more{display:grid;grid-template-rows:0fr;transition:grid-template-rows .5s cubic-bezier(.2,.7,.2,1)}
.wn-more-open{grid-template-rows:1fr}
.wn-more-in{overflow:hidden;min-height:0;display:grid;grid-template-columns:1fr 1fr;gap:12px;padding-top:0}
.wn-more-open .wn-more-in{padding-top:16px}
.wn-who{padding:15px;border-radius:18px;background:rgba(255,255,255,.03);border:1px solid rgba(var(--rgb),.22)}
.wn-who-we{background:rgba(var(--rgb),.07);border-color:rgba(var(--rgb),.4)}
.wn-who h5{margin:0 0 11px;font-size:11px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:#94a3b8}
.wn-who-we h5{color:var(--b)}
.wn-who ul{list-style:none;margin:0;padding:0;display:grid;gap:9px}
.wn-who li{display:flex;gap:9px;align-items:flex-start;font-size:13px;line-height:1.45;color:#cbd5e1;font-weight:500;opacity:0}
.wn-who li span{flex:none;width:18px;height:18px;margin-top:1px;border-radius:50%;display:grid;place-items:center;color:#04110c;background:var(--b)}
.wn-more-open .wn-who li{animation:wn-li .5s cubic-bezier(.2,.7,.2,1) both;animation-delay:calc(.15s + var(--k) * .09s)}
@keyframes wn-li{from{opacity:0;transform:translateX(-10px)}to{opacity:1;transform:none}}

/* node */
.wn-node{position:relative;width:64px;height:64px;display:grid;place-items:center}
.wn-n-core{
  position:relative;z-index:2;width:56px;height:56px;border-radius:50%;display:grid;place-items:center;
  font-size:15px;font-weight:800;color:#64748b;background:#0a1226;border:2px solid rgba(96,165,250,.25);
  transition:background .5s,color .5s,border-color .5s,box-shadow .5s,transform .5s cubic-bezier(.2,.9,.3,1.5);
}
.wn-on .wn-n-core{color:#fff;border-color:transparent;background:linear-gradient(135deg,var(--a),var(--b));box-shadow:0 0 30px rgba(var(--rgb),.8)}
.wn-cur .wn-n-core{transform:scale(1.18)}
.wn-n-wave{position:absolute;inset:4px;border-radius:50%;border:2px solid var(--b);opacity:0}
.wn-cur .wn-n-wave{animation:wn-wave 2.4s ease-out infinite}
.wn-cur .wn-n-wave2{animation-delay:1.2s}
@keyframes wn-wave{0%{transform:scale(1);opacity:.8}100%{transform:scale(2.3);opacity:0}}
.wn-n-orbit{position:absolute;inset:-8px;border-radius:50%;border:1px dashed rgba(147,197,253,.35);opacity:0;transition:opacity .5s;animation:wn-rot 6s linear infinite}
.wn-cur .wn-n-orbit{opacity:1}
.wn-n-orbit i{position:absolute;left:50%;top:0;width:8px;height:8px;margin:-4px 0 0 -4px;border-radius:50%;background:#fff;box-shadow:0 0 12px var(--b)}

.wn-end{position:absolute;left:50%;bottom:0;transform:translateX(-50%);z-index:2;width:56px;height:56px;border-radius:50%;display:grid;place-items:center;font-size:24px;background:#0a1226;border:2px solid rgba(96,165,250,.3);animation:wn-float 3.4s ease-in-out infinite}
@keyframes wn-float{0%,100%{transform:translate(-50%,0)}50%{transform:translate(-50%,-6px)}}

/* ---------- scenes ---------- */
.sc{
  position:relative;height:236px;border-radius:26px;overflow:hidden;isolation:isolate;
  background:
    radial-gradient(120% 80% at 50% -10%,rgba(var(--rgb),.22),transparent 62%),
    radial-gradient(90% 70% at 100% 100%,rgba(var(--rgb),.12),transparent 60%),
    linear-gradient(180deg,rgba(13,20,42,.92),rgba(4,8,22,.96));
  border:1px solid rgba(var(--rgb),.3);
  box-shadow:0 20px 60px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.07);
}
.sc::before{
  content:"";position:absolute;left:50%;top:-34%;width:72%;aspect-ratio:1;translate:-50% 0;border-radius:50%;z-index:-1;
  background:radial-gradient(circle,rgba(var(--rgb),.3),transparent 65%);filter:blur(24px);
}
.sc *{animation-play-state:paused!important}
.wn-scene-col.wn-vis .sc *{animation-play-state:running!important}
.wn-paused .wn-scene-col.wn-vis .sc *{animation-play-state:paused!important}
.wn-row:not(.wn-on) .sc{filter:saturate(.7) brightness(.85)}
.sc{transition:filter .5s}

/* 1: send */
.s1-card{position:absolute;left:8%;top:50%;translate:0 -50%;width:42%;padding:14px;border-radius:14px;background:rgba(8,14,32,.92);border:1px solid rgba(96,165,250,.3);display:grid;gap:9px}
.s1-card i{display:block;height:8px;border-radius:4px;background:linear-gradient(90deg,#3b82f6,#a78bfa);transform-origin:left;transform:scaleX(0);animation:s1-fill 6s ease-in-out infinite}
.s1-card i:nth-child(2){width:80%;animation-delay:.25s}
.s1-card i:nth-child(3){width:60%;animation-delay:.5s}
.s1-card b{display:block;margin-top:4px;height:22px;border-radius:999px;background:#2563eb;animation:s1-btn 6s ease-in-out infinite}
@keyframes s1-fill{0%,4%{transform:scaleX(0)}22%,86%{transform:scaleX(1)}100%{transform:scaleX(0)}}
@keyframes s1-btn{0%,30%{transform:scale(1);box-shadow:none}34%{transform:scale(.9);box-shadow:0 0 18px #3b82f6}42%,100%{transform:scale(1);box-shadow:none}}
.s1-plane{position:absolute;left:44%;top:46%;color:#dbeafe;filter:drop-shadow(0 0 8px #60a5fa);opacity:0;animation:s1-fly 6s ease-in-out infinite}
@keyframes s1-fly{0%,38%{opacity:0;transform:translate(0,0) rotate(0)}42%{opacity:1}70%{opacity:1;transform:translate(70px,-34px) rotate(8deg)}78%,100%{opacity:0;transform:translate(104px,-12px) scale(.4)}}
.s1-env{position:absolute;right:9%;top:50%;translate:0 -50%;animation:s1-env 6s ease-in-out infinite}
@keyframes s1-env{0%,74%{transform:scale(1)}80%{transform:scale(1.14) rotate(-4deg)}86%,100%{transform:scale(1)}}
.s1-ok{position:absolute;right:-10px;top:-12px;width:24px;height:24px;border-radius:50%;display:grid;place-items:center;color:#052e1f;background:#34d399;box-shadow:0 0 16px #34d399;transform:scale(0);animation:s1-ok 6s ease-in-out infinite}
@keyframes s1-ok{0%,76%{transform:scale(0)}82%{transform:scale(1.25)}86%,94%{transform:scale(1)}100%{transform:scale(0)}}
.s1-label{position:absolute;left:0;right:0;bottom:14px;text-align:center;font-size:12px;font-weight:700;color:#6ee7b7;opacity:0;animation:s1-lab 6s ease-in-out infinite}
@keyframes s1-lab{0%,80%{opacity:0;transform:translateY(6px)}86%,94%{opacity:1;transform:none}100%{opacity:0}}

/* 2: chat */
.s2{display:flex;flex-direction:column}
.s2-top{display:flex;align-items:center;gap:10px;padding:12px 16px;background:rgba(15,23,42,.85);border-bottom:1px solid rgba(96,165,250,.16)}
.s2-av{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;font-size:11px;font-weight:800;background:linear-gradient(135deg,#2563eb,#7c3aed);box-shadow:0 0 14px rgba(59,130,246,.6)}
.s2-top b{display:block;font-size:13px;color:#f1f5f9}
.s2-top em{display:flex;align-items:center;gap:6px;font-style:normal;font-size:11px;color:#6ee7b7;font-weight:600}
.s2-top em i{width:6px;height:6px;border-radius:50%;background:#34d399;animation:wn-blink 1.6s infinite}
.s2-msgs{flex:1;display:flex;flex-direction:column;justify-content:center;gap:12px;padding:0 7%}
.s2-b{max-width:80%;padding:10px 14px;border-radius:16px;font-size:12.5px;font-weight:600;line-height:1.4;opacity:0}
.s2-me{align-self:flex-end;color:#fff;background:linear-gradient(135deg,#2563eb,#3b82f6);border-bottom-right-radius:4px;animation:s2-me 7s ease infinite}
.s2-slot{position:relative;align-self:flex-start;width:84%}
.s2-them{color:#e2e8f0;background:rgba(30,41,59,.95);border:1px solid rgba(96,165,250,.25);border-bottom-left-radius:4px;animation:s2-them 7s ease infinite}
.s2-typing{position:absolute;left:0;top:0;display:flex;gap:5px;padding:13px 14px;border-radius:16px;background:rgba(30,41,59,.95);border:1px solid rgba(96,165,250,.25);opacity:0;animation:s2-typ 7s ease infinite}
.s2-typing i{width:6px;height:6px;border-radius:50%;background:#93c5fd;animation:wn-dotb 1s ease-in-out infinite}
.s2-typing i:nth-child(2){animation-delay:.15s}.s2-typing i:nth-child(3){animation-delay:.3s}
@keyframes wn-dotb{0%,100%{transform:translateY(0);opacity:.5}50%{transform:translateY(-4px);opacity:1}}
@keyframes s2-me{0%{opacity:0;transform:translateY(12px) scale(.96)}6%,90%{opacity:1;transform:none}97%,100%{opacity:0}}
@keyframes s2-typ{0%,24%{opacity:0}28%,46%{opacity:1}50%,100%{opacity:0}}
@keyframes s2-them{0%,48%{opacity:0;transform:translateY(12px)}54%,90%{opacity:1;transform:none}97%,100%{opacity:0}}
.s2-chip{position:absolute;right:14px;bottom:12px;padding:5px 11px;border-radius:999px;font-size:11px;font-weight:700;color:#052e1f;background:linear-gradient(135deg,#059669,#34d399);opacity:0;transform:scale(.6);animation:s2-chip 7s ease infinite}
@keyframes s2-chip{0%,64%{opacity:0;transform:scale(.6)}70%{opacity:1;transform:scale(1.12)}74%,90%{opacity:1;transform:scale(1)}97%,100%{opacity:0}}

/* 3: call */
.s3{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px}
.s3-live{display:inline-flex;align-items:center;gap:8px;font-size:11px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#fca5a5}
.s3-live i{width:8px;height:8px;border-radius:50%;background:#ef4444;animation:wn-blink 1.1s infinite}
.s3-row{display:flex;align-items:center;gap:16px}
.s3-av{position:relative;width:62px;height:62px;border-radius:50%;display:grid;place-items:center;font-size:13px;font-weight:800;background:linear-gradient(135deg,#0ea5e9,#2563eb)}
.s3-av2{background:linear-gradient(135deg,#7c3aed,#2563eb)}
.s3-av::before,.s3-av::after{content:"";position:absolute;inset:0;border-radius:50%;border:2px solid #60a5fa;animation:wn-wave 2.4s ease-out infinite}
.s3-av::after{animation-delay:1.2s}
.s3-av2::before,.s3-av2::after{border-color:#a78bfa;animation-delay:.6s}
.s3-av2::after{animation-delay:1.8s}
.s3-wave{display:flex;align-items:center;gap:4px;height:52px}
.s3-wave i{width:4px;height:100%;border-radius:3px;background:linear-gradient(180deg,#93c5fd,#3b82f6);transform:scaleY(.2);animation:s3-bar 1.1s ease-in-out infinite;animation-delay:calc(var(--k) * -.11s)}
@keyframes s3-bar{0%,100%{transform:scaleY(.18)}50%{transform:scaleY(1)}}
.s3-ctl{display:flex;gap:12px}
.s3-ctl span{width:38px;height:38px;border-radius:50%;display:grid;place-items:center;font-size:15px;background:rgba(30,41,59,.9);border:1px solid rgba(96,165,250,.25)}
.s3-end{background:#dc2626!important;border-color:#f87171!important;font-weight:800;font-size:13px!important}

/* 4: proposal */
.s4-doc{position:absolute;left:50%;top:50%;translate:-50% -50%;width:54%;padding:16px;border-radius:14px;background:#0a1226;border:1px solid rgba(96,165,250,.3);display:grid;gap:10px;box-shadow:0 14px 40px rgba(0,0,0,.5)}
.s4-doc h6{margin:0 0 2px;font-size:11px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:#60a5fa}
.s4-doc i{display:block;height:7px;border-radius:4px;background:linear-gradient(90deg,#334155,#475569);transform-origin:left;transform:scaleX(0);animation:s4-line 7s ease-in-out infinite}
.s4-doc i:nth-of-type(2){width:86%;animation-delay:.3s}
.s4-doc i:nth-of-type(3){width:70%;animation-delay:.6s}
.s4-doc i:nth-of-type(4){width:92%;animation-delay:.9s}
.s4-doc u{display:block;height:8px;border-radius:5px;background:rgba(52,211,153,.18);overflow:hidden;text-decoration:none}
.s4-doc u span{display:block;height:100%;border-radius:5px;background:linear-gradient(90deg,#059669,#34d399);transform-origin:left;transform:scaleX(0);animation:s4-line 7s ease-in-out infinite;animation-delay:1.3s}
@keyframes s4-line{0%,4%{transform:scaleX(0)}24%,88%{transform:scaleX(1)}97%,100%{transform:scaleX(0)}}
.s4-price{position:absolute;right:7%;top:14%;padding:6px 12px;border-radius:999px;font-size:11px;font-weight:800;color:#052e1f;background:linear-gradient(135deg,#059669,#34d399);box-shadow:0 0 20px rgba(52,211,153,.5);transform:scale(0) rotate(-12deg);animation:s4-price 7s ease-in-out infinite}
@keyframes s4-price{0%,40%{transform:scale(0) rotate(-12deg)}46%{transform:scale(1.2) rotate(6deg)}50%,88%{transform:scale(1) rotate(4deg)}97%,100%{transform:scale(0) rotate(-12deg)}}
.s4-stamp{position:absolute;left:8%;bottom:13%;padding:6px 12px;border:2.5px solid #34d399;border-radius:8px;font-size:12px;font-weight:900;letter-spacing:.16em;color:#34d399;opacity:0;transform:rotate(-14deg) scale(2.4);animation:s4-stamp 7s ease-in infinite}
@keyframes s4-stamp{0%,62%{opacity:0;transform:rotate(-14deg) scale(2.4)}68%{opacity:1;transform:rotate(-14deg) scale(.9)}72%,90%{opacity:1;transform:rotate(-14deg) scale(1)}97%,100%{opacity:0;transform:rotate(-14deg) scale(1)}}

/* 5: build */
.s5-win{position:absolute;inset:18px 8%;border-radius:12px;background:#070d1f;border:1px solid rgba(96,165,250,.3);overflow:hidden}
.s5-bar{display:flex;align-items:center;gap:5px;padding:0 10px;height:24px;background:rgba(30,41,59,.9)}
.s5-bar>i{width:7px;height:7px;border-radius:50%;background:#475569}
.s5-bar>i:nth-child(1){background:#f87171}.s5-bar>i:nth-child(2){background:#fbbf24}.s5-bar>i:nth-child(3){background:#34d399}
.s5-bar span{flex:1;margin-left:8px;height:14px;border-radius:7px;background:rgba(2,6,23,.8);display:flex;align-items:center;padding:0 8px;overflow:hidden}
.s5-bar b{font-size:9px;font-weight:600;color:#93c5fd;white-space:nowrap;overflow:hidden;width:0;animation:s5-url 8s steps(14) infinite}
@keyframes s5-url{0%,4%{width:0}16%,92%{width:100%}100%{width:0}}
.s5-body{display:grid;gap:9px;padding:12px}
.s5-hero,.s5-cards i,.s5-line{position:relative;overflow:hidden;border-radius:8px;background:#1e293b}
.s5-hero{height:52px;animation:s5-pop 8s ease-in-out infinite}
.s5-cards{display:grid;grid-template-columns:repeat(3,1fr);gap:9px}
.s5-cards i{display:block;height:46px;animation:s5-pop 8s ease-in-out infinite;animation-delay:calc(var(--k) * .25s + .4s)}
.s5-line{height:10px;width:62%;animation:s5-pop 8s ease-in-out infinite;animation-delay:1.4s}
.s5-hero::after,.s5-cards i::after,.s5-line::after{content:"";position:absolute;inset:0;background:linear-gradient(135deg,#2563eb,#7c3aed);opacity:0;animation:s5-wash 8s ease-in-out infinite}
.s5-cards i:nth-child(2)::after{background:linear-gradient(135deg,#0ea5e9,#2563eb)}
.s5-cards i:nth-child(3)::after{background:linear-gradient(135deg,#7c3aed,#db2777)}
@keyframes s5-pop{0%,4%{opacity:0;transform:translateY(-14px) scale(.96)}14%,92%{opacity:1;transform:none}100%{opacity:0}}
@keyframes s5-wash{0%,52%{opacity:0}66%,92%{opacity:1}100%{opacity:0}}
.s5-prog{position:absolute;left:0;bottom:0;height:3px;width:100%;transform-origin:left;background:linear-gradient(90deg,#3b82f6,#a78bfa);box-shadow:0 0 12px #3b82f6;animation:s5-prog 8s linear infinite}
@keyframes s5-prog{0%{transform:scaleX(0)}92%{transform:scaleX(1)}100%{transform:scaleX(1);opacity:0}}
.s5-code{position:absolute;padding:3px 9px;border-radius:7px;font-family:ui-monospace,monospace;font-size:11px;font-weight:700;color:#bfdbfe;background:rgba(37,99,235,.25);border:1px solid rgba(96,165,250,.45);animation:s5-float 4s ease-in-out infinite}
.s5-c1{right:3%;bottom:14%}
.s5-c2{left:2%;top:22%;animation-delay:-2s}
@keyframes s5-float{0%,100%{transform:translateY(0) rotate(-3deg)}50%{transform:translateY(-9px) rotate(3deg)}}

/* 6: launch */
.s6{background:
  radial-gradient(ellipse at 50% 108%,rgba(var(--rgb),.42),transparent 62%),
  radial-gradient(120% 80% at 50% -10%,rgba(var(--rgb),.16),transparent 62%),
  linear-gradient(180deg,rgba(13,20,42,.92),rgba(4,8,22,.96))}
.s6-st{position:absolute;left:var(--l);top:-30px;width:2px;height:24px;background:linear-gradient(transparent,#bfdbfe);animation:s6-st 1.5s linear infinite;animation-delay:var(--d)}
@keyframes s6-st{from{transform:translateY(0);opacity:0}15%{opacity:.9}to{transform:translateY(300px);opacity:0}}
.s6-rocket{position:absolute;left:50%;bottom:30px;width:46px;margin-left:-23px;animation:s6-up 6s cubic-bezier(.55,0,.8,.45) infinite}
@keyframes s6-up{0%,8%{opacity:1;transform:translateY(0)}78%{opacity:1;transform:translateY(-300px)}79%,100%{opacity:0;transform:translateY(-300px)}}
.s6-rocket svg{display:block;animation:s6-shake .12s linear infinite}
@keyframes s6-shake{0%{transform:translateX(-.6px)}50%{transform:translateX(.6px)}100%{transform:translateX(-.6px)}}
.s6-flame{position:absolute;left:50%;top:100%;width:14px;height:38px;margin:-8px 0 0 -7px;border-radius:50% 50% 60% 60%;background:linear-gradient(#fff,#fbbf24 35%,#f97316 70%,transparent);transform-origin:top;animation:s6-flame .14s ease-in-out infinite alternate;filter:blur(.4px)}
@keyframes s6-flame{from{transform:scaleY(.75) scaleX(.9)}to{transform:scaleY(1.2) scaleX(1.1)}}
.s6-ground{position:absolute;left:0;right:0;bottom:0;height:30px;background:linear-gradient(180deg,rgba(37,99,235,.05),rgba(37,99,235,.35));border-top:1px solid rgba(96,165,250,.3);animation:s6-glow 6s ease-in-out infinite}
@keyframes s6-glow{0%,6%{box-shadow:0 0 0 rgba(251,191,36,0)}14%{box-shadow:0 -10px 40px rgba(251,191,36,.6)}40%,100%{box-shadow:0 0 0 rgba(251,191,36,0)}}
.s6-chart{position:absolute;right:7%;bottom:30px;display:flex;align-items:flex-end;gap:7px;height:100px}
.s6-chart i{width:12px;height:var(--h);border-radius:4px 4px 0 0;background:linear-gradient(#34d399,#059669);box-shadow:0 0 12px rgba(52,211,153,.5);transform-origin:bottom;transform:scaleY(0);animation:s6-bar 6s ease-out infinite;animation-delay:calc(var(--k) * .14s)}
@keyframes s6-bar{0%,56%{transform:scaleY(0)}70%,94%{transform:scaleY(1)}100%{transform:scaleY(0)}}
.s6-live{position:absolute;left:7%;top:14%;padding:5px 11px;border-radius:999px;font-size:11px;font-weight:800;letter-spacing:.1em;color:#fff;background:#dc2626;box-shadow:0 0 18px rgba(220,38,38,.6);transform:scale(0);animation:s6-live 6s ease-in-out infinite}
@keyframes s6-live{0%,60%{transform:scale(0)}66%{transform:scale(1.2)}70%,94%{transform:scale(1)}100%{transform:scale(0)}}

/* ---------- FAQ ---------- */
.wn-faq{max-width:820px;margin:clamp(56px,7vw,96px) auto 0}
.wn-faq-head{text-align:center;margin-bottom:26px}
.wn-faq-head h3{margin:14px 0 0;font-size:clamp(1.6rem,3vw,2.3rem);font-weight:800;letter-spacing:-.03em;color:#f8fafc}
.wn-faq-list{display:grid;gap:12px}
.wn-q{border-radius:18px;overflow:hidden;background:linear-gradient(180deg,rgba(14,22,46,.82),rgba(4,9,24,.88));border:1px solid rgba(96,165,250,.18);transition:border-color .3s,box-shadow .3s}
.wn-q:hover{border-color:rgba(96,165,250,.4)}
.wn-q-open{border-color:rgba(147,197,253,.55);box-shadow:0 0 40px rgba(37,99,235,.2)}
.wn-q button{width:100%;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:18px 22px;text-align:left;font:inherit;font-size:15.5px;font-weight:700;color:#e2e8f0;background:none;border:0;cursor:pointer}
.wn-q button:focus-visible{outline:2px solid #93c5fd;outline-offset:-2px;border-radius:18px}
.wn-plus{position:relative;flex:none;width:26px;height:26px;border-radius:50%;background:rgba(37,99,235,.2);border:1px solid rgba(96,165,250,.35);transition:transform .45s cubic-bezier(.2,.9,.3,1.4),background .3s}
.wn-plus i{position:absolute;left:50%;top:50%;width:11px;height:2px;margin:-1px 0 0 -5.5px;border-radius:2px;background:#93c5fd}
.wn-plus i:last-child{transform:rotate(90deg);transition:transform .45s}
.wn-q-open .wn-plus{transform:rotate(135deg);background:#2563eb}
.wn-q-open .wn-plus i{background:#fff}
.wn-a{display:grid;grid-template-rows:0fr;transition:grid-template-rows .45s cubic-bezier(.2,.7,.2,1)}
.wn-q-open .wn-a{grid-template-rows:1fr}
.wn-a p{overflow:hidden;min-height:0;margin:0;padding:0 22px;font-size:14.5px;line-height:1.75;color:#94a3b8;font-weight:500;opacity:0;transition:opacity .4s,padding .45s}
.wn-q-open .wn-a p{padding:0 22px 20px;opacity:1;transition-delay:.1s}

/* ---------- final CTA ---------- */
.wn-cta{max-width:920px;margin:clamp(56px,7vw,96px) auto 0}
.wn-cta-frame{position:relative;padding:1.5px;border-radius:32px;overflow:hidden;box-shadow:0 30px 90px rgba(0,0,0,.55),0 0 80px rgba(37,99,235,.25)}
.wn-cta-frame::before{content:"";position:absolute;left:50%;top:50%;width:240%;aspect-ratio:1;translate:-50% -50%;background:conic-gradient(from 0deg,transparent 0 50%,#60a5fa 70%,#a78bfa 85%,transparent 100%);animation:wn-rot 7s linear infinite}
.wn-cta-in{
  position:relative;overflow:hidden;text-align:center;padding:clamp(36px,6vw,72px) clamp(20px,5vw,60px);border-radius:31px;
  background:radial-gradient(ellipse at 50% 0%,rgba(37,99,235,.28),transparent 60%),linear-gradient(180deg,rgba(11,18,38,.97),rgba(3,7,20,.98));
}
.wn-cta-orbits{position:absolute;left:50%;top:50%;width:0;height:0;pointer-events:none}
.wn-cta-orbits span{position:absolute;left:0;top:0;border-radius:50%;border:1px dashed rgba(96,165,250,.2);translate:-50% -50%;animation:wn-rot 20s linear infinite}
.wn-cta-orbits span:nth-child(1){width:380px;height:380px}
.wn-cta-orbits span:nth-child(2){width:560px;height:560px;animation-duration:32s;animation-direction:reverse}
.wn-cta-orbits span:nth-child(3){width:760px;height:760px;animation-duration:46s}
.wn-cta-orbits i{position:absolute;left:50%;top:0;width:9px;height:9px;margin:-4.5px 0 0 -4.5px;border-radius:50%;background:#bfdbfe;box-shadow:0 0 14px #60a5fa}
.wn-cta-in h3{position:relative;margin:0 0 12px;font-size:clamp(1.9rem,4.4vw,3.2rem);font-weight:800;letter-spacing:-.035em;line-height:1.1;color:#fafafa}
.wn-cta-in h3 em{font-style:normal;background:linear-gradient(100deg,#60a5fa,#a78bfa,#38bdf8,#60a5fa);background-size:250% 100%;-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent;animation:wn-shim 4s linear infinite}
@keyframes wn-shim{to{background-position:-250% 0}}
.wn-cta-in p{position:relative;margin:0 0 28px;font-size:clamp(15px,1.5vw,18px);color:#a1a1aa;font-weight:500}
.wn-cta-btns{position:relative;display:flex;flex-wrap:wrap;gap:14px;justify-content:center}

/* ================================================================== */
/*  TABLET + MOBILE                                                    */
/* ================================================================== */
@media (max-width:900px){
  .wn-sec{
    -webkit-tap-highlight-color:transparent;
    -webkit-text-size-adjust:100%;text-size-adjust:100%;
    touch-action:manipulation;                      /* native vertical scroll, no double-tap delay */
    scroll-margin-top:64px;
  }
  .wn-wrap{
    padding-left:max(clamp(18px,4.5vw,64px),env(safe-area-inset-left,0px));
    padding-right:max(clamp(18px,4.5vw,64px),env(safe-area-inset-right,0px));
  }

  /* ----- layout ----- */
  .wn-stats{grid-template-columns:repeat(2,1fr)}
  .wn-stat:nth-child(3){border-left:0}
  .wn-stat:nth-child(n+3){border-top:1px solid rgba(96,165,250,.16)}
  .wn-line{left:28px}
  .wn-end{left:28px}
  @keyframes wn-float{0%,100%{transform:translate(-50%,0)}50%{transform:translate(-50%,-6px)}}
  .wn-row,.wn-flip{grid-template-columns:56px minmax(0,1fr);column-gap:14px;align-items:start}
  .wn-node-col{grid-column:1;grid-row:1 / span 2;align-self:start;padding-top:18px}
  .wn-card-col,.wn-flip .wn-card-col{grid-column:2;grid-row:1;padding:0}
  .wn-scene-col,.wn-flip .wn-scene-col{grid-column:2;grid-row:2;padding:16px 0 0}
  .wn-card-col.wn-rev,.wn-scene-col.wn-rev{transform:translate3d(0,26px,0)}
  .wn-card-col.wn-rev.wn-in,.wn-scene-col.wn-rev.wn-in{transform:none}
  .wn-rev{transition:opacity .6s ease,transform .7s cubic-bezier(.2,.7,.2,1)}
  .wn-rev.wn-in{will-change:auto}
  .wn-node{width:56px;height:56px}
  .wn-n-core{width:48px;height:48px;font-size:13px}
  .wn-cta-orbits span:nth-child(3){display:none}

  /* ----- scroll-linked line: GPU transforms only (no layout per scroll frame) ----- */
  .wn-fill{
    height:100%;transform-origin:50% 0;
    transform:scaleY(var(--p));transition:none;
    will-change:transform;animation:none;
    background:linear-gradient(180deg,#3b82f6,#a78bfa,#38bdf8);
    box-shadow:0 0 10px rgba(96,165,250,.7);
  }
  .wn-comet{
    top:0;height:100%;transition:none;
    transform:translate3d(0,calc(var(--p) * 100%),0);will-change:transform;
  }
  .wn-comet i{box-shadow:0 0 14px 4px rgba(96,165,250,.9)}
  .wn-comet i::before{height:56px}
  .wn-comet i::after{animation:none;opacity:.5;transform:scale(1.3)}

  /* ----- lighter effects (no blur / filters / big rotations) ----- */
  .wn-c{filter:none}
  .wn-in .wn-c{animation-name:wn-char-m;animation-duration:.7s}
  .wn-l2{filter:none}
  .wn-swoosh path{filter:none}
  .wn-orb{filter:none}
  .wn-orb1,.wn-orb2{animation:none}
  .wn-orb2{display:none}
  .wn-dust i:nth-child(n+7){display:none}
  .wn-shoots span:nth-child(n+2){display:none}
  .wn-btn-primary::before{animation-duration:5s}
  .wn-card{filter:none;box-shadow:0 14px 40px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.07);opacity:.78}
  .wn-on .wn-card{opacity:1}
  .wn-card{transition:border-color .4s,box-shadow .4s,opacity .4s}
  .wn-cur .wn-card{box-shadow:0 14px 44px rgba(0,0,0,.5),0 0 34px rgba(var(--rgb),.28),inset 0 1px 0 rgba(255,255,255,.1)}
  .wn-cur .wn-card::before{animation:none;display:none}
  .wn-n-orbit{animation-duration:9s}
  .wn-n-wave2{display:none}
  .wn-row:not(.wn-on) .sc{filter:none}
  .sc{transition:none;box-shadow:0 12px 34px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.07);contain:layout paint}
  .sc::before{filter:none}
  .s6-flame{filter:none}
  .s1-plane{filter:none}
  .wn-cta-frame{box-shadow:0 18px 50px rgba(0,0,0,.5)}
  .wn-cta-frame::before{animation:none}
  .wn-cta-orbits span{animation:none}
  .wn-cta-orbits span:nth-child(2){display:none}

  /* ----- touch devices: no sticky hover states ----- */
  .wn-card:hover{transform:none}
  .wn-card:hover .wn-emoji{transform:none}
  .wn-cur .wn-emoji{transform:rotate(-8deg) scale(1.1)}
  .wn-btn-primary:hover{transform:none}
  .wn-more-btn:hover{transform:none}

  /* ----- comfortable touch targets ----- */
  .wn-btn,.wn-more-btn{min-height:44px}
  .wn-q button{min-height:56px}
}

@media (max-width:640px){
  .wn-sec{padding-top:64px;padding-bottom:64px}
  .wn-h2{margin:18px 0 14px}
  .wn-lead{margin-bottom:22px}
  .wn-sum{margin-top:34px;margin-bottom:40px}
  .wn-stat{padding:16px 10px}
  .wn-row{padding:14px 0}
  .wn-card{border-radius:22px;padding:20px 18px}
  .wn-bignum{font-size:60px;right:14px}
  .wn-emoji{width:48px;height:48px;font-size:23px;border-radius:14px}
  .wn-card p{font-size:14px;line-height:1.7}
  .sc{height:216px;border-radius:22px}
  .wn-q button{padding:16px 18px;font-size:15px}
  .wn-a p{padding:0 18px}
  .wn-q-open .wn-a p{padding:0 18px 18px}
  .wn-faq{margin-top:52px}
  .wn-cta{margin-top:52px}
  .wn-cta-frame{border-radius:26px}
  .wn-cta-in{border-radius:25px}
}

@media (max-width:560px){
  .wn-more-in{grid-template-columns:1fr}
  .wn-tools{flex-direction:column;align-items:stretch;width:100%}
  .wn-tools .wn-btn{width:100%}
  .wn-cta-btns{flex-direction:column;align-items:stretch}
  .wn-cta-btns .wn-btn{width:100%}
  .wn-ph-lab b{font-size:11px}
  .wn-ph-lab em{font-size:10px}
  .wn-cta-orbits{display:none}
}

@media (max-width:420px){
  .wn-ph-bar,.wn-ph-lab{gap:4px}
  .wn-ph-lab b{font-size:10px;letter-spacing:-.01em}
  .wn-ph-lab em{font-size:9.5px}
  .wn-ph-lab span{overflow:visible}
}

/* small phones (iPhone SE, Galaxy A-series, etc.) */
@media (max-width:380px){
  .wn-wrap{padding-left:max(14px,env(safe-area-inset-left,0px));padding-right:max(14px,env(safe-area-inset-right,0px))}
  .wn-h2{font-size:clamp(2.1rem,11vw,2.4rem)}
  .wn-row,.wn-flip{grid-template-columns:44px minmax(0,1fr);column-gap:10px}
  .wn-line,.wn-end{left:22px}
  .wn-node{width:46px;height:46px}
  .wn-n-core{width:40px;height:40px;font-size:12px}
  .wn-card{padding:18px 15px}
  .wn-card h3{font-size:20px}
  .wn-card-top{gap:11px}
  .wn-time{font-size:11.5px;padding:4px 10px}
  .wn-stat b{font-size:22px}
  .wn-stat span{font-size:11px}
  .wn-btn{font-size:14.5px}
  .wn-btn-in{padding:14px 20px}
  .wn-q button{font-size:14.5px;padding:15px 16px}
  .sc{height:200px}
  .s4-doc{width:62%}
  .s1-card{width:46%;padding:11px}
  .s3-av{width:52px;height:52px}
  .s3-wave{gap:3px}
  .s3-wave i{width:3px}
  .s5-win{inset:14px 5%}
}

/* phones in landscape */
@media (max-width:900px) and (orientation:landscape) and (max-height:520px){
  .wn-sec{padding-top:56px;padding-bottom:56px}
  .sc{height:200px}
}

@media (prefers-reduced-motion:reduce){
  .wn-rev,.wn-c{opacity:1!important;transform:none!important;filter:none!important;animation:none!important}
  .wn-orb,.wn-dust i,.wn-shoots span,.wn-dot,.wn-fill,.wn-comet i::after,.wn-btn-primary::before,.wn-bars i,
  .wn-card::before,.wn-n-wave,.wn-n-orbit,.wn-end,.wn-cta-frame::before,.wn-cta-orbits span,.wn-cta-in h3 em,.wn-ph i::after,
  .sc *{animation:none!important}
  .wn-swoosh path{stroke-dashoffset:0!important;animation:none!important}
  .wn-ph i{transform:scaleX(1)!important;animation:none!important}
}
`;