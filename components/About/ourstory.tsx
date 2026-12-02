"use client";

import { useEffect, useRef, useState } from "react";

/**
 * ShivayTech – Our Story  (mobile-optimised)
 * Single file, CSS embedded. Drop into components/sections/OurStory.tsx
 * All class names use the "ost-" prefix so they can't clash with other sections.
 *
 * EDIT THE DATA BLOCK BELOW (chapters, stats, values, clients, founder note).
 * The wording there is placeholder copy written from what the site already says.
 */

/* ============================== DATA ============================== */

const CHAPTERS = [
  {
    when: "The beginning",
    title: "It started with websites",
    text: "ShivayTech began with a simple job: build clean, fast websites that look sharp and load quickly for local businesses.",
    chips: ["Web Development"],
  },
  {
    when: "First clients",
    title: "Real businesses, real briefs",
    text: "Real estate, construction, retail and education clients taught us that a good site has to answer one question fast: why should I call you?",
    chips: ["Web Development", "Web Redesign"],
  },
  {
    when: "Beyond the build",
    title: "A pretty site was not enough",
    text: "A website nobody finds does nothing. SEO and Google Business Profile work became part of every project we ship.",
    chips: ["SEO Optimization", "Google Business Profile"],
  },
  {
    when: "Paid growth",
    title: "Ads that earn their budget",
    text: "Google Ads and Meta Ads joined the lineup, with tracking switched on from day one so every rupee can be traced to an enquiry.",
    chips: ["Google Ads", "Meta Ads"],
  },
  {
    when: "One team",
    title: "Design, code and marketing under one roof",
    text: "Development, redesign, maintenance and marketing now run as one service, so nothing falls between agencies.",
    chips: ["Web Maintenance", "All services"],
  },
  {
    when: "Today",
    title: "Still building",
    text: "We keep shipping new sites and campaigns, and we are only getting started. Your project could be the next chapter.",
    chips: ["Your project"],
  },
];

const STATS = [
  { value: 7, suffix: "", label: "Services under one roof" },
  { value: 6, suffix: "+", label: "Brands we have built for" },
  { value: 5, suffix: "", label: "Tech stacks we work in" },
  { value: 1, suffix: "", label: "Team for web and marketing" },
];

const VALUES = [
  {
    title: "Fast by default",
    back: "Quick to load, quick to reply and quick to ship. Slow sites lose customers, so speed is part of every build.",
    icon: "M13 2 L4 14 h6 l-1 8 9-12 h-6 z",
  },
  {
    title: "Crafted, not copied",
    back: "Every section is designed and coded for the business it belongs to, not dropped in from a template.",
    icon: "M12 3 L21 10 L12 21 L3 10 Z M3 10 H21",
  },
  {
    title: "Straight talk",
    back: "Clear scope, clear pricing and honest advice, even when the answer is that you do not need something.",
    icon: "M12 3 L20 6 V12 C20 17 16.5 20.5 12 22 C7.5 20.5 4 17 4 12 V6 Z",
  },
  {
    title: "Built to grow",
    back: "We measure results in enquiries and sales, then keep improving the site and the campaigns around it.",
    icon: "M4 18 L10 11 L14 15 L21 6 M15 6 H21 V12",
  },
];

const CLIENTS = [
  "Platinum Realtors",
  "Grand Home Construction Ltd",
  "Rishi Vaidik",
  "Rank Up Digitaly",
  "SGGS Khalsa College",
  "Shivay Fashion",
];

const FOUNDER = {
  quote:
    "I never wanted to be the agency that hands over a website and disappears. I wanted to be the team that stays until the phone starts ringing.",
  name: "Shivay",
  role: "Founder, ShivayTech",
};

const DOT_TOP = 46; // px, must match .ost-node top in the CSS
const LITE_MQ = "(max-width: 980px), (hover: none)"; // phones, tablets, touch devices

/* ============================== HELPERS ============================== */

const prefersReduced = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function Counter({ value, suffix, label }: { value: number; suffix: string; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [n, setN] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    let done = false;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || done) return;
        done = true;
        if (prefersReduced()) {
          setN(value);
          return;
        }
        const t0 = performance.now();
        const dur = 1500;
        const step = (t: number) => {
          const p = Math.min((t - t0) / dur, 1);
          setN(Math.round(value * (1 - Math.pow(1 - p, 3))));
          if (p < 1) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      },
      { threshold: 0.4 }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [value]);

  return (
    <div ref={ref} className="ost-stat">
      <strong>
        {n}
        {suffix}
      </strong>
      <span>{label}</span>
    </div>
  );
}

/* ============================== COMPONENT ============================== */

export default function OurStory() {
  const rootRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const flightRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const baseRef = useRef<SVGPathElement>(null);
  const progRef = useRef<SVGPathElement>(null);
  const shipRef = useRef<SVGGElement>(null);
  const nodeEls = useRef<(HTMLLIElement | null)[]>([]);
  const jumpRef = useRef<(i: number) => void>(() => {});

  const [active, setActive] = useState(-1);
  const [flipped, setFlipped] = useState<boolean[]>(VALUES.map(() => false));

  /* ---------- warp starfield (reacts to scroll speed) ----------
     Phones: fewer stars, no glow blur, ~30fps, ignores height-only resizes (browser bars),
     and the loop fully stops when the section is off screen or the tab is hidden. */
  useEffect(() => {
    const canvas = canvasRef.current;
    const root = rootRef.current;
    if (!canvas || !root) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const mq = window.matchMedia(LITE_MQ);
    let lite = mq.matches;
    const reduce = prefersReduced();
    const dpr = Math.min(window.devicePixelRatio || 1, lite ? 1.5 : 2);
    let w = 0;
    let h = 0;
    let lastW = 0;
    let lastT = 0;
    let raf = 0;
    let visible = false;
    let last = window.scrollY;
    let vel = 0;

    type Star = { x: number; y: number; z: number; r: number; a: number; s: number; blue: boolean };
    let stars: Star[] = [];

    const resize = () => {
      lite = mq.matches;
      const rect = canvas.getBoundingClientRect();
      // mobile browser bars show/hide fire resize while scrolling: ignore height-only changes
      if (lite && lastW && Math.abs(rect.width - lastW) < 1) return;
      lastW = rect.width;
      w = rect.width;
      h = rect.height;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = lite ? Math.min(110, Math.floor((w * h) / 10000)) : Math.floor((w * h) / 5200);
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
    };

    const draw = (t: number) => {
      raf = requestAnimationFrame(draw);
      if (lite && t - lastT < 32) return; // cap at ~30fps on mobile
      lastT = t;

      const dy = window.scrollY - last;
      last = window.scrollY;
      vel += (dy - vel) * 0.18;
      const k = lite ? 2 : 1;

      ctx.clearRect(0, 0, w, h);
      for (const st of stars) {
        st.a += st.s * k;
        if (!reduce) {
          st.y -= vel * st.z * 0.5;
          if (st.y < -80) st.y = h + 80;
          if (st.y > h + 80) st.y = -80;
        }
        const tw = 0.55 + Math.sin(st.a) * 0.45;
        const col = st.blue ? `rgba(90,175,255,${0.35 + tw * 0.55})` : `rgba(220,232,255,${0.2 + tw * 0.7})`;
        if (!reduce && Math.abs(vel) > 4) {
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

    const start = () => {
      if (raf) return;
      last = window.scrollY;
      vel = 0;
      raf = requestAnimationFrame(draw);
    };
    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };

    const io = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        if (visible && !document.hidden) start();
        else stop();
      },
      { threshold: 0 }
    );
    const onVis = () => {
      if (document.hidden) stop();
      else if (visible) start();
    };

    resize();
    io.observe(root);
    window.addEventListener("resize", resize, { passive: true });
    document.addEventListener("visibilitychange", onVis);
    return () => {
      stop();
      io.disconnect();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  /* ---------- flight path: draws as you scroll, ship rides it ----------
     The loop only runs while the scroll position is still catching up, then goes idle. */
  useEffect(() => {
    const flight = flightRef.current;
    const svg = svgRef.current;
    const base = baseRef.current;
    const prog = progRef.current;
    const ship = shipRef.current;
    if (!flight || !svg || !base || !prog || !ship) return;

    const mq = window.matchMedia(LITE_MQ);
    const reduce = prefersReduced();
    let L = 1;
    let nodeY: number[] = [];
    let nodeLen: number[] = [];
    let samples: { len: number; y: number }[] = [];
    let cur = 0;
    let raf = 0;
    let visible = false;
    let lastActive = -2;
    let lastWinW = window.innerWidth;

    const layout = () => {
      const box = flight.getBoundingClientRect();
      const W = box.width;
      const H = box.height;
      const mobile = W < 760;
      const cx = mobile ? 26 : W / 2;
      const amp = mobile ? 12 : Math.min(W * 0.16, 160);

      nodeY = nodeEls.current.map((el) => (el ? el.getBoundingClientRect().top - box.top + DOT_TOP : 0));
      if (!nodeY.length) return;

      const pts = [nodeY[0] - 90, ...nodeY, nodeY[nodeY.length - 1] + 110];
      let d = `M ${cx} ${pts[0]}`;
      for (let i = 0; i < pts.length - 1; i++) {
        const y0 = pts[i];
        const y1 = pts[i + 1];
        const dy = y1 - y0;
        const dir = i % 2 ? 1 : -1;
        d += ` C ${cx + dir * amp} ${y0 + dy * 0.22}, ${cx + dir * amp} ${y1 - dy * 0.22}, ${cx} ${y1}`;
      }

      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      base.setAttribute("d", d);
      prog.setAttribute("d", d);
      L = base.getTotalLength();
      prog.style.strokeDasharray = `${L}`;

      const N = mobile ? 240 : 500;
      samples = [];
      for (let k = 0; k <= N; k++) {
        const len = (L * k) / N;
        samples.push({ len, y: base.getPointAtLength(len).y });
      }
      nodeLen = nodeY.map((y) => {
        for (const s of samples) if (s.y >= y) return s.len;
        return L;
      });
      kick();
    };

    const lenAtY = (y: number) => {
      if (y <= samples[0].y) return 0;
      if (y >= samples[samples.length - 1].y) return L;
      let lo = 0;
      let hi = samples.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (samples[mid].y < y) lo = mid + 1;
        else hi = mid;
      }
      return samples[lo].len;
    };

    const render = () => {
      prog.style.strokeDashoffset = `${L - cur}`;
      const p = base.getPointAtLength(cur);
      const q = base.getPointAtLength(Math.min(L, cur + 2));
      const ang = (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI;
      ship.setAttribute("transform", `translate(${p.x} ${p.y}) rotate(${ang})`);

      let a = -1;
      for (let i = 0; i < nodeLen.length; i++) if (nodeLen[i] <= cur + 4) a = i;
      if (a !== lastActive) {
        lastActive = a;
        setActive(a);
      }
    };

    const tick = () => {
      raf = 0;
      if (!visible || !samples.length) return;
      const box = flight.getBoundingClientRect();
      const lineY = window.innerHeight * 0.5 - box.top;
      const target = lenAtY(lineY);
      cur += (target - cur) * (reduce ? 1 : 0.14);
      if (Math.abs(target - cur) < 0.4) cur = target;
      render();
      if (cur !== target) raf = requestAnimationFrame(tick); // keep going only until it catches up
    };

    function kick() {
      if (raf || !visible) return;
      raf = requestAnimationFrame(tick);
    }

    jumpRef.current = (i: number) => {
      const box = flight.getBoundingClientRect();
      const top = window.scrollY + box.top + nodeY[i] - window.innerHeight * 0.5 + 4;
      window.scrollTo({ top, behavior: reduce ? "auto" : "smooth" });
    };

    const io = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        if (visible) kick();
        else if (raf) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
      },
      { threshold: 0 }
    );
    io.observe(flight);
    const ro = new ResizeObserver(layout);
    ro.observe(flight);
    const onResize = () => {
      // on phones the browser bars change the height while scrolling: only rebuild when the width changes
      if (mq.matches && window.innerWidth === lastWinW) return;
      lastWinW = window.innerWidth;
      layout();
    };
    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("scroll", kick, { passive: true });

    layout();
    return () => {
      if (raf) cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", kick);
    };
  }, []);

  const toggleFlip = (i: number) => setFlipped((f) => f.map((v, k) => (k === i ? !v : v)));

  return (
    <section ref={rootRef} id="our-story" className="ost" aria-labelledby="ost-title">
      <style>{css}</style>

      {/* sticky warp sky */}
      <div className="ost__sky" aria-hidden="true">
        <canvas ref={canvasRef} />
      </div>

      {/* ---------- header ---------- */}
      <header className="ost-head">
        <svg className="ost-head__star" viewBox="0 0 100 100" aria-hidden="true">
          <defs>
            <linearGradient id="ost-head-g" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#d6ecff" />
              <stop offset="1" stopColor="#2b8cff" />
            </linearGradient>
          </defs>
          <path
            d="M50 4 C53 36 64 47 96 50 C64 53 53 64 50 96 C47 64 36 53 4 50 C36 47 47 36 50 4 Z"
            fill="url(#ost-head-g)"
          />
        </svg>
        <h2 id="ost-title" className="ost-title">
          Our Story
        </h2>
        <p className="ost-sub">
          How ShivayTech went from building sites to growing businesses. Keep scrolling and follow the flight path from our
          first website to where we are today.
        </p>
        <svg className="ost-head__chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 9 L12 16 L19 9" />
        </svg>
      </header>

      {/* ---------- flight path timeline ---------- */}
      <div ref={flightRef} className="ost-flight">
        <svg ref={svgRef} className="ost-svg" aria-hidden="true" preserveAspectRatio="none">
          <defs>
            <linearGradient id="ost-ship" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#f2f9ff" />
              <stop offset="1" stopColor="#6fb4ff" />
            </linearGradient>
          </defs>
          <path ref={baseRef} className="ost-path ost-path--base" fill="none" />
          <path ref={progRef} className="ost-path ost-path--prog" fill="none" />
          <g ref={shipRef} className="ost-ship">
            <g transform="scale(1.35)">
              <path className="ost-flame" d="M-12 0 L-30 -6 L-23 0 L-30 6 Z" />
              <path d="M20 0 C12 -7 2 -9 -9 -7 L-14 -12 L-14 12 L-9 7 C2 9 12 7 20 0 Z" fill="url(#ost-ship)" />
              <circle cx="6" cy="0" r="2.6" fill="#0b2a66" />
              <circle cx="6" cy="0" r="1.2" fill="#bff0ff" />
            </g>
          </g>
        </svg>

        <ol className="ost-chapters">
          {CHAPTERS.map((c, i) => (
            <li
              key={c.title}
              ref={(el) => {
                nodeEls.current[i] = el;
              }}
              className={`ost-ch ${i % 2 ? "is-right" : "is-left"}${i <= active ? " is-passed" : ""}${
                i === active ? " is-current" : ""
              }`}
            >
              <button
                type="button"
                className="ost-node"
                onClick={() => jumpRef.current(i)}
                aria-label={`Go to chapter ${i + 1}: ${c.title}`}
              >
                <span />
              </button>
              <article className="ost-card">
                <span className="ost-card__num" aria-hidden="true">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <p className="ost-card__when">{c.when}</p>
                <h3>{c.title}</h3>
                <p className="ost-card__text">{c.text}</p>
                <ul className="ost-chips">
                  {c.chips.map((chip) => (
                    <li key={chip}>{chip}</li>
                  ))}
                </ul>
              </article>
            </li>
          ))}
        </ol>
      </div>

      {/* ---------- stats ---------- */}
      <div className="ost-stats">
        {STATS.map((s) => (
          <Counter key={s.label} {...s} />
        ))}
      </div>

      {/* ---------- founder + values ---------- */}
      <div className="ost-duo">
        <figure className="ost-founder">
          <svg className="ost-founder__mark" viewBox="0 0 100 100" aria-hidden="true">
            <path
              d="M50 6 C54 34 66 46 94 50 C66 54 54 66 50 94 C46 66 34 54 6 50 C34 46 46 34 50 6 Z"
              fill="url(#ost-ship)"
            />
          </svg>
          <blockquote>{FOUNDER.quote}</blockquote>
          <figcaption>
            <span className="ost-founder__sign">{FOUNDER.name}</span>
            <span className="ost-founder__role">{FOUNDER.role}</span>
          </figcaption>
        </figure>

        <div className="ost-values">
          <h3 className="ost-values__title">What we stand for</h3>
          <div className="ost-values__grid">
            {VALUES.map((v, i) => (
              <button
                key={v.title}
                type="button"
                className={`ost-flip${flipped[i] ? " is-flipped" : ""}`}
                onClick={() => toggleFlip(i)}
                aria-pressed={flipped[i]}
              >
                <span className="ost-flip__in">
                  <span className="ost-flip__f">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
                      <path d={v.icon} />
                    </svg>
                    <strong>{v.title}</strong>
                    <em>Tap to flip</em>
                  </span>
                  <span className="ost-flip__b">
                    <strong>{v.title}</strong>
                    <span>{v.back}</span>
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ---------- clients marquee ---------- */}
      <div className="ost-clients" aria-label="Brands we have worked with">
        <p>Brands that took off with us</p>
        <div className="ost-marquee">
          <div className="ost-marquee__track">
            {[...CLIENTS, ...CLIENTS].map((c, i) => (
              <span key={i} aria-hidden={i >= CLIENTS.length}>
                <i />
                {c}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* ---------- closing CTA ---------- */}
      <div className="ost-cta">
        <h3>Your story could be the next chapter.</h3>
        <p>Tell us what you are building and we will map out the website and marketing to get it found.</p>
        <div className="ost-cta__row">
          <a href="#contact" className="ost-btn ost-btn--outline">
            Get a Quote
          </a>
          <a href="#services" className="ost-btn ost-btn--solid">
            Our Services
          </a>
        </div>
      </div>

      {/* ---------- ending: intro to the next section ---------- */}
      <div className="ost-outro">
        <svg className="ost-outro__star" viewBox="0 0 100 100" aria-hidden="true">
          <defs>
            <linearGradient id="ost-outro-g" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#d6ecff" />
              <stop offset="1" stopColor="#2b8cff" />
            </linearGradient>
          </defs>
          <path d="M50 4 C53 36 64 47 96 50 C64 53 53 64 50 96 C47 64 36 53 4 50 C36 47 47 36 50 4 Z" fill="url(#ost-outro-g)" />
        </svg>
        <h2 className="ost-outro__title">How we work with you</h2>
        <p className="ost-outro__text">Six steps, one flight path. Keep scrolling and we&apos;ll show you how a project goes from the first chat to launch.</p>
        <svg className="ost-outro__chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 9 L12 16 L19 9" />
        </svg>
      </div>
    </section>
  );
}

/* ============================== STYLES ============================== */

const css = `
.ost{
  --bg-0:#000;
  --bg-1:#050506;
  --blue:#2b8cff;
  --blue-soft:#7bbcff;
  --silver:#dfe8f6;
  --silver-dim:#9fb0c9;
  position:relative;
  overflow-x:clip;
  color:var(--silver);
  font-family:'Manrope',system-ui,-apple-system,'Segoe UI',sans-serif;
  background:
    radial-gradient(60% 40% at 15% 8%, rgba(43,140,255,.09), transparent 70%),
    radial-gradient(50% 35% at 90% 38%, rgba(90,80,255,.06), transparent 70%),
    radial-gradient(60% 40% at 30% 92%, rgba(43,140,255,.07), transparent 70%),
    linear-gradient(180deg,#000,var(--bg-1) 55%,#000);
  isolation:isolate;
  padding:0 clamp(16px,3vw,40px) 0;
}
.ost *,.ost *::before,.ost *::after{box-sizing:border-box}
.ost > *:not(.ost__sky){position:relative;z-index:1}
.ost__sky{position:sticky;top:0;height:100vh;margin:0 calc(-1 * clamp(16px,3vw,40px)) -100vh;z-index:0;pointer-events:none}
.ost__sky canvas{width:100%;height:100%;display:block}

/* ---------- header ---------- */
.ost-head{
  position:relative;padding:clamp(88px,12vh,140px) 0 clamp(36px,6vh,72px);
  text-align:center;display:flex;flex-direction:column;align-items:center;
}
.ost-head::before{
  content:"";position:absolute;left:50%;top:52%;width:min(900px,100%);height:420px;transform:translate(-50%,-50%);
  background:radial-gradient(closest-side,rgba(43,140,255,.2),transparent 75%);
  filter:blur(8px);pointer-events:none;z-index:-1;
}
.ost-head__star{width:64px;height:64px;margin-bottom:clamp(24px,5vh,44px);filter:drop-shadow(0 0 16px rgba(80,160,255,.9))}
.ost-title{
  margin:0 0 26px;max-width:1100px;
  font-size:clamp(2.6rem,7vw,5.5rem);line-height:1.06;font-weight:700;letter-spacing:-.02em;text-wrap:balance;
  background:linear-gradient(180deg,#ffffff 20%,#8196b6 100%);
  -webkit-background-clip:text;background-clip:text;color:transparent;
  filter:drop-shadow(0 0 28px rgba(43,140,255,.25));
}
.ost-sub{margin:0 0 clamp(32px,6vh,56px);max-width:34em;font-size:clamp(1rem,1.7vw,1.3rem);line-height:1.7;color:#8fa6c8}
.ost-head__chev{width:28px;height:28px;color:var(--blue);animation:ost-bob 1.8s ease-in-out infinite}

/* ---------- flight path ---------- */
.ost-flight{position:relative;padding:20px 0 40px}
.ost-svg{position:absolute;left:0;top:0;width:100%;height:100%;z-index:0;pointer-events:none;overflow:visible}
.ost-path{stroke-linecap:round}
.ost-path--base{stroke:rgba(120,180,255,.2);stroke-width:2;stroke-dasharray:2 10}
.ost-path--prog{stroke:#5aa9ff;stroke-width:3;filter:drop-shadow(0 0 7px rgba(60,160,255,.95))}
.ost-ship{filter:drop-shadow(0 0 9px rgba(90,175,255,.95))}
.ost-flame{fill:#6fc3ff;animation:ost-flame .18s ease-in-out infinite alternate;transform-origin:-12px 0}


.ost-chapters{list-style:none;margin:0;padding:0;position:relative;z-index:1}
.ost-ch{position:relative;display:grid;grid-template-columns:1fr 1fr;margin-bottom:clamp(60px,11vh,140px)}
.ost-ch:last-child{margin-bottom:60px}
.ost-ch.is-left .ost-card{grid-column:1;justify-self:end;margin-right:72px}
.ost-ch.is-right .ost-card{grid-column:2;justify-self:start;margin-left:72px}

.ost-node{
  position:absolute;left:50%;top:${DOT_TOP}px;width:34px;height:34px;margin:-17px 0 0 -17px;padding:0;z-index:3;
  border-radius:50%;border:1.5px solid rgba(80,170,255,.5);background:rgba(6,14,40,.85);cursor:pointer;
  display:grid;place-items:center;transition:border-color .4s ease, box-shadow .4s ease;
}
.ost-node span{width:10px;height:10px;border-radius:50%;background:rgba(120,180,255,.4);transition:background .4s ease, box-shadow .4s ease}
.ost-node:focus-visible{outline:2px solid var(--blue-soft);outline-offset:3px}
.ost-ch.is-passed .ost-node{border-color:rgba(120,200,255,.95);box-shadow:0 0 18px rgba(60,160,255,.8)}
.ost-ch.is-passed .ost-node span{background:#cfeaff;box-shadow:0 0 12px 3px rgba(90,175,255,.95)}
.ost-ch.is-current .ost-node::after{
  content:"";position:absolute;inset:-9px;border-radius:50%;border:1.5px solid rgba(120,200,255,.7);
  animation:ost-ping 1.8s ease-out infinite;
}

.ost-card{
  position:relative;width:min(100%,460px);padding:28px 28px 24px;border-radius:22px;overflow:hidden;
  background:linear-gradient(160deg,rgba(120,190,255,.2),rgba(20,50,130,.26) 45%,rgba(6,14,40,.78));
  border:1.5px solid rgba(80,170,255,.35);
  box-shadow:0 0 14px rgba(43,140,255,.2), inset 0 2px 0 rgba(200,230,255,.25), inset 0 -10px 24px rgba(10,30,90,.6);
  backdrop-filter:blur(6px);
  opacity:.3;transform:translateY(26px) scale(.98);
  transition:opacity .7s ease, transform .7s cubic-bezier(.2,.8,.2,1), border-color .5s ease, box-shadow .5s ease;
}
.ost-ch.is-passed .ost-card{opacity:1;transform:none}
.ost-ch.is-current .ost-card{
  border-color:rgba(100,185,255,.95);
  box-shadow:0 0 30px rgba(43,140,255,.55), inset 0 2px 0 rgba(200,230,255,.55), inset 0 -10px 24px rgba(10,30,90,.7), inset 0 0 22px rgba(43,140,255,.25);
}
.ost-card__num{
  position:absolute;right:18px;top:-6px;font-size:5.2rem;font-weight:800;line-height:1;letter-spacing:-.04em;
  color:transparent;-webkit-text-stroke:1.5px rgba(120,190,255,.28);pointer-events:none;
}
.ost-card__when{margin:0 0 6px;font-size:.82rem;font-weight:600;color:var(--blue-soft)}
.ost-card h3{margin:0 0 10px;font-size:clamp(1.25rem,2vw,1.6rem);line-height:1.2;font-weight:700;color:#f2f7ff;text-shadow:0 0 14px rgba(43,140,255,.5);position:relative}
.ost-card__text{margin:0 0 16px;font-size:.98rem;line-height:1.7;color:var(--silver-dim);position:relative}
.ost-chips{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:8px;position:relative}
.ost-chips li{
  padding:5px 12px;border-radius:999px;font-size:.76rem;font-weight:600;color:#cfe6ff;
  border:1px solid rgba(80,170,255,.6);background:rgba(20,50,130,.35);box-shadow:inset 0 0 10px rgba(43,140,255,.2);
}

/* ---------- stats ---------- */
.ost-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px;margin:clamp(24px,4vw,56px) 0}
.ost-stat{
  padding:26px 22px;border-radius:22px;text-align:center;
  background:linear-gradient(160deg,rgba(120,190,255,.22),rgba(20,50,130,.28) 45%,rgba(6,14,40,.78));
  border:1.5px solid rgba(80,170,255,.8);
  box-shadow:0 0 20px rgba(43,140,255,.4), inset 0 2px 0 rgba(200,230,255,.45), inset 0 -10px 24px rgba(10,30,90,.7);
}
.ost-stat strong{display:block;font-size:clamp(2.2rem,4vw,3.4rem);font-weight:800;line-height:1.05;color:#f2f7ff;text-shadow:0 0 20px rgba(60,160,255,.9);font-variant-numeric:tabular-nums}
.ost-stat span{display:block;margin-top:8px;font-size:.9rem;color:var(--silver-dim)}

/* ---------- founder + values ---------- */
.ost-duo{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:clamp(16px,2.4vw,32px);align-items:stretch}
.ost-founder{
  margin:0;padding:clamp(26px,3vw,40px);border-radius:26px;display:flex;flex-direction:column;justify-content:space-between;gap:24px;
  background:linear-gradient(160deg,rgba(120,190,255,.18),rgba(20,50,130,.26) 45%,rgba(6,14,40,.8));
  border:1.5px solid rgba(80,170,255,.6);
  box-shadow:0 0 26px rgba(43,140,255,.3), inset 0 2px 0 rgba(200,230,255,.4), inset 0 -12px 26px rgba(10,30,90,.7);
}
.ost-founder__mark{width:46px;height:46px;filter:drop-shadow(0 0 12px rgba(120,190,255,.9))}
.ost-founder blockquote{margin:0;font-size:clamp(1.1rem,1.7vw,1.45rem);line-height:1.6;font-weight:600;color:#eaf3ff}
.ost-founder figcaption{display:flex;flex-direction:column;gap:2px}
.ost-founder__sign{font-family:'Allura',cursive;font-size:2.4rem;line-height:1;color:var(--blue-soft);text-shadow:0 0 14px rgba(43,140,255,.8)}
.ost-founder__role{font-size:.85rem;color:var(--silver-dim)}

.ost-values{display:flex;flex-direction:column;gap:16px}
.ost-values__title{margin:0;font-size:clamp(1.3rem,2vw,1.7rem);font-weight:700;color:#f2f7ff}
.ost-values__grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;flex:1}
.ost-flip{
  perspective:900px;min-height:200px;padding:0;margin:0;border:0;background:none;cursor:pointer;text-align:left;
  font:inherit;color:inherit;
}
.ost-flip:focus-visible{outline:2px solid var(--blue-soft);outline-offset:4px;border-radius:22px}
.ost-flip__in{position:relative;display:block;width:100%;height:100%;min-height:200px;transform-style:preserve-3d;transition:transform .75s cubic-bezier(.2,.8,.2,1)}
.ost-flip.is-flipped .ost-flip__in{transform:rotateY(180deg)}
.ost-flip__f,.ost-flip__b{
  position:absolute;inset:0;display:flex;flex-direction:column;gap:10px;padding:22px;border-radius:22px;
  backface-visibility:hidden;-webkit-backface-visibility:hidden;
  background:linear-gradient(160deg,rgba(120,190,255,.24),rgba(20,50,130,.3) 45%,rgba(6,14,40,.8));
  border:1.5px solid rgba(80,170,255,.8);
  box-shadow:0 0 18px rgba(43,140,255,.4), inset 0 2px 0 rgba(200,230,255,.45), inset 0 -10px 24px rgba(10,30,90,.7);
}
.ost-flip__f{justify-content:flex-end}
.ost-flip__f svg{position:absolute;left:22px;top:22px;width:34px;height:34px;color:#bfe0ff;filter:drop-shadow(0 0 10px rgba(90,175,255,.95))}
.ost-flip__f strong,.ost-flip__b strong{font-size:1.08rem;font-weight:700;color:#f2f7ff;text-shadow:0 0 12px rgba(43,140,255,.6)}
.ost-flip__f em{font-style:normal;font-size:.76rem;color:var(--blue-soft)}
.ost-flip__b{transform:rotateY(180deg);justify-content:center}
.ost-flip__b span{font-size:.9rem;line-height:1.6;color:var(--silver-dim)}

/* ---------- clients marquee ---------- */
.ost-clients{margin:clamp(40px,6vw,80px) 0 0;text-align:center}
.ost-clients p{margin:0 0 18px;font-size:.9rem;color:var(--silver-dim)}
.ost-marquee{
  overflow:hidden;
  -webkit-mask-image:linear-gradient(90deg,transparent,#000 12%,#000 88%,transparent);
  mask-image:linear-gradient(90deg,transparent,#000 12%,#000 88%,transparent);
}
.ost-marquee__track{display:flex;width:max-content;gap:14px;animation:ost-marquee 32s linear infinite}
.ost-marquee:hover .ost-marquee__track{animation-play-state:paused}
.ost-marquee__track span{
  display:inline-flex;align-items:center;gap:10px;white-space:nowrap;padding:12px 24px;border-radius:999px;
  font-size:.95rem;font-weight:700;color:#dbeaff;
  border:1.5px solid rgba(80,170,255,.7);background:rgba(10,24,60,.5);
  box-shadow:0 0 16px rgba(43,140,255,.35), inset 0 0 12px rgba(43,140,255,.15);
}
.ost-marquee__track i{width:8px;height:8px;border-radius:50%;background:#bfe0ff;box-shadow:0 0 10px 2px rgba(90,175,255,.9)}

/* ---------- CTA ---------- */
.ost-cta{
  margin-top:clamp(40px,6vw,80px);padding:clamp(32px,5vw,64px) clamp(20px,4vw,48px);border-radius:30px;text-align:center;
  background:
    radial-gradient(600px 260px at 50% 0%,rgba(43,140,255,.3),transparent 70%),
    linear-gradient(160deg,rgba(120,190,255,.16),rgba(20,50,130,.26) 45%,rgba(6,14,40,.82));
  border:1.5px solid rgba(80,170,255,.8);
  box-shadow:0 0 36px rgba(43,140,255,.45), inset 0 2px 0 rgba(200,230,255,.45), inset 0 -12px 28px rgba(10,30,90,.7);
}
.ost-cta h3{
  margin:0 0 12px;font-size:clamp(1.7rem,3.4vw,2.9rem);line-height:1.12;font-weight:700;letter-spacing:-.02em;text-wrap:balance;
  background:linear-gradient(180deg,#ffffff 10%,#b9c9e2 70%,#8196b6 100%);
  -webkit-background-clip:text;background-clip:text;color:transparent;
}
.ost-cta p{margin:0 auto 26px;max-width:540px;font-size:1rem;line-height:1.7;color:var(--silver-dim)}
.ost-cta__row{display:flex;flex-wrap:wrap;gap:14px;justify-content:center}
.ost-btn{
  flex:0 0 auto;min-width:max-content;white-space:nowrap;
  display:inline-flex;align-items:center;justify-content:center;
  padding:14px 30px;border-radius:999px;font-family:inherit;font-weight:700;font-size:.95rem;line-height:1.2;
  text-decoration:none;cursor:pointer;transition:transform .25s ease, box-shadow .25s ease;
}
.ost-btn:focus-visible{outline:2px solid var(--blue-soft);outline-offset:3px}
.ost-btn--outline{color:#fff;background:rgba(10,24,60,.5);border:1.5px solid var(--blue);box-shadow:0 0 16px rgba(43,140,255,.45), inset 0 0 12px rgba(43,140,255,.18)}
.ost-btn--outline:hover{transform:translateY(-2px);box-shadow:0 0 28px rgba(43,140,255,.75), inset 0 0 18px rgba(43,140,255,.3)}
.ost-btn--solid{color:#04102a;border:1.5px solid transparent;background:linear-gradient(180deg,#bfe0ff,#5aa9ff);box-shadow:0 0 22px rgba(70,160,255,.45)}
.ost-btn--solid:hover{transform:translateY(-2px);box-shadow:0 0 34px rgba(90,175,255,.8)}

/* ---------- ending: intro to the next section ---------- */
.ost-outro{
  min-height:100vh;margin-top:clamp(48px,8vw,96px);display:flex;flex-direction:column;align-items:center;justify-content:center;
  text-align:center;padding:60px 16px;
  background:radial-gradient(520px 280px at 50% 46%,rgba(43,140,255,.16),transparent 70%);
}
.ost-outro__star{width:64px;height:64px;margin-bottom:clamp(24px,5vh,48px);filter:drop-shadow(0 0 16px rgba(80,160,255,.9))}
.ost-outro__title{
  margin:0 0 26px;max-width:900px;font-size:clamp(2.6rem,7vw,5.5rem);line-height:1.06;font-weight:700;letter-spacing:-.02em;text-wrap:balance;
  background:linear-gradient(180deg,#ffffff 20%,#8196b6 100%);-webkit-background-clip:text;background-clip:text;color:transparent;
  filter:drop-shadow(0 0 28px rgba(43,140,255,.25));
}
.ost-outro__text{margin:0 0 clamp(32px,7vh,64px);max-width:34em;font-size:clamp(1rem,1.7vw,1.3rem);line-height:1.7;color:#8fa6c8}
.ost-outro__chev{width:28px;height:28px;color:var(--blue);animation:ost-bob 1.8s ease-in-out infinite}

/* ---------- keyframes ---------- */
@keyframes ost-blink{50%{opacity:0}}
@keyframes ost-cue{0%,100%{transform:scaleY(.4);opacity:.4;transform-origin:top}50%{transform:scaleY(1);opacity:1;transform-origin:top}}
@keyframes ost-flame{from{transform:scaleX(.7);opacity:.7}to{transform:scaleX(1.15);opacity:1}}
@keyframes ost-ping{0%{transform:scale(.8);opacity:1}100%{transform:scale(1.5);opacity:0}}
@keyframes ost-marquee{to{transform:translateX(calc(-50% - 7px))}}
@keyframes ost-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(8px)}}

/* ---------- responsive ---------- */
@media (max-width:980px){
  .ost-stats{grid-template-columns:repeat(2,minmax(0,1fr))}
  .ost-duo{grid-template-columns:1fr}
}
@media (max-width:760px){
  .ost-ch{grid-template-columns:1fr}
  .ost-ch.is-left .ost-card,.ost-ch.is-right .ost-card{grid-column:1;justify-self:stretch;margin:0 0 0 60px;width:auto}
  .ost-node{left:26px}
  .ost-card__num{font-size:4rem}
}
@media (max-width:520px){
  .ost-values__grid{grid-template-columns:1fr}
  .ost-btn{flex:1 1 100%}
}
@media (prefers-reduced-motion:reduce){
  .ost-caret,.ost-cue::after,.ost-flame,.ost-ch.is-current .ost-node::after,.ost-outro__chev{animation:none}
  .ost-marquee{overflow-x:auto}
  .ost-marquee__track{animation:none}
  .ost-card,.ost-flip__in{transition:none}
}

/* ====================================================================
   MOBILE: layout, touch scrolling and performance.
   Everything below sits inside media queries, so the desktop view is untouched.
   ==================================================================== */

/* ---------- tablets and phones ---------- */
@media (max-width:980px){
  .ost{-webkit-tap-highlight-color:transparent;-webkit-text-size-adjust:100%;text-size-adjust:100%}
  .ost button,.ost a{touch-action:manipulation}

  /* the star sky follows the small viewport so browser bars never resize it */
  @supports (height:100svh){
    .ost__sky{height:100svh;margin-bottom:-100svh}
  }

  /* cheaper paint: no live blur, no filters on things that move */
  .ost-card{
    -webkit-backdrop-filter:none;backdrop-filter:none;
    background:linear-gradient(160deg,rgba(60,120,210,.3),rgba(14,36,100,.5) 45%,rgba(6,14,40,.9));
    box-shadow:0 0 10px rgba(43,140,255,.2), inset 0 0 14px rgba(10,30,90,.5);
    transition:opacity .45s ease, transform .45s cubic-bezier(.2,.8,.2,1), border-color .4s ease, box-shadow .4s ease;
  }
  .ost-ch.is-current .ost-card{box-shadow:0 0 18px rgba(43,140,255,.5), inset 0 0 18px rgba(43,140,255,.2)}
  .ost-path--prog{filter:none}
  .ost-ship{filter:none}
  .ost-head::before{filter:none}
  .ost-head__star,.ost-outro__star,.ost-founder__mark{filter:none}
  .ost-outro__star{animation:none}
  .ost-title,.ost-outro__title{filter:none}
  .ost-flip__f svg{filter:none}
  .ost-stat,.ost-founder,.ost-flip__f,.ost-flip__b,.ost-cta{box-shadow:0 0 14px rgba(43,140,255,.3), inset 0 0 18px rgba(10,30,90,.6)}
  .ost-marquee__track{will-change:transform}
  .ost-marquee__track span{box-shadow:inset 0 0 10px rgba(43,140,255,.15)}

  /* render the lower blocks only when they get close to the screen */
  .ost-stats,.ost-duo,.ost-clients,.ost-cta{content-visibility:auto;contain-intrinsic-size:auto 520px}
  .ost-outro{min-height:min(100svh,640px);padding:72px 16px calc(80px + env(safe-area-inset-bottom,0px))}

  /* bigger touch target for the chapter dots */
  .ost-node::before{content:"";position:absolute;inset:-8px;border-radius:50%}
}

/* ---------- touch screens: no sticky hover effects ---------- */
@media (hover:none){
  .ost-btn--outline:hover,.ost-btn--solid:hover{transform:none}
  .ost-btn--outline:hover{box-shadow:0 0 16px rgba(43,140,255,.45), inset 0 0 12px rgba(43,140,255,.18)}
  .ost-btn--solid:hover{box-shadow:0 0 22px rgba(70,160,255,.45)}
  .ost-btn:active{opacity:.85}
  .ost-flip:active .ost-flip__in{opacity:.9}
}

/* ---------- phones ---------- */
@media (max-width:760px){
  .ost{padding-left:14px;padding-right:14px}
  .ost__sky{margin-left:-14px;margin-right:-14px}
  .ost-head{padding-top:84px;padding-bottom:32px}
  .ost-title{font-size:clamp(2.2rem,11vw,3rem);margin-bottom:18px}
  .ost-sub{font-size:1rem;margin-bottom:28px}
  .ost-flight{padding-top:8px}
  .ost-ch{margin-bottom:56px}
  .ost-ch:last-child{margin-bottom:36px}
  .ost-ch.is-left .ost-card,.ost-ch.is-right .ost-card{margin-left:54px}
  .ost-card{padding:22px 18px 18px;border-radius:18px}
  .ost-card h3{font-size:1.2rem}
  .ost-card__text{font-size:.95rem;line-height:1.65}
  .ost-card__num{font-size:3.4rem;right:12px}
  .ost-stats{gap:12px}
  .ost-stat{padding:20px 12px;border-radius:18px}
  .ost-stat strong{font-size:2.1rem}
  .ost-stat span{font-size:.82rem}
  .ost-founder{padding:24px 20px;border-radius:20px}
  .ost-founder__sign{font-size:2.1rem}
  .ost-flip{min-height:190px}
  .ost-flip__in{min-height:190px}
  .ost-flip__f,.ost-flip__b{padding:18px;border-radius:18px}
  .ost-flip__f svg{left:18px;top:18px}
  .ost-marquee__track{animation-duration:26s}
  .ost-marquee__track span{padding:10px 18px;font-size:.88rem}
  .ost-cta{padding:30px 18px;border-radius:22px}
  .ost-cta__row{gap:12px}
  .ost-btn{min-height:48px}
}

/* ---------- small phones ---------- */
@media (max-width:400px){
  .ost{padding-left:12px;padding-right:12px}
  .ost__sky{margin-left:-12px;margin-right:-12px}
  .ost-ch.is-left .ost-card,.ost-ch.is-right .ost-card{margin-left:50px}
  .ost-node{width:30px;height:30px;margin:-15px 0 0 -15px}
  .ost-stat strong{font-size:1.85rem}
  .ost-stat{padding:18px 8px}
  .ost-chips li{font-size:.72rem;padding:4px 10px}
}

/* ---------- short landscape phones ---------- */
@media (max-width:980px) and (orientation:landscape) and (max-height:520px){
  .ost-head{padding-top:64px}
  .ost-outro{min-height:auto;padding-top:56px;padding-bottom:56px}
}
`;