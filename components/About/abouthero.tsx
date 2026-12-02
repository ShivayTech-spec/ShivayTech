"use client";

import { useEffect, useRef } from "react";

/**
 * ShivayTech – About hero
 * Single file, CSS embedded. Drop into components/sections/AboutHero.tsx
 * All class names use the "abt-" prefix so they can't clash with other sections.
 */

// put your pictures in /public/images/about/ (or change the paths). Leave "" for no picture.
const SERVICES = [
  { name: "Web Development", image: "/images/web-development.jpg" },
  { name: "Web Redesign", image: "/images/web-redesign.jpg" },
  { name: "Web Maintenance", image: "/images/web-maintenance.jpg" },
  { name: "SEO Optimization", image: "/images/SEO.jpg" },
  { name: "Google Ads", image: "/images/google-ads.jpg" },
  { name: "Meta Ads", image: "/images/metaads.jpg" },
  { name: "Google Business Profile", image: "/images/google-business-profile.jpg" },
];

// ---- easy knobs ----
const RING_RADIUS = 330; // px, distance of slabs from centre
const RING_TILT = -16; // deg, tilt of the ring
const MAX_DPS = 1500; // deg/second at slider max
const DEFAULT_SPEED = 14; // slider start value (0-100)
const ILLUSION_IMAGE = ""; // optional: "/images/your-picture.png" -> shown as the hologram instead of the ST star
const HOLO_STAR =
  "M100 12 C108 68 132 92 188 100 C132 108 108 132 100 188 C92 132 68 108 12 100 C68 92 92 68 100 12 Z";
const HOLO_LAYERS = [-3, -2, -1, 0, 1, 2, 3]; // stacked slices = volumetric look
const HOLO_PARTICLES = Array.from({ length: 16 }, (_, i) => ({
  x: `${(i * 37) % 70 + 15}%`,
  d: `${(i * 0.43).toFixed(2)}s`,
  t: `${(3 + (i % 5) * 0.6).toFixed(1)}s`,
}));

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const dpsFor = (v: number) => Math.pow(v / 100, 2.5) * MAX_DPS;

export default function AboutHero() {
  const rootRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const spinRef = useRef<HTMLDivElement>(null);
  const sliderRef = useRef<HTMLInputElement>(null);
  const speedRef = useRef(DEFAULT_SPEED);

  // warp starfield: stars stretch into streaks when you scroll fast
  useEffect(() => {
    const canvas = canvasRef.current;
    const root = rootRef.current;
    if (!canvas || !root) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const mq = window.matchMedia("(max-width: 980px)");
    let lite = mq.matches; // lighter rendering on phones / tablets
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dpr = Math.min(window.devicePixelRatio || 1, lite ? 1.5 : 2);
    let w = 0;
    let h = 0;
    let lastW = 0;
    let raf = 0;
    let lastT = 0;
    let visible = false;
    let last = window.scrollY;
    let vel = 0;

    type Star = { x: number; y: number; z: number; r: number; a: number; s: number; blue: boolean };
    let stars: Star[] = [];

    const resize = () => {
      lite = mq.matches;
      const rect = canvas.getBoundingClientRect();
      // mobile browser bars show/hide fire resize while scrolling - ignore height-only changes
      if (lite && lastW && Math.abs(rect.width - lastW) < 1) return;
      lastW = rect.width;
      w = rect.width;
      h = rect.height;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.floor((w * h) / (lite ? 9000 : 5200));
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
          if (st.blue && !lite) {
            ctx.shadowBlur = 12;
            ctx.shadowColor = "rgba(40,140,255,0.9)";
          } else if (!lite) {
            ctx.shadowBlur = 0;
          }
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(st.x, st.y, st.blue && lite ? st.r * 1.25 : st.r, 0, Math.PI * 2);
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

  // orbit spin driven by the speed slider (with fan-like inertia)
  useEffect(() => {
    const root = rootRef.current;
    const spin = spinRef.current;
    if (!root || !spin) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      speedRef.current = 0;
      if (sliderRef.current) sliderRef.current.value = "0";
    }

    let visible = false;
    let angle = 0;
    let cur = dpsFor(speedRef.current);
    let last = performance.now();
    let raf = 0;
    let lastB = "";
    let lastI = "";
    let holoOn = false;

    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min((t - last) / 1000, 0.05);
      last = t;

      const target = dpsFor(speedRef.current);
      cur += (target - cur) * Math.min(1, dt * 2.2);
      if (cur > 0.01) {
        angle = (angle + cur * dt) % 360;
        spin.style.transform = `rotateY(${angle}deg)`;
      }

      const b = clamp((cur - 300) / 600, 0, 1).toFixed(3);
      if (b !== lastB) {
        lastB = b;
        root.style.setProperty("--blur", b);
      }
      const il = clamp((cur - 700) / 500, 0, 1).toFixed(3);
      if (il !== lastI) {
        lastI = il;
        root.style.setProperty("--illu", il);
        const on = il !== "0.000";
        if (on !== holoOn) {
          holoOn = on;
          if (on) root.setAttribute("data-holo", "1");
          else root.removeAttribute("data-holo");
        }
      }
    };

    const start = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(loop);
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
    io.observe(root);
    document.addEventListener("visibilitychange", onVis);

    return () => {
      stop();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  return (
    <section ref={rootRef} className="abt" aria-labelledby="abt-title">
      <style>{css}</style>

      <canvas ref={canvasRef} className="abt__stars" aria-hidden="true" />

      <div className="abt__inner">
        {/* ---------- copy ---------- */}
        <div className="abt__copy">
          <span className="abt__pill">About ShivayTech</span>

          <h1 id="abt-title" className="abt__title">
            Websites that look sharp. Marketing that brings customers.
          </h1>

          <p className="abt__text">
            ShivayTech is a web development and digital marketing company based
            in Punjab. We design, build and maintain your website, then grow it
            with SEO, Google Ads, Meta Ads and Google Business Profile
            optimization, so your business gets found and gets enquiries.
          </p>

          <div className="abt__actions">
            <a href="/Contact" className="abt-btn abt-btn--outline">
              Get a Quote
            </a>
            <a href="#services" className="abt-btn abt-btn--solid">
              Our Services
            </a>
          </div>
        </div>

        {/* ---------- 3D scene ---------- */}
        <div className="abt__stage" aria-hidden="true">
          {/* shared defs for the hologram */}
          <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
            <defs>
              <linearGradient id="abt-hg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#8fe9ff" stopOpacity=".6" />
                <stop offset="1" stopColor="#2b7fff" stopOpacity=".28" />
              </linearGradient>
              <pattern id="abt-lines" patternUnits="userSpaceOnUse" width="200" height="6">
                <rect width="200" height="2" fill="rgba(210,245,255,.55)" />
                <animateTransform attributeName="patternTransform" type="translate" from="0 0" to="0 12" dur="1.4s" repeatCount="indefinite" />
              </pattern>
            </defs>
          </svg>

          {/* hologram revealed at full speed */}
          <div className="abt-holo">
            <div className="abt-holo__beam" />
            <div className="abt-holo__rings"><i /><i /><i /></div>
            <div className="abt-holo__base" />
            <div className="abt-holo__particles">
              {HOLO_PARTICLES.map((p, i) => (
                <span key={i} style={{ ["--x" as string]: p.x, ["--d" as string]: p.d, ["--t" as string]: p.t }} />
              ))}
            </div>
            <div className="abt-holo__fx">
              <div className="abt-holo__persp">
                <div className="abt-holo__float">
                  <div className="abt-holo__spin">
                    {HOLO_LAYERS.map((i) => (
                      <div
                        key={i}
                        className="abt-holo__layer"
                        style={{ transform: `translateZ(${i * 6}px)`, opacity: 1 - Math.abs(i) * 0.16 }}
                      >
                        {ILLUSION_IMAGE ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={ILLUSION_IMAGE} alt="" loading="lazy" decoding="async" />
                        ) : (
                          <svg viewBox="0 0 200 200">
                            <path d={HOLO_STAR} fill="url(#abt-hg)" stroke="#a6ecff" strokeWidth="1.3" strokeLinejoin="round" />
                            <path d={HOLO_STAR} fill="url(#abt-lines)" />
                          </svg>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            <div className="abt-holo__label">
              <strong>ShivayTech</strong>
              <span>Web &amp; Digital Marketing</span>
            </div>
          </div>

          <div className="abt-fx">
            <div className="abt-persp">
              <div className="abt-scene">
                <div className="abt-core">
                  <svg viewBox="0 0 100 100" className="abt-core__star">
                    <defs>
                      <linearGradient id="abt-cg" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0" stopColor="#eaf4ff" />
                        <stop offset="0.5" stopColor="#8cc4ff" />
                        <stop offset="1" stopColor="#2b7fff" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M50 6 C54 34 66 46 94 50 C66 54 54 66 50 94 C46 66 34 54 6 50 C34 46 46 34 50 6 Z"
                      fill="url(#abt-cg)"
                    />
                  </svg>
                </div>

                <div className="abt-ring" style={{ ["--tilt" as string]: `${RING_TILT}deg` }}>
                  <div
                    className="abt-sweep"
                    style={{
                      width: (RING_RADIUS + 70) * 2,
                      height: (RING_RADIUS + 70) * 2,
                      left: -(RING_RADIUS + 70),
                      top: -(RING_RADIUS + 70),
                    }}
                  />
                  <div ref={spinRef} className="abt-ring__spin">
                    {SERVICES.map(({ name, image }, i) => (
                      <div
                        key={name}
                        className="abt-slab"
                        style={{
                          transform: `rotateY(${(360 / SERVICES.length) * i}deg) translateZ(${RING_RADIUS}px)`,
                        }}
                      >
                        {image ? (
                          <>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={image}
                              alt=""
                              className="abt-slab__img"
                              loading="lazy"
                              decoding="async"
                              draggable={false}
                              onError={(e) => (e.currentTarget.style.display = "none")}
                            />
                            <span className="abt-slab__shade" />
                          </>
                        ) : null}
                        <span className="abt-slab__dot" />
                        <span className="abt-slab__label">{name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* speed handle */}
      <div className="abt-speed">
        <span className="abt-speed__label">Spin</span>
        <input
          ref={sliderRef}
          type="range"
          min={0}
          max={100}
          step={1}
          defaultValue={DEFAULT_SPEED}
          onChange={(e) => (speedRef.current = Number(e.target.value))}
          aria-label="Orbit spin speed"
          title="Spin speed - push it to the max to see something"
        />
      </div>
    </section>
  );
}

const css = `
.abt{
  --bg-0:#000;
  --bg-1:#050506;
  --blue:#2b8cff;
  --blue-soft:#7bbcff;
  --silver:#dfe8f6;
  --silver-dim:#9fb0c9;
  --blur:0;
  --illu:0;
  position:relative;
  min-height:100vh;
  overflow:hidden;
  display:flex;
  align-items:center;
  color:var(--silver);
  font-family:'Manrope',system-ui,-apple-system,'Segoe UI',sans-serif;
  background:
    radial-gradient(60% 40% at 15% 8%, rgba(43,140,255,.09), transparent 70%),
    radial-gradient(50% 35% at 90% 38%, rgba(90,80,255,.06), transparent 70%),
    radial-gradient(60% 40% at 30% 92%, rgba(43,140,255,.07), transparent 70%),
    linear-gradient(180deg,#000,var(--bg-1) 55%,#000);
  isolation:isolate;
  -webkit-tap-highlight-color:transparent;
  -webkit-text-size-adjust:100%;
  text-size-adjust:100%;
}
.abt *,.abt *::before,.abt *::after{box-sizing:border-box}
.abt__stars{position:absolute;inset:0;width:100%;height:100%;z-index:-2;pointer-events:none}

/* hologram is fully transparent until high spin speed, so skip rendering it completely */
.abt:not([data-holo]) .abt-holo{display:none}

.abt__inner{
  position:relative;z-index:2;
  width:100%;max-width:none;margin:0;
  padding:96px clamp(16px,3vw,40px) 72px;
  display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);
  align-items:center;gap:clamp(16px,2vw,32px);
}

/* ---------- copy ---------- */
.abt__copy{position:relative;z-index:3;min-width:0}
.abt__pill{
  display:inline-block;padding:9px 20px;border-radius:999px;
  border:1px solid rgba(60,150,255,.7);
  background:rgba(10,24,60,.45);backdrop-filter:blur(10px);
  box-shadow:0 0 18px rgba(43,140,255,.35), inset 0 0 14px rgba(43,140,255,.12);
  font-size:.85rem;font-weight:600;letter-spacing:.02em;color:var(--blue-soft);
}
.abt__title{
  margin:22px 0 18px;max-width:640px;
  font-size:clamp(2rem,3.6vw,3.3rem);
  line-height:1.12;font-weight:700;letter-spacing:-.02em;text-wrap:balance;
  background:linear-gradient(180deg,#ffffff 10%,#b9c9e2 55%,#8196b6 100%);
  -webkit-background-clip:text;background-clip:text;color:transparent;
  filter:drop-shadow(0 0 22px rgba(43,140,255,.25));
  overflow-wrap:anywhere;
}
.abt__text{
  max-width:560px;margin:0 0 28px;
  font-size:clamp(.95rem,1.1vw,1.05rem);line-height:1.7;color:var(--silver-dim);
}
.abt__actions{
  position:relative;z-index:4;
  display:flex;flex-direction:row;flex-wrap:wrap;align-items:center;gap:14px;
}
.abt-btn{
  position:relative;z-index:4;
  flex:0 0 auto;width:auto;min-width:max-content;white-space:nowrap;
  display:inline-flex;align-items:center;justify-content:center;
  padding:14px 30px;border-radius:999px;
  font-family:inherit;font-weight:700;font-size:.95rem;line-height:1.2;
  text-decoration:none;cursor:pointer;
  transition:transform .25s ease, box-shadow .25s ease;
}
.abt-btn:focus-visible{outline:2px solid var(--blue-soft);outline-offset:3px}
.abt-btn--outline{
  color:#fff;background:rgba(10,24,60,.5);border:1.5px solid var(--blue);
  box-shadow:0 0 16px rgba(43,140,255,.45), inset 0 0 12px rgba(43,140,255,.18);
}
.abt-btn--outline:hover{transform:translateY(-2px);box-shadow:0 0 28px rgba(43,140,255,.75), inset 0 0 18px rgba(43,140,255,.3)}
.abt-btn--solid{
  color:#04102a;border:1.5px solid transparent;
  background:linear-gradient(180deg,#bfe0ff,#5aa9ff);
  box-shadow:0 0 22px rgba(70,160,255,.45);
}
.abt-btn--solid:hover{transform:translateY(-2px);box-shadow:0 0 34px rgba(90,175,255,.8)}

/* ---------- 3D stage ---------- */
.abt__stage{
  position:relative;z-index:1;height:min(78vh,640px);min-height:420px;
  display:flex;align-items:center;justify-content:center;
  pointer-events:none;
}
.abt-holo{
  position:absolute;left:50%;top:50%;width:340px;height:520px;z-index:0;
  transform:translate(-50%,-50%) scale(calc(.9 + var(--illu) * .1));
  opacity:var(--illu);pointer-events:none;
  animation:abt-flicker 6s steps(1) infinite;
}
.abt-holo__beam{
  position:absolute;left:20px;right:20px;top:50px;height:390px;
  clip-path:polygon(34% 100%,66% 100%,100% 0,0 0);
  background:
    repeating-linear-gradient(90deg,rgba(150,225,255,.0) 0 7px,rgba(150,225,255,.16) 7px 8px),
    linear-gradient(0deg,rgba(80,180,255,.5),rgba(60,150,255,.12) 55%,rgba(60,150,255,0));
  filter:blur(1.5px);
}
.abt-holo__base{
  position:absolute;left:50%;top:428px;width:260px;height:56px;margin-left:-130px;border-radius:50%;
  background:
    radial-gradient(ellipse at 50% 45%,#bfeaff 0,#58b4ff 16%,rgba(30,100,220,.85) 38%,#07163a 70%);
  border:1.5px solid rgba(130,210,255,.9);
  box-shadow:0 0 34px 6px rgba(60,160,255,.8),0 14px 30px rgba(0,0,0,.6),inset 0 -8px 14px rgba(0,10,40,.8);
}
.abt-holo__rings i{
  position:absolute;left:50%;top:440px;border-radius:50%;
  border:1.5px solid rgba(140,220,255,.75);box-shadow:0 0 12px rgba(80,180,255,.7);
  transform:translate(-50%,-50%);
}
.abt-holo__rings i:nth-child(1){width:330px;height:76px;animation:abt-ringpulse 3s ease-in-out infinite}
.abt-holo__rings i:nth-child(2){width:390px;height:92px;border-style:dashed;opacity:.55;animation:abt-ringpulse 3s ease-in-out .6s infinite}
.abt-holo__rings i:nth-child(3){width:450px;height:108px;opacity:.3;animation:abt-ringpulse 3s ease-in-out 1.2s infinite}
.abt-holo__particles span{
  position:absolute;left:var(--x);top:440px;width:3px;height:3px;border-radius:50%;
  background:#c4eeff;box-shadow:0 0 8px 2px #5ac8ff;opacity:0;
  animation:abt-rise var(--t) linear var(--d) infinite;
}
.abt-holo__fx{
  position:absolute;inset:0;
  filter:drop-shadow(2px 0 0 rgba(255,70,140,.38)) drop-shadow(-2px 0 0 rgba(70,255,255,.38)) drop-shadow(0 0 16px rgba(70,170,255,.9));
  animation:abt-glitch 5s steps(1) infinite;
}
.abt-holo__persp{position:absolute;left:50%;top:190px;width:0;height:0;perspective:900px}
.abt-holo__float{position:absolute;left:0;top:0;transform-style:preserve-3d;animation:abt-float 4s ease-in-out infinite}
.abt-holo__spin{position:absolute;left:0;top:0;transform-style:preserve-3d;animation:abt-holospin 9s linear infinite}
.abt-holo__layer{position:absolute;left:-115px;top:-115px;width:230px;height:230px}
.abt-holo__layer svg,.abt-holo__layer img{width:100%;height:100%;display:block;object-fit:contain}
.abt-holo__layer img{filter:grayscale(1) sepia(1) hue-rotate(165deg) saturate(5) brightness(1.15);mix-blend-mode:screen}
.abt-holo__label{position:absolute;left:0;right:0;top:344px;text-align:center;display:flex;flex-direction:column;gap:4px}
.abt-holo__label strong{
  font-size:1.5rem;font-weight:800;letter-spacing:.14em;color:#c9f1ff;
  text-shadow:0 0 14px rgba(80,190,255,.95),2px 0 0 rgba(255,70,140,.35),-2px 0 0 rgba(70,255,255,.35);
}
.abt-holo__label span{font-size:.72rem;font-weight:600;letter-spacing:.2em;color:#7fcfff;text-shadow:0 0 8px rgba(60,160,255,.9)}

/* blur disc where the blades were */
.abt-sweep{
  position:absolute;border-radius:50%;pointer-events:none;
  transform:rotateX(90deg);
  background:radial-gradient(circle,rgba(0,0,0,0) 36%,rgba(60,150,255,.22) 50%,rgba(130,200,255,.5) 60%,rgba(60,150,255,.28) 76%,rgba(0,0,0,0) 84%);
  opacity:calc(var(--blur) * .9);
}

.abt-fx{
  position:absolute;inset:0;display:flex;align-items:center;justify-content:center;
  filter:blur(calc(var(--blur) * 3px));
  opacity:calc(1 - var(--illu) * 1.6);
}
.abt-persp{position:relative;width:0;height:0;perspective:1400px}
.abt-scene{position:absolute;left:0;top:0;width:0;height:0;transform-style:preserve-3d}
.abt-core{
  position:absolute;left:-90px;top:-90px;width:180px;height:180px;border-radius:50%;
  display:grid;place-items:center;
  background:radial-gradient(circle at 50% 40%,rgba(120,190,255,.5),rgba(20,60,150,.55) 55%,rgba(5,14,40,.9) 100%);
  border:1.5px solid rgba(90,175,255,.85);
  box-shadow:0 0 50px rgba(43,140,255,.7), 0 0 120px rgba(43,140,255,.4), inset 0 0 40px rgba(120,190,255,.35);
  animation:abt-pulse 5s ease-in-out infinite;
}
.abt-core__star{width:62%;height:62%;filter:drop-shadow(0 0 14px rgba(120,190,255,.9))}

.abt-ring{position:absolute;left:0;top:0;transform-style:preserve-3d;transform:rotateX(var(--tilt))}
.abt-ring__spin{position:absolute;left:0;top:0;transform-style:preserve-3d}

.abt-slab{
  position:absolute;left:-80px;top:-100px;width:160px;height:200px;
  border-radius:20px;padding:16px;
  display:flex;flex-direction:column;justify-content:flex-end;gap:10px;
  background:
    linear-gradient(160deg,rgba(120,190,255,.28),rgba(20,50,130,.32) 45%,rgba(6,14,40,.78));
  border:1.5px solid rgba(80,170,255,.9);
  box-shadow:
    0 0 22px rgba(43,140,255,.55),
    inset 0 2px 0 rgba(200,230,255,.55),
    inset 0 -10px 24px rgba(10,30,90,.7),
    inset 0 0 22px rgba(43,140,255,.25);
  backdrop-filter:blur(4px);
}
.abt-slab__img{
  position:absolute;left:6px;top:6px;width:calc(100% - 12px);height:calc(100% - 12px);
  object-fit:cover;border-radius:14px;display:block;
  -webkit-user-drag:none;user-select:none;
}
.abt-slab__shade{
  position:absolute;left:6px;top:6px;width:calc(100% - 12px);height:calc(100% - 12px);border-radius:14px;
  background:linear-gradient(180deg,rgba(4,10,30,0) 40%,rgba(4,10,30,.88) 100%);
  box-shadow:inset 0 0 18px rgba(43,140,255,.35);
}
.abt-slab__dot,.abt-slab__label{position:relative;z-index:1}
.abt-slab__dot{
  width:10px;height:10px;border-radius:50%;background:#bfe0ff;
  box-shadow:0 0 12px 3px rgba(90,175,255,.9);
}
.abt-slab__label{opacity:calc(1 - var(--blur) * .85);font-size:.95rem;font-weight:700;line-height:1.25;color:#eaf3ff;text-shadow:0 0 10px rgba(43,140,255,.7)}

@keyframes abt-pulse{0%,100%{box-shadow:0 0 50px rgba(43,140,255,.7),0 0 120px rgba(43,140,255,.4),inset 0 0 40px rgba(120,190,255,.35)}50%{box-shadow:0 0 70px rgba(60,160,255,.95),0 0 150px rgba(43,140,255,.55),inset 0 0 52px rgba(120,190,255,.5)}}

@keyframes abt-holospin{from{transform:rotateY(0)}to{transform:rotateY(360deg)}}
@keyframes abt-float{0%,100%{transform:translateY(-6px)}50%{transform:translateY(8px)}}
@keyframes abt-rise{0%{transform:translateY(0);opacity:0}15%{opacity:1}100%{transform:translateY(-330px);opacity:0}}
@keyframes abt-ringpulse{0%,100%{opacity:.35;transform:translate(-50%,-50%) scale(.96)}50%{opacity:1;transform:translate(-50%,-50%) scale(1.03)}}
@keyframes abt-flicker{0%,100%{filter:brightness(1)}91%{filter:brightness(.72)}93%{filter:brightness(1.25)}95%{filter:brightness(.85)}97%{filter:brightness(1)}}
@keyframes abt-glitch{0%,92%,100%{transform:translateX(0)}93%{transform:translateX(3px) skewX(2deg)}94%{transform:translateX(-3px)}96%{transform:translateX(0)}}

/* ---------- speed handle ---------- */
.abt-speed{
  position:absolute;right:16px;bottom:16px;z-index:6;
  display:flex;align-items:center;gap:8px;
  padding:6px 12px;border-radius:999px;
  background:rgba(8,18,48,.6);backdrop-filter:blur(8px);
  border:1px solid rgba(60,150,255,.55);
  box-shadow:0 0 14px rgba(43,140,255,.3);
}
.abt-speed__label{font-size:.7rem;font-weight:700;color:var(--blue-soft);letter-spacing:.02em}
.abt-speed input[type=range]{
  -webkit-appearance:none;appearance:none;width:96px;height:14px;margin:0;background:transparent;cursor:pointer;
  touch-action:pan-y;
}
.abt-speed input[type=range]::-webkit-slider-runnable-track{height:3px;border-radius:3px;background:linear-gradient(90deg,#1d5fd0,#7bbcff);box-shadow:0 0 8px rgba(43,140,255,.7)}
.abt-speed input[type=range]::-moz-range-track{height:3px;border-radius:3px;background:linear-gradient(90deg,#1d5fd0,#7bbcff);box-shadow:0 0 8px rgba(43,140,255,.7)}
.abt-speed input[type=range]::-webkit-slider-thumb{
  -webkit-appearance:none;appearance:none;width:14px;height:14px;margin-top:-5.5px;border-radius:50%;
  background:radial-gradient(circle at 35% 30%,#fff,#9fd0ff);border:1px solid #2b8cff;box-shadow:0 0 10px rgba(90,175,255,.95);
}
.abt-speed input[type=range]::-moz-range-thumb{
  width:12px;height:12px;border-radius:50%;
  background:radial-gradient(circle at 35% 30%,#fff,#9fd0ff);border:1px solid #2b8cff;box-shadow:0 0 10px rgba(90,175,255,.95);
}
.abt-speed input[type=range]:focus-visible{outline:2px solid var(--blue-soft);outline-offset:4px;border-radius:4px}

/* ====================================================================
   RESPONSIVE + MOBILE PERFORMANCE  (desktop > 980px is untouched)
   ==================================================================== */

/* tablets & phones */
@media (max-width:980px){
  .abt{
    --s:.72;
    touch-action:pan-y;
    overscroll-behavior:auto;
  }
  @supports (min-height:100svh){
    .abt{min-height:100svh}
  }

  .abt__inner{
    grid-template-columns:1fr;
    padding-top:88px;
    padding-bottom:88px;
    gap:8px;
  }

  /* stage scales with --s, layout height follows the scale so no dead space */
  .abt__stage{
    order:-1;
    min-height:0;
    height:calc(560px * var(--s));
    transform:scale(var(--s));
    transform-origin:50% 50%;
    margin:0;
    contain:none;
  }

  /* ---- remove heavy GPU work ---- */
  .abt__pill,
  .abt-speed,
  .abt-slab{
    -webkit-backdrop-filter:none;
    backdrop-filter:none;
  }
  .abt__pill{background:rgba(10,24,60,.7);box-shadow:0 0 12px rgba(43,140,255,.3)}
  .abt-speed{background:rgba(8,18,48,.85);box-shadow:0 0 10px rgba(43,140,255,.25)}
  .abt__title{filter:none}
  .abt-fx{filter:none}
  .abt-slab{
    background:linear-gradient(160deg,rgba(60,120,210,.45),rgba(14,36,100,.6) 45%,rgba(6,14,40,.88));
    box-shadow:0 0 14px rgba(43,140,255,.45), inset 0 0 14px rgba(43,140,255,.2);
    backface-visibility:hidden;
    -webkit-backface-visibility:hidden;
  }
  .abt-ring__spin{will-change:transform}
  .abt-core{
    animation:none;
    box-shadow:0 0 36px rgba(43,140,255,.7), 0 0 70px rgba(43,140,255,.35), inset 0 0 30px rgba(120,190,255,.35);
  }
  .abt-core__star{filter:none}
  .abt-slab__dot{box-shadow:0 0 8px 2px rgba(90,175,255,.85)}
  .abt-slab__label{text-shadow:none}

  /* lighter hologram */
  .abt-holo{animation:none}
  .abt-holo__fx{
    animation:none;
    filter:drop-shadow(0 0 10px rgba(70,170,255,.85));
  }
  .abt-holo__beam{filter:none}
  .abt-holo__layer:nth-child(even){display:none}
  .abt-holo__particles span:nth-child(n+8){display:none}
  .abt-holo__rings i:nth-child(3){display:none}
  .abt-holo__label strong{text-shadow:0 0 10px rgba(80,190,255,.9)}

  /* touch devices: no sticky hover states */
  .abt-btn{transition:none}
}

@media (max-width:980px) and (hover:none){
  .abt-btn--outline:hover,
  .abt-btn--solid:hover{transform:none}
  .abt-btn:active{transform:scale(.97)}
}

/* large phones / small tablets */
@media (max-width:760px){
  .abt{--s:.6}
  .abt__inner{padding-left:18px;padding-right:18px}
  .abt__title{font-size:clamp(1.8rem,7vw,2.3rem);margin:18px 0 14px;max-width:100%}
  .abt__text{max-width:100%;margin-bottom:24px}
}

/* phones */
@media (max-width:600px){
  .abt{--s:.5}
  .abt__pill{padding:8px 16px;font-size:.78rem}
  .abt__actions{gap:12px}
  .abt-btn{
    flex:1 1 auto;
    min-width:0;
    min-height:48px;
    padding:14px 22px;
    font-size:.92rem;
  }
  .abt-speed{
    right:50%;
    transform:translateX(50%);
    bottom:calc(14px + env(safe-area-inset-bottom, 0px));
    padding:8px 16px;
    gap:10px;
  }
  .abt-speed__label{font-size:.78rem}
  .abt-speed input[type=range]{width:150px;height:28px}
  .abt-speed input[type=range]::-webkit-slider-thumb{width:22px;height:22px;margin-top:-9.5px}
  .abt-speed input[type=range]::-moz-range-thumb{width:20px;height:20px}
  .abt-speed input[type=range]::-webkit-slider-runnable-track{height:4px}
  .abt-speed input[type=range]::-moz-range-track{height:4px}
}

@media (max-width:480px){
  .abt{--s:.44}
  .abt__inner{padding-top:80px;padding-left:16px;padding-right:16px}
  .abt__title{font-size:clamp(1.65rem,8vw,2rem)}
  .abt__text{font-size:.95rem;line-height:1.65}
}

@media (max-width:400px){
  .abt{--s:.4}
  .abt__title{font-size:1.65rem}
}

@media (max-width:340px){
  .abt{--s:.36}
  .abt-btn{padding:13px 16px;font-size:.88rem}
  .abt-speed input[type=range]{width:120px}
}

/* short landscape phones */
@media (max-width:980px) and (orientation:landscape) and (max-height:520px){
  .abt{min-height:auto}
  .abt__inner{padding-top:72px;padding-bottom:84px}
}

@media (prefers-reduced-motion:reduce){
  .abt-core,.abt-holo,.abt-holo__fx,.abt-holo__float,.abt-holo__spin,.abt-holo__rings i,.abt-holo__particles span{animation:none}
}
`;