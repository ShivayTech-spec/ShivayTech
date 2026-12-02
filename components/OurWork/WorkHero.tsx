"use client";

import * as React from "react";
import { createPortal } from "react-dom";

/* ---------------------------------------------------------------
   WorkHero — "Our Work" page hero for ShivayTech   (prefix: wk-)   [mobile-optimised]

   Layout: text on the left ("Our work" pill, heading, subtext, buttons),
           the hanging project hangar beside it. Below 1024px it stacks.
           Flip the sides with  <WorkHero railSide="left" />

   Idea:   every project hangs on a space-station rail. Brush the mouse along
           it and the cards swing, hover one and it turns to face you and lifts,
           click it and it flies out, flips, and shows its mission report.

   Space:  station rail with blinking nav lights, tether hooks with LEDs,
           planet / moon / galaxy art on every card, a ringed planet and a slow
           orbit behind the rail, and the odd shooting star across the hero.

   Speed:  physics runs in one rAF loop writing transforms straight to the DOM
           (no React re-render per frame) and sleeps when still. Starfield,
           autoplay and CSS animations pause off-screen. Cards are pure CSS.
           On phones: fewer stars at ~30fps, no decorative infinite animations,
           lighter shadows, height-only resizes (browser bars) ignored.
   Mobile: below ~900px of rail width it becomes a swipe carousel.
---------------------------------------------------------------- */

export type Metric = { l: string; v: string };

export type WorkProject = {
  id: string;
  name: string;
  type: string;
  summary: string;
  tags?: string[];
  /** Exactly three results. The first is shown on the card face. */
  metrics: [Metric, Metric, Metric];
  /** Planet / glow colours */
  c1: string;
  c2: string;
  /** Optional screenshot (portrait works best) */
  image?: string;
  /** Optional live link / case study */
  href?: string;
};

type Props = {
  projects?: WorkProject[];
  projectsHref?: string;
  contactHref?: string;
  /** Which side the hanging projects sit on (default right, like the design) */
  railSide?: "left" | "right";
  /** Turns the cards to the front one by one until the visitor interacts */
  autoplay?: boolean;
};

/* Platinum Realtors: numbers taken from your design.
   The other four are PLACEHOLDERS (names from your design) — replace the
   metrics / summaries with your real results before publishing. */
const DEFAULT_PROJECTS: WorkProject[] = [
  { id: "platinum", name: "Platinum Realtors", type: "Real estate", c1: "#1a5fd1", c2: "#7bbcff", metrics: [{ l: "Ranks", v: "Page 1" }, { l: "Speed score", v: "98" }, { l: "Organic traffic", v: "+185%" }], summary: "A Next.js site built for local search. Organic traffic grew 185% in six months and it now sits on page 1 for local searches.", tags: ["Next.js", "Local SEO", "Real estate"] },
  { id: "grand-home", name: "Grand Home Construction", type: "Construction", c1: "#4a3fd1", c2: "#8fb4ff", metrics: [{ l: "Ranks", v: "#2" }, { l: "Loads fast", v: "1.1s" }, { l: "Converts", v: "+96%" }], summary: "A project showcase that loads fast and turns visitors into site-visit enquiries.", tags: ["Website", "SEO", "Leads"] },
  { id: "rishi", name: "Rishi Vaidik", type: "Website", c1: "#0f4c81", c2: "#5fd0ff", metrics: [{ l: "Ranks", v: "#1" }, { l: "Loads fast", v: "0.9s" }, { l: "Converts", v: "+148%" }], summary: "A clean personal website built to be found, trusted and contacted.", tags: ["Website", "SEO", "UI / UX"] },
  { id: "rankup", name: "Rank Up Digitaly", type: "Digital agency", c1: "#2b3a8f", c2: "#a9b8ff", metrics: [{ l: "Ranks", v: "#3" }, { l: "Loads fast", v: "1.0s" }, { l: "Converts", v: "+120%" }], summary: "A sharp agency site with services, proof and a clear path to get in touch.", tags: ["Website", "Branding", "SEO"] },
  { id: "sgg", name: "SGG", type: "Website", c1: "#0a3d62", c2: "#3dd6c6", metrics: [{ l: "Ranks", v: "#2" }, { l: "Loads fast", v: "0.9s" }, { l: "Converts", v: "+88%" }], summary: "A fast, simple company site that earns trust and brings in qualified enquiries.", tags: ["Website", "SEO"] },
];

/* ------------------------------ constants ------------------------------ */
const A = 0.46; // card width / height
const REST_F = 0.7; // resting footprint (share of card width) -> cards overlap like hangers
const FRONT_F = 1.14; // footprint of the card facing front
const MAX_H = 400;
const MIN_RAIL_H = 230; // below this card height the rail turns into a carousel
const CAR_H = 370;
const EDGE = 24;
const HOLE = 15; // px from card top to its hole
const PERSP = 900;
const LIFT_Z = 46;
const LIFT_S = 0.05;
const SWING_K = 26;
const SWING_D = 2.3;
const SWING_MAX = 12;
const COUPLE = 0.035;
const HANG = 0.3; // share of the swing taken by the hook
const INTERVAL = 2800;
const BARS = [0.92, 0.96, 0.8];
const LITE_MQ = "(max-width: 1024px), (hover: none)"; // phones, tablets, touch devices

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const rest = (i: number) => -9 - ((i * 5 + 3) % 7);
const foot = (h: number, e: number) => h * A * (REST_F + (FRONT_F - REST_F) * clamp(e, 0, 1));
const prog = (turn: number, i: number) => clamp(1 - turn / rest(i), 0, 1.1);
const hookOf = (h: number) => Math.round(clamp(h * 0.1, 26, 40));

type Sim = {
  x: number[]; vx: number[]; tx: number[];
  turn: number[]; vturn: number[]; tturn: number[];
  swing: number[]; vswing: number[];
  acc: number[]; fx: number[]; fv: number[];
  last: number; raf: number;
};
const emptySim = (): Sim => ({ x: [], vx: [], tx: [], turn: [], vturn: [], tturn: [], swing: [], vswing: [], acc: [], fx: [], fv: [], last: 0, raf: 0 });

const LINES: { kind: "a" | "b"; words: string[] }[] = [
  { kind: "a", words: ["Work", "that"] },
  { kind: "a", words: ["ranks,"] },
  { kind: "b", words: ["loads", "fast", "and"] },
  { kind: "b", words: ["converts."] },
];

/* ------------------------------ starfield ------------------------------ */
function Stars() {
  const ref = React.useRef<HTMLCanvasElement>(null);
  React.useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const mq = window.matchMedia(LITE_MQ);
    let lite = mq.matches;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, lastW = 0, lastT = 0, raf = 0, running = false;
    type Star = { x: number; y: number; r: number; a: number; s: number; blue: boolean; vy: number };
    let stars: Star[] = [];

    const resize = () => {
      lite = mq.matches;
      const rect = canvas.getBoundingClientRect();
      // mobile browser bars show/hide fire resize while scrolling: ignore height-only changes
      if (lite && lastW && Math.abs(rect.width - lastW) < 1) return;
      lastW = rect.width;
      const dpr = Math.min(window.devicePixelRatio || 1, lite ? 1.5 : 2);
      w = rect.width; h = rect.height;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = lite ? Math.min(Math.floor((w * h) / 11000), 90) : Math.min(Math.floor((w * h) / 6500), 240);
      stars = Array.from({ length: count }, () => {
        const blue = Math.random() < 0.22;
        return {
          x: Math.random() * w, y: Math.random() * h,
          r: blue ? Math.random() * 1.8 + 0.6 : Math.random() * 1.2 + 0.2,
          a: Math.random() * Math.PI * 2, s: Math.random() * 0.02 + 0.006, blue,
          vy: blue ? -(Math.random() * 0.12 + 0.03) : 0,
        };
      });
    };
    const draw = (t?: number) => {
      if (t !== undefined && lite && t - lastT < 30) { // ~30fps on phones
        if (running && !reduce) raf = requestAnimationFrame(draw);
        return;
      }
      if (t !== undefined) lastT = t;
      const k = lite ? 2 : 1;
      ctx.clearRect(0, 0, w, h);
      for (const st of stars) {
        st.a += st.s * k; st.y += st.vy * k;
        if (st.y < -4) st.y = h + 4;
        const tw = 0.55 + Math.sin(st.a) * 0.45;
        if (st.blue) {
          if (!lite) {
            ctx.fillStyle = `rgba(40,140,255,${0.06 + tw * 0.1})`; // cheap halo instead of shadowBlur
            ctx.beginPath(); ctx.arc(st.x, st.y, st.r * 3.2, 0, Math.PI * 2); ctx.fill();
          }
          ctx.fillStyle = `rgba(110,185,255,${0.4 + tw * 0.55})`;
        } else ctx.fillStyle = `rgba(220,232,255,${0.2 + tw * 0.7})`;
        ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2); ctx.fill();
      }
      if (running && !reduce) raf = requestAnimationFrame(draw);
    };
    const start = () => { if (!running) { running = true; raf = requestAnimationFrame(draw); } };
    const stop = () => { running = false; cancelAnimationFrame(raf); };

    resize(); draw();
    let rt = 0;
    const onResize = () => { clearTimeout(rt); rt = window.setTimeout(() => { resize(); if (!running) draw(); }, 120); };
    window.addEventListener("resize", onResize, { passive: true });
    let visible = true;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !reduce && !document.hidden) start(); else stop(); }, { threshold: 0.01 });
    io.observe(canvas);
    const onVis = () => { if (document.hidden) stop(); else if (visible && !reduce) start(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { stop(); io.disconnect(); clearTimeout(rt); window.removeEventListener("resize", onResize); document.removeEventListener("visibilitychange", onVis); };
  }, []);
  return <canvas ref={ref} className="wk__stars" aria-hidden="true" />;
}

/* ------------------------------ card faces ------------------------------ */
function CardArt({ p, i }: { p: WorkProject; i: number }) {
  const v = i % 3;
  return (
    <span className="wk-art" style={{ "--c1": p.c1, "--c2": p.c2 } as React.CSSProperties}>
      <span className="wk-screen">
        <span className="wk-sky" />
        {p.image ? (
          <img className="wk-shot" src={p.image} alt="" loading="lazy" decoding="async" draggable={false} />
        ) : (
          <>
            {v === 0 && <span className="wk-planet"><span className="wk-ringp" /></span>}
            {v === 1 && (<><span className="wk-orbit-ln" /><span className="wk-planet wk-planet--moon" /><span className="wk-sat" /></>)}
            {v === 2 && <span className="wk-galaxy"><i /></span>}
          </>
        )}
        <span className="wk-art__type"><i />{p.type}</span>
      </span>
      <span className="wk-art__foot">
        <span className="wk-art__name">{p.name}</span>
        <span className="wk-art__chip">{p.metrics[0].v}</span>
      </span>
    </span>
  );
}

function ResultsFace({ p }: { p: WorkProject }) {
  return (
    <span className="wk-res" style={{ "--c1": p.c1, "--c2": p.c2 } as React.CSSProperties}>
      <span className="wk-sky" />
      <span className="wk-res__k">Mission report</span>
      {p.metrics.map((m, k) => (
        <span key={m.l} className="wk-res__row">
          <span className="wk-res__l">{m.l}</span>
          <b className="wk-res__v">{m.v}</b>
          <span className="wk-res__bar"><i style={{ "--p": BARS[k] } as React.CSSProperties} /></span>
        </span>
      ))}
      <span className="wk-res__n">{p.name}</span>
    </span>
  );
}

/* ------------------------------ detail modal ------------------------------ */
function Detail({ uid, item, index, total, reduced, contactHref, source, onLift, onClose }: {
  uid: string; item: WorkProject; index: number; total: number; reduced: boolean; contactHref: string;
  source: () => DOMRect | null; onLift: (l: boolean) => void; onClose: () => void;
}) {
  const dialogRef = React.useRef<HTMLDivElement>(null);
  const figureRef = React.useRef<HTMLDivElement>(null);
  const closeRef = React.useRef<HTMLButtonElement>(null);
  const [side, setSide] = React.useState<"project" | "results">(reduced ? "results" : "project");
  const [shown, setShown] = React.useState(false);
  const closing = React.useRef(false);
  const titleId = `${uid}-t`;

  React.useLayoutEffect(() => {
    const figure = figureRef.current;
    const from = source();
    closeRef.current?.focus({ preventScroll: true });
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    let anim: Animation | null = null;
    if (figure && from && !reduced && from.width > 0) {
      const to = figure.getBoundingClientRect();
      const scale = from.height / to.height;
      const dx = from.left + from.width / 2 - (to.left + to.width / 2);
      const dy = from.top - to.top;
      const lift = Math.min(90, Math.abs(dy) * 0.25 + 30);
      onLift(true);
      anim = figure.animate([
        { transform: `translate(${dx}px, ${dy}px) scale(${scale})` },
        { transform: `translate(${dx * 0.4}px, ${dy * 0.4 - lift}px) scale(${((scale + 1) / 2) * 1.03}) rotate(${dx > 0 ? -3 : 3}deg)`, offset: 0.5 },
        { transform: "none" },
      ], { duration: 680, easing: "cubic-bezier(.22,.85,.3,1)" });
    }
    const raf = requestAnimationFrame(() => setShown(true));
    const flip = reduced ? 0 : window.setTimeout(() => setSide("results"), 950);
    return () => {
      cancelAnimationFrame(raf);
      anim?.cancel();
      clearTimeout(flip);
      document.body.style.overflow = overflow;
      onLift(false);
    };
  }, [source, reduced, onLift]);

  const dismiss = React.useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    setShown(false);
    setSide("project");
    const figure = figureRef.current;
    const to = source();
    if (!figure || !to || reduced || to.width === 0) { onClose(); return; }
    const from = figure.getBoundingClientRect();
    const scale = to.height / from.height;
    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top - from.top;
    const a = figure.animate([
      { transform: "none" },
      { transform: `translate(${dx * 0.6}px, ${dy * 0.6 - 30}px) scale(${(scale + 1) / 2})`, offset: 0.55 },
      { transform: `translate(${dx}px, ${dy}px) scale(${scale})` },
    ], { duration: 560, easing: "cubic-bezier(.45,0,.55,1)", fill: "forwards" });
    a.onfinish = () => onClose();
  }, [source, reduced, onClose]);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); dismiss(); }
      else if (e.key === "ArrowLeft" || e.key === "ArrowRight") setSide((s) => (s === "project" ? "results" : "project"));
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [dismiss]);

  const onTab = (e: React.KeyboardEvent) => {
    if (e.key !== "Tab") return;
    const nodes = [...(dialogRef.current?.querySelectorAll("button, a[href]") ?? [])] as HTMLElement[];
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (!first || !last) return;
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };

  return createPortal(
    <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} className="wkd" data-shown={shown} onKeyDown={onTab}>
      <div aria-hidden="true" className="wkd__bg" onClick={dismiss} />
      <button ref={closeRef} type="button" className="wkd__x" onClick={dismiss}>
        Close
        <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M3 3l10 10M13 3L3 13" /></svg>
      </button>
      <div className="wkd__in">
        <div ref={figureRef} className="wkd__fig" style={{ aspectRatio: String(A) }}>
          <span aria-hidden="true" className="wkd__shadow" />
          <div className="wkd__persp" onClick={() => setSide((s) => (s === "project" ? "results" : "project"))}>
            <div className="wkd__spin" data-side={side}>
              <div className="wkd__face">
                <span className="wk-cq"><CardArt p={item} i={index} /><span className="wk-hole" /></span>
              </div>
              <div className="wkd__face wkd__face--back">
                <span className="wk-cq"><ResultsFace p={item} /><span className="wk-hole" /></span>
              </div>
            </div>
          </div>
        </div>
        <div className="wkd__info" data-shown={shown}>
          <p className="wkd__kick">Mission {String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")} · {item.type}</p>
          <h3 id={titleId} className="wkd__name">{item.name}</h3>
          <p className="wkd__sum">{item.summary}</p>
          {item.tags && item.tags.length > 0 && (
            <ul className="wkd__tags">{item.tags.map((t) => <li key={t}>{t}</li>)}</ul>
          )}
          <div role="group" aria-label="Card side" className="wkd__tog">
            {(["project", "results"] as const).map((s) => (
              <button key={s} type="button" aria-pressed={side === s} onClick={() => setSide(s)}>{s === "project" ? "Project" : "Results"}</button>
            ))}
          </div>
          <div className="wkd__cta">
            <a href={contactHref} className="wk__btn wk__btn--p">Start a project like this</a>
            {item.href && <a href={item.href} className="wk__btn wk__btn--g" target="_blank" rel="noopener noreferrer">View live</a>}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/* ------------------------------ the rail ------------------------------ */
function ProjectRail({ items, contactHref, autoplay }: { items: WorkProject[]; contactHref: string; autoplay: boolean }) {
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const count = items.length;
  const stageRef = React.useRef<HTMLDivElement>(null);
  const slots = React.useRef<(HTMLButtonElement | null)[]>([]);
  const hangs = React.useRef<(HTMLSpanElement | null)[]>([]);
  const swings = React.useRef<(HTMLSpanElement | null)[]>([]);
  const turns = React.useRef<(HTMLSpanElement | null)[]>([]);
  const shades = React.useRef<(HTMLSpanElement | null)[]>([]);
  const glints = React.useRef<(HTMLSpanElement | null)[]>([]);
  const sim = React.useRef<Sim>(emptySim());
  const [size, setSize] = React.useState({ width: 0, h: 320, carousel: false });
  const [active, setActive] = React.useState<number | null>(null);
  const [focusIndex, setFocusIndex] = React.useState(0);
  const [openIndex, setOpenIndex] = React.useState<number | null>(null);
  const [lifted, setLifted] = React.useState<number | null>(null);
  const [reduced, setReduced] = React.useState(false);
  const [playing, setPlaying] = React.useState(autoplay);
  const returnFocus = React.useRef<number | null>(null);
  const ptr = React.useRef({ id: -1, index: -1, x: 0, y: 0, moved: false, kind: "", swipe: 0, lastX: 0, lastT: 0, v: 0, mx: 0 });

  const front = size.carousel ? (active ?? 0) : active;
  const live = React.useRef({ active: null as number | null, front: null as number | null, size, reduced, count, openIndex: null as number | null, inView: true });
  live.current = { ...live.current, active, front, size, reduced, count, openIndex };

  const hookLen = hookOf(size.h);
  const railY = 32;
  const stageH = Math.round(railY + hookLen + size.h + 58);
  const w = size.h * A;

  /* reduced motion */
  React.useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    const u = () => setReduced(m.matches);
    u();
    m.addEventListener("change", u);
    return () => m.removeEventListener("change", u);
  }, []);

  /* measure */
  React.useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () => {
      const width = stage.clientWidth;
      if (!width) return;
      const per = A * (count * REST_F + (FRONT_F - REST_F)) + 0.03 * Math.max(0, count - 1);
      const fit = (width - 2 * EDGE) / per;
      const carousel = fit < MIN_RAIL_H;
      const raw = carousel ? Math.min(CAR_H, width * 1.05) : Math.min(MAX_H, fit);
      const h = Math.round(Math.max(200, raw));
      setSize((o) => (Math.abs(o.width - width) < 0.5 && o.carousel === carousel && Math.abs(o.h - h) < 1 ? o : { width, h, carousel }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(stage);
    return () => ro.disconnect();
  }, [count]);

  /* in-view flag (autoplay only runs while visible) */
  React.useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const io = new IntersectionObserver(([e]) => { live.current.inView = e.isIntersecting; }, { threshold: 0.2 });
    io.observe(stage);
    return () => io.disconnect();
  }, []);

  const targets = React.useCallback((h: number, width: number, carousel: boolean, fr: number | null, n: number) => {
    const dw = h * A;
    const feet = Array.from({ length: n }, (_, i) => foot(h, i === fr ? 1 : 0));
    if (carousel) {
      const gap = h * 0.035;
      const c = clamp(fr ?? 0, 0, Math.max(0, n - 1));
      const xs = feet.map(() => 0);
      xs[c] = width / 2;
      for (let i = c + 1; i < n; i++) xs[i] = (xs[i - 1] ?? 0) + ((feet[i - 1] ?? 0) + (feet[i] ?? 0)) / 2 + gap;
      for (let i = c - 1; i >= 0; i--) xs[i] = (xs[i + 1] ?? 0) - ((feet[i + 1] ?? 0) + (feet[i] ?? 0)) / 2 - gap;
      return xs;
    }
    const base = n * dw * REST_F + dw * (FRONT_F - REST_F);
    const rg = clamp((width - 2 * EDGE - base) / Math.max(1, n - 1), h * 0.012, dw * 0.5);
    const total = feet.reduce((a, b) => a + b, 0) + rg * Math.max(0, n - 1);
    let cur = (width - total) / 2;
    return feet.map((f) => { const x = cur + f / 2; cur += f + rg; return x; });
  }, []);

  const retarget = React.useCallback(() => {
    const L = live.current;
    const s = sim.current;
    if (!L.size.width) return;
    const xs = targets(L.size.h, L.size.width, L.size.carousel, L.front, L.count);
    const sw = L.size.carousel ? ptr.current.swipe : 0;
    for (let i = 0; i < L.count; i++) {
      s.tx[i] = (xs[i] ?? 0) + sw;
      s.tturn[i] = i === L.front ? 0 : rest(i);
    }
  }, [targets]);

  const paint = React.useCallback((i: number) => {
    const s = sim.current;
    const { h } = live.current.size;
    const cw = h * A;
    const slot = slots.current[i];
    if (!slot) return;
    const angle = s.turn[i] ?? rest(i);
    const e = prog(angle, i);
    const lift = Math.min(1, e);
    const th = s.swing[i] ?? 0;
    slot.style.transform = `translate3d(${((s.x[i] ?? 0) - cw / 2).toFixed(2)}px,0,0)`;
    const hang = hangs.current[i];
    if (hang) hang.style.transform = `rotate(${(th * HANG).toFixed(3)}deg)`;
    const sw = swings.current[i];
    if (sw) sw.style.transform = `rotate(${(th * (1 - HANG)).toFixed(3)}deg)`;
    const tu = turns.current[i];
    if (tu) tu.style.transform = `perspective(${PERSP}px) rotateY(${angle.toFixed(2)}deg) translateZ(${(LIFT_Z * lift).toFixed(2)}px) scale(${(1 + LIFT_S * e).toFixed(4)})`;
    const sh = shades.current[i];
    if (sh) sh.style.opacity = (1 - lift).toFixed(3);
    const gl = glints.current[i];
    if (gl) {
      gl.style.transform = `translate3d(${(-140 + 290 * lift).toFixed(1)}%,0,0) skewX(-14deg)`;
      gl.style.opacity = (Math.sin(Math.PI * clamp(lift, 0, 1)) * 0.9).toFixed(3);
    }
  }, []);

  const step = React.useCallback((now: number) => {
    const s = sim.current;
    const L = live.current;
    const n = L.count;
    const { h } = L.size;
    const g = (a: number[], i: number) => a[i] ?? 0;
    const dt = s.last ? Math.min(0.1, (now - s.last) / 1000) : 1 / 60;
    s.last = now;
    const spacing = (i: number) => (foot(h, prog(g(s.turn, i), i)) + foot(h, prog(g(s.turn, i + 1), i + 1))) / 2 + h * 0.012;
    for (let i = 0; i < n; i++) s.fx[i] = g(s.x, i);
    const sub = Math.max(2, Math.ceil(dt / 0.017));
    const sdt = dt / sub;
    for (let k = 0; k < sub; k++) {
      for (let i = 0; i < n; i++) {
        const ax = -130 * (g(s.x, i) - g(s.tx, i)) - 2 * Math.sqrt(130) * 0.86 * g(s.vx, i);
        s.vx[i] = g(s.vx, i) + ax * sdt;
        s.x[i] = g(s.x, i) + g(s.vx, i) * sdt;
      }
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < n - 1; i++) {
          const a = g(s.x, i);
          const b = g(s.x, i + 1);
          const ov = spacing(i) - (b - a);
          if (ov <= 0) continue;
          s.x[i] = a - ov / 2;
          s.x[i + 1] = b + ov / 2;
          const va = g(s.vx, i);
          const vb = g(s.vx, i + 1);
          if (va > vb) { const m = (va + vb) / 2; const kk = (va - vb) * 0.12; s.vx[i] = m - kk; s.vx[i + 1] = m + kk; }
        }
      }
      for (let i = 0; i < n; i++) {
        const ta = -150 * (g(s.turn, i) - g(s.tturn, i)) - 2 * Math.sqrt(150) * 0.78 * g(s.vturn, i);
        s.vturn[i] = g(s.vturn, i) + ta * sdt;
        s.turn[i] = g(s.turn, i) + g(s.vturn, i) * sdt;
        const sa = -SWING_K * g(s.swing, i) - SWING_D * g(s.vswing, i) + g(s.acc, i) * COUPLE;
        s.vswing[i] = g(s.vswing, i) + sa * sdt;
        let sw = g(s.swing, i) + g(s.vswing, i) * sdt;
        if (Math.abs(sw) > SWING_MAX) {
          sw = Math.sign(sw) * SWING_MAX;
          if (g(s.vswing, i) * sw > 0) s.vswing[i] = -g(s.vswing, i) * 0.25;
        }
        s.swing[i] = sw;
      }
    }
    for (let i = 0; i < n; i++) {
      const v = (g(s.x, i) - g(s.fx, i)) / dt;
      const a = (v - g(s.fv, i)) / dt;
      s.fv[i] = v;
      s.acc[i] = g(s.acc, i) * 0.5 + clamp(a, -30000, 30000) * 0.5;
    }
    let busy = false;
    for (let i = 0; i < n; i++) {
      paint(i);
      if (Math.abs(g(s.vx, i)) > 0.4 || Math.abs(g(s.x, i) - g(s.tx, i)) > 0.25 || Math.abs(g(s.turn, i) - g(s.tturn, i)) > 0.05 || Math.abs(g(s.vturn, i)) > 0.05 || Math.abs(g(s.swing, i)) > 0.02 || Math.abs(g(s.vswing, i)) > 0.05 || Math.abs(g(s.acc, i)) > 1) busy = true;
    }
    if (busy) s.raf = requestAnimationFrame(step);
    else {
      s.raf = 0; s.last = 0;
      for (let i = 0; i < n; i++) {
        s.x[i] = g(s.tx, i); s.vx[i] = 0;
        s.turn[i] = s.tturn[i] ?? rest(i); s.vturn[i] = 0;
        s.swing[i] = 0; s.vswing[i] = 0; s.acc[i] = 0; s.fv[i] = 0;
        paint(i);
      }
    }
  }, [paint]);

  const kick = React.useCallback(() => {
    const s = sim.current;
    if (live.current.reduced) {
      for (let i = 0; i < live.current.count; i++) {
        s.x[i] = s.tx[i] ?? 0; s.vx[i] = 0; s.turn[i] = s.tturn[i] ?? rest(i); s.vturn[i] = 0;
        s.swing[i] = 0; s.vswing[i] = 0; s.acc[i] = 0; s.fv[i] = 0;
        paint(i);
      }
      return;
    }
    if (!s.raf) { s.last = 0; s.raf = requestAnimationFrame(step); }
  }, [paint, step]);

  const impulse = React.useCallback((i: number, amount: number) => {
    const s = sim.current;
    if (live.current.reduced || i < 0 || i >= live.current.count) return;
    s.vswing[i] = (s.vswing[i] ?? 0) + amount;
    kick();
  }, [kick]);

  const choose = React.useCallback((index: number | null) => {
    const L = live.current;
    if (L.active === index) return;
    L.active = index;
    setActive(index);
  }, []);

  const stop = React.useCallback(() => setPlaying(false), []);

  /* neighbours swing when the front card changes */
  const prevFront = React.useRef<number | null>(null);
  React.useLayoutEffect(() => {
    const old = prevFront.current;
    if (old === front) return;
    prevFront.current = front;
    if (front !== null) { impulse(front - 1, -26); impulse(front + 1, 26); }
    if (old !== null) { impulse(old - 1, 12); impulse(old + 1, -12); }
  }, [front, impulse]);

  /* targets + first placement */
  React.useLayoutEffect(() => {
    if (!size.width) return;
    const s = sim.current;
    const fresh = s.x.length !== count;
    retarget();
    if (fresh || reduced) {
      for (let i = 0; i < count; i++) {
        s.x[i] = s.tx[i] ?? 0; s.vx[i] = 0; s.fx[i] = s.x[i] ?? 0; s.fv[i] = 0; s.acc[i] = 0;
        s.turn[i] = s.tturn[i] ?? rest(i); s.vturn[i] = 0;
        s.swing[i] = s.swing[i] ?? 0; s.vswing[i] = s.vswing[i] ?? 0;
      }
    }
    if (fresh) for (let i = 0; i < count; i++) paint(i);
    kick();
  }, [size, front, count, reduced, retarget, paint, kick]);

  /* entrance: cards swing in one after another */
  const brushed = React.useRef(false);
  React.useEffect(() => {
    if (!size.width || brushed.current || reduced) return;
    brushed.current = true;
    const ts = items.map((_, i) => window.setTimeout(() => impulse(i, 38 - i * 2), 200 + i * 80));
    return () => ts.forEach((t) => window.clearTimeout(t));
  }, [size.width, reduced, items, impulse]);

  React.useEffect(() => () => { cancelAnimationFrame(sim.current.raf); sim.current.raf = 0; }, []);

  /* focus back to the card after the modal closes */
  React.useLayoutEffect(() => {
    if (openIndex !== null || lifted !== null || returnFocus.current === null) return;
    const i = returnFocus.current;
    returnFocus.current = null;
    slots.current[i]?.focus({ preventScroll: true });
  }, [openIndex, lifted]);

  /* autoplay until the visitor interacts */
  React.useEffect(() => {
    if (!playing || reduced || openIndex !== null || count === 0 || !size.width) return;
    let t = window.setTimeout(function adv() {
      if (live.current.inView && !document.hidden) {
        const cur = live.current.active;
        choose(cur === null ? 0 : (cur + 1) % live.current.count);
      }
      t = window.setTimeout(adv, INTERVAL);
    }, active === null ? 1500 : INTERVAL);
    return () => window.clearTimeout(t);
  }, [playing, reduced, openIndex, count, size.width, choose, active]);

  /* modal wiring */
  const open = React.useCallback((i: number) => { stop(); choose(i); setOpenIndex(i); }, [choose, stop]);
  const source = React.useCallback(() => (openIndex === null ? null : turns.current[openIndex]?.getBoundingClientRect() ?? null), [openIndex]);
  const onLift = React.useCallback((l: boolean) => setLifted(l ? openIndex : null), [openIndex]);
  const onDetailClose = React.useCallback(() => {
    const i = openIndex;
    if (i === null) return;
    returnFocus.current = i;
    setOpenIndex(null);
    impulse(i, (i % 2 ? 1 : -1) * 40);
  }, [openIndex, impulse]);

  /* pointer */
  const nearest = (clientX: number, clientY: number) => {
    const stage = stageRef.current;
    if (!stage) return null;
    const box = stage.getBoundingClientRect();
    const x = clientX - box.left;
    const y = clientY - box.top;
    const { h } = live.current.size;
    if (y < railY - 8 || y > railY + hookOf(h) + h + 12) return null;
    const s = sim.current;
    let best: number | null = null;
    let dist = Infinity;
    for (let i = 0; i < live.current.count; i++) {
      const half = foot(h, prog(s.turn[i] ?? 0, i)) / 2 + 4;
      const d = Math.abs(x - (s.x[i] ?? 0));
      if (d < half && d < dist) { best = i; dist = d; }
    }
    return best;
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const hit = nearest(e.clientX, e.clientY);
    ptr.current = { ...ptr.current, id: e.pointerId, index: hit ?? -1, x: e.clientX, y: e.clientY, moved: false, kind: e.pointerType, swipe: 0, lastX: e.clientX, lastT: performance.now(), v: 0 };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const p = ptr.current;
    const stage = stageRef.current;
    const L = live.current;
    const mouseRail = e.pointerType === "mouse" && !L.size.carousel;
    if (p.id === e.pointerId && !mouseRail && stage) {
      const dx = e.clientX - p.x;
      if (!p.moved && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(e.clientY - p.y)) {
        p.moved = true;
        stop();
        stage.setPointerCapture(e.pointerId);
      }
      if (p.moved) {
        const now = performance.now();
        const v = (e.clientX - p.lastX) / Math.max(1, now - p.lastT);
        p.v = p.v * 0.6 + v * 0.4;
        p.lastX = e.clientX; p.lastT = now;
        if (L.size.carousel) { p.swipe = dx; retarget(); kick(); }
      }
      return;
    }
    if (e.pointerType !== "mouse" || L.size.carousel || L.openIndex !== null) return;
    const dxm = e.clientX - p.mx;
    p.mx = e.clientX;
    const hit = nearest(e.clientX, e.clientY);
    if (hit !== null) {
      stop();
      choose(hit);
      impulse(hit, clamp(dxm * 1.1, -28, 28)); // brushing along the rail makes the cards swing
    }
  };

  const finish = (e: React.PointerEvent, cancelled: boolean) => {
    const p = ptr.current;
    if (p.id !== e.pointerId) return;
    const stage = stageRef.current;
    if (stage?.hasPointerCapture(e.pointerId)) stage.releasePointerCapture(e.pointerId);
    ptr.current = { ...p, id: -1 };
    const L = live.current;
    if (p.moved && L.size.carousel) {
      const dx = e.clientX - p.x;
      const cur = L.front ?? 0;
      const adv = Math.abs(dx) > 40 || Math.abs(p.v) > 0.45 ? (dx < 0 ? 1 : -1) : 0;
      ptr.current.swipe = 0;
      choose(clamp(cur + adv, 0, L.count - 1));
      retarget();
      for (let i = 0; i < L.count; i++) impulse(i, clamp(-p.v * 22, -30, 30));
      kick();
      return;
    }
    if (cancelled || p.moved || p.index < 0) return;
    if (Math.abs(e.clientX - p.x) > 6 || Math.abs(e.clientY - p.y) > 6) return;
    stop();
    const cur = L.front;
    if ((p.kind !== "mouse" || L.size.carousel) && cur !== p.index) choose(p.index);
    else open(p.index);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key) || count === 0) return;
    e.preventDefault();
    stop();
    const from = active ?? focusIndex;
    const next = e.key === "Home" ? 0 : e.key === "End" ? count - 1 : clamp(from + (e.key === "ArrowRight" ? 1 : -1), 0, count - 1);
    setFocusIndex(next);
    choose(next);
    slots.current[next]?.focus({ preventScroll: true });
  };

  const cur = front === null ? null : items[front];
  const hint = size.carousel ? "Swipe to browse · tap a project to see its results" : "Hover a project to pull it off the rail · click to see its results";

  return (
    <div className="wk__rail">
      <div className="wk__planet" aria-hidden="true" />
      <div className="wk__orbit" aria-hidden="true" />

      <div
        ref={stageRef}
        className="wk__stage"
        data-ready={size.width > 0}
        role="group"
        aria-roledescription="project rail"
        aria-label="Our projects"
        style={{ height: stageH } as React.CSSProperties}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => finish(e, false)}
        onPointerCancel={(e) => finish(e, true)}
        onPointerLeave={(e) => { if (e.pointerType === "mouse" && ptr.current.id < 0 && !live.current.size.carousel && !document.activeElement?.matches("[data-deck]:focus-visible")) choose(null); }}
        onKeyDown={onKeyDown}
      >
        <div aria-hidden="true" className="wk__labels">
          <span>Hangar · Bay 01</span>
          <span><i />{count} missions docked</span>
        </div>
        <div aria-hidden="true" className="wk__bar" style={{ top: railY - 5 }}>
          <span className="wk__bracket wk__bracket--l" />
          <span className="wk__bracket wk__bracket--r" />
        </div>

        {items.map((p, i) => {
          const facing = front === i;
          return (
            <button
              key={p.id}
              ref={(n) => { slots.current[i] = n; }}
              type="button"
              data-deck={i}
              data-front={facing || undefined}
              tabIndex={i === (front ?? focusIndex) ? 0 : -1}
              aria-label={`${p.name}, ${p.type}. ${p.metrics.map((m) => `${m.l} ${m.v}`).join(", ")}.`}
              aria-describedby={`${uid}-cap`}
              aria-pressed={facing}
              className="wk__slot"
              style={{ "--i": i, top: railY, width: w, height: hookLen + size.h, zIndex: facing ? 30 : 10 + i, transform: `translate3d(${((sim.current.x[i] ?? 0) - w / 2).toFixed(2)}px,0,0)` } as React.CSSProperties}
              onFocus={() => { setFocusIndex(i); if (ptr.current.id < 0) { stop(); choose(i); } }}
              onClick={(e) => { if (e.detail === 0) open(i); }}
            >
              <span ref={(n) => { hangs.current[i] = n; }} className="wk__hang">
                <span className="wk__hook" style={{ height: hookLen + HOLE }} />
                <span ref={(n) => { swings.current[i] = n; }} className="wk__swing" style={{ top: hookLen, height: size.h, visibility: lifted === i ? "hidden" : undefined }}>
                  <span ref={(n) => { turns.current[i] = n; }} className="wk__turn" style={{ transform: `perspective(${PERSP}px) rotateY(${rest(i)}deg)` }}>
                    <span className="wk-cq">
                      <CardArt p={p} i={i} />
                      <span ref={(n) => { shades.current[i] = n; }} className="wk-shade" aria-hidden="true" />
                      <span className="wk-glintbox" aria-hidden="true"><span ref={(n) => { glints.current[i] = n; }} className="wk-glint" /></span>
                      <span className="wk-hole" aria-hidden="true" />
                    </span>
                  </span>
                </span>
              </span>
              <span aria-hidden="true" className="wk__open" style={{ top: hookLen + size.h + 14 }}>View results</span>
            </button>
          );
        })}
      </div>

      {size.carousel && count > 1 && (
        <div className="wk__pager" role="group" aria-label="Choose project">
          {items.map((p, i) => (
            <button key={p.id} type="button" tabIndex={-1} aria-label={p.name} aria-current={front === i} data-on={front === i} onClick={() => { stop(); choose(i); }} />
          ))}
        </div>
      )}

      <div id={`${uid}-cap`} className="wk__cap" aria-live="polite">
        {cur ? (
          <>
            <p className="wk__cap-name">{cur.name} <span>· {cur.type}</span></p>
            <ul className="wk__cap-stats">
              {cur.metrics.map((m) => (
                <li key={m.l}><em>{m.l}</em><b>{m.v}</b></li>
              ))}
            </ul>
          </>
        ) : (
          <p className="wk__cap-hint">{hint}</p>
        )}
      </div>

      {openIndex !== null && items[openIndex] && (
        <Detail
          uid={uid}
          item={items[openIndex]}
          index={openIndex}
          total={count}
          reduced={reduced}
          contactHref={contactHref}
          source={source}
          onLift={onLift}
          onClose={onDetailClose}
        />
      )}
    </div>
  );
}

/* ------------------------------ hero ------------------------------ */
export default function WorkHero({ projects = DEFAULT_PROJECTS, projectsHref = "#projects", contactHref = "/Contact", railSide = "right", autoplay = true }: Props) {
  const rootRef = React.useRef<HTMLElement>(null);

  React.useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const io = new IntersectionObserver(([e]) => { root.dataset.paused = e.isIntersecting ? "false" : "true"; }, { threshold: 0.01 });
    io.observe(root);
    return () => io.disconnect();
  }, []);

  let n = 0;

  return (
    <section ref={rootRef} className="wk" aria-labelledby="wk-title" data-paused="false" data-side={railSide}>
      <style>{css}</style>
      <Stars />
      <span className="wk__meteor wk__meteor--1" aria-hidden="true" />
      <span className="wk__meteor wk__meteor--2" aria-hidden="true" />

      <div className="wk__layout">
        <div className="wk__copy">
          <p className="wk__pill"><i />Our work</p>
          <h1 id="wk-title" className="wk__h1">
            {LINES.map((ln, li) => (
              <span key={li} className="wk__line">
                {ln.words.map((t) => {
                  const d = 120 + n++ * 90;
                  return (
                    <React.Fragment key={t}>
                      <span className={`wk__w wk__w--${ln.kind}`}>
                        <span style={{ "--d": `${d}ms` } as React.CSSProperties}>{t}</span>
                      </span>{" "}
                    </React.Fragment>
                  );
                })}
              </span>
            ))}
          </h1>
          <p className="wk__sub">Real projects for real businesses, and the results they delivered.</p>
          <div className="wk__cta">
            <a href={projectsHref} className="wk__btn wk__btn--p">
              <span>View all projects</span>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </a>
            <a href={contactHref} className="wk__btn wk__btn--g">Start your project</a>
          </div>
        </div>

        <ProjectRail items={projects} contactHref={contactHref} autoplay={autoplay} />
      </div>
    </section>
  );
}

/* ------------------------------ styles ------------------------------ */
const css = `
.wk{
  --blue:#2b8cff; --blue-soft:#7bbcff; --silver:#dfe8f6; --silver-dim:#9fb0c9; --pad:clamp(20px,4.5vw,72px);
  position:relative; overflow:hidden; isolation:isolate; min-height:100vh; min-height:100svh;
  display:flex; align-items:center;
  padding:clamp(100px,14vh,150px) 0 clamp(48px,8vh,90px);
  color:var(--silver); font-family:'Manrope',system-ui,-apple-system,'Segoe UI',sans-serif;
  background:linear-gradient(180deg,#03050f,#000 70%);
}
.wk *,.wk *::before,.wk *::after{box-sizing:border-box}
.wk__stars{position:absolute;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none}
.wk__meteor{position:absolute;z-index:-1;width:130px;height:1.5px;border-radius:2px;pointer-events:none;opacity:0;
  background:linear-gradient(90deg,#fff,rgba(123,188,255,.6) 40%,transparent);animation:wk-meteor 9s linear infinite}
.wk__meteor--1{top:9%;left:66%;animation-delay:2.5s}
.wk__meteor--2{top:34%;left:92%;width:90px;animation-delay:6.5s}

.wk__layout{
  width:100%;max-width:1440px;margin:0 auto;padding:0 var(--pad);
  display:grid;grid-template-columns:minmax(0,.98fr) minmax(0,1.02fr);align-items:center;gap:clamp(28px,3.5vw,64px);
}
.wk[data-side="left"] .wk__rail{order:-1}

/* ---- copy ---- */
.wk__copy{min-width:0}
.wk__pill{display:inline-flex;align-items:center;gap:10px;margin:0 0 clamp(18px,2.6vw,30px);padding:10px 20px;border-radius:999px;font-size:14px;font-weight:700;color:#dbe8ff;
  border:1px solid rgba(43,140,255,.55);background:rgba(8,16,44,.6);box-shadow:0 0 24px -8px rgba(43,140,255,.6);animation:wk-up .8s .05s cubic-bezier(.2,.7,.2,1) both}
.wk__pill i{width:9px;height:9px;border-radius:50%;background:#3da5ff;box-shadow:0 0 10px #2b8cff;animation:wk-pulse 1.8s ease-in-out infinite}
.wk__h1{margin:0 0 clamp(16px,2.2vw,26px);font-weight:800;letter-spacing:-.04em;line-height:1.03;font-size:clamp(2.7rem,4.6vw,4.8rem)}
.wk__line{display:block}
.wk__w{display:inline-block;overflow:hidden;vertical-align:top;padding-bottom:.14em;margin-bottom:-.14em}
.wk__w>span{display:inline-block;animation:wk-rise .9s cubic-bezier(.2,.8,.2,1) both;animation-delay:var(--d)}
.wk__w--a>span{background:linear-gradient(180deg,#fff,#a9b8d6);-webkit-background-clip:text;background-clip:text;color:transparent}
.wk__w--b>span{background:linear-gradient(100deg,#7bbcff,#2b8cff 55%,#4f6dff);-webkit-background-clip:text;background-clip:text;color:transparent}
.wk__sub{margin:0 0 clamp(24px,3vw,36px);max-width:34em;font-size:clamp(1rem,1.5vw,1.3rem);line-height:1.6;color:var(--silver-dim);animation:wk-up .9s .8s cubic-bezier(.2,.7,.2,1) both}
.wk__cta{display:flex;flex-wrap:wrap;gap:14px;animation:wk-up .9s .95s cubic-bezier(.2,.7,.2,1) both}
.wk__btn{
  position:relative;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;gap:10px;
  padding:18px 32px;border-radius:999px;font-weight:700;font-size:16px;color:#fff;text-decoration:none;
  transition:transform .25s ease,box-shadow .25s ease,border-color .25s ease;
}
.wk__btn:active{transform:scale(.97)}
.wk__btn--p{background:linear-gradient(180deg,#3b97ff,#1c63d6);box-shadow:0 0 0 1px rgba(123,188,255,.35) inset,0 12px 40px -10px rgba(43,140,255,.8),0 0 36px -8px rgba(43,140,255,.55)}
.wk__btn--p::after{content:"";position:absolute;top:0;left:-60%;width:40%;height:100%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.35),transparent);transform:skewX(-20deg);animation:wk-shine 3.8s 1.8s ease-in-out infinite}
.wk__btn--p svg{transition:transform .25s ease}
.wk__btn--g{background:rgba(6,11,31,.7);border:1px solid rgba(43,140,255,.55);box-shadow:0 0 30px -12px rgba(43,140,255,.6)}
@media (hover:hover){
  .wk__btn--p:hover{transform:translateY(-3px)}
  .wk__btn--p:hover svg{transform:translateX(4px)}
  .wk__btn--g:hover{transform:translateY(-3px);border-color:var(--blue-soft)}
}

/* ---- hangar (rail column) ---- */
.wk__rail{position:relative;min-width:0;margin-right:calc(-1*var(--pad));animation:wk-fade 1s .5s ease both}
.wk[data-side="left"] .wk__rail{margin-right:0;margin-left:calc(-1*var(--pad))}
.wk__planet{
  position:absolute;right:-2%;bottom:10%;width:34%;aspect-ratio:1;border-radius:50%;pointer-events:none;z-index:-1;opacity:.55;
  background:radial-gradient(circle at 30% 26%,rgba(160,205,255,.55),rgba(30,80,200,.38) 34%,rgba(6,14,44,.5) 62%,transparent 72%);
  box-shadow:inset -14px -10px 30px rgba(0,0,10,.6);
}
.wk__planet::after{content:"";position:absolute;left:-42%;right:-42%;top:50%;height:34%;margin-top:-17%;border-radius:50%;
  border:1px solid rgba(123,188,255,.32);border-bottom-color:rgba(190,225,255,.5);transform:rotate(-20deg)}
.wk__orbit{
  position:absolute;left:50%;top:46%;width:90%;aspect-ratio:1;margin:-45% 0 0 -45%;border-radius:50%;pointer-events:none;z-index:-1;
  border:1px dashed rgba(123,188,255,.14);animation:wk-spin 80s linear infinite;
}
.wk__orbit::after{content:"";position:absolute;top:-4px;left:50%;width:8px;height:8px;margin-left:-4px;border-radius:50%;background:#bfe0ff;box-shadow:0 0 12px #2b8cff}
.wk__stage{position:relative;width:100%;overflow-x:clip;touch-action:pan-y;user-select:none;-webkit-user-select:none;opacity:0;transition:opacity .4s ease}
.wk__stage[data-ready="true"]{opacity:1}
.wk__labels{position:absolute;left:44px;right:44px;top:2px;display:flex;justify-content:space-between;pointer-events:none;
  font-size:10px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:rgba(159,176,201,.7)}
.wk__labels i{display:inline-block;width:6px;height:6px;margin-right:8px;border-radius:50%;background:#3ddc97;box-shadow:0 0 8px #3ddc97;animation:wk-pulse 2s ease-in-out infinite}
.wk__bar{
  position:absolute;left:0;right:0;height:10px;z-index:5;pointer-events:none;border-radius:999px;
  background:linear-gradient(180deg,#8aa0c6 0%,#4a5f86 28%,#27375a 62%,#101a33 100%);
  box-shadow:0 1px 0 rgba(255,255,255,.14),0 10px 22px -6px rgba(0,0,0,.9);
}
.wk__bar::before{content:"";position:absolute;left:36px;right:36px;bottom:1.5px;height:3px;opacity:.7;
  background:radial-gradient(circle,#7bbcff 0 1.2px,transparent 1.8px) 0 0/32px 3px repeat-x;animation:wk-blink 3.2s ease-in-out infinite}
.wk__bar::after{content:"";position:absolute;left:10px;right:10px;top:2px;height:1px;border-radius:1px;background:rgba(255,255,255,.35)}
.wk__bracket{position:absolute;top:-6px;width:14px;height:22px;border-radius:3px;background:linear-gradient(90deg,#8aa0c6,#3d5078 60%,#1a2744);box-shadow:0 3px 8px rgba(0,0,0,.6)}
.wk__bracket::after{content:"";position:absolute;left:50%;top:4px;width:5px;height:5px;margin-left:-2.5px;border-radius:50%;animation:wk-blink 2.2s ease-in-out infinite}
.wk__bracket--l{left:8px}.wk__bracket--l::after{background:#ff6b6b;box-shadow:0 0 8px #ff6b6b}
.wk__bracket--r{right:8px}.wk__bracket--r::after{background:#3ddc97;box-shadow:0 0 8px #3ddc97;animation-delay:1.1s}
.wk__slot{position:absolute;left:0;margin:0;padding:0;border:0;background:none;color:inherit;cursor:pointer;outline:none;will-change:transform;-webkit-tap-highlight-color:transparent}
.wk__slot:focus-visible .wk-art{outline:2px solid var(--blue-soft);outline-offset:3px}
.wk__hang{position:absolute;inset:0;transform-origin:50% 0;display:block}
.wk__hook{position:absolute;left:50%;top:0;width:3px;margin-left:-1.5px;border-radius:2px;background:linear-gradient(90deg,#3d5078,#cfe6ff 45%,#5d739c);box-shadow:0 0 8px rgba(123,188,255,.5)}
.wk__hook::before{content:"";position:absolute;left:50%;top:-3px;width:7px;height:7px;margin-left:-3.5px;border-radius:50%;background:#7bbcff;box-shadow:0 0 8px #2b8cff;animation:wk-blink 2.6s ease-in-out infinite;animation-delay:calc(var(--i) * .35s)}
.wk__swing{position:absolute;left:0;width:100%;transform-origin:50% ${HOLE}px;display:block}
.wk__turn{position:absolute;inset:0;transform-origin:50% ${HOLE}px;display:block}
.wk__open{
  position:absolute;left:50%;transform:translateX(-50%);padding:7px 13px;border-radius:999px;white-space:nowrap;pointer-events:none;
  font-size:10px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:#fff;background:linear-gradient(180deg,#3b97ff,#1c63d6);
  box-shadow:0 8px 22px -6px rgba(43,140,255,.8);opacity:0;transition:opacity .2s ease;
}
.wk__slot[data-front] .wk__open{opacity:1}

/* ---- card faces (sizes use cqw so they scale with the card) ---- */
.wk-cq{position:absolute;inset:0;display:block;container-type:inline-size}
.wk-art{position:absolute;inset:0;display:flex;flex-direction:column;gap:4cqw;padding:15cqw 5cqw 6cqw;border-radius:7cqw;overflow:hidden;
  background:linear-gradient(165deg,#0e1a40,#060b1f 62%,#04081a);border:1px solid rgba(123,188,255,.24);
  box-shadow:0 18px 40px -16px rgba(0,0,0,.95);transition:box-shadow .3s ease,border-color .3s ease}
.wk__slot[data-front] .wk-art{border-color:rgba(123,188,255,.65);box-shadow:0 22px 50px -14px rgba(0,0,0,.95),0 0 34px -6px rgba(43,140,255,.7)}
.wk-screen{position:relative;flex:1;min-height:0;display:block;border-radius:4.5cqw;overflow:hidden;
  background:#050a1e;background:radial-gradient(90% 70% at 42% 48%,color-mix(in oklab,var(--c1) 50%,#030614),#030614 78%)}
.wk-screen::before,.wk-screen::after{content:"";position:absolute;bottom:2.5cqw;width:6cqw;height:6cqw;pointer-events:none;border:0 solid rgba(123,188,255,.65)}
.wk-screen::before{left:2.5cqw;border-left-width:.6cqw;border-bottom-width:.6cqw}
.wk-screen::after{right:2.5cqw;border-right-width:.6cqw;border-bottom-width:.6cqw}
.wk-sky{position:absolute;inset:0;pointer-events:none;
  background:
    radial-gradient(circle 1.3px at 14% 18%,#fff 90%,transparent),
    radial-gradient(circle 1px at 78% 12%,rgba(255,255,255,.9) 90%,transparent),
    radial-gradient(circle 1.4px at 62% 34%,#cfe6ff 90%,transparent),
    radial-gradient(circle 1px at 22% 66%,rgba(255,255,255,.8) 90%,transparent),
    radial-gradient(circle 1.2px at 86% 72%,#fff 90%,transparent),
    radial-gradient(circle 1px at 48% 88%,rgba(255,255,255,.85) 90%,transparent),
    radial-gradient(circle 1px at 8% 90%,#cfe6ff 90%,transparent)}
.wk-art__type{position:absolute;left:3.5cqw;top:3.5cqw;z-index:1;display:inline-flex;align-items:center;padding:1.6cqw 3cqw;border-radius:99px;font-size:5.4cqw;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#fff;background:rgba(2,6,20,.55)}
.wk-art__type i{display:block;width:2cqw;height:2cqw;margin-right:2cqw;border-radius:50%;background:#7bbcff;box-shadow:0 0 3cqw #2b8cff}
.wk-shot{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none}
.wk-planet{position:absolute;left:42%;top:50%;width:48%;aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%;
  background:radial-gradient(circle at 32% 28%,#fff 0,var(--c2) 16%,var(--c1) 56%,#030614 100%);
  box-shadow:inset -9cqw -7cqw 13cqw rgba(0,0,12,.8),0 0 12cqw -2cqw var(--c2)}
.wk-ringp{position:absolute;left:-34%;right:-34%;top:50%;height:36%;margin-top:-18%;border-radius:50%;border:.9cqw solid rgba(255,255,255,.3);border-bottom-color:rgba(255,255,255,.85);transform:rotate(-18deg);box-shadow:0 0 5cqw rgba(123,188,255,.45)}
.wk-planet--moon{left:46%;width:38%;
  background:radial-gradient(circle at 30% 34%,rgba(0,0,0,.24) 0 8%,transparent 9%),radial-gradient(circle at 62% 60%,rgba(0,0,0,.2) 0 11%,transparent 12%),radial-gradient(circle at 44% 80%,rgba(0,0,0,.2) 0 6%,transparent 7%),radial-gradient(circle at 32% 28%,#fff 0,var(--c2) 20%,var(--c1) 70%,#030614 100%)}
.wk-orbit-ln{position:absolute;left:42%;top:50%;width:86%;height:44%;transform:translate(-50%,-50%) rotate(-22deg);border-radius:50%;border:.5cqw dashed rgba(255,255,255,.35)}
.wk-sat{position:absolute;left:73%;top:36%;width:3.4cqw;height:3.4cqw;border-radius:50%;background:#fff;box-shadow:0 0 4cqw 1cqw var(--c2)}
.wk__slot[data-front] .wk-sat{animation:wk-blink 1.6s ease-in-out infinite}
.wk-galaxy{position:absolute;left:42%;top:50%;width:70%;aspect-ratio:1;transform:translate(-50%,-50%) rotate(-24deg) scaleY(.52)}
.wk-galaxy i{position:absolute;inset:0;display:block;border-radius:50%;
  background:conic-gradient(from 0deg,transparent 0,rgba(255,255,255,.9) 8%,transparent 24%,var(--c2) 40%,transparent 56%,rgba(255,255,255,.8) 72%,transparent 90%);
  -webkit-mask:radial-gradient(circle,#000 0,rgba(0,0,0,.75) 35%,transparent 70%);mask:radial-gradient(circle,#000 0,rgba(0,0,0,.75) 35%,transparent 70%)}
.wk-galaxy::after{content:"";position:absolute;left:50%;top:50%;width:26%;aspect-ratio:1;border-radius:50%;transform:translate(-50%,-50%);background:radial-gradient(circle,#fff,rgba(255,255,255,0) 70%)}
.wk__slot[data-front] .wk-galaxy i{animation:wk-turn 16s linear infinite}
.wk-art__foot{display:flex;flex-direction:column;align-items:flex-start;gap:2.4cqw}
.wk-art__name{font-size:8.2cqw;font-weight:800;line-height:1.1;letter-spacing:-.02em;color:#fff}
.wk-art__chip{padding:1.6cqw 3.4cqw;border-radius:99px;font-size:6.2cqw;font-weight:800;color:#bfe0ff;background:rgba(43,140,255,.16);border:1px solid rgba(123,188,255,.38)}
.wk-shade{position:absolute;inset:0;border-radius:7cqw;pointer-events:none;background:linear-gradient(90deg,rgba(0,0,0,.52),rgba(0,0,0,.22) 50%,rgba(0,0,0,.08))}
.wk-glintbox{position:absolute;inset:0;border-radius:7cqw;overflow:hidden;pointer-events:none}
.wk-glint{position:absolute;top:0;bottom:0;left:0;width:70%;opacity:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.4) 50%,transparent)}
.wk-hole{position:absolute;left:50%;top:${HOLE}px;width:9px;height:9px;margin:-4.5px 0 0 -4.5px;border-radius:50%;background:#02040d;box-shadow:0 0 0 2px #8ea4c8,0 0 0 3px rgba(255,255,255,.22)}

.wk-res{position:absolute;inset:0;display:flex;flex-direction:column;gap:5cqw;padding:16cqw 8cqw 7cqw;border-radius:7cqw;overflow:hidden;
  background:linear-gradient(165deg,#0e1a40,#060b1f 62%,#04081a);border:1px solid rgba(123,188,255,.4);box-shadow:0 0 40px -10px rgba(43,140,255,.6)}
.wk-res::before{content:"";position:absolute;right:-30cqw;top:-30cqw;width:80cqw;height:80cqw;border-radius:50%;background:radial-gradient(circle,var(--c2),transparent 65%);opacity:.22}
.wk-res__k{position:relative;font-size:6cqw;font-weight:800;letter-spacing:.2em;text-transform:uppercase;color:var(--blue-soft)}
.wk-res__row{position:relative;display:grid;gap:1.4cqw}
.wk-res__l{font-size:6.2cqw;font-weight:700;color:var(--silver-dim)}
.wk-res__v{font-size:16cqw;line-height:1;font-weight:800;letter-spacing:-.04em;background:linear-gradient(100deg,#fff,#7bbcff 70%,#4f6dff);-webkit-background-clip:text;background-clip:text;color:transparent}
.wk-res__bar{display:block;height:1.6cqw;border-radius:2cqw;background:rgba(159,176,201,.16);overflow:hidden}
.wk-res__bar i{display:block;height:100%;border-radius:2cqw;background:linear-gradient(90deg,var(--c1),var(--c2));transform:scaleX(0);transform-origin:left;transition:transform 1s cubic-bezier(.2,.8,.2,1)}
.wk-res__n{position:relative;margin-top:auto;font-size:6.4cqw;font-weight:700;color:var(--silver-dim)}

/* ---- caption ---- */
.wk__cap{min-height:64px;padding:18px 0 0;text-align:center}
.wk__cap-hint{margin:0;font-size:13px;color:var(--silver-dim);letter-spacing:.02em}
.wk__cap-name{margin:0 0 10px;font-size:15px;font-weight:700;color:#fff}
.wk__cap-name span{color:var(--silver-dim);font-weight:600}
.wk__cap-stats{list-style:none;margin:0;padding:0;display:flex;justify-content:center;flex-wrap:wrap;gap:10px}
.wk__cap-stats li{display:flex;align-items:baseline;gap:8px;padding:7px 14px;border-radius:999px;border:1px solid rgba(123,188,255,.25);background:rgba(43,140,255,.08)}
.wk__cap-stats em{font-style:normal;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--silver-dim)}
.wk__cap-stats b{font-size:14px;color:#cfe6ff}
.wk__pager{display:flex;justify-content:center;gap:6px;margin-top:2px}
.wk__pager button{position:relative;height:6px;width:6px;padding:0;border:0;border-radius:99px;background:rgba(223,232,246,.25);cursor:pointer;transition:width .3s ease,background-color .3s ease}
.wk__pager button[data-on="true"]{width:24px;background:var(--blue-soft)}

/* ---- detail modal ---- */
.wkd{--blue:#2b8cff;--blue-soft:#7bbcff;--silver:#dfe8f6;--silver-dim:#9fb0c9;position:fixed;inset:0;z-index:60;display:flex;overflow-y:auto;padding:20px;color:var(--silver);font-family:'Manrope',system-ui,-apple-system,'Segoe UI',sans-serif}
.wkd *,.wkd *::before,.wkd *::after{box-sizing:border-box}
.wkd__bg{position:fixed;inset:0;background:radial-gradient(ellipse at 50% 35%,rgba(10,20,50,.96),rgba(0,0,0,.98));opacity:0;transition:opacity .3s ease}
.wkd[data-shown="true"] .wkd__bg{opacity:1}
.wkd__x{position:fixed;top:14px;right:14px;z-index:3;display:inline-flex;align-items:center;gap:8px;padding:8px 14px;border-radius:999px;border:1px solid rgba(123,188,255,.3);background:rgba(6,11,31,.8);color:var(--silver);font:600 12px 'Manrope',system-ui,sans-serif;cursor:pointer}
.wkd__x:focus-visible,.wkd__tog button:focus-visible{outline:2px solid var(--blue-soft);outline-offset:2px}
.wkd__in{position:relative;display:grid;grid-template-columns:auto minmax(0,1fr);gap:clamp(24px,5vw,64px);align-items:center;width:100%;max-width:880px;margin:auto}
.wkd__fig{position:relative;height:min(68svh,580px);transform-origin:top center}
.wkd__shadow{position:absolute;inset:6% -8% -4% 8%;border-radius:8%;background:rgba(43,140,255,.25);filter:blur(34px)}
.wkd__persp{position:absolute;inset:0;perspective:1200px;cursor:pointer}
.wkd__spin{position:absolute;inset:0;transform-style:preserve-3d;transition:transform .95s cubic-bezier(.3,.9,.3,1)}
.wkd__spin[data-side="results"]{transform:rotateY(180deg)}
.wkd__face{position:absolute;inset:0;-webkit-backface-visibility:hidden;backface-visibility:hidden}
.wkd__face--back{transform:rotateY(180deg)}
.wkd__spin[data-side="results"] .wk-res__bar i{transform:scaleX(var(--p));transition-delay:.55s}
.wkd__info{display:flex;flex-direction:column;gap:14px;min-width:0;opacity:0;transform:translateY(8px);transition:opacity .5s .15s ease,transform .5s .15s ease}
.wkd__info[data-shown="true"]{opacity:1;transform:none}
.wkd__kick{margin:0;font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:var(--silver-dim);font-weight:700}
.wkd__name{margin:0;font-size:clamp(1.6rem,4vw,2.6rem);font-weight:800;letter-spacing:-.03em;line-height:1.08;color:#fff}
.wkd__sum{margin:0;font-size:15px;line-height:1.65;color:var(--silver-dim)}
.wkd__tags{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:8px}
.wkd__tags li{padding:5px 12px;border-radius:999px;font-size:11.5px;color:var(--silver-dim);border:1px solid rgba(159,176,201,.25)}
.wkd__tog{display:inline-flex;align-self:flex-start;padding:4px;border-radius:999px;border:1px solid rgba(159,176,201,.25)}
.wkd__tog button{padding:8px 16px;border:0;border-radius:999px;background:none;color:var(--silver-dim);font:700 12px 'Manrope',system-ui,sans-serif;cursor:pointer;transition:background-color .2s ease,color .2s ease}
.wkd__tog button[aria-pressed="true"]{background:var(--blue);color:#fff}
.wkd__cta{display:flex;flex-wrap:wrap;gap:10px;margin-top:4px}
.wkd .wk__btn{position:relative;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;padding:14px 24px;border-radius:999px;font-size:14px;font-weight:700;color:#fff;text-decoration:none}
.wkd .wk__btn--p{background:linear-gradient(180deg,#3b97ff,#1c63d6);box-shadow:0 12px 30px -10px rgba(43,140,255,.8)}
.wkd .wk__btn--g{background:rgba(6,11,31,.7);border:1px solid rgba(43,140,255,.55)}

/* ---- keyframes (transform / opacity only) ---- */
@keyframes wk-rise{from{transform:translate3d(0,112%,0)}to{transform:none}}
@keyframes wk-up{from{opacity:0;transform:translate3d(0,22px,0)}to{opacity:1;transform:none}}
@keyframes wk-fade{from{opacity:0}to{opacity:1}}
@keyframes wk-shine{0%{left:-60%}35%,100%{left:140%}}
@keyframes wk-pulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.45;transform:scale(.8)}}
@keyframes wk-blink{0%,100%{opacity:1}50%{opacity:.25}}
@keyframes wk-spin{to{transform:rotate(360deg)}}
@keyframes wk-turn{to{transform:rotate(360deg)}}
@keyframes wk-meteor{
  0%{opacity:0;transform:translate3d(0,0,0) rotate(-28deg)}
  1.5%{opacity:1}
  7%,100%{opacity:0;transform:translate3d(-420px,223px,0) rotate(-28deg)}
}
.wk[data-paused="true"] *,.wk[data-paused="true"] *::before,.wk[data-paused="true"] *::after{animation-play-state:paused!important}

/* ---- responsive ---- */
@media (max-width:1024px){
  .wk{align-items:flex-start}
  .wk__layout{grid-template-columns:minmax(0,1fr);gap:36px}
  .wk[data-side="left"] .wk__rail{order:0}
  .wk__rail,.wk[data-side="left"] .wk__rail{margin-left:0;margin-right:0}
  .wk__h1{font-size:clamp(2.7rem,8vw,5rem)}
  .wk__labels{left:36px;right:36px}
}
@media (max-width:720px){
  .wkd{padding:64px 18px 24px}
  .wkd__in{grid-template-columns:1fr;justify-items:center;gap:26px}
  .wkd__fig{height:min(50svh,430px)}
  .wkd__info{width:100%;max-width:440px}
}
@media (max-width:560px){
  .wk{padding-top:92px}
  .wk__cta{flex-direction:column}
  .wk__btn{width:100%;padding:17px 24px}
  .wk__cap-stats li{padding:6px 11px}
  .wk__meteor{display:none}
}
@media (prefers-reduced-motion:reduce){
  .wk *,.wk *::before,.wk *::after,.wkd *{animation:none!important;transition:none!important}
}

/* ====================================================================
   MOBILE: touch, scrolling and performance.
   Everything below sits inside media queries, so the desktop view is untouched.
   ==================================================================== */

/* ---------- tablets and phones ---------- */
@media (max-width:1024px){
  .wk{-webkit-tap-highlight-color:transparent;-webkit-text-size-adjust:100%;text-size-adjust:100%}
  .wk a,.wk button{touch-action:manipulation}
  .wk__stage{touch-action:pan-y}

  /* no endless decorative animations while the user scrolls */
  .wk__meteor{display:none}
  .wk__orbit{animation:none}
  .wk__btn--p::after{display:none;animation:none}
  .wk__hook::before,.wk__bar::before,.wk__bracket::after,.wk__labels i,.wk__pill i{animation:none}

  /* lighter paint */
  .wk__planet{opacity:.4;box-shadow:none}
  .wk__pill{box-shadow:0 0 14px -8px rgba(43,140,255,.6)}
  .wk__btn--p{box-shadow:0 0 0 1px rgba(123,188,255,.35) inset,0 8px 22px -10px rgba(43,140,255,.8)}
  .wk__btn--g{box-shadow:none}
  .wk-art{box-shadow:0 10px 22px -12px rgba(0,0,0,.95)}
  .wk__slot[data-front] .wk-art{box-shadow:0 12px 26px -12px rgba(0,0,0,.95),0 0 18px -6px rgba(43,140,255,.7)}
  .wk-planet{box-shadow:inset -9cqw -7cqw 13cqw rgba(0,0,12,.8)}
  .wk__bar{box-shadow:0 1px 0 rgba(255,255,255,.14),0 6px 12px -6px rgba(0,0,0,.9)}
  .wk__hook{box-shadow:none}
  .wk__slot[data-front] .wk-galaxy i{animation:none}

  /* modal */
  .wkd{overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y}
  .wkd__shadow{filter:none;background:radial-gradient(closest-side,rgba(43,140,255,.28),transparent 100%)}
  .wkd__x{min-height:44px;padding:8px 16px;top:calc(10px + env(safe-area-inset-top,0px))}
  .wkd__tog button{min-height:40px}
  .wkd .wk__btn{min-height:48px}

  /* bigger touch area for the carousel dots */
  .wk__pager{gap:10px}
  .wk__pager button::before{content:"";position:absolute;inset:-14px -6px}
}

/* ---------- touch screens: no sticky hover effects ---------- */
@media (hover:none){
  .wk__btn:active{opacity:.88}
}

/* ---------- phones ---------- */
@media (max-width:560px){
  .wk{padding-bottom:44px}
  .wk__layout{gap:28px}
  .wk__labels{left:30px;right:30px;letter-spacing:.12em}
  .wk__cap{padding-top:14px}
  .wk__cap-hint{padding:0 12px}
  .wkd{padding:68px 16px calc(24px + env(safe-area-inset-bottom,0px))}
}

/* ---------- small phones ---------- */
@media (max-width:400px){
  .wk{--pad:18px}
  .wk__h1{font-size:2.35rem}
  .wk__pill{font-size:13px;padding:9px 16px}
  .wk__sub{font-size:1rem}
  .wk__labels{font-size:9px;left:26px;right:26px}
  .wk__cap-name{font-size:14px}
  .wk__cap-stats li{padding:5px 10px}
  .wk__cap-stats b{font-size:13px}
}

/* ---------- short landscape phones ---------- */
@media (max-width:1024px) and (orientation:landscape) and (max-height:520px){
  .wk{min-height:auto;padding-top:80px;padding-bottom:40px}
  .wkd{padding:56px 18px 16px}
  .wkd__fig{height:min(76svh,420px)}
}
`;