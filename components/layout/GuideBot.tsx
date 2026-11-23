"use client";

/**
 * GuideBot — ShivayTech 3D guide robot (dark glass sphere with a very thin crescent shine, pale cyan pill eyes)
 * + AI receptionist: clicking the robot opens the chat panel (ReceptionistChat).
 *
 * Put at: components/layout/GuideBot.tsx
 * Mount ONCE in app/layout.tsx (inside <body>, after {children}) so it survives page changes:
 *
 *   import GuideBot from "@/components/layout/GuideBot";
 *   ...
 *   <body>{children}<GuideBot /></body>
 *
 * How it knows what to say (priority order):
 *   1. Any element with  data-guide="Title | Main point"
 *   2. The GUIDES config below (CSS selectors per route)
 *   3. Auto mode: every <section> that has a heading (uses heading + first paragraph)
 */

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import * as THREE from "three";
import gsap from "gsap";

// loaded only when a visitor first touches the robot, so it adds nothing to page load
const ReceptionistChat = dynamic(() => import("./ReceptionistChat"), { ssr: false });

/* ───────────── YOUR CONTACT DETAILS (edit these) ───────────── */

const WHATSAPP_NUMBER = "918091965901"; // country code + number, digits only
const WHATSAPP_TEXT = "Hi ShivayTech, I'd like to know more about your services.";
const INSTAGRAM_URL = "https://www.instagram.com/shivay___tech/";
const PHONE_NUMBER = "+918091965901";
const FAB_EVERY_MS = 10000; // how often the contact buttons pop out
const FAB_VISIBLE_MS = 5000; // how long they stay

/* ───────────── VOICE (edit these) ───────────── */

// Studio-quality voice from your own server route (app/api/guide-voice/route.ts).
// If the route is missing or not configured, the robot silently falls back to the best browser voice.
// Set to "" to use the browser voice only.
const VOICE_API = "/api/guide-voice";
const VOICE_LANG = "en-IN"; // accent for the browser voice: en-IN Indian · en-GB British · en-US American
const VOICE_NAME = ""; // force one exact browser voice, e.g. "Microsoft Neerja Online (Natural) - English (India)"
const VOICE_PREFER = ["Neerja", "Prabhat", "Natural", "Aria", "Jenny", "Google UK English Female"]; // best first
const VOICE_RATE = 0.97;
const VOICE_PITCH = 1; // 1 = the voice's natural pitch (the old 1.25 is what made it sound robotic)

// YOUR OWN RECORDED VOICE (free, no account, no card): put audio files in public/voice/ named <id>.mp3
// (voice-script.md lists every id and the line to read). Any line without a file falls back to
// VOICE_API, then to the browser voice. Set VOICE_CLIPS_DIR to "" to turn this off.
const VOICE_CLIPS_DIR = "/voice";
const VOICE_CLIPS_EXT = "mp3"; // mp3 · wav · m4a

/* ───────────────────────── CONTENT ───────────────────────── */

type Guide = { selector: string; title: string; text: string };
type PageGuide = { intro: string; sections: Guide[] };
type Stop = { el: HTMLElement; title: string; text: string; cta?: boolean; id?: string };

const FALLBACK_INTRO =
  "Hi, I'm your ShivayTech guide. Scroll and I'll point out what matters, or click me anytime to chat.";

const FOOTER_GUIDE: Guide = {
  selector: "footer",
  title: "Let's talk",
  text: "Subscribe, browse our services or reach us directly. We reply fast.",
};

// Change the selectors to match your real section ids/classes. Selectors that
// match nothing are skipped automatically.
const GUIDES: Record<string, PageGuide> = {
  "/": {
    intro: "Hey! I'm your ShivayTech guide. Scroll down and I'll walk you through what we do, or click me to chat.",
    sections: [
      { selector: "#hero", title: "Welcome to ShivayTech", text: "We build fast, SEO-ready websites and run the ads that turn visitors into customers." },
      { selector: "#services", title: "What we do", text: "Seven services under one roof: web development, redesign, maintenance, SEO, Google Ads, Meta Ads and Google Business Profile." },
      { selector: "#why-us", title: "Why ShivayTech", text: "Six reasons teams choose us. Open each one to see how we do it and the proof." },
      { selector: "#how-we-work", title: "How we work", text: "A clear mission-control process from first call to launch day, so you always know what's next." },
      { selector: "#cta", title: "Start your project", text: "Pick your flag, add your name and plant it on our planet. That's how a project with us begins." },
    ],
  },
  "/about": {
    intro: "This is where you meet the people behind ShivayTech.",
    sections: [
      { selector: "#our-story", title: "Our story", text: "The journey behind ShivayTech and why we build the way we do." },
      { selector: "#how-we-work", title: "How we work", text: "A clear process from first call to launch day, so you always know what's next." },
    ],
  },
  "/work": {
    intro: "Here's the proof. Real projects built by ShivayTech.",
    sections: [
      { selector: "#work-hero", title: "Our work", text: "Work that ranks, loads fast and converts." },
    ],
  },
  "/contact": {
    intro: "Let's talk about your project. I'm all ears.",
    sections: [
      { selector: "#contact-hero", title: "Say hello", text: "Tell us what you're building and we'll reply with a clear plan." },
    ],
  },
};

/* ───────────────────────── HELPERS ───────────────────────── */

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const normalizePath = (p: string) => (p.length > 1 ? p.replace(/\/+$/, "") : p).toLowerCase();
const slug = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

// greeting by the visitor's local time
const timeGreeting = () => {
  const h = new Date().getHours();
  if (h < 5) return "Hello";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  if (h < 22) return "Good evening";
  return "Hello";
};

function resolveStops(path: string): Stop[] {
  const out: Stop[] = [];
  const seen = new Set<Element>();
  const pageId = slug(normalizePath(path)) || "home";
  const push = (el: HTMLElement | null, title: string, text: string, id: string) => {
    if (!el || seen.has(el)) return;
    seen.add(el);
    out.push({ el, title, text, id });
  };

  document.querySelectorAll<HTMLElement>("[data-guide]").forEach((el) => {
    const [t, ...rest] = (el.dataset.guide || "").split("|");
    push(el, t.trim(), rest.join("|").trim() || t.trim(), slug(t));
  });

  const cfg = GUIDES[normalizePath(path)];
  cfg?.sections.forEach((s) => push(document.querySelector<HTMLElement>(s.selector), s.title, s.text, `${pageId}-${slug(s.title)}`));

  if (!out.length) {
    document.querySelectorAll<HTMLElement>("main section, section").forEach((el) => {
      const h = el.querySelector("h1, h2, h3");
      if (!h) return;
      const p = el.querySelector("p");
      const title = (h.textContent || "").trim().slice(0, 60);
      const text = ((p?.textContent || h.textContent) || "").trim().slice(0, 150);
      if (title) push(el, title, text, `${pageId}-${slug(title)}`);
    });
  }

  push(document.querySelector<HTMLElement>(FOOTER_GUIDE.selector), FOOTER_GUIDE.title, FOOTER_GUIDE.text, "footer");

  out.sort((a, b) => (a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  return out;
}

/* ───────────────────────── COMPONENT ───────────────────────── */

export default function GuideBot() {
  const pathname = usePathname();
  const wrapRef = useRef<HTMLDivElement>(null);
  const hitRef = useRef<HTMLButtonElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLSpanElement>(null);
  const textRef = useRef<HTMLParagraphElement>(null);
  const voiceRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const fabRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLButtonElement>(null);
  const routeApi = useRef<((p: string) => void) | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMounted, setChatMounted] = useState(false);
  const [unread, setUnread] = useState(0);
  const chatApi = useRef<{ open: () => void; close: () => void } | null>(null);
  const chatOpenRef = useRef(false);
  const thinkingRef = useRef(false);

  useEffect(() => {
    const wrap = wrapRef.current, hit = hitRef.current, canvas = canvasRef.current;
    const bubble = bubbleRef.current, titleEl = titleRef.current, textEl = textRef.current;
    const voiceBtn = voiceRef.current, closeBtn = closeRef.current;
    const fab = fabRef.current, topBtn = topRef.current;
    if (!wrap || !hit || !canvas || !bubble || !titleEl || !textEl || !voiceBtn || !closeBtn || !fab || !topBtn) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    /* ── three.js scene ── */
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
    } catch {
      return; // no WebGL → no robot, page keeps working
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    // (no tone mapping: the whole glass look is painted by the shaders below)

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 30);
    camera.position.set(0, 0, 5.7);

    const root = new THREE.Group();
    scene.add(root);

    // Both glass layers use only the view-space normal, so the light stays fixed on screen
    // (upper right) however the robot leans or turns its eyes.
    const glassVert = /* glsl */ `
      varying vec3 vN;
      void main(){
        vN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`;

    // dark glass body: near-black, faint grey sheen toward the lit side
    const bodyGeo = new THREE.SphereGeometry(1, 96, 96);
    const bodyMat = new THREE.ShaderMaterial({
      vertexShader: glassVert,
      fragmentShader: /* glsl */ `
        void main(){ gl_FragColor = vec4(0.004, 0.006, 0.009, 1.0); }
      `,
    });
    // body is intentionally NOT added: the sphere stays see-through (page shows through), only rim, shine and eyes are drawn

    // glass shell: hairline rim + a VERY THIN crescent shine at the upper right
    // (pure additive, so it can never hide the eyes)
    const shellGeo = new THREE.SphereGeometry(1.035, 96, 96);
    const shellMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      vertexShader: glassVert,
      fragmentShader: /* glsl */ `
        varying vec3 vN;
        float sm(float a, float b, float x){ float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
        void main(){
          vec2 p = normalize(vN).xy * 1.035;          // screen position, body edge = 1.0
          float r = length(p);
          vec2 dir = p / max(r, 1e-4);
          vec2 ld = normalize(vec2(0.80, 0.62));        // where the light comes from

          // outer rim: thin hairline, brightest on the left / upper left
          float rim = sm(0.985, 0.998, r) * (1.0 - sm(1.008, 1.025, r));
          float leftSide = dot(dir, normalize(vec2(-0.8, 0.45))) * 0.5 + 0.5;
          vec3 c = vec3(0.72, 0.76, 0.80) * rim * (0.16 + 0.55 * leftSide);

          // inner edge of the glass thickness: hairline at the lower right
          float ring = 1.0 - sm(0.0, 0.007, abs(length(p - vec2(-0.045, 0.045)) - 0.93));
          float lowRight = sm(-0.1, 0.6, dot(dir, normalize(vec2(0.7, -0.7))));
          c += vec3(0.62, 0.67, 0.72) * ring * lowRight * 0.30;

          // crescent shine: a very thin sliver near the upper-right edge
          float outer = 1.0 - sm(0.945, 0.965, r);                               // keeps a tiny dark gap before the rim
          float inner = sm(0.0, 0.012, length(p - vec2(-0.02, -0.015)) - 0.94);  // 0.93 = thin; 0.90 = thicker; 0.95 = hairline
          float ang = sm(0.1, 0.3, dot(dir, ld));                                // length of the sliver around the sphere
          float band = outer * inner * ang;
          float grad = 0.55 + 0.45 * sm(0.40, 0.95, r);
          c += vec3(0.82, 0.88, 0.92) * band * grad * 0.90;                      // 0.60 = brightness

          gl_FragColor = vec4(c, max(c.r, max(c.g, c.b)));
        }`,
    });
    root.add(new THREE.Mesh(shellGeo, shellMat));

    // face pivot: the eyes live on the sphere surface and slide around it toward the cursor
    const face = new THREE.Group();
    face.rotation.order = "YXZ";
    root.add(face);

    const gc = document.createElement("canvas");
    gc.width = gc.height = 64;
    const gctx = gc.getContext("2d")!;
    const grad = gctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, "rgba(134,214,214,0.9)");
    grad.addColorStop(0.4, "rgba(100,200,210,0.22)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 64, 64);
    const glowTex = new THREE.CanvasTexture(gc);
    glowTex.colorSpace = THREE.SRGBColorSpace;

    const GLOW_OPACITY = 0.1;
    const EYE_ANGLE = 0.265; // each eye's angle around the sphere (about 15°)

    // Eyes are capsules bent onto the sphere surface in the vertex shader. Blinking squashes the
    // eye's latitude (not its size), so it always hugs the glass and never sinks into the body.
    const eyeGeo = new THREE.CapsuleGeometry(0.1, 0.3, 10, 24);
    const mkEyeMat = (a: number) =>
      new THREE.ShaderMaterial({
        uniforms: { uA: { value: a }, uSy: { value: 1 } },
        vertexShader: /* glsl */ `
          uniform float uA; uniform float uSy;
          void main(){
            float th = uA + position.x;
            float ph = position.y * uSy;
            float R = 1.004 + position.z * 0.3;
            vec3 q = R * vec3(cos(ph) * sin(th), sin(ph), cos(ph) * cos(th));
            gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          void main(){ gl_FragColor = vec4(0.38, 0.76, 0.80, 1.0); }`,
      });
    const eyeMatL = mkEyeMat(-EYE_ANGLE);
    const eyeMatR = mkEyeMat(EYE_ANGLE);
    const mkEye = (m: THREE.ShaderMaterial) => {
      const e = new THREE.Mesh(eyeGeo, m);
      e.frustumCulled = false; // the vertex shader moves it, so the default bounds are wrong
      face.add(e);
      return e;
    };
    mkEye(eyeMatL);
    mkEye(eyeMatR);

    // soft glow behind each eye (one material per eye so each can fade out near the edge)
    const mkGlowMat = () =>
      new THREE.SpriteMaterial({
        map: glowTex,
        transparent: true,
        opacity: GLOW_OPACITY,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
        toneMapped: false,
      });
    const glowMatL = mkGlowMat();
    const glowMatR = mkGlowMat();
    const mkGlow = (a: number, m: THREE.SpriteMaterial) => {
      const g = new THREE.Sprite(m);
      g.position.set(Math.sin(a) * 1.03, 0, Math.cos(a) * 1.03);
      g.scale.set(0.55, 0.95, 1);
      face.add(g);
      return g;
    };
    const glowL = mkGlow(-EYE_ANGLE, glowMatL);
    const glowR = mkGlow(EYE_ANGLE, glowMatR);

    // polite bow used when greeting (0 → 1 → 0)
    const bow = { v: 0 };
    const doBow = () => {
      if (reduced) return;
      gsap.killTweensOf(bow);
      gsap.fromTo(bow, { v: 0 }, { v: 1, duration: 0.35, ease: "power2.out", yoyo: true, repeat: 1 });
    };

    const fitRenderer = () => {
      const s = wrap.clientWidth || 150;
      renderer.setSize(s, s, false);
    };
    fitRenderer();

    /* ── position / flight ── */
    const pos = { x: 0, y: 0 };
    const prev = { x: 0, y: 0 };
    const mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2 };

    const DOCKS: ReadonlyArray<readonly ["right" | "left", number]> = [
      ["right", 1],
      ["left", 0.5],
      ["right", 0.5],
      ["left", 1],
    ];
    let hops = -1;

    const apply = () => {
      wrap.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
    };

    const dockTarget = (n: number) => {
      const mobile = window.innerWidth < 640;
      const S = wrap.offsetWidth;
      const m = mobile ? 12 : 28;
      const vw = document.documentElement.clientWidth;
      const [side, yf] = DOCKS[((n % 4) + 4) % 4];
      const yFrac = mobile ? 1 : yf;
      wrap.dataset.side = side;
      wrap.dataset.pos = yFrac === 1 ? "bottom" : "mid";
      return {
        x: side === "right" ? vw - S - m : m,
        y: yFrac === 1 ? window.innerHeight - S - m : window.innerHeight * 0.5 - S / 2,
      };
    };

    const flyTo = (n: number, instant: boolean): number => {
      const t = dockTarget(n);
      gsap.killTweensOf(pos);
      const dist = Math.hypot(t.x - pos.x, t.y - pos.y);
      if (instant || reduced || dist < 4) {
        pos.x = t.x;
        pos.y = t.y;
        apply();
        return 0;
      }
      const dur = Math.min(1.5, 0.7 + dist / 1400);
      gsap.to(pos, { x: t.x, y: t.y, duration: dur, ease: "power3.inOut", onUpdate: apply });
      return dur;
    };

    /* ── speech bubble ── */
    const synth = "speechSynthesis" in window ? window.speechSynthesis : null;
    let voiceOn = false;
    let typing = false;
    let speaking = false;
    let twT = 0;
    let hideT = 0;
    let speakT = 0;

    /* voice engine: studio voice from VOICE_API, otherwise the best natural browser voice */
    let sayToken = 0;
    let audioEl: HTMLAudioElement | null = null;
    let apiDown = !VOICE_API;
    let chosenVoice: SpeechSynthesisVoice | null = null;
    const clips = new Map<string, string>();

    const pickVoice = (): SpeechSynthesisVoice | null => {
      if (chosenVoice || !synth) return chosenVoice;
      const list = synth.getVoices();
      if (!list.length) return null;
      const want = VOICE_LANG.toLowerCase();
      let best: SpeechSynthesisVoice | null = null;
      let bestScore = -1;
      for (const v of list) {
        const lang = v.lang.toLowerCase().replace("_", "-");
        let sc = 0;
        if (VOICE_NAME && v.name === VOICE_NAME) sc += 1000;
        if (lang === want) sc += 50;
        else if (lang.slice(0, 2) === want.slice(0, 2)) sc += 20;
        else continue;
        if (/natural|neural|online/i.test(v.name)) sc += 40;
        if (/google/i.test(v.name)) sc += 8;
        if (/espeak|compact/i.test(v.name)) sc -= 30;
        VOICE_PREFER.forEach((pref, i) => {
          if (v.name.toLowerCase().includes(pref.toLowerCase())) sc += 12 - i;
        });
        if (sc > bestScore) {
          bestScore = sc;
          best = v;
        }
      }
      chosenVoice = best;
      return best;
    };
    const onVoicesChanged = () => {
      chosenVoice = null;
    };
    synth?.addEventListener("voiceschanged", onVoicesChanged);

    const fetchClip = async (line: string): Promise<string> => {
      const hit = clips.get(line);
      if (hit) return hit;
      const r = await fetch(VOICE_API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: line }),
      });
      if (!r.ok) {
        apiDown = true; // not set up / out of credits → stay on the browser voice
        throw new Error(`voice ${r.status}`);
      }
      const url = URL.createObjectURL(await r.blob());
      clips.set(line, url);
      return url;
    };

    const stopVoice = () => {
      sayToken += 1;
      audioEl?.pause();
      audioEl = null;
      synth?.cancel();
      speaking = false;
    };

    const missingClips = new Set<string>();

    const say = (line: string, clip?: string) => {
      const token = ++sayToken;
      const useBrowser = () => {
        if (!synth || token !== sayToken) return;
        const u = new SpeechSynthesisUtterance(line);
        const v = pickVoice();
        if (v) {
          u.voice = v;
          u.lang = v.lang;
        } else {
          u.lang = VOICE_LANG;
        }
        u.rate = VOICE_RATE;
        u.pitch = VOICE_PITCH;
        u.onstart = () => (speaking = true);
        u.onend = () => (speaking = false);
        u.onerror = () => (speaking = false);
        synth.speak(u);
      };
      const useApi = () => {
        if (token !== sayToken) return;
        if (apiDown) {
          useBrowser();
          return;
        }
        fetchClip(line)
          .then((url) => {
            if (token !== sayToken) return;
            const a = new Audio(url);
            audioEl = a;
            a.onplay = () => (speaking = true);
            a.onended = () => (speaking = false);
            a.onerror = () => {
              speaking = false;
              useBrowser();
            };
            a.play().catch(useBrowser);
          })
          .catch(useBrowser);
      };

      // 1) your own recording, if the file exists
      if (clip && VOICE_CLIPS_DIR && !missingClips.has(clip)) {
        const a = new Audio(`${VOICE_CLIPS_DIR}/${clip}.${VOICE_CLIPS_EXT}`);
        audioEl = a;
        let fell = false;
        const fall = () => {
          if (fell || token !== sayToken) return;
          fell = true;
          missingClips.add(clip);
          speaking = false;
          useApi();
        };
        a.onplay = () => (speaking = true);
        a.onended = () => (speaking = false);
        a.onerror = fall;
        a.play().catch(fall);
        return;
      }
      // 2) studio voice from the API, 3) browser voice
      useApi();
    };

    const stopSpeech = () => {
      window.clearInterval(twT);
      window.clearTimeout(hideT);
      window.clearTimeout(speakT);
      typing = false;
      stopVoice();
    };
    const closeBubble = () => bubble.classList.remove("is-open");
    const hide = () => {
      closeBubble();
      stopSpeech();
    };

    const speak = (title: string, text: string, withTop = false, clip?: string) => {
      stopSpeech();
      titleEl.textContent = title;
      textEl.textContent = "";
      bubble.dataset.cta = withTop ? "top" : "";
      bubble.classList.add("is-open");
      typing = true;
      let i = 0;
      twT = window.setInterval(() => {
        i += 2;
        textEl.textContent = text.slice(0, i);
        if (i >= text.length) {
          window.clearInterval(twT);
          typing = false;
          hideT = window.setTimeout(closeBubble, withTop ? 14000 : 4500 + text.length * (voiceOn ? 70 : 40));
        }
      }, 22);
      if (voiceOn) say(`${title}. ${text}`, clip);
    };

    /* ── section tracking ── */
    let stops: Stop[] = [];
    let lastEl: HTMLElement | null = null;
    let pendingEl: HTMLElement | null = null;
    let current: Stop | null = null;
    let dwellT = 0;
    let routeT = 0;
    let routeT2 = 0;
    let lookUp = false; // true while the page is scrolling back to the top
    let bottomShown = false;
    let bottomT = 0;
    let greeted = false; // greet once per page load, then just guide

    const pick = (): Stop | null => {
      const vh = window.innerHeight;
      const mid = vh * 0.5;
      let best: Stop | null = null;
      let bs = -1;
      for (const s of stops) {
        if (!s.el.isConnected) continue;
        const r = s.el.getBoundingClientRect();
        const vis = Math.min(r.bottom, vh) - Math.max(r.top, 0);
        if (vis <= 0) continue;
        const sc = (r.top <= mid && r.bottom >= mid ? 1e7 : 0) + vis;
        if (sc > bs) {
          bs = sc;
          best = s;
        }
      }
      return best;
    };

    const go = (title: string, text: string, withTop = false, greet = false, clip?: string) => {
      if (chatOpenRef.current) return;
      hide();
      hops += 1;
      const dur = flyTo(hops, false);
      speakT = window.setTimeout(() => {
        speak(title, text, withTop, clip);
        if (greet) doBow();
      }, dur * 750);
    };

    // the "back to top" prompt starts as soon as the footer comes into view
    const footerRect = () => document.querySelector<HTMLElement>(FOOTER_GUIDE.selector)?.getBoundingClientRect() ?? null;
    const atFooter = () => {
      const d = document.documentElement;
      if (d.scrollHeight <= window.innerHeight * 1.5) return false; // short page
      const r = footerRect();
      if (r) return r.top <= window.innerHeight * 0.85 && r.bottom > 0;
      return window.scrollY + window.innerHeight >= d.scrollHeight - 80; // no <footer>: fall back to the very bottom
    };

    const check = () => {
      if (lookUp || chatOpenRef.current) return;
      const d = document.documentElement;
      if (atFooter()) {
        if (!bottomShown && !bottomT) {
          bottomT = window.setTimeout(() => {
            bottomT = 0;
            if (!atFooter() || lookUp) return;
            bottomShown = true;
            window.clearTimeout(dwellT);
            pendingEl = null;
            const n = pick();
            if (n) lastEl = n.el;
            current = { el: document.body, title: "Thanks for scrolling!", text: "Want to head back to the top?", cta: true, id: "footer-top" };
            go(current.title, current.text, true, false, "footer-top");
          }, 400);
        }
        return;
      }
      window.clearTimeout(bottomT);
      bottomT = 0;
      const fr = footerRect();
      if (fr ? fr.top > window.innerHeight : window.scrollY + window.innerHeight < d.scrollHeight - 300) bottomShown = false;
      const s = pick();
      if (!s) return;
      if (s.el === lastEl) {
        pendingEl = null;
        window.clearTimeout(dwellT);
        return;
      }
      if (pendingEl === s.el) return;
      pendingEl = s.el;
      window.clearTimeout(dwellT);
      dwellT = window.setTimeout(() => {
        const n = pick();
        if (n && n.el === pendingEl) {
          lastEl = n.el;
          current = n;
          pendingEl = null;
          go(n.title, n.text, false, false, n.id);
        } else {
          pendingEl = null;
        }
      }, 550);
    };

    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        check();
      });
    };
    const poll = window.setInterval(check, 700);

    routeApi.current = (p: string) => {
      window.clearTimeout(routeT);
      window.clearTimeout(routeT2);
      window.clearTimeout(dwellT);
      lastEl = null;
      pendingEl = null;
      current = null;
      stops = [];
      bottomShown = false;
      window.clearTimeout(bottomT);
      bottomT = 0;
      hide();
      routeT = window.setTimeout(() => {
        stops = resolveStops(p);
        const first = pick();
        lastEl = first ? first.el : null;
        current = first;
        const cfg = GUIDES[normalizePath(p)];
        if (!greeted) {
          // first arrival: greet the visitor politely (and recognise a returning one)
          greeted = true;
          let returning = false;
          try {
            returning = localStorage.getItem("gb-visited") === "1";
            localStorage.setItem("gb-visited", "1");
          } catch {
            /* storage blocked */
          }
          if (returning) {
            go("Welcome back!", "It's great to see you again. I'm here if you need anything, just click me.", false, true, "welcome-back");
          } else {
            const g = timeGreeting();
            go(
              `${g}!`,
              "Welcome to ShivayTech, we're glad you're here. I'm your guide. Scroll and I'll show you around, or click me to chat.",
              false,
              true,
              `welcome-${slug(g)}`
            );
          }
        } else {
          go("Welcome", cfg ? cfg.intro : FALLBACK_INTRO, false, false, cfg ? `intro-${slug(normalizePath(p)) || "home"}` : "intro-default");
        }
      }, 1000);
      routeT2 = window.setTimeout(() => {
        stops = resolveStops(p); // catch lazily rendered sections
      }, 3000);
    };

    /* ── input ── */
    const onPointer = (e: PointerEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    };
    const onTouch = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t) {
        mouse.x = t.clientX;
        mouse.y = t.clientY;
      }
    };
    const onResize = () => {
      gsap.killTweensOf(pos);
      fitRenderer();
      flyTo(Math.max(hops, 0), true);
    };

    /* ── chat: clicking the robot opens / closes the receptionist ── */
    const openChat = () => {
      chatOpenRef.current = true;
      hide();
      fab.classList.remove("is-open");
      wrap.classList.remove("has-fab");
      hops = 0; // robot sits at the bottom-right dock, the panel opens above it
      flyTo(0, false);
      setChatMounted(true);
      setChatOpen(true);
    };
    const closeChat = () => {
      chatOpenRef.current = false;
      setChatOpen(false);
      const n = pick(); // resume guiding without re-announcing the current section
      lastEl = n ? n.el : null;
      current = n;
    };
    chatApi.current = { open: openChat, close: closeChat };

    const onHit = () => {
      gsap.fromTo(hit, { y: 0 }, { y: -14, duration: 0.18, yoyo: true, repeat: 1, ease: "power2.out" });
      if (chatOpenRef.current) closeChat();
      else openChat();
    };
    const onVoice = () => {
      voiceOn = !voiceOn;
      voiceBtn.textContent = voiceOn ? "Voice on" : "Voice off";
      if (!voiceOn) stopVoice();
      else if (current) speak(current.title, current.text, !!current.cta, current.id);
    };
    const onClose = () => hide();

    // bubble: keep it open while the pointer is on it
    const onBubbleEnter = () => window.clearTimeout(hideT);
    const onBubbleLeave = () => {
      if (bubble.classList.contains("is-open")) hideT = window.setTimeout(closeBubble, 2500);
    };

    // "back to the top" button
    type LenisLike = { scrollTo: (t: number, o?: { duration?: number; onComplete?: () => void }) => void };
    const onTop = () => {
      hide();
      const y0 = window.scrollY;
      if (y0 < 5) return;
      lookUp = true;
      const finish = () => {
        lookUp = false;
        bottomShown = false;
        const n = pick();
        lastEl = n ? n.el : null;
        current = n;
        speak("Back at the top", "Scroll down and I'll guide you again.", false, "back-at-top");
      };
      if (reduced) {
        window.scrollTo(0, 0);
        finish();
        return;
      }
      const dur = clamp(y0 / 2500, 1.2, 3.5);
      const lenis = (window as unknown as { lenis?: LenisLike }).lenis;
      if (lenis) {
        lenis.scrollTo(0, { duration: dur, onComplete: finish });
        return;
      }
      const sc = { y: y0 };
      gsap.to(sc, { y: 0, duration: dur, ease: "power3.inOut", onUpdate: () => window.scrollTo(0, sc.y), onComplete: finish });
    };

    // contact buttons (WhatsApp / Instagram / Call) pop out every FAB_EVERY_MS
    let fabHideT = 0;
    let fabHover = false;
    const hideFab = () => {
      if (fabHover) {
        fabHideT = window.setTimeout(hideFab, 1500);
        return;
      }
      fab.classList.remove("is-open");
      wrap.classList.remove("has-fab");
    };
    const showFab = () => {
      fab.classList.add("is-open");
      wrap.classList.add("has-fab");
      gsap.fromTo(hit, { y: 0 }, { y: -12, duration: 0.18, yoyo: true, repeat: 1, ease: "power2.out" });
      window.clearTimeout(fabHideT);
      fabHideT = window.setTimeout(hideFab, FAB_VISIBLE_MS);
    };
    const fabLoop = window.setInterval(() => {
      if (!document.hidden && !chatOpenRef.current) showFab();
    }, FAB_EVERY_MS);
    const onFabEnter = () => (fabHover = true);
    const onFabLeave = () => (fabHover = false);

    // one gentle nudge per visit, after 35 seconds
    let nudged = false;
    try {
      nudged = sessionStorage.getItem("gb-nudged") === "1";
    } catch {
      /* storage blocked */
    }
    const nudgeT = window.setTimeout(() => {
      if (nudged || chatOpenRef.current) return;
      try {
        sessionStorage.setItem("gb-nudged", "1");
      } catch {
        /* storage blocked */
      }
      go("Got a question?", "I can answer it right here. Click me to chat.", false, false, "nudge");
    }, 35000);

    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("touchstart", onTouch, { passive: true });
    window.addEventListener("touchmove", onTouch, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    hit.addEventListener("click", onHit);
    voiceBtn.addEventListener("click", onVoice);
    closeBtn.addEventListener("click", onClose);
    topBtn.addEventListener("click", onTop);
    bubble.addEventListener("mouseenter", onBubbleEnter);
    bubble.addEventListener("mouseleave", onBubbleLeave);
    fab.addEventListener("mouseenter", onFabEnter);
    fab.addEventListener("mouseleave", onFabLeave);
    fab.addEventListener("focusin", onFabEnter);
    fab.addEventListener("focusout", onFabLeave);

    /* ── render loop ── */
    let nextBlink = 1.5;
    let blinkStart = -10;
    let last = performance.now();
    let raf = 0;
    const bank = { z: 0 };

    // The eyes may only travel across the FRONT of the sphere. Max total angle for the
    // outer eye = EYE_ANGLE + MAX_YAW (≈ 44°), so it can never swing round to the back.
    const MAX_YAW = 0.5;
    const MAX_PITCH = 0.4;

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (document.hidden) {
        last = now;
        return;
      }
      const dt = Math.min((now - last) / 1000, 0.05) || 0.016;
      last = now;
      const t = now / 1000;
      const k = (r: number) => 1 - Math.exp(-r * dt);

      // always look at the cursor, wherever the robot currently is
      const S = wrap.offsetWidth;
      const cx = pos.x + S / 2;
      const cy = pos.y + S / 2;
      const nx = Math.tanh((mouse.x - cx) / 320);
      const ny = lookUp ? -1 : Math.tanh((mouse.y - cy) / 320);
      face.rotation.y += (nx * MAX_YAW - face.rotation.y) * k(14);
      face.rotation.x += (ny * MAX_PITCH + bow.v * 0.32 - face.rotation.x) * k(14);

      // lean into the flight direction (only the eyes roll; the glass and its light stay put)
      const vx = (pos.x - prev.x) / dt;
      prev.x = pos.x;
      prev.y = pos.y;
      bank.z += (clamp(-vx * 0.00045, -0.45, 0.45) - bank.z) * k(8);
      face.rotation.z = bank.z + Math.sin(t * 0.9) * 0.03;
      root.position.y = Math.sin(t * 1.6) * 0.06 - bow.v * 0.05;

      // blink + talking pulse (+ happy squint while bowing)
      if (t > nextBlink) {
        blinkStart = t;
        nextBlink = t + 2.2 + Math.random() * 3.2;
      }
      const bp = (t - blinkStart) / 0.16;
      const blink = bp >= 0 && bp <= 1 ? Math.abs(Math.sin(bp * Math.PI)) : 0;
      let sy = 1 - 0.9 * blink;
      if (typing || speaking || thinkingRef.current) sy *= 1 + 0.07 * Math.sin(t * 15);
      sy *= 1 - 0.3 * bow.v;
      sy = clamp(sy, 0.08, 1.2);
      eyeMatL.uniforms.uSy.value = sy;
      eyeMatR.uniforms.uSy.value = sy;
      glowL.scale.y = 0.95 * sy;
      glowR.scale.y = 0.95 * sy;

      // fade each eye's glow as it nears the edge so it never leaks outside the sphere
      const pitchCos = Math.cos(face.rotation.x);
      const fadeFor = (eyeAngle: number) =>
        GLOW_OPACITY * clamp((Math.cos(face.rotation.y + eyeAngle) * pitchCos - 0.35) / 0.5, 0, 1);
      glowMatL.opacity = fadeFor(-EYE_ANGLE);
      glowMatR.opacity = fadeFor(EYE_ANGLE);

      renderer.render(scene, camera);
    };

    /* ── boot ── */
    flyTo(0, true);
    gsap.fromTo(
      hit,
      { opacity: 0, scale: 0.2 },
      { opacity: 1, scale: 1, duration: reduced ? 0 : 0.8, ease: "back.out(1.7)" }
    );
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(poll);
      window.clearTimeout(routeT);
      window.clearTimeout(routeT2);
      window.clearTimeout(dwellT);
      stopSpeech();
      synth?.removeEventListener("voiceschanged", onVoicesChanged);
      clips.forEach((u) => URL.revokeObjectURL(u));
      gsap.killTweensOf(pos);
      gsap.killTweensOf(hit);
      gsap.killTweensOf(bow);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("touchstart", onTouch);
      window.removeEventListener("touchmove", onTouch);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      hit.removeEventListener("click", onHit);
      voiceBtn.removeEventListener("click", onVoice);
      closeBtn.removeEventListener("click", onClose);
      topBtn.removeEventListener("click", onTop);
      bubble.removeEventListener("mouseenter", onBubbleEnter);
      bubble.removeEventListener("mouseleave", onBubbleLeave);
      fab.removeEventListener("mouseenter", onFabEnter);
      fab.removeEventListener("mouseleave", onFabLeave);
      fab.removeEventListener("focusin", onFabEnter);
      fab.removeEventListener("focusout", onFabLeave);
      window.clearInterval(fabLoop);
      window.clearTimeout(nudgeT);
      window.clearTimeout(fabHideT);
      window.clearTimeout(bottomT);
      routeApi.current = null;
      chatApi.current = null;
      bodyGeo.dispose();
      bodyMat.dispose();
      shellGeo.dispose();
      shellMat.dispose();
      eyeGeo.dispose();
      eyeMatL.dispose();
      eyeMatR.dispose();
      glowMatL.dispose();
      glowMatR.dispose();
      glowTex.dispose();
      renderer.dispose();
    };
  }, []);

  // page-to-page: re-guide whenever the route changes
  useEffect(() => {
    routeApi.current?.(pathname);
  }, [pathname]);

  return (
    <>
      <style>{CSS}</style>
      <div ref={wrapRef} className="gb-wrap" data-side="right" data-pos="bottom">
        <div ref={bubbleRef} className="gb-bubble" role="status" aria-live="polite">
          <div className="gb-top">
            <span ref={titleRef} className="gb-title" />
            <div className="gb-actions">
              <button ref={voiceRef} type="button" className="gb-mini">Voice off</button>
              <button ref={closeRef} type="button" className="gb-mini" aria-label="Close message">✕</button>
            </div>
          </div>
          <p ref={textRef} className="gb-text" />
          <button ref={topRef} type="button" className="gb-cta">Take me to the top</button>
        </div>
        <div ref={fabRef} className="gb-fab" aria-label="Contact ShivayTech">
          <a
            className="gb-fab-btn gb-wa"
            href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WHATSAPP_TEXT)}`}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Chat on WhatsApp"
          >
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
              <path d="M9.2 8.6c.2 2.4 2.7 5 5.2 5.2l1-1.1-1.6-1-.8.6c-.9-.4-1.7-1.2-2.1-2.1l.6-.8-1-1.6z" fill="#fff" stroke="none" />
            </svg>
          </a>
          <a className="gb-fab-btn gb-ig" href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" aria-label="Open Instagram">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
              <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
              <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
            </svg>
          </a>
          <a className="gb-fab-btn gb-call" href={`tel:${PHONE_NUMBER}`} aria-label="Call ShivayTech">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
            </svg>
          </a>
        </div>
        {unread > 0 && !chatOpen && (
          <span className="gb-badge" aria-label={`${unread} new message${unread > 1 ? "s" : ""}`}>
            {unread}
          </span>
        )}
        <button
          ref={hitRef}
          type="button"
          className="gb-hit"
          aria-label="Chat with the ShivayTech assistant"
          aria-expanded={chatOpen}
          onPointerEnter={() => {
            void import("./ReceptionistChat"); // preload so the first click opens instantly
          }}
          style={{ opacity: 0 }}
        >
          <canvas ref={canvasRef} />
        </button>
      </div>
      {chatMounted && (
        <ReceptionistChat
          open={chatOpen}
          onClose={() => chatApi.current?.close()}
          onThinking={(v) => {
            thinkingRef.current = v;
          }}
          onUnread={setUnread}
          whatsappUrl={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WHATSAPP_TEXT)}`}
          phone={PHONE_NUMBER}
        />
      )}
    </>
  );
}

/* ───────────────────────── STYLES ───────────────────────── */

const CSS = `
.gb-wrap{position:fixed;top:0;left:0;z-index:9999;width:150px;height:150px;pointer-events:none;will-change:transform;font-family:inherit}
.gb-hit{all:unset;display:block;width:100%;height:100%;cursor:pointer;pointer-events:auto;border-radius:50%}
.gb-hit canvas{width:100%;height:100%;display:block}
.gb-hit:focus-visible{outline:2px solid #8fe8e6;outline-offset:4px}
.gb-badge{position:absolute;top:6px;right:6px;z-index:2;min-width:22px;height:22px;padding:0 6px;border-radius:999px;display:grid;place-items:center;font-size:12px;font-weight:700;color:#fff;background:#d63a4a;box-shadow:0 0 14px rgba(214,58,74,.7);pointer-events:none}

.gb-bubble{position:absolute;width:290px;padding:14px 16px;border-radius:16px;background:rgba(7,10,16,.84);border:1px solid rgba(143,232,230,.35);box-shadow:0 0 0 1px rgba(40,120,255,.12),0 10px 40px rgba(0,0,0,.6),0 0 28px rgba(60,140,255,.18);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);color:#e8f1f5;opacity:0;transform:translateY(8px) scale(.96);pointer-events:none;transition:opacity .25s ease,transform .25s ease}
.gb-bubble.is-open{opacity:1;transform:none;pointer-events:auto}
.gb-bubble::after{content:"";position:absolute;width:10px;height:10px;background:inherit;border:1px solid rgba(143,232,230,.35);transform:rotate(45deg)}

.gb-wrap[data-side="right"] .gb-bubble{right:calc(100% + 6px);bottom:22%;transform-origin:100% 80%}
.gb-wrap[data-side="right"] .gb-bubble::after{right:-6px;bottom:22px;border-width:1px 1px 0 0}
.gb-wrap[data-side="left"] .gb-bubble{left:calc(100% + 6px);bottom:22%;transform-origin:0 80%}
.gb-wrap[data-side="left"] .gb-bubble::after{left:-6px;bottom:22px;border-width:0 0 1px 1px}

.gb-top{display:flex;justify-content:space-between;align-items:center;gap:8px}
.gb-title{font-size:12px;font-weight:600;letter-spacing:.04em;color:#8fe8e6}
.gb-actions{display:flex;gap:6px}
.gb-mini{all:unset;cursor:pointer;font-size:11px;line-height:1;color:#9fb4bd;padding:4px 8px;border-radius:999px;border:1px solid rgba(255,255,255,.14);transition:color .2s,border-color .2s}
.gb-mini:hover,.gb-mini:focus-visible{color:#8fe8e6;border-color:rgba(143,232,230,.5)}
.gb-text{margin:8px 0 0;font-size:14px;line-height:1.5;color:#dbe7ec}
.gb-cta{display:none;margin-top:12px;cursor:pointer;font:inherit;font-size:13px;font-weight:600;color:#fff;padding:9px 16px;border-radius:999px;border:1px solid rgba(143,232,230,.55);background:linear-gradient(180deg,#2f86ff,#1456d6);box-shadow:0 0 18px rgba(47,134,255,.45);transition:transform .15s ease,box-shadow .2s ease}
.gb-cta:hover,.gb-cta:focus-visible{transform:translateY(-1px);box-shadow:0 0 26px rgba(47,134,255,.7)}
.gb-bubble[data-cta="top"] .gb-cta{display:inline-block}

.gb-fab{position:absolute;bottom:calc(100% - 6px);display:flex;align-items:flex-end;gap:10px;pointer-events:none}
.gb-wrap[data-side="right"] .gb-fab{right:0}
.gb-wrap[data-side="left"] .gb-fab{left:0}
.gb-fab-btn{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;text-decoration:none;opacity:0;transform:translateY(22px) scale(.3);transition:transform .45s cubic-bezier(.34,1.56,.64,1),opacity .25s ease,box-shadow .2s ease;box-shadow:0 6px 18px rgba(0,0,0,.5)}
.gb-fab-btn:nth-child(2){margin-bottom:14px;transition-delay:.07s}
.gb-fab-btn:nth-child(3){transition-delay:.14s}
.gb-fab.is-open .gb-fab-btn{opacity:1;transform:none;pointer-events:auto}
.gb-fab-btn:hover,.gb-fab-btn:focus-visible{transform:scale(1.12)!important}
.gb-fab-btn:focus-visible{outline:2px solid #8fe8e6;outline-offset:3px}
.gb-wa{background:#25d366;box-shadow:0 6px 18px rgba(0,0,0,.5),0 0 18px rgba(37,211,102,.45)}
.gb-ig{background:linear-gradient(45deg,#f9ce34,#ee2a7b 55%,#6228d7);box-shadow:0 6px 18px rgba(0,0,0,.5),0 0 18px rgba(238,42,123,.4)}
.gb-call{background:linear-gradient(180deg,#2f86ff,#1456d6);box-shadow:0 6px 18px rgba(0,0,0,.5),0 0 18px rgba(47,134,255,.5)}

@media (max-width:639px){
  .gb-wrap{width:104px;height:104px}
  .gb-bubble{width:min(78vw,280px);bottom:calc(100% + 8px)!important}
  .gb-wrap.has-fab .gb-bubble{bottom:calc(100% + 66px)!important}
  .gb-wrap[data-side="right"] .gb-bubble{right:0;left:auto}
  .gb-wrap[data-side="left"] .gb-bubble{left:0;right:auto}
  .gb-wrap[data-side="right"] .gb-bubble::after{right:38px;bottom:-6px;border-width:0 1px 1px 0}
  .gb-wrap[data-side="left"] .gb-bubble::after{left:38px;right:auto;bottom:-6px;border-width:0 1px 1px 0}
}
@media (prefers-reduced-motion:reduce){.gb-bubble,.gb-fab-btn{transition:none}}
`;