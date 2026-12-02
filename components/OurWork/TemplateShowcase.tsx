"use client";

import * as React from "react";
import { createPortal } from "react-dom";

/* ---------------------------------------------------------------
   TemplatesShowcase — ready-made website templates for ShivayTech   (prefix: tpl-)

   Heading: "Ready-made website templates built to launch today."
   Idea:    every template hangs on a metal rail like a deck on a skate-shop wall.
            Brush the mouse along the rail and the cards swing, hover one and it
            turns to face you and lifts, click it and it flies out, flips, and
            shows its details.

   Speed:   the physics runs in one rAF loop that writes transforms straight to
            the DOM (no React re-renders per frame) and goes to sleep when
            everything is still. Starfield + autoplay pause off-screen.
            On phones: starfield is capped (fewer stars, 30fps, lower DPR),
            off-screen cards are skipped while painting, shadows are lighter.
   Mobile:  below ~900px the rail becomes a swipe carousel. Vertical page scroll
            always stays native (touch-action: pan-y), horizontal swipes only
            move the carousel.
   No images needed: cards are drawn in CSS. Pass `image` per item to use
   real screenshots (they lazy-load).
---------------------------------------------------------------- */

export type WorkProject = {
  id: string;
  name: string;
  type: string;
  summary: string;
  tags?: string[];
  /** Ranking result, e.g. "#1" */
  rank: string;
  /** Load time, e.g. "0.9s" */
  speed: string;
  /** Conversion result, e.g. "+212%" */
  conv: string;
  /** Card gradient colours */
  c1: string;
  c2: string;
  /** Optional screenshot (portrait works best) */
  image?: string;
  /** Optional live preview link */
  href?: string;
};

type Props = {
  projects?: WorkProject[];
  templatesHref?: string;
  contactHref?: string;
  /** Turns the cards to the front one by one until the visitor interacts */
  autoplay?: boolean;
};

/* PLACEHOLDER DATA — replace names and numbers with your real templates */
const DEFAULT_PROJECTS: WorkProject[] = [
  { id: "p1", name: "Fashion Store", type: "E-commerce", rank: "#1", speed: "0.9s", conv: "+212%", c1: "#1a5fd1", c2: "#7bbcff", summary: "A fast storefront rebuilt for search and checkout, with product pages that load before the shopper blinks.", tags: ["Next.js", "SEO", "Checkout"] },
  { id: "p2", name: "Dental Clinic", type: "Local SEO", rank: "#2", speed: "1.1s", conv: "+148%", c1: "#0b2a7a", c2: "#2b8cff", summary: "Local search work plus a booking-first website that turns map visitors into appointments.", tags: ["Local SEO", "Booking", "Google Maps"] },
  { id: "p3", name: "Real Estate Portal", type: "Web App", rank: "#1", speed: "1.3s", conv: "+96%", c1: "#4a3fd1", c2: "#8fb4ff", summary: "Listings, filters and lead forms built as one quick app that stays smooth on slow phones.", tags: ["Web App", "Listings", "Leads"] },
  { id: "p4", name: "Restaurant Chain", type: "Branding", rank: "#3", speed: "0.8s", conv: "+175%", c1: "#0f4c81", c2: "#5fd0ff", summary: "A new brand, menu site and ordering flow that works one-handed on a phone.", tags: ["Branding", "Ordering", "UI / UX"] },
  { id: "p5", name: "Coaching Institute", type: "Lead Gen", rank: "#1", speed: "1.0s", conv: "+240%", c1: "#2b3a8f", c2: "#a9b8ff", summary: "Landing pages and ads tuned together so every enquiry arrives already interested.", tags: ["Google Ads", "Landing pages", "CRO"] },
  { id: "p6", name: "Export House", type: "Corporate Site", rank: "#2", speed: "0.9s", conv: "+88%", c1: "#0a3d62", c2: "#3dd6c6", summary: "A clean, multilingual company site that earns trust and brings in qualified buyers.", tags: ["Corporate", "Multilingual", "SEO"] },
];

/* ------------------------------ constants ------------------------------ */
const A = 0.46; // card width / height
const GAP = 0.07;
const FRONT = 0.34; // extra footprint of the front card
const MAX_H = 380;
const MIN_RAIL_H = 250; // below this card height the rail turns into a carousel
const CAR_H = 390;
const EDGE = 28;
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

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const rest = (i: number) => -9 - ((i * 5 + 3) % 7);
const foot = (h: number, e: number) => h * A * (1 + FRONT * clamp(e, 0, 1));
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

const A_WORDS = ["Ready-made", "website", "templates"];
const B_WORDS = ["built", "to", "launch", "today."];

/* ------------------------------ starfield ------------------------------ */
function Stars() {
  const ref = React.useRef<HTMLCanvasElement>(null);
  React.useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const liteQuery = window.matchMedia("(max-width: 900px), (pointer: coarse)");
    let lite = liteQuery.matches; // phones / tablets: lighter starfield
    let dpr = 1;
    let w = 0, h = 0, raf = 0, running = false, lastT = 0;
    type Star = { x: number; y: number; r: number; a: number; s: number; blue: boolean; vy: number };
    let stars: Star[] = [];

    const resize = () => {
      lite = liteQuery.matches;
      dpr = Math.min(window.devicePixelRatio || 1, lite ? 1.5 : 2);
      const rect = canvas.getBoundingClientRect();
      w = rect.width; h = rect.height;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(Math.floor((w * h) / 6500), lite ? 90 : 240);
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
    const draw = (k = 1) => {
      ctx.clearRect(0, 0, w, h);
      for (const st of stars) {
        st.a += st.s * k; st.y += st.vy * k;
        if (st.y < -4) st.y = h + 4;
        const tw = 0.55 + Math.sin(st.a) * 0.45;
        if (st.blue) {
          ctx.fillStyle = `rgba(40,140,255,${0.06 + tw * 0.1})`; // cheap halo instead of shadowBlur
          ctx.beginPath(); ctx.arc(st.x, st.y, st.r * 3.2, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = `rgba(110,185,255,${0.4 + tw * 0.55})`;
        } else ctx.fillStyle = `rgba(220,232,255,${0.2 + tw * 0.7})`;
        ctx.beginPath(); ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2); ctx.fill();
      }
    };
    const loop = (t: number) => {
      if (!running) return;
      raf = requestAnimationFrame(loop);
      if (lite) {
        if (t - lastT < 33) return; // ~30fps on phones, same visual speed
        lastT = t;
        draw(2);
      } else draw(1);
    };
    const start = () => { if (!running && !reduce) { running = true; raf = requestAnimationFrame(loop); } };
    const stop = () => { running = false; cancelAnimationFrame(raf); };

    resize(); draw();
    let rt = 0;
    const onResize = () => {
      clearTimeout(rt);
      rt = window.setTimeout(() => {
        // phones fire resize when the URL bar slides; ignore tiny height changes so stars don't rebuild mid-scroll
        const rect = canvas.getBoundingClientRect();
        if (lite && Math.abs(rect.width - w) < 1 && Math.abs(rect.height - h) < 120) return;
        resize();
        if (!running) draw();
      }, 120);
    };
    window.addEventListener("resize", onResize);
    let visible = true;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !reduce && !document.hidden) start(); else stop(); }, { threshold: 0.01 });
    io.observe(canvas);
    const onVis = () => { if (document.hidden) stop(); else if (visible && !reduce) start(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { stop(); io.disconnect(); clearTimeout(rt); window.removeEventListener("resize", onResize); document.removeEventListener("visibilitychange", onVis); };
  }, []);
  return <canvas ref={ref} className="tpl__stars" aria-hidden="true" />;
}

/* ------------------------------ card faces ------------------------------ */
const CardArt = React.memo(function CardArt({ p, i }: { p: WorkProject; i: number }) {
  const v = i % 3;
  return (
    <span className="tpl-art" style={{ "--c1": p.c1, "--c2": p.c2 } as React.CSSProperties}>
      <span className={`tpl-screen tpl-screen--${v}`}>
        <span className="tpl-art__type">{p.type}</span>
        {p.image ? (
          <img className="tpl-shot" src={p.image} alt="" loading="lazy" decoding="async" draggable={false} />
        ) : (
          <>
            <span className="tpl-sl"><i /><i /></span>
            {v === 0 && <span className="tpl-tiles"><u /><u /><u /><u /></span>}
            {v === 1 && <span className="tpl-chart"><u /><u /><u /><u /><u /></span>}
            {v === 2 && <span className="tpl-ring" />}
          </>
        )}
      </span>
      <span className="tpl-art__foot">
        <span className="tpl-art__name">{p.name}</span>
        <span className="tpl-art__chip">{p.rank}</span>
      </span>
    </span>
  );
});

const ResultsFace = React.memo(function ResultsFace({ p }: { p: WorkProject }) {
  const rows = [
    { l: "Ranks", v: p.rank, p: 0.92 },
    { l: "Loads fast", v: p.speed, p: 0.96 },
    { l: "Converts", v: p.conv, p: 0.8 },
  ];
  return (
    <span className="tpl-res" style={{ "--c1": p.c1, "--c2": p.c2 } as React.CSSProperties}>
      <span className="tpl-res__k">Results</span>
      {rows.map((r) => (
        <span key={r.l} className="tpl-res__row">
          <span className="tpl-res__l">{r.l}</span>
          <b className="tpl-res__v">{r.v}</b>
          <span className="tpl-res__bar"><i style={{ "--p": r.p } as React.CSSProperties} /></span>
        </span>
      ))}
      <span className="tpl-res__n">{p.name}</span>
    </span>
  );
});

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
    <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} className="tpld" data-shown={shown} onKeyDown={onTab}>
      <div aria-hidden="true" className="tpld__bg" onClick={dismiss} />
      <button ref={closeRef} type="button" className="tpld__x" onClick={dismiss}>
        Close
        <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M3 3l10 10M13 3L3 13" /></svg>
      </button>
      <div className="tpld__in">
        <div ref={figureRef} className="tpld__fig" style={{ aspectRatio: String(A) }}>
          <span aria-hidden="true" className="tpld__shadow" />
          <div className="tpld__persp" onClick={() => setSide((s) => (s === "project" ? "results" : "project"))}>
            <div className="tpld__spin" data-side={side}>
              <div className="tpld__face">
                <span className="tpl-cq"><CardArt p={item} i={index} /><span className="tpl-hole" /></span>
              </div>
              <div className="tpld__face tpld__face--back">
                <span className="tpl-cq"><ResultsFace p={item} /><span className="tpl-hole" /></span>
              </div>
            </div>
          </div>
        </div>
        <div className="tpld__info" data-shown={shown}>
          <p className="tpld__kick">{String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")} · {item.type}</p>
          <h3 id={titleId} className="tpld__name">{item.name}</h3>
          <p className="tpld__sum">{item.summary}</p>
          {item.tags && item.tags.length > 0 && (
            <ul className="tpld__tags">{item.tags.map((t) => <li key={t}>{t}</li>)}</ul>
          )}
          <div role="group" aria-label="Card side" className="tpld__tog">
            {(["project", "results"] as const).map((s) => (
              <button key={s} type="button" aria-pressed={side === s} onClick={() => setSide(s)}>{s === "project" ? "Template" : "Results"}</button>
            ))}
          </div>
          <div className="tpld__cta">
            <a href={contactHref} className="tpl__btn tpl__btn--p">Get this template</a>
            {item.href && <a href={item.href} className="tpl__btn tpl__btn--g" target="_blank" rel="noopener noreferrer">Live preview</a>}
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
  const railY = 16;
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
      const fit = (width - 2 * EDGE) / (Math.max(1, count) * (A + GAP) + FRONT * A);
      const carousel = fit < MIN_RAIL_H;
      // carousel: also keep the cards from being taller than a landscape phone screen
      const raw = carousel ? Math.min(CAR_H, width * 1.1, Math.max(260, window.innerHeight * 0.78)) : Math.min(MAX_H, fit);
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
      const gap = GAP * h * 1.2;
      const c = clamp(fr ?? 0, 0, Math.max(0, n - 1));
      const xs = feet.map(() => 0);
      xs[c] = width / 2;
      for (let i = c + 1; i < n; i++) xs[i] = (xs[i - 1] ?? 0) + ((feet[i - 1] ?? 0) + (feet[i] ?? 0)) / 2 + gap;
      for (let i = c - 1; i >= 0; i--) xs[i] = (xs[i + 1] ?? 0) - ((feet[i + 1] ?? 0) + (feet[i] ?? 0)) / 2 - gap;
      return xs;
    }
    const rg = clamp((width - 2 * EDGE - n * dw - FRONT * dw) / Math.max(1, n - 1), GAP * h, dw * 0.8);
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
    const sz = live.current.size;
    const h = sz.h;
    const cw = h * A;
    const slot = slots.current[i];
    if (!slot) return;
    const xi = s.x[i] ?? 0;
    /* carousel: cards far outside the viewport are hidden and skipped (saves compositing + style writes on phones) */
    if (sz.carousel) {
      const off = Math.abs(xi - sz.width / 2) > sz.width / 2 + cw * 1.3 && document.activeElement !== slot;
      const want = off ? "hidden" : "";
      if (slot.style.visibility !== want) slot.style.visibility = want;
      if (off) return;
    } else if (slot.style.visibility) slot.style.visibility = "";
    const angle = s.turn[i] ?? rest(i);
    const e = prog(angle, i);
    const lift = Math.min(1, e);
    const th = s.swing[i] ?? 0;
    slot.style.transform = `translate3d(${(xi - cw / 2).toFixed(2)}px,0,0)`;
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
    const el = slots.current[next];
    if (el) { el.style.visibility = ""; el.focus({ preventScroll: true }); }
  };

  const cur = front === null ? null : items[front];
  const hint = size.carousel ? "Swipe to browse · tap a template to see its details" : "Hover a template to pull it off the rail · click to see its details";

  return (
    <div className="tpl__rail">
      <div
        ref={stageRef}
        className="tpl__stage"
        data-ready={size.width > 0}
        data-carousel={size.carousel ? "true" : "false"}
        role="group"
        aria-roledescription="template rail"
        aria-label="Our templates"
        style={{ height: stageH } as React.CSSProperties}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => finish(e, false)}
        onPointerCancel={(e) => finish(e, true)}
        onPointerLeave={(e) => { if (e.pointerType === "mouse" && ptr.current.id < 0 && !live.current.size.carousel && !document.activeElement?.matches("[data-deck]:focus-visible")) choose(null); }}
        onKeyDown={onKeyDown}
      >
        <div aria-hidden="true" className="tpl__dots" />
        <div aria-hidden="true" className="tpl__bar" style={{ top: railY - 5 }}>
          <span className="tpl__bracket tpl__bracket--l" />
          <span className="tpl__bracket tpl__bracket--r" />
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
              aria-label={`${p.name}, ${p.type}. Ranks ${p.rank}, loads in ${p.speed}, conversions ${p.conv}.`}
              aria-describedby={`${uid}-cap`}
              aria-pressed={facing}
              className="tpl__slot"
              style={{ top: railY, width: w, height: hookLen + size.h, zIndex: facing ? 30 : 10 + i, transform: `translate3d(${((sim.current.x[i] ?? 0) - w / 2).toFixed(2)}px,0,0)` }}
              onFocus={() => { setFocusIndex(i); if (ptr.current.id < 0) { stop(); choose(i); } }}
              onClick={(e) => { if (e.detail === 0) open(i); }}
            >
              <span ref={(n) => { hangs.current[i] = n; }} className="tpl__hang">
                <span className="tpl__hook" style={{ height: hookLen + HOLE }} />
                <span ref={(n) => { swings.current[i] = n; }} className="tpl__swing" style={{ top: hookLen, height: size.h, visibility: lifted === i ? "hidden" : undefined }}>
                  <span ref={(n) => { turns.current[i] = n; }} className="tpl__turn" style={{ transform: `perspective(${PERSP}px) rotateY(${rest(i)}deg)` }}>
                    <span className="tpl-cq">
                      <CardArt p={p} i={i} />
                      <span ref={(n) => { shades.current[i] = n; }} className="tpl-shade" aria-hidden="true" />
                      <span className="tpl-glintbox" aria-hidden="true"><span ref={(n) => { glints.current[i] = n; }} className="tpl-glint" /></span>
                      <span className="tpl-hole" aria-hidden="true" />
                    </span>
                  </span>
                </span>
              </span>
              <span aria-hidden="true" className="tpl__open" style={{ top: hookLen + size.h + 14 }}>View details</span>
            </button>
          );
        })}
      </div>

      {size.carousel && count > 1 && (
        <div className="tpl__pager" role="group" aria-label="Choose template">
          {items.map((p, i) => (
            <button key={p.id} type="button" tabIndex={-1} aria-label={p.name} aria-current={front === i} data-on={front === i} onClick={() => { stop(); choose(i); }} />
          ))}
        </div>
      )}

      <div id={`${uid}-cap`} className="tpl__cap" aria-live="polite">
        {cur ? (
          <>
            <p className="tpl__cap-name">{cur.name} <span>· {cur.type}</span></p>
            <ul className="tpl__cap-stats">
              <li><em>Ranks</em><b>{cur.rank}</b></li>
              <li><em>Loads fast</em><b>{cur.speed}</b></li>
              <li><em>Converts</em><b>{cur.conv}</b></li>
            </ul>
          </>
        ) : (
          <p className="tpl__cap-hint">{hint}</p>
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

/* ------------------------------ section ------------------------------ */
export default function TemplatesShowcase({ projects = DEFAULT_PROJECTS, templatesHref = "#templates", contactHref = "/Contact", autoplay = true }: Props) {
  const rootRef = React.useRef<HTMLElement>(null);

  React.useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const io = new IntersectionObserver(([e]) => { root.dataset.paused = e.isIntersecting ? "false" : "true"; }, { threshold: 0.01 });
    io.observe(root);
    return () => io.disconnect();
  }, []);

  const word = (t: string, i: number, kind: "a" | "b") => (
    <React.Fragment key={t}>
      <span className={`tpl__w tpl__w--${kind}`}>
        <span style={{ "--d": `${120 + i * 90}ms` } as React.CSSProperties}>{t}</span>
      </span>{" "}
    </React.Fragment>
  );

  return (
    <section ref={rootRef} className="tpl" aria-labelledby="tpl-title" data-paused="false">
      <style>{css}</style>
      <Stars />

      <div className="tpl__copy">
        <p className="tpl__eyebrow">Templates</p>
        <h2 id="tpl-title" className="tpl__h1">
          {A_WORDS.map((t, i) => word(t, i, "a"))}
          {B_WORDS.map((t, i) => word(t, i + A_WORDS.length, "b"))}
        </h2>
        <p className="tpl__sub">Pick a template, make it yours, and go live in days, not months.</p>
        <div className="tpl__cta">
          <a href={templatesHref} className="tpl__btn tpl__btn--p">
            <span>Browse all templates</span>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </a>
          <a href={contactHref} className="tpl__btn tpl__btn--g">Get a custom website</a>
        </div>
      </div>

      <ProjectRail items={projects} contactHref={contactHref} autoplay={autoplay} />
    </section>
  );
}

/* ------------------------------ styles ------------------------------ */
const css = `
.tpl{
  --blue:#2b8cff; --blue-soft:#7bbcff; --silver:#dfe8f6; --silver-dim:#9fb0c9;
  position:relative; overflow:hidden; isolation:isolate;
  display:flex; flex-direction:column; justify-content:center; gap:clamp(20px,4vw,48px);
  padding:clamp(48px,7vh,80px) 0 clamp(36px,6vh,72px);
  padding-left:env(safe-area-inset-left,0px); padding-right:env(safe-area-inset-right,0px);
  color:var(--silver); font-family:'Manrope',system-ui,-apple-system,'Segoe UI',sans-serif;
  background:linear-gradient(180deg,#03050f,#000 70%);
  -webkit-text-size-adjust:100%; text-size-adjust:100%;
}
.tpl *,.tpl *::before,.tpl *::after{box-sizing:border-box}
.tpl__stars{position:absolute;inset:0;width:100%;height:100%;z-index:-1}

/* ---- copy ---- */
.tpl__copy{width:100%;max-width:860px;margin:0 auto;padding:0 clamp(20px,5vw,40px);text-align:center}
.tpl__eyebrow{margin:0 0 14px;font-size:12px;font-weight:800;letter-spacing:.22em;text-transform:uppercase;color:var(--blue-soft)}
.tpl__h1{margin:0 0 14px;font-weight:700;letter-spacing:-.03em;line-height:1.12;font-size:clamp(1.8rem,3.6vw,2.9rem);max-width:none}
.tpl__w{display:inline-block;overflow:hidden;vertical-align:top;padding-bottom:.14em;margin-bottom:-.14em}
.tpl__w>span{display:inline-block;animation:tpl-rise .9s cubic-bezier(.2,.8,.2,1) both;animation-delay:var(--d)}
.tpl__w--a>span{color:#fff}
.tpl__w--b>span{color:var(--blue-soft)}
.tpl__sub{margin:0 auto clamp(18px,2.5vw,26px);max-width:34em;font-size:clamp(.95rem,1.4vw,1.1rem);line-height:1.6;color:var(--silver-dim);animation:tpl-up .9s .75s cubic-bezier(.2,.7,.2,1) both}
.tpl__cta{display:flex;flex-wrap:wrap;justify-content:center;gap:12px;animation:tpl-up .9s .9s cubic-bezier(.2,.7,.2,1) both}
.tpl__btn{
  position:relative;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;gap:8px;
  padding:12px 22px;border-radius:999px;font-weight:700;font-size:14px;color:#fff;text-decoration:none;
  transition:transform .25s ease,border-color .25s ease;touch-action:manipulation;-webkit-tap-highlight-color:transparent;
}
.tpl__btn:active{transform:scale(.97)}
.tpl__btn--p{background:linear-gradient(180deg,#3b97ff,#1c63d6)}
.tpl__btn--p svg{width:16px;height:16px;transition:transform .25s ease}
.tpl__btn--g{background:rgba(6,11,31,.7);border:1px solid rgba(43,140,255,.45)}
@media (hover:hover){
  .tpl__btn--p:hover{transform:translateY(-2px)}
  .tpl__btn--p:hover svg{transform:translateX(3px)}
  .tpl__btn--g:hover{transform:translateY(-2px);border-color:var(--blue-soft)}
}

/* ---- rail ---- */
.tpl__rail{position:relative;width:100%;max-width:1440px;margin:0 auto;animation:tpl-fade 1s .5s ease both}
/* pan-y = the page always scrolls natively with a vertical swipe; horizontal swipes belong to the carousel */
.tpl__stage{position:relative;width:100%;overflow-x:clip;touch-action:pan-y pinch-zoom;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;opacity:0;transition:opacity .4s ease}
.tpl__stage[data-ready="true"]{opacity:1}
.tpl__dots{
  position:absolute;inset:0;pointer-events:none;
  background-image:radial-gradient(circle,rgba(123,188,255,.13) 0 1.2px,transparent 1.7px);background-size:22px 22px;background-position:11px 6px;
  -webkit-mask-image:linear-gradient(to bottom,transparent,#000 14%,#000 70%,transparent);mask-image:linear-gradient(to bottom,transparent,#000 14%,#000 70%,transparent);
}
.tpl__bar{
  position:absolute;left:0;right:0;height:10px;z-index:5;pointer-events:none;border-radius:999px;
  background:linear-gradient(180deg,#8aa0c6 0%,#4a5f86 28%,#27375a 62%,#101a33 100%);
  box-shadow:0 1px 0 rgba(255,255,255,.14),0 10px 22px -6px rgba(0,0,0,.9);
}
.tpl__bar::after{content:"";position:absolute;left:10px;right:10px;top:2px;height:1px;border-radius:1px;background:rgba(255,255,255,.35)}
.tpl__bracket{position:absolute;top:-6px;width:14px;height:22px;border-radius:3px;background:linear-gradient(90deg,#8aa0c6,#3d5078 60%,#1a2744);box-shadow:0 3px 8px rgba(0,0,0,.6)}
.tpl__bracket--l{left:8px}.tpl__bracket--r{right:8px}
.tpl__slot{position:absolute;left:0;margin:0;padding:0;border:0;background:none;color:inherit;cursor:pointer;outline:none;will-change:transform;-webkit-tap-highlight-color:transparent}
.tpl__slot:focus-visible .tpl-art{outline:2px solid var(--blue-soft);outline-offset:3px}
.tpl__hang{position:absolute;inset:0;transform-origin:50% 0;display:block}
.tpl__hook{position:absolute;left:50%;top:0;width:3px;margin-left:-1.5px;border-radius:2px;background:linear-gradient(90deg,#3d5078,#e8f0ff 45%,#5d739c);box-shadow:1px 2px 3px rgba(0,0,0,.5)}
.tpl__hook::before{content:"";position:absolute;left:50%;top:-4px;width:9px;height:9px;margin-left:-4.5px;border-radius:50%;border:2px solid #aab9d6;background:#0b1431}
.tpl__swing{position:absolute;left:0;width:100%;transform-origin:50% ${HOLE}px;display:block}
.tpl__turn{position:absolute;inset:0;transform-origin:50% ${HOLE}px;display:block}
.tpl__open{
  position:absolute;left:50%;transform:translateX(-50%);padding:7px 13px;border-radius:999px;white-space:nowrap;pointer-events:none;
  font-size:10px;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:#fff;background:linear-gradient(180deg,#3b97ff,#1c63d6);
  box-shadow:0 8px 22px -6px rgba(43,140,255,.8);opacity:0;transition:opacity .2s ease;
}
.tpl__slot[data-front] .tpl__open{opacity:1}

/* ---- card faces (sizes use cqw so they scale with the card) ---- */
.tpl-cq{position:absolute;inset:0;display:block;container-type:inline-size}
.tpl-art{position:absolute;inset:0;display:flex;flex-direction:column;gap:4cqw;padding:15cqw 5cqw 5cqw;border-radius:7cqw;overflow:hidden;
  background:linear-gradient(165deg,#0e1a40,#060b1f 62%,#04081a);border:1px solid rgba(123,188,255,.22);
  box-shadow:0 18px 40px -16px rgba(0,0,0,.95);transition:box-shadow .3s ease,border-color .3s ease}
.tpl__slot[data-front] .tpl-art{border-color:rgba(123,188,255,.6);box-shadow:0 22px 50px -14px rgba(0,0,0,.95),0 0 34px -6px rgba(43,140,255,.65)}
.tpl-screen{position:relative;flex:1;min-height:0;display:flex;flex-direction:column;gap:4cqw;padding:12cqw 5cqw 5cqw;border-radius:4.5cqw;overflow:hidden;background:linear-gradient(150deg,var(--c1),var(--c2))}
.tpl-art__type{position:absolute;left:3.5cqw;top:3.5cqw;z-index:1;padding:1.6cqw 3cqw;border-radius:99px;font-size:5.6cqw;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#fff;background:rgba(2,6,20,.45)}
.tpl-shot{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none}
.tpl-sl{display:grid;gap:2cqw}
.tpl-sl i{display:block;height:3.4cqw;width:72%;border-radius:2cqw;background:rgba(255,255,255,.92)}
.tpl-sl i+i{width:44%;background:rgba(255,255,255,.5)}
.tpl-tiles{flex:1;display:grid;grid-template-columns:1fr 1fr;gap:3cqw}
.tpl-tiles u{display:block;border-radius:3cqw;background:rgba(255,255,255,.2);text-decoration:none}
.tpl-tiles u:nth-child(1){grid-column:span 2;background:rgba(255,255,255,.32)}
.tpl-chart{flex:1;display:flex;align-items:flex-end;gap:3cqw}
.tpl-chart u{flex:1;display:block;text-decoration:none;border-radius:2cqw 2cqw 0 0;background:linear-gradient(180deg,rgba(255,255,255,.95),rgba(255,255,255,.3));transform-origin:bottom}
.tpl-chart u:nth-child(1){height:34%}.tpl-chart u:nth-child(2){height:52%}.tpl-chart u:nth-child(3){height:44%}.tpl-chart u:nth-child(4){height:76%}.tpl-chart u:nth-child(5){height:96%}
.tpl__slot[data-front] .tpl-chart u{animation:tpl-bar 2.6s ease-in-out infinite}
.tpl__slot[data-front] .tpl-chart u:nth-child(2){animation-delay:.2s}.tpl__slot[data-front] .tpl-chart u:nth-child(3){animation-delay:.4s}
.tpl__slot[data-front] .tpl-chart u:nth-child(4){animation-delay:.6s}.tpl__slot[data-front] .tpl-chart u:nth-child(5){animation-delay:.8s}
.tpl-ring{flex:none;align-self:center;display:block;width:54%;aspect-ratio:1;margin-top:auto;margin-bottom:auto;border-radius:50%;
  background:conic-gradient(rgba(255,255,255,.95) 0 74%,rgba(255,255,255,.2) 0);
  -webkit-mask:radial-gradient(circle,transparent 52%,#000 53%);mask:radial-gradient(circle,transparent 52%,#000 53%)}
.tpl-art__foot{display:flex;align-items:center;justify-content:space-between;gap:3cqw}
.tpl-art__name{font-size:8.4cqw;font-weight:800;line-height:1.1;letter-spacing:-.02em;color:#fff}
.tpl-art__chip{flex:none;padding:1.8cqw 3.6cqw;border-radius:99px;font-size:7cqw;font-weight:800;color:#bfe0ff;background:rgba(43,140,255,.16);border:1px solid rgba(123,188,255,.38)}
.tpl-shade{position:absolute;inset:0;border-radius:7cqw;pointer-events:none;background:linear-gradient(90deg,rgba(0,0,0,.52),rgba(0,0,0,.22) 50%,rgba(0,0,0,.08))}
.tpl-glintbox{position:absolute;inset:0;border-radius:7cqw;overflow:hidden;pointer-events:none}
.tpl-glint{position:absolute;top:0;bottom:0;left:0;width:70%;opacity:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.4) 50%,transparent)}
.tpl-hole{position:absolute;left:50%;top:${HOLE}px;width:9px;height:9px;margin:-4.5px 0 0 -4.5px;border-radius:50%;background:#02040d;box-shadow:0 0 0 2px #8ea4c8,0 0 0 3px rgba(255,255,255,.22)}

.tpl-res{position:absolute;inset:0;display:flex;flex-direction:column;gap:5cqw;padding:16cqw 8cqw 7cqw;border-radius:7cqw;overflow:hidden;
  background:linear-gradient(165deg,#0e1a40,#060b1f 62%,#04081a);border:1px solid rgba(123,188,255,.4);box-shadow:0 0 40px -10px rgba(43,140,255,.6)}
.tpl-res::before{content:"";position:absolute;right:-30cqw;top:-30cqw;width:80cqw;height:80cqw;border-radius:50%;background:radial-gradient(circle,var(--c2),transparent 65%);opacity:.22}
.tpl-res__k{position:relative;font-size:6cqw;font-weight:800;letter-spacing:.2em;text-transform:uppercase;color:var(--blue-soft)}
.tpl-res__row{position:relative;display:grid;gap:1.4cqw}
.tpl-res__l{font-size:6.2cqw;font-weight:700;color:var(--silver-dim)}
.tpl-res__v{font-size:17cqw;line-height:1;font-weight:800;letter-spacing:-.04em;background:linear-gradient(100deg,#fff,#7bbcff 70%,#4f6dff);-webkit-background-clip:text;background-clip:text;color:transparent}
.tpl-res__bar{display:block;height:1.6cqw;border-radius:2cqw;background:rgba(159,176,201,.16);overflow:hidden}
.tpl-res__bar i{display:block;height:100%;border-radius:2cqw;background:linear-gradient(90deg,var(--c1),var(--c2));transform:scaleX(0);transform-origin:left;transition:transform 1s cubic-bezier(.2,.8,.2,1)}
.tpl-res__n{position:relative;margin-top:auto;font-size:6.4cqw;font-weight:700;color:var(--silver-dim)}

/* ---- carousel (phones / small tablets): lighter paint, desktop rail untouched ---- */
.tpl__stage[data-carousel="true"] .tpl-art{box-shadow:0 10px 22px -12px rgba(0,0,0,.9);transition:none}
.tpl__stage[data-carousel="true"] .tpl__slot[data-front] .tpl-art{box-shadow:0 14px 30px -12px rgba(0,0,0,.95),0 0 22px -6px rgba(43,140,255,.6)}
.tpl__stage[data-carousel="true"] .tpl__bar{box-shadow:0 1px 0 rgba(255,255,255,.14),0 6px 12px -4px rgba(0,0,0,.9)}

/* ---- caption ---- */
.tpl__cap{min-height:64px;padding:18px clamp(20px,5vw,72px) 0;text-align:center}
.tpl__cap-hint{margin:0;font-size:13px;color:var(--silver-dim);letter-spacing:.02em}
.tpl__cap-name{margin:0 0 10px;font-size:15px;font-weight:700;color:#fff}
.tpl__cap-name span{color:var(--silver-dim);font-weight:600}
.tpl__cap-stats{list-style:none;margin:0;padding:0;display:flex;justify-content:center;flex-wrap:wrap;gap:10px}
.tpl__cap-stats li{display:flex;align-items:baseline;gap:8px;padding:7px 14px;border-radius:999px;border:1px solid rgba(123,188,255,.25);background:rgba(43,140,255,.08)}
.tpl__cap-stats em{font-style:normal;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--silver-dim)}
.tpl__cap-stats b{font-size:14px;color:#cfe6ff}
.tpl__pager{display:flex;justify-content:center;gap:6px;margin-top:2px}
.tpl__pager button{position:relative;height:6px;width:6px;padding:0;border:0;border-radius:99px;background:rgba(223,232,246,.25);cursor:pointer;transition:width .3s ease,background-color .3s ease;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.tpl__pager button::after{content:"";position:absolute;inset:-14px -3px}
.tpl__pager button[data-on="true"]{width:24px;background:var(--blue-soft)}

/* ---- detail modal ---- */
.tpld{--blue:#2b8cff;--blue-soft:#7bbcff;--silver:#dfe8f6;--silver-dim:#9fb0c9;position:fixed;inset:0;z-index:60;display:flex;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:20px;color:var(--silver);font-family:'Manrope',system-ui,-apple-system,'Segoe UI',sans-serif;-webkit-text-size-adjust:100%;text-size-adjust:100%}
.tpld *,.tpld *::before,.tpld *::after{box-sizing:border-box}
.tpld__bg{position:fixed;inset:0;background:radial-gradient(ellipse at 50% 35%,rgba(10,20,50,.96),rgba(0,0,0,.98));opacity:0;transition:opacity .3s ease}
.tpld[data-shown="true"] .tpld__bg{opacity:1}
.tpld__x{position:fixed;top:max(14px,env(safe-area-inset-top,0px));right:max(14px,env(safe-area-inset-right,0px));z-index:3;display:inline-flex;align-items:center;gap:8px;padding:8px 14px;border-radius:999px;border:1px solid rgba(123,188,255,.3);background:rgba(6,11,31,.8);color:var(--silver);font:600 12px 'Manrope',system-ui,sans-serif;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.tpld__x:focus-visible,.tpld__tog button:focus-visible{outline:2px solid var(--blue-soft);outline-offset:2px}
.tpld__in{position:relative;display:grid;grid-template-columns:auto minmax(0,1fr);gap:clamp(24px,5vw,64px);align-items:center;width:100%;max-width:880px;margin:auto}
.tpld__fig{position:relative;height:min(68svh,580px);transform-origin:top center}
.tpld__shadow{position:absolute;inset:6% -8% -4% 8%;border-radius:8%;background:rgba(43,140,255,.25);filter:blur(34px)}
.tpld__persp{position:absolute;inset:0;perspective:1200px;cursor:pointer;-webkit-tap-highlight-color:transparent}
.tpld__spin{position:absolute;inset:0;-webkit-transform-style:preserve-3d;transform-style:preserve-3d;transition:transform .95s cubic-bezier(.3,.9,.3,1)}
.tpld__spin[data-side="results"]{transform:rotateY(180deg)}
.tpld__face{position:absolute;inset:0;-webkit-backface-visibility:hidden;backface-visibility:hidden}
.tpld__face--back{transform:rotateY(180deg)}
.tpld__spin[data-side="results"] .tpl-res__bar i{transform:scaleX(var(--p));transition-delay:.55s}
.tpld__info{display:flex;flex-direction:column;gap:14px;min-width:0;opacity:0;transform:translateY(8px);transition:opacity .5s .15s ease,transform .5s .15s ease}
.tpld__info[data-shown="true"]{opacity:1;transform:none}
.tpld__kick{margin:0;font-size:11px;letter-spacing:.2em;text-transform:uppercase;color:var(--silver-dim);font-weight:700}
.tpld__name{margin:0;font-size:clamp(1.6rem,4vw,2.6rem);font-weight:800;letter-spacing:-.03em;line-height:1.08;color:#fff}
.tpld__sum{margin:0;font-size:15px;line-height:1.65;color:var(--silver-dim)}
.tpld__tags{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:8px}
.tpld__tags li{padding:5px 12px;border-radius:999px;font-size:11.5px;color:var(--silver-dim);border:1px solid rgba(159,176,201,.25)}
.tpld__tog{display:inline-flex;align-self:flex-start;padding:4px;border-radius:999px;border:1px solid rgba(159,176,201,.25)}
.tpld__tog button{padding:8px 16px;border:0;border-radius:999px;background:none;color:var(--silver-dim);font:700 12px 'Manrope',system-ui,sans-serif;cursor:pointer;transition:background-color .2s ease,color .2s ease;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.tpld__tog button[aria-pressed="true"]{background:var(--blue);color:#fff}
.tpld__cta{display:flex;flex-wrap:wrap;gap:10px;margin-top:4px}
.tpld .tpl__btn{position:relative;overflow:hidden;display:inline-flex;align-items:center;justify-content:center;padding:14px 24px;border-radius:999px;font-size:14px;font-weight:700;color:#fff;text-decoration:none;touch-action:manipulation}
.tpld .tpl__btn--p{background:linear-gradient(180deg,#3b97ff,#1c63d6);box-shadow:0 12px 30px -10px rgba(43,140,255,.8)}
.tpld .tpl__btn--g{background:rgba(6,11,31,.7);border:1px solid rgba(43,140,255,.55)}

/* ---- keyframes (transform / opacity only) ---- */
@keyframes tpl-rise{from{transform:translate3d(0,112%,0)}to{transform:none}}
@keyframes tpl-up{from{opacity:0;transform:translate3d(0,22px,0)}to{opacity:1;transform:none}}
@keyframes tpl-fade{from{opacity:0}to{opacity:1}}
@keyframes tpl-shine{0%{left:-60%}35%,100%{left:140%}}
@keyframes tpl-bar{0%,100%{transform:scaleY(1)}50%{transform:scaleY(.7)}}
.tpl[data-paused="true"] *,.tpl[data-paused="true"] *::before,.tpl[data-paused="true"] *::after{animation-play-state:paused!important}

/* ---- responsive ---- */
@media (max-width:720px){
  .tpld{padding:max(64px,calc(env(safe-area-inset-top,0px) + 56px)) 18px calc(24px + env(safe-area-inset-bottom,0px))}
  .tpld__in{grid-template-columns:1fr;justify-items:center;gap:26px}
  .tpld__fig{height:min(50svh,430px)}
  .tpld__info{width:100%;max-width:440px}
  .tpld__shadow{filter:none;background:radial-gradient(closest-side,rgba(43,140,255,.3),transparent 75%)}
  .tpld__x{min-height:40px;padding:8px 16px}
  .tpld__tog button{padding:11px 18px}
  .tpld .tpl__btn{min-height:48px}
}
@media (max-width:900px) and (max-height:480px){
  .tpld{padding:56px 20px 16px}
  .tpld__in{grid-template-columns:auto minmax(0,1fr);justify-items:stretch;gap:28px}
  .tpld__fig{height:min(62svh,300px)}
  .tpld__info{max-width:none}
}
@media (max-width:560px){
  .tpl{padding-top:48px}
  .tpl__cta{flex-direction:column}
  .tpl__btn{width:100%;min-height:46px;padding:13px 22px}
  .tpl__cap{min-height:100px;padding-left:16px;padding-right:16px}
  .tpl__cap-hint{padding-top:6px;font-size:12.5px;line-height:1.5}
  .tpl__cap-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
  .tpl__cap-stats li{flex-direction:column;align-items:center;gap:2px;padding:8px 6px;border-radius:16px}
}
@media (prefers-reduced-motion:reduce){
  .tpl *,.tpl *::before,.tpl *::after,.tpld *{animation:none!important;transition:none!important}
}
`;