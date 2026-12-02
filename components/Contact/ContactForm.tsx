// components/Contact/ContactForm.tsx
"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from "react";
import { SpaceBackdrop } from "@/components/sections/space-backdrop";

/* ================================================================== */
/*  EDIT THESE                                                         */
/* ================================================================== */

const CONTACT = {
  email: "hello@shivaytech.com", // <- same as the hero
  whatsapp: "910000000000", // <- country code + number, no "+" or spaces
  replyTime: "24 hours",
};

/**
 * Where the form data goes.
 *  - Leave it "" and the form opens WhatsApp with the client's details pre-filled
 *    (works instantly, no backend needed).
 *  - Or paste a Formspree / Web3Forms / your own API URL, e.g. "/api/contact" or
 *    "https://formspree.io/f/xxxxxx". The form POSTs JSON to it.
 */
const FORM_ENDPOINT = "";

// "What do you need?" chips. The client must pick at least one.
const NEEDS = [
  { t: "New website", e: "🌐" },
  { t: "Redesign", e: "🎨" },
  { t: "SEO", e: "🚀" },
  { t: "E-commerce", e: "🛒" },
  { t: "Branding", e: "✨" },
  { t: "Something else", e: "💡" },
];

const STEPS = [
  { t: "You tell us the idea", d: "Fill the form. Rough thoughts are totally fine." },
  { t: "We reply fast", d: `A personal reply within ${CONTACT.replyTime}.` },
  { t: "We plan and build", d: "Clear plan, honest pricing, a timeline you can trust." },
];

const TRUST = [
  { e: "⚡", t: `${CONTACT.replyTime} reply` },
  { e: "🔒", t: "No spam, ever" },
  { e: "🎯", t: "100% custom" },
];

const WORDS = ["website", "brand", "online store", "big idea"];

const IDEAS = [
  "I want a modern website for my business…",
  "We need an online store that actually sells…",
  "Our brand needs a fresh, premium look…",
  "Help us rank on Google in our city…",
];

const MARQUEE = ["Websites", "SEO", "Branding", "E-commerce", "Redesign", "Speed", "Support"];

/* ================================================================== */
/*  TYPES + VALIDATION                                                 */
/* ================================================================== */

type Values = {
  name: string;
  mobile: string;
  email: string;
  instagram: string;
  website: string;
  location: string;
  message: string;
};
type Key = keyof Values | "needs";
type Errors = Partial<Record<Key, string>>;

const EMPTY: Values = {
  name: "",
  mobile: "",
  email: "",
  instagram: "",
  website: "",
  location: "",
  message: "",
};

const REQUIRED: Key[] = ["name", "mobile", "email", "needs", "message"];
const MAX_MSG = 1000;

function cleanInstagram(v: string) {
  return v
    .trim()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
    .replace(/^@/, "")
    .replace(/\/.*$/, "");
}

function normalizeUrl(v: string) {
  const t = v.trim();
  if (!t) return "";
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
}

function validate(v: Values, needs: string[]): Errors {
  const e: Errors = {};
  if (v.name.trim().length < 2) e.name = "Please enter your name";

  const digits = v.mobile.replace(/\D/g, "");
  if (!v.mobile.trim()) e.mobile = "Please enter your mobile number";
  else if (digits.length < 8 || digits.length > 15) e.mobile = "Enter a valid mobile number";

  if (!v.email.trim()) e.email = "Please enter your email";
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email.trim())) e.email = "Enter a valid email";

  const ig = cleanInstagram(v.instagram);
  if (ig && !/^[A-Za-z0-9._]{1,30}$/.test(ig)) e.instagram = "Enter a valid Instagram username";

  if (v.website.trim()) {
    try {
      const u = new URL(normalizeUrl(v.website));
      if (!u.hostname.includes(".")) throw new Error("bad");
    } catch {
      e.website = "Enter a valid website link";
    }
  }

  if (!needs.length) e.needs = "Pick at least one so we know how to help";
  if (v.message.trim().length < 10) e.message = "Tell us a little more (at least 10 characters)";
  return e;
}

/* progress planet geometry */
const RING_R = 96;
const RING_C = 2 * Math.PI * RING_R;
const STARS: [number, number][] = [
  [4, 26],
  [93, 12],
  [97, 58],
  [2, 70],
  [80, 94],
  [18, 95],
];

/* ================================================================== */
/*  SMALL PIECES                                                       */
/* ================================================================== */

/* reveals once when scrolled into view (a smaller threshold on small screens so the
   tall stacked columns still trigger reliably) */
function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const small = window.matchMedia("(max-width: 980px)").matches;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { threshold: small ? 0.03 : 0.1 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return { ref, shown };
}

/* true while the section is on (or close to) the screen. Used to pause every
   animation and the space backdrop when the section is far off-screen, so the rest
   of the page scrolls with zero extra work from this section. */
function useInView<T extends HTMLElement>(margin = "600px") {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), {
      rootMargin: `${margin} 0px ${margin} 0px`,
    });
    io.observe(el);
    return () => io.disconnect();
  }, [margin]);
  return { ref, inView };
}

/* letter-by-letter blur-in heading */
function Chars({ text, start = 0 }: { text: string; start?: number }) {
  let n = start;
  const words = text.split(" ");
  return (
    <>
      {words.map((w, wi) => (
        <React.Fragment key={wi}>
          <span className="cf-w">
            {w.split("").map((ch) => {
              const i = n++;
              return (
                <span key={i} className="cf-c" style={{ "--i": i } as CSSProperties}>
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

/* heading owns the rotating-word state, so the swap every 2.4s re-renders only this
   tiny piece and never the whole form */
const Heading = React.memo(function Heading({ active }: { active: boolean }) {
  const [word, setWord] = useState(0);
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setWord((n) => (n + 1) % WORDS.length), 2400);
    return () => window.clearInterval(id);
  }, [active]);

  return (
    <h2 className="cf-h2" aria-label={`Tell us about your ${WORDS[word]}`}>
      <span className="cf-l1" aria-hidden="true">
        <Chars text="Tell us about" />
      </span>
      <span className="cf-l2" aria-hidden="true">
        <Chars text="your" start={13} />{" "}
        <span className="cf-wordbox">
          <span key={word} className="cf-word">
            {WORDS[word]}
          </span>
        </span>
      </span>
    </h2>
  );
});

/* card frame with the rotating glow border (no cursor effects) */
function Tilt({ children }: { children: ReactNode }) {
  return <div className="cf-tilt">{children}</div>;
}

/* smoothly counts a number up/down toward its target */
function useEased(target: number) {
  const [n, setN] = useState(target);
  const cur = useRef(target);
  useEffect(() => {
    let raf = 0;
    const step = () => {
      cur.current += (target - cur.current) * 0.16;
      if (Math.abs(target - cur.current) < 0.5) {
        cur.current = target;
        setN(target);
        return;
      }
      setN(Math.round(cur.current));
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);
  return n;
}

/* the eased counter lives here, so its per-frame updates never re-render the form */
function PlanetText({ pct, status }: { pct: number; status: string }) {
  const shownPct = useEased(pct);
  return (
    <span className="cf-pl-txt">
      <b>
        {status === "done" ? (
          "✓"
        ) : (
          <>
            {shownPct}
            <small>%</small>
          </>
        )}
      </b>
      <em>
        {status === "done" ? "sent" : status === "sending" ? "sending" : pct === 100 ? "ready" : "complete"}
      </em>
    </span>
  );
}

/* live progress planet: the ring fills with the form, the planet reacts to sending / done */
const Orbit = React.memo(function Orbit({ pct, status }: { pct: number; status: string }) {
  const ringPct = status === "done" ? 100 : pct;
  return (
    <div className={`cf-orbit cf-o-${status} ${pct === 100 ? "cf-o-full" : ""}`} aria-hidden="true">
      <span className="cf-pr-glow" />
      {STARS.map(([x, y], i) => (
        <span
          key={i}
          className="cf-st"
          style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${i * 0.5}s` }}
        />
      ))}

      <svg className="cf-pr-svg" viewBox="0 0 240 240">
        <defs>
          <linearGradient id="cf-pg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style={{ stopColor: "var(--a)" }} />
            <stop offset="1" style={{ stopColor: "var(--b)" }} />
          </linearGradient>
        </defs>
        <circle className="cf-pr-ticks" cx="120" cy="120" r="109" />
        <circle className="cf-pr-track" cx="120" cy="120" r={RING_R} />
        <circle
          className="cf-pr-arc"
          cx="120"
          cy="120"
          r={RING_R}
          stroke="url(#cf-pg)"
          strokeDasharray={`${(RING_C * ringPct) / 100} ${RING_C}`}
          style={{ opacity: ringPct > 0 ? 1 : 0 }}
        />
      </svg>
      <span
        className="cf-pr-head"
        style={{ transform: `rotate(${ringPct * 3.6}deg)`, opacity: ringPct > 0 ? 1 : 0 }}
      >
        <i />
      </span>

      <span className="cf-sat cf-sat1">
        <i />
      </span>
      <span className="cf-sat cf-sat2">
        <i />
      </span>

      <span className="cf-rg cf-rg-back" />
      <span className="cf-pl">
        <span className="cf-pl-surf" />
        <span className="cf-pl-hl" />
        <PlanetText pct={pct} status={status} />
      </span>
      <span className="cf-rg cf-rg-front" />
    </div>
  );
});

/* steps light up as the form fills */
const Steps = React.memo(function Steps({
  pct,
  status,
  fill,
}: {
  pct: number;
  status: string;
  fill: number;
}) {
  return (
    <div className="cf-steps" role="list" style={{ "--p": `${fill}%` } as CSSProperties}>
      <span className="cf-line" aria-hidden="true">
        <i />
      </span>
      {STEPS.map((s, i) => {
        const on =
          i === 0
            ? pct > 0 || status === "done"
            : i === 1
            ? pct === 100 || status === "done"
            : status === "done";
        return (
          <div key={s.t} role="listitem" className={`cf-step ${on ? "cf-step-on" : ""}`}>
            <span className="cf-num">{i + 1}</span>
            <div>
              <b>{s.t}</b>
              <p>{s.d}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
});

const Marquee = React.memo(function Marquee() {
  return (
    <div className="cf-marquee" aria-hidden="true">
      <div className="cf-mq-track">
        {[0, 1].map((k) => (
          <div key={k} className="cf-mq-set">
            {MARQUEE.map((m) => (
              <span key={`${k}-${m}`}>
                {m}
                <em>✦</em>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
});

function Svg({ children, size = 18 }: { children: ReactNode; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const I = {
  user: (
    <Svg>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </Svg>
  ),
  phone: (
    <Svg>
      <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" />
    </Svg>
  ),
  mail: (
    <Svg>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </Svg>
  ),
  at: (
    <Svg>
      <circle cx="12" cy="12" r="4" />
      <path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8" />
    </Svg>
  ),
  globe: (
    <Svg>
      <circle cx="12" cy="12" r="10" />
      <path d="M2 12h20" />
      <path d="M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20z" />
    </Svg>
  ),
  pin: (
    <Svg>
      <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z" />
      <circle cx="12" cy="10" r="3" />
    </Svg>
  ),
  pen: (
    <Svg>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
    </Svg>
  ),
  chat: (
    <Svg>
      <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
    </Svg>
  ),
  send: (
    <Svg size={17}>
      <path d="M22 2 11 13" />
      <path d="M22 2l-7 20-4-9-9-4 20-7z" />
    </Svg>
  ),
  check: (
    <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path className="cf-check-path" d="M20 6 9 17l-5-5" />
    </svg>
  ),
};

/* field wrapper: label + control + collapsing error */
function Field({
  id,
  label,
  optional,
  error,
  full,
  d,
  shake,
  children,
}: {
  id: string;
  label: string;
  optional?: boolean;
  error?: string;
  full?: boolean;
  d: number;
  shake?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={`cf-field ${full ? "cf-full" : ""} ${error ? "cf-has-err" : ""} ${
        error && shake ? "cf-shake" : ""
      }`}
      style={{ "--d": d } as CSSProperties}
    >
      <label htmlFor={id} className="cf-label">
        {label}
        {optional ? <em>optional</em> : <b aria-hidden="true">*</b>}
      </label>
      {children}
      <p className="cf-err" id={`${id}-err`} role={error ? "alert" : undefined}>
        <span>{error || ""}</span>
      </p>
    </div>
  );
}

/* control wrapper: icon on the left, animated tick on the right */
function Ctl({
  icon,
  ok,
  area,
  children,
}: {
  icon: ReactNode;
  ok?: boolean;
  area?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`cf-ctl ${area ? "cf-ctl-area" : ""}`}>
      <span className="cf-ico">{icon}</span>
      {children}
      {!area && (
        <span className={`cf-tick ${ok ? "cf-tick-on" : ""}`} aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 6 9 17l-5-5" />
          </svg>
        </span>
      )}
    </div>
  );
}

function Confetti() {
  const pieces = useMemo(() => {
    /* fewer pieces on phones: same celebration, much less to animate */
    const count = typeof window !== "undefined" && window.innerWidth <= 620 ? 22 : 44;
    return Array.from({ length: count }, (_, i) => ({
      l: Math.random() * 100,
      dl: Math.random() * 0.5,
      du: 1.8 + Math.random() * 1.6,
      r: Math.random() * 360,
      x: (Math.random() - 0.5) * 140,
      c: ["#60a5fa", "#a78bfa", "#34d399", "#fbbf24", "#f472b6", "#e0f2fe"][i % 6],
      w: 6 + Math.random() * 6,
    }));
  }, []);
  return (
    <div className="cf-confetti" aria-hidden="true">
      {pieces.map((p, i) => (
        <i
          key={i}
          style={
            {
              left: `${p.l}%`,
              width: p.w,
              height: p.w * 0.45,
              background: p.c,
              animationDelay: `${p.dl}s`,
              animationDuration: `${p.du}s`,
              "--r": `${p.r}deg`,
              "--x": `${p.x}px`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

/* ================================================================== */
/*  CONTACT FORM SECTION                                               */
/* ================================================================== */

export default function ContactForm() {
  const honey = useRef<HTMLInputElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const shakeTimer = useRef<number | undefined>(undefined);

  const [v, setV] = useState<Values>(EMPTY);
  const [needs, setNeeds] = useState<string[]>([]);
  const [touched, setTouched] = useState<Partial<Record<Key, boolean>>>({});
  const [status, setStatus] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [submitted, setSubmitted] = useState(false);
  const [shake, setShake] = useState(false);
  const [burst, setBurst] = useState<{ n: string; k: number } | null>(null);

  const left = useReveal<HTMLDivElement>();
  const right = useReveal<HTMLDivElement>();
  const sec = useInView<HTMLElement>("600px");
  const inView = sec.inView;

  const errors = useMemo(() => validate(v, needs), [v, needs]);
  const show = (k: Key) => (touched[k] || submitted ? errors[k] : undefined);
  const okField = (k: keyof Values) => v[k].trim() !== "" && !errors[k];

  const doneCount = REQUIRED.filter((k) => !errors[k]).length;
  const pct = Math.round((doneCount / REQUIRED.length) * 100);
  const remaining = REQUIRED.length - doneCount;
  const fill = status === "done" ? 100 : pct / 2;

  const bind = (k: keyof Values) => ({
    id: `cf-${k}`,
    name: k,
    value: v[k],
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setV((p) => ({ ...p, [k]: e.target.value })),
    onBlur: () => setTouched((p) => ({ ...p, [k]: true })),
    "aria-invalid": !!show(k),
    "aria-describedby": `cf-${k}-err`,
  });

  /* typewriter placeholder while the message box is empty.
     It writes straight to the textarea (no React state), so typing the placeholder
     never re-renders the form, and it stops completely while the section is off-screen. */
  const empty = v.message === "";
  useEffect(() => {
    const el = area.current;
    if (!el || !empty || !inView) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.placeholder = IDEAS[0];
      return;
    }
    let i = 0;
    let c = 0;
    let del = false;
    let t = 0;
    const tick = () => {
      const s = IDEAS[i];
      let next = del ? 24 : 44;
      if (!del) {
        c++;
        if (c >= s.length) {
          del = true;
          next = 1900;
        }
      } else {
        c--;
        if (c <= 0) {
          del = false;
          i = (i + 1) % IDEAS.length;
          next = 350;
        }
      }
      el.placeholder = s.slice(0, Math.max(c, 0)) || " ";
      t = window.setTimeout(tick, next);
    };
    t = window.setTimeout(tick, 600);
    return () => window.clearTimeout(t);
  }, [empty, inView, status]);

  useEffect(() => () => window.clearTimeout(shakeTimer.current), []);

  /* on phones, bring the thank-you card into view after sending */
  useEffect(() => {
    if (status !== "done") return;
    if (!window.matchMedia("(max-width: 980px)").matches) return;
    right.ref.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  const toggleNeed = useCallback(
    (n: string) => {
      setTouched((p) => ({ ...p, needs: true }));
      if (!needs.includes(n)) setBurst({ n, k: Date.now() });
      setNeeds((p) => (p.includes(n) ? p.filter((x) => x !== n) : [...p, n]));
    },
    [needs]
  );

  const buildWhatsApp = () => {
    const lines = [
      "Hi ShivayTech! I just filled your contact form.",
      "",
      `Name: ${v.name.trim()}`,
      `Mobile: ${v.mobile.trim()}`,
      `Email: ${v.email.trim()}`,
      cleanInstagram(v.instagram) ? `Instagram: @${cleanInstagram(v.instagram)}` : "",
      v.website.trim() ? `Website: ${normalizeUrl(v.website)}` : "",
      v.location.trim() ? `Location: ${v.location.trim()}` : "",
      `Looking for: ${needs.join(", ")}`,
      "",
      "Idea / request:",
      v.message.trim(),
    ].filter((l, i, a) => !(l === "" && a[i - 1] === ""));
    return `https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent(lines.join("\n"))}`;
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (honey.current?.value) return; // bots fill the hidden field

    const errs = validate(v, needs);
    const first = REQUIRED.concat(["instagram", "website"]).find((k) => errs[k]);
    if (first) {
      setShake(true);
      window.clearTimeout(shakeTimer.current);
      shakeTimer.current = window.setTimeout(() => setShake(false), 650);
      const order: Key[] = ["name", "mobile", "email", "instagram", "website", "needs", "message"];
      const target = order.find((k) => errs[k]) || first;
      const el = document.getElementById(target === "needs" ? "cf-need-0" : `cf-${target}`);
      if (el) {
        if (window.matchMedia("(max-width: 980px)").matches) {
          /* phones: centre the field first, then focus without a second jump,
             so the on-screen keyboard doesn't fight the scroll */
          el.scrollIntoView({ block: "center", behavior: "smooth" });
          el.focus({ preventScroll: true });
        } else {
          el.focus();
        }
      }
      return;
    }

    if (!FORM_ENDPOINT) {
      window.open(buildWhatsApp(), "_blank", "noopener,noreferrer");
      setStatus("done");
      return;
    }

    setStatus("sending");
    try {
      const res = await fetch(FORM_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          name: v.name.trim(),
          mobile: v.mobile.trim(),
          email: v.email.trim(),
          instagram: cleanInstagram(v.instagram),
          website: normalizeUrl(v.website),
          location: v.location.trim(),
          needs,
          message: v.message.trim(),
        }),
      });
      setStatus(res.ok ? "done" : "error");
    } catch {
      setStatus("error");
    }
  };

  const reset = () => {
    setV(EMPTY);
    setNeeds([]);
    setTouched({});
    setSubmitted(false);
    setStatus("idle");
  };

  const firstName = v.name.trim().split(" ")[0] || "friend";

  return (
    <section ref={sec.ref} className={`cf-sec ${inView ? "" : "cf-off"}`} id="ct-form">
      <style>{CSS}</style>

      {/* ---------- animated background (only mounted while near the screen) ---------- */}
      <div className="cf-bg" aria-hidden="true">
        {inView ? <SpaceBackdrop lite /> : null}
      </div>
      <div className="cf-orb cf-orb1" aria-hidden="true" />
      <div className="cf-orb cf-orb2" aria-hidden="true" />
      <div className="cf-shoots" aria-hidden="true">
        <span style={{ "--x": "12%", "--y": "6%", "--dl": "2s" } as CSSProperties} />
        <span style={{ "--x": "46%", "--y": "3%", "--dl": "6.5s" } as CSSProperties} />
        <span style={{ "--x": "70%", "--y": "12%", "--dl": "10s" } as CSSProperties} />
      </div>

      <div className="cf-wrap">
        {/* ================= LEFT ================= */}
        <div ref={left.ref} className={`cf-left ${left.shown ? "cf-in" : ""}`}>
          <span className="cf-chip cf-up" style={{ "--d": 0 } as CSSProperties}>
            <i className="cf-dot" />
            Free consultation · No obligation
          </span>

          <Heading active={inView} />

          <p className="cf-lead cf-up" style={{ "--d": 3 } as CSSProperties}>
            Share a few details and what you have in mind. The more you tell us, the better we can
            help, but even a rough idea is a great start.
          </p>

          <div className="cf-trust cf-up" style={{ "--d": 4 } as CSSProperties}>
            {TRUST.map((t, i) => (
              <span key={t.t} style={{ "--f": i } as CSSProperties}>
                <b>{t.e}</b>
                {t.t}
              </span>
            ))}
          </div>

          <div className="cf-mid cf-up" style={{ "--d": 5 } as CSSProperties}>
            <Steps pct={pct} status={status} fill={fill} />
            <Orbit pct={pct} status={status} />
          </div>

          <div className="cf-direct cf-up" style={{ "--d": 6 } as CSSProperties}>
            <a href={`mailto:${CONTACT.email}`}>
              {I.mail}
              <span>{CONTACT.email}</span>
            </a>
            <a href={`https://wa.me/${CONTACT.whatsapp}`} target="_blank" rel="noopener noreferrer">
              {I.chat}
              <span>Chat on WhatsApp</span>
            </a>
          </div>
        </div>

        {/* ================= RIGHT: FORM ================= */}
        <div ref={right.ref} className={`cf-card cf-rev ${right.shown ? "cf-in" : ""}`}>
          <Tilt>
            <div className="cf-card-in">
              {status === "done" ? (
                <div className="cf-done" role="status">
                  <Confetti />
                  <span className="cf-check">
                    <i className="cf-pulse1" />
                    <i className="cf-pulse2" />
                    {I.check}
                  </span>
                  <h3>Thank you, {firstName}!</h3>
                  <p>
                    {FORM_ENDPOINT
                      ? `We got your details and will reply within ${CONTACT.replyTime}.`
                      : "WhatsApp opened with your details pre-filled. Just press send and we'll get back to you."}
                  </p>
                  <button type="button" className="cf-btn cf-btn-ghost" onClick={reset}>
                    Send another message
                  </button>
                </div>
              ) : (
                <form onSubmit={onSubmit} noValidate>
                  {/* header + live progress */}
                  <div className="cf-head">
                    <div>
                      <h3>Project brief</h3>
                      <p>Takes about a minute</p>
                    </div>
                    <span className="cf-frac">
                      <b>{doneCount}</b>/{REQUIRED.length}
                    </span>
                  </div>
                  <div className="cf-bar" aria-hidden="true">
                    <i style={{ width: `${pct}%` }} />
                  </div>

                  <div className="cf-grid">
                    <Field id="cf-name" label="Full name" error={show("name")} d={0} shake={shake}>
                      <Ctl icon={I.user} ok={okField("name")}>
                        <input
                          {...bind("name")}
                          type="text"
                          autoComplete="name"
                          placeholder="Your name"
                          className="cf-input"
                        />
                      </Ctl>
                    </Field>

                    <Field id="cf-mobile" label="Mobile number" error={show("mobile")} d={1} shake={shake}>
                      <Ctl icon={I.phone} ok={okField("mobile")}>
                        <input
                          {...bind("mobile")}
                          type="tel"
                          inputMode="tel"
                          autoComplete="tel"
                          placeholder="+91 98765 43210"
                          className="cf-input"
                        />
                      </Ctl>
                    </Field>

                    <Field id="cf-email" label="Email" error={show("email")} d={2} shake={shake}>
                      <Ctl icon={I.mail} ok={okField("email")}>
                        <input
                          {...bind("email")}
                          type="email"
                          inputMode="email"
                          autoComplete="email"
                          autoCapitalize="none"
                          spellCheck={false}
                          placeholder="you@example.com"
                          className="cf-input"
                        />
                      </Ctl>
                    </Field>

                    <Field id="cf-instagram" label="Instagram ID" optional error={show("instagram")} d={3} shake={shake}>
                      <Ctl icon={I.at} ok={okField("instagram")}>
                        <input
                          {...bind("instagram")}
                          type="text"
                          autoComplete="off"
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          placeholder="username"
                          className="cf-input"
                        />
                      </Ctl>
                    </Field>

                    <Field id="cf-website" label="Website link" optional error={show("website")} d={4} shake={shake}>
                      <Ctl icon={I.globe} ok={okField("website")}>
                        <input
                          {...bind("website")}
                          type="text"
                          inputMode="url"
                          autoComplete="url"
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          placeholder="yourwebsite.com"
                          className="cf-input"
                        />
                      </Ctl>
                    </Field>

                    <Field id="cf-location" label="Location" optional d={5} shake={shake}>
                      <Ctl icon={I.pin} ok={okField("location")}>
                        <input
                          {...bind("location")}
                          type="text"
                          autoComplete="address-level2"
                          placeholder="City, Country"
                          className="cf-input"
                        />
                      </Ctl>
                    </Field>

                    {/* REQUIRED: what do you need */}
                    <div
                      className={`cf-field cf-full ${show("needs") ? "cf-has-err" : ""} ${
                        show("needs") && shake ? "cf-shake" : ""
                      }`}
                      style={{ "--d": 6 } as CSSProperties}
                    >
                      <span className="cf-label" id="cf-needs-l">
                        What do you need?<b aria-hidden="true">*</b>
                        <small>{needs.length ? `${needs.length} selected` : "pick one or more"}</small>
                      </span>
                      <div className="cf-chips" role="group" aria-labelledby="cf-needs-l" aria-describedby="cf-needs-err">
                        {NEEDS.map((n, i) => {
                          const on = needs.includes(n.t);
                          return (
                            <button
                              key={n.t}
                              id={`cf-need-${i}`}
                              type="button"
                              className={`cf-pill ${on ? "cf-pill-on" : ""}`}
                              aria-pressed={on}
                              onClick={() => toggleNeed(n.t)}
                            >
                              <span className="cf-pill-e">{n.e}</span>
                              {n.t}
                              {burst?.n === n.t && on && (
                                <span key={burst.k} className="cf-burst" aria-hidden="true">
                                  {Array.from({ length: 10 }, (_, j) => (
                                    <i key={j} style={{ "--a": `${j * 36}deg` } as CSSProperties} />
                                  ))}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                      <p className="cf-err" id="cf-needs-err" role={show("needs") ? "alert" : undefined}>
                        <span>{show("needs") || ""}</span>
                      </p>
                    </div>

                    <Field id="cf-message" label="Your idea / request" error={show("message")} full d={7} shake={shake}>
                      <Ctl icon={I.pen} area>
                        <textarea
                          {...bind("message")}
                          ref={area}
                          rows={5}
                          maxLength={MAX_MSG}
                          placeholder={IDEAS[0]}
                          className="cf-input cf-area"
                        />
                        <span className="cf-count">
                          {v.message.length}/{MAX_MSG}
                        </span>
                      </Ctl>
                    </Field>

                    {/* honeypot: hidden from humans, bots fill it */}
                    <div className="cf-hp" aria-hidden="true">
                      <label>
                        Company
                        <input ref={honey} type="text" name="company" tabIndex={-1} autoComplete="off" />
                      </label>
                    </div>
                  </div>

                  {status === "error" && (
                    <p className="cf-fail" role="alert">
                      Something went wrong while sending. Please try again, or email us at{" "}
                      <a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>.
                    </p>
                  )}

                  <button
                    type="submit"
                    className={`cf-btn cf-btn-primary ${remaining === 0 ? "cf-ready" : ""}`}
                    disabled={status === "sending"}
                  >
                    <span className="cf-btn-in">
                      {status === "sending" ? (
                        <>
                          <i className="cf-spin" /> Sending…
                        </>
                      ) : (
                        <>
                          Send message {I.send}
                        </>
                      )}
                    </span>
                  </button>

                  <p className={`cf-note ${remaining === 0 ? "cf-note-ok" : ""}`}>
                    {remaining === 0
                      ? "All set. Ready for launch 🚀"
                      : `${remaining} required field${remaining > 1 ? "s" : ""} left · we never spam`}
                  </p>
                </form>
              )}
            </div>
          </Tilt>
        </div>
      </div>

      {/* ---------- scrolling marquee fills the bottom ---------- */}
      <Marquee />
    </section>
  );
}

/* ================================================================== */
/*  STYLES                                                             */
/* ================================================================== */

const CSS = `
.cf-sec{
  position:relative;width:100%;background:#000;overflow:hidden;overflow:clip;isolation:isolate;
  color:#fff;font-family:inherit;
  padding:clamp(64px,8vw,112px) 0 0;
  -webkit-text-size-adjust:100%;text-size-adjust:100%;
}
.cf-sec a,.cf-sec button,.cf-sec input,.cf-sec textarea{-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.cf-bg{position:absolute;inset:0;z-index:0;pointer-events:none;contain:paint}

/* pause every animation while the section is far off-screen (zero cost for the rest of the page) */
.cf-off *,.cf-off *::before,.cf-off *::after{animation-play-state:paused!important}

/* floating colour orbs */
.cf-orb{position:absolute;z-index:0;pointer-events:none;border-radius:50%;filter:blur(8px);will-change:transform}
.cf-orb1{width:min(700px,90vw);aspect-ratio:1;right:-10%;top:4%;background:radial-gradient(circle,rgba(37,99,235,.26),transparent 65%);animation:cf-drift 14s ease-in-out infinite}
.cf-orb2{width:min(560px,80vw);aspect-ratio:1;left:-12%;bottom:12%;background:radial-gradient(circle,rgba(124,58,237,.2),transparent 65%);animation:cf-drift 17s ease-in-out -5s infinite reverse}
@keyframes cf-drift{0%,100%{transform:translate3d(0,0,0) scale(1)}33%{transform:translate3d(40px,-30px,0) scale(1.08)}66%{transform:translate3d(-30px,24px,0) scale(.95)}}

/* shooting stars */
.cf-shoots{position:absolute;inset:0;z-index:1;pointer-events:none;overflow:hidden}
.cf-shoots span{
  position:absolute;left:var(--x);top:var(--y);width:140px;height:1.5px;opacity:0;
  background:linear-gradient(90deg,rgba(147,197,253,0),#dbeafe);
  transform:translate3d(0,0,0) rotate(30deg);
  animation:cf-shoot 12s linear infinite;animation-delay:var(--dl);
}
@keyframes cf-shoot{
  0%{opacity:0;transform:translate3d(0,0,0) rotate(30deg)}
  1.5%{opacity:1}
  7%{opacity:0;transform:translate3d(420px,242px,0) rotate(30deg)}
  100%{opacity:0;transform:translate3d(420px,242px,0) rotate(30deg)}
}

.cf-wrap{
  position:relative;z-index:2;
  max-width:1320px;margin:0 auto;
  padding:0 clamp(20px,4.5vw,64px);
  display:grid;grid-template-columns:minmax(0,.92fr) minmax(0,1.08fr);
  gap:clamp(32px,5vw,76px);align-items:stretch;
}

/* reveal helpers */
.cf-rev{opacity:0;transform:translateY(34px) scale(.98);transition:opacity .9s ease,transform 1s cubic-bezier(.2,.7,.2,1)}
.cf-in.cf-rev{opacity:1;transform:none}
.cf-up{opacity:0;transform:translateY(22px)}
.cf-in .cf-up{animation:cf-up .8s cubic-bezier(.2,.7,.2,1) both;animation-delay:calc(.25s + var(--d,0) * .09s)}
@keyframes cf-up{from{opacity:0;transform:translateY(22px)}to{opacity:1;transform:none}}

/* ---------- LEFT ---------- */
.cf-left{display:flex;flex-direction:column;justify-content:center;align-items:flex-start;gap:0;min-width:0}
.cf-chip{
  display:inline-flex;align-items:center;gap:10px;
  padding:8px 16px;border-radius:999px;
  font-size:12.5px;font-weight:700;letter-spacing:.02em;color:rgba(255,255,255,.88);
  background:rgba(12,20,44,.7);border:1px solid rgba(255,255,255,.14);
}
.cf-dot{width:8px;height:8px;border-radius:50%;background:#34d399;animation:cf-pulse 2s infinite}
@keyframes cf-pulse{
  0%{box-shadow:0 0 0 0 rgba(52,211,153,.55)}
  70%{box-shadow:0 0 0 10px rgba(52,211,153,0)}
  100%{box-shadow:0 0 0 0 rgba(52,211,153,0)}
}

.cf-h2{margin:22px 0 18px;font-size:clamp(2.3rem,4.7vw,4rem);font-weight:800;letter-spacing:-.035em;line-height:1.06}
.cf-l1,.cf-l2{display:block}
.cf-w{display:inline-block;white-space:nowrap}
.cf-c{
  display:inline-block;opacity:0;transform:translateY(.6em) scale(.9);filter:blur(8px);transform-origin:50% 100%;
}
.cf-in .cf-c{animation:cf-char .9s cubic-bezier(.2,.8,.2,1) forwards;animation-delay:calc(.2s + var(--i) * .035s)}
@keyframes cf-char{to{opacity:1;transform:none;filter:blur(0)}}
@keyframes cf-char-m{to{opacity:1;transform:none}}
.cf-l1 .cf-c{color:#fafafa}
.cf-l2{filter:drop-shadow(0 0 26px rgba(59,130,246,.35))}
.cf-l2 .cf-c{
  background:linear-gradient(180deg,#fff 0%,#bfdbfe 40%,#3b82f6 100%);
  -webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent;
}
.cf-wordbox{display:inline-block;overflow:hidden;vertical-align:bottom;height:1.22em;padding-bottom:.08em}
.cf-word{
  display:inline-block;white-space:nowrap;line-height:1.14;
  background:linear-gradient(100deg,#60a5fa,#a78bfa,#38bdf8,#60a5fa);background-size:250% 100%;
  -webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:transparent;
  animation:cf-wordin .6s cubic-bezier(.2,.8,.2,1) both,cf-shimmer 4s linear infinite;
}
@keyframes cf-wordin{from{transform:translateY(105%);opacity:0}to{transform:none;opacity:1}}
@keyframes cf-shimmer{to{background-position:-250% 0}}

.cf-lead{margin:0 0 20px;max-width:480px;font-size:clamp(15px,1.3vw,17px);line-height:1.7;color:#a1a1aa;font-weight:500}

.cf-trust{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:26px}
.cf-trust span{
  display:inline-flex;align-items:center;gap:8px;padding:8px 14px;border-radius:999px;
  font-size:12.5px;font-weight:700;color:#cbd5e1;
  background:rgba(12,20,44,.6);border:1px solid rgba(96,165,250,.2);
  animation:cf-float 4s ease-in-out infinite;animation-delay:calc(var(--f) * -1.3s);
}
.cf-trust b{font-size:14px}
@keyframes cf-float{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}

.cf-mid{display:grid;grid-template-columns:minmax(0,1fr) 240px;gap:18px;align-items:center;width:100%;max-width:560px;margin-bottom:26px}

/* steps timeline */
.cf-steps{position:relative;display:grid;gap:22px}
.cf-line{position:absolute;left:17px;top:18px;bottom:18px;width:2px;border-radius:2px;background:rgba(96,165,250,.16);overflow:hidden}
.cf-line i{position:absolute;left:0;top:0;width:100%;height:var(--p,0%);background:linear-gradient(180deg,#60a5fa,#a78bfa);box-shadow:0 0 12px #60a5fa;transition:height .8s cubic-bezier(.2,.7,.2,1)}
.cf-step{position:relative;display:flex;gap:16px;align-items:flex-start}
.cf-num{
  position:relative;flex:none;width:36px;height:36px;border-radius:50%;display:grid;place-items:center;
  font-size:14px;font-weight:800;color:#64748b;
  background:#0b1224;border:1px solid rgba(96,165,250,.22);
  transition:background .4s,color .4s,box-shadow .4s,border-color .4s;
}
.cf-step b{display:block;font-size:15.5px;font-weight:700;color:#64748b;transition:color .4s}
.cf-step p{margin:3px 0 0;font-size:13.5px;line-height:1.5;color:#4b5568;font-weight:500;transition:color .4s}
.cf-step-on .cf-num{color:#fff;border-color:transparent;background:linear-gradient(135deg,#2563eb,#3b82f6);box-shadow:0 0 22px rgba(59,130,246,.6)}
.cf-step-on .cf-num::after{content:"";position:absolute;inset:-1px;border-radius:50%;border:2px solid #60a5fa;animation:cf-ring 2s ease-out infinite}
.cf-step-on b{color:#f1f5f9}
.cf-step-on p{color:#8b93a7}
@keyframes cf-ring{0%{transform:scale(1);opacity:.8}100%{transform:scale(1.7);opacity:0}}

/* live orbit */
.cf-orbit{
  --a:#60a5fa;--b:#a78bfa;--hl:#bae6fd;--p1:#2563eb;--p2:#0b1c5c;--p3:#020617;--glow:59,130,246;
  position:relative;width:240px;aspect-ratio:1;margin-left:auto;
}
.cf-o-done{--a:#34d399;--b:#6ee7b7;--hl:#bbf7d0;--p1:#10b981;--p2:#064e3b;--p3:#022c22;--glow:52,211,153}

.cf-pr-glow{position:absolute;inset:14%;border-radius:50%;background:radial-gradient(circle,rgba(var(--glow),.4),transparent 68%);animation:cf-breathe 4s ease-in-out infinite;transition:background .6s}
@keyframes cf-breathe{0%,100%{opacity:.65;transform:scale(.94)}50%{opacity:1;transform:scale(1.1)}}

.cf-st{position:absolute;width:3px;height:3px;border-radius:50%;background:#bfdbfe;box-shadow:0 0 7px #93c5fd;animation:cf-tw 3s ease-in-out infinite}
@keyframes cf-tw{0%,100%{opacity:.15;transform:scale(.6)}50%{opacity:1;transform:scale(1.4)}}

/* progress ring */
.cf-pr-svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.cf-pr-svg circle{fill:none}
.cf-pr-ticks{stroke:rgba(147,197,253,.5);stroke-width:5;stroke-dasharray:1.4 9.1;transform-origin:120px 120px;animation:cf-rot 70s linear infinite}
.cf-pr-track{stroke:rgba(96,165,250,.16);stroke-width:7}
.cf-pr-arc{
  stroke-width:7;stroke-linecap:round;transform:rotate(-90deg);transform-origin:120px 120px;
  transition:stroke-dasharray .9s cubic-bezier(.2,.7,.2,1),opacity .4s;
  filter:drop-shadow(0 0 6px rgba(var(--glow),.85));
}
.cf-o-full .cf-pr-arc{filter:drop-shadow(0 0 13px rgba(var(--glow),1))}
.cf-pr-head{position:absolute;inset:0;transition:transform .9s cubic-bezier(.2,.7,.2,1),opacity .4s;pointer-events:none}
.cf-pr-head i{position:absolute;left:50%;top:24px;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;background:#fff;box-shadow:0 0 16px 4px rgba(var(--glow),.9)}

/* satellites with trails */
.cf-sat{position:absolute;border-radius:50%;pointer-events:none;animation:cf-rot 7s linear infinite}
.cf-sat::before{content:"";position:absolute;inset:0;border-radius:50%;border:1px dashed rgba(96,165,250,.16)}
.cf-sat i{position:absolute;left:50%;top:0;width:8px;height:8px;margin:-4px 0 0 -4px;border-radius:50%;background:var(--c);box-shadow:0 0 12px 2px var(--c)}
.cf-sat i::before{content:"";position:absolute;right:100%;top:50%;width:44px;height:3px;margin-right:-2px;transform:translateY(-50%);border-radius:3px;background:linear-gradient(90deg,transparent,var(--c))}
.cf-sat1{inset:2px;--c:#e0f2fe}
.cf-sat2{inset:18px;--c:#c4b5fd;animation-duration:11s;animation-direction:reverse}
.cf-sat2 i::before{right:auto;left:100%;margin:0 0 0 -2px;background:linear-gradient(270deg,transparent,var(--c))}
.cf-o-sending .cf-sat1{animation-duration:1.4s}
.cf-o-sending .cf-sat2{animation-duration:2.2s}
.cf-o-done .cf-sat1{animation-duration:4s}
.cf-o-done .cf-sat2{animation-duration:6s}

/* planet + saturn-style ring */
.cf-rg{
  position:absolute;left:50%;top:50%;width:176px;height:54px;margin:-27px 0 0 -88px;border-radius:50%;
  border:2.5px solid rgba(186,213,255,.6);transform:rotate(-20deg);pointer-events:none;
  box-shadow:0 0 16px rgba(var(--glow),.4),inset 0 0 12px rgba(var(--glow),.25);
  transition:box-shadow .6s;
}
.cf-rg-back{z-index:1;border-color:rgba(186,213,255,.26)}
.cf-rg-front{z-index:3;clip-path:inset(50% -6% -6% -6%)}
.cf-pl{
  position:absolute;left:50%;top:50%;z-index:2;width:112px;height:112px;margin:-56px 0 0 -56px;
  border-radius:50%;overflow:hidden;display:grid;place-items:center;
  background:radial-gradient(circle at 30% 26%,var(--hl) 0,var(--p1) 30%,var(--p2) 66%,var(--p3) 100%);
  box-shadow:0 0 46px rgba(var(--glow),.55),inset -16px -16px 30px rgba(0,0,0,.7),inset 4px 4px 12px rgba(255,255,255,.2);
  transition:box-shadow .6s;
}
.cf-pl-surf{
  position:absolute;inset:0;border-radius:50%;
  background:
    radial-gradient(circle at 22% 38%,rgba(255,255,255,.26),transparent 30%),
    radial-gradient(circle at 74% 66%,rgba(186,230,253,.28),transparent 34%),
    radial-gradient(circle at 50% 92%,rgba(255,255,255,.12),transparent 30%);
  background-size:220% 220%;animation:cf-cloud 9s ease-in-out infinite alternate;
}
@keyframes cf-cloud{from{background-position:0% 0%}to{background-position:100% 70%}}
.cf-pl-hl{position:absolute;left:15%;top:11%;width:30%;height:20%;border-radius:50%;background:radial-gradient(ellipse,rgba(255,255,255,.6),transparent 70%);transform:rotate(-30deg);filter:blur(2px)}
.cf-pl-txt{position:relative;display:flex;flex-direction:column;align-items:center;line-height:1;margin-top:-4px}
.cf-pl-txt b{font-size:30px;font-weight:800;color:#fff;letter-spacing:-.03em;font-variant-numeric:tabular-nums;text-shadow:0 2px 14px rgba(0,0,0,.55)}
.cf-pl-txt small{font-size:14px;margin-left:1px;opacity:.85}
.cf-pl-txt em{margin-top:6px;font-style:normal;font-size:9px;font-weight:800;letter-spacing:.2em;text-transform:uppercase;color:rgba(255,255,255,.75)}
@keyframes cf-ping{0%{transform:scale(1);opacity:.7}100%{transform:scale(2.3);opacity:0}}
@keyframes cf-rot{to{rotate:360deg}}

.cf-direct{display:flex;flex-wrap:wrap;gap:12px}
.cf-direct a{
  display:inline-flex;align-items:center;gap:10px;
  font-size:14px;font-weight:600;color:#bfdbfe;text-decoration:none;
  padding:10px 16px;border-radius:999px;
  background:rgba(12,20,44,.6);border:1px solid rgba(96,165,250,.25);
  transition:color .2s,border-color .2s,box-shadow .2s,transform .2s;
}
.cf-direct a:hover{color:#fff;border-color:rgba(147,197,253,.7);box-shadow:0 0 28px rgba(59,130,246,.3);transform:translateY(-2px)}
.cf-direct a:last-child{color:#d1fae5;border-color:rgba(52,211,153,.4);background:rgba(6,40,30,.4)}
.cf-direct a:last-child:hover{border-color:#6ee7b7;box-shadow:0 0 28px rgba(16,185,129,.25)}

/* ---------- CARD ---------- */
.cf-card{position:relative;min-width:0;border-radius:26px;box-shadow:0 30px 90px rgba(0,0,0,.55),0 0 70px rgba(37,99,235,.2)}
.cf-tilt{
  position:relative;height:100%;padding:1.5px;border-radius:26px;overflow:hidden;
  transition:transform .35s cubic-bezier(.2,.7,.2,1);will-change:transform;
}
.cf-tilt::before{
  content:"";position:absolute;left:50%;top:50%;width:220%;aspect-ratio:1;translate:-50% -50%;
  background:conic-gradient(from 0deg,transparent 0 52%,rgba(96,165,250,.95) 72%,rgba(167,139,250,.9) 86%,transparent 100%);
  opacity:.5;animation:cf-rot 8s linear infinite;transition:opacity .4s;
}
.cf-tilt:focus-within::before{opacity:1}
.cf-card-in{
  position:relative;height:100%;box-sizing:border-box;border-radius:25px;
  padding:clamp(20px,2.6vw,34px);
  background:linear-gradient(180deg,rgba(11,18,38,.97),rgba(3,7,20,.98));
}

.cf-head{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;margin-bottom:12px}
.cf-head h3{margin:0;font-size:clamp(19px,2vw,23px);font-weight:800;letter-spacing:-.02em;color:#f8fafc}
.cf-head p{margin:3px 0 0;font-size:12.5px;color:#64748b;font-weight:600}
.cf-frac{font-size:13px;font-weight:700;color:#64748b;font-variant-numeric:tabular-nums}
.cf-frac b{font-size:22px;color:#93c5fd}
.cf-bar{height:5px;border-radius:5px;background:rgba(96,165,250,.14);overflow:hidden;margin-bottom:22px}
.cf-bar i{
  display:block;height:100%;border-radius:5px;position:relative;overflow:hidden;
  background:linear-gradient(90deg,#2563eb,#60a5fa,#a78bfa);transition:width .6s cubic-bezier(.2,.7,.2,1);
  box-shadow:0 0 14px rgba(96,165,250,.7);
}
/* the sweep now moves with transform (GPU) instead of "left" (layout): identical look */
.cf-bar i::after{content:"";position:absolute;top:0;bottom:0;left:0;width:40%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent);animation:cf-sweep 1.8s linear infinite;will-change:transform}
@keyframes cf-sweep{from{transform:translateX(-125%)}to{transform:translateX(300%)}}

.cf-grid{position:relative;z-index:1;display:grid;grid-template-columns:1fr 1fr;gap:14px 14px}
.cf-field{position:relative;min-width:0;opacity:0;transform:translateY(14px)}
.cf-in .cf-field{animation:cf-up .6s cubic-bezier(.2,.7,.2,1) both;animation-delay:calc(.45s + var(--d,0) * .07s)}
.cf-full{grid-column:1 / -1}
.cf-label{display:flex;align-items:center;gap:8px;margin-bottom:7px;font-size:12.5px;font-weight:700;color:#dbeafe;letter-spacing:.01em}
.cf-label b{color:#60a5fa;font-size:14px;line-height:1}
.cf-label em{font-style:normal;font-size:10px;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:#64748b}
.cf-label small{margin-left:auto;font-size:11px;font-weight:600;color:#64748b}

/* control */
.cf-ctl{position:relative}
.cf-ico{position:absolute;left:14px;top:50%;translate:0 -50%;color:#4f5d7a;pointer-events:none;display:grid;transition:color .25s,transform .3s cubic-bezier(.2,.9,.3,1.4)}
.cf-ctl-area .cf-ico{top:17px;translate:0 0}
.cf-ctl:focus-within .cf-ico{color:#60a5fa;transform:translateY(-50%) scale(1.15)}
.cf-ctl-area:focus-within .cf-ico{transform:scale(1.15)}
.cf-ctl:focus-within .cf-ico{transform:scale(1.15)}
.cf-input{
  width:100%;box-sizing:border-box;
  padding:13px 40px 13px 42px;border-radius:14px;
  font:inherit;font-size:14.5px;font-weight:500;color:#fff;
  background:rgba(8,14,32,.85);
  border:1px solid rgba(96,165,250,.2);
  outline:none;transition:border-color .25s,box-shadow .25s,background .25s;
}
.cf-input::placeholder{color:#4f5b75}
.cf-input:hover{border-color:rgba(96,165,250,.42)}
.cf-input:focus{
  border-color:#60a5fa;background:rgba(10,20,46,.98);
  box-shadow:0 0 0 4px rgba(59,130,246,.17),0 0 28px rgba(59,130,246,.22);
}
.cf-area{resize:vertical;min-height:120px;line-height:1.55;padding:13px 14px 30px 42px}
.cf-count{position:absolute;right:14px;bottom:10px;font-size:11px;color:#64748b;font-weight:600;pointer-events:none;font-variant-numeric:tabular-nums}

/* animated valid tick */
.cf-tick{
  position:absolute;right:12px;top:50%;translate:0 -50%;width:22px;height:22px;border-radius:50%;
  display:grid;place-items:center;color:#052e1f;background:#34d399;
  transform:scale(0);opacity:0;transition:transform .35s cubic-bezier(.2,.9,.3,1.5),opacity .2s;
  box-shadow:0 0 14px rgba(52,211,153,.6);pointer-events:none;
}
.cf-tick svg{width:13px;height:13px}
.cf-tick-on{transform:scale(1);opacity:1}

/* collapsing error */
.cf-err{display:grid;grid-template-rows:0fr;margin:0;transition:grid-template-rows .25s ease}
.cf-err span{overflow:hidden;min-height:0;font-size:12px;line-height:1.3;font-weight:600;color:#fca5a5}
.cf-has-err .cf-err{grid-template-rows:1fr}
.cf-has-err .cf-err span{padding-top:6px}
.cf-has-err .cf-input{border-color:rgba(248,113,113,.7)}
.cf-has-err .cf-input:focus{box-shadow:0 0 0 4px rgba(248,113,113,.16)}
.cf-shake{animation:cf-shk .5s cubic-bezier(.36,.07,.19,.97) both!important}
@keyframes cf-shk{10%,90%{transform:translateX(-2px)}20%,80%{transform:translateX(4px)}30%,50%,70%{transform:translateX(-6px)}40%,60%{transform:translateX(6px)}}

/* chips */
.cf-chips{display:flex;flex-wrap:wrap;gap:9px}
.cf-pill{
  position:relative;display:inline-flex;align-items:center;gap:8px;
  font:inherit;font-size:13px;font-weight:700;color:#bfdbfe;cursor:pointer;
  padding:9px 15px;border-radius:999px;
  background:rgba(8,14,32,.85);border:1px solid rgba(96,165,250,.26);
  transition:background .25s,border-color .25s,color .25s,box-shadow .25s,transform .2s;
}
.cf-pill-e{display:inline-block;transition:transform .35s cubic-bezier(.2,.9,.3,1.6)}
.cf-pill:hover{border-color:rgba(147,197,253,.7);color:#fff;transform:translateY(-2px)}
.cf-pill:hover .cf-pill-e{transform:scale(1.25) rotate(-8deg)}
.cf-pill:active{transform:scale(.96)}
.cf-pill:focus-visible{outline:2px solid #60a5fa;outline-offset:2px}
.cf-pill-on{
  color:#fff;border-color:#60a5fa;
  background:linear-gradient(135deg,rgba(37,99,235,.75),rgba(99,102,241,.5));
  box-shadow:0 0 24px rgba(59,130,246,.45);
}
.cf-pill-on .cf-pill-e{transform:scale(1.2)}
.cf-has-err .cf-pill{border-color:rgba(248,113,113,.5)}
.cf-burst{position:absolute;left:50%;top:50%;width:0;height:0;pointer-events:none}
.cf-burst i{position:absolute;left:-3px;top:-3px;width:6px;height:6px;border-radius:50%;background:#bfdbfe;box-shadow:0 0 8px #60a5fa;animation:cf-bst .6s ease-out forwards}
@keyframes cf-bst{from{transform:rotate(var(--a)) translateX(10px);opacity:1}to{transform:rotate(var(--a)) translateX(44px) scale(.2);opacity:0}}

.cf-hp{position:absolute;left:-9999px;top:auto;width:1px;height:1px;overflow:hidden}

.cf-fail{margin:14px 0 0;padding:12px 14px;border-radius:12px;font-size:13.5px;line-height:1.5;color:#fecaca;background:rgba(127,29,29,.3);border:1px solid rgba(248,113,113,.4)}
.cf-fail a{color:#fff}

/* submit */
.cf-btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;font:inherit;font-size:15px;font-weight:700;border-radius:999px;cursor:pointer;border:0}
.cf-btn-primary{
  position:relative;z-index:1;overflow:hidden;isolation:isolate;color:#fff;width:100%;margin-top:18px;
  box-shadow:0 10px 40px rgba(37,99,235,.4);transition:transform .2s,box-shadow .3s;
}
.cf-btn-primary:hover:not(:disabled){transform:translateY(-2px);box-shadow:0 16px 54px rgba(37,99,235,.65)}
.cf-btn-primary:active:not(:disabled){transform:scale(.99)}
.cf-btn-primary:disabled{cursor:wait;opacity:.85}
.cf-btn-primary::before{
  content:"";position:absolute;left:50%;top:50%;width:300%;aspect-ratio:1;translate:-50% -50%;z-index:-2;
  background:conic-gradient(from 0deg,transparent 0 60%,#bfdbfe 80%,transparent 100%);animation:cf-rot 3s linear infinite;
}
.cf-btn-primary::after{
  content:"";position:absolute;inset:2px;border-radius:inherit;z-index:-1;
  background:linear-gradient(135deg,#1d4ed8,#3b82f6);transition:background .3s;
}
.cf-btn-primary:hover:not(:disabled)::after{background:linear-gradient(135deg,#2563eb,#60a5fa)}
.cf-ready::after{background:linear-gradient(135deg,#2563eb,#7c3aed)!important}
.cf-ready{animation:cf-glow 2.2s ease-in-out infinite}
@keyframes cf-glow{0%,100%{box-shadow:0 10px 40px rgba(37,99,235,.4)}50%{box-shadow:0 10px 60px rgba(124,58,237,.7)}}
.cf-btn-in{position:relative;display:flex;align-items:center;justify-content:center;gap:10px;padding:16px 28px}
.cf-btn-in svg{transition:transform .3s ease}
.cf-btn-primary:hover .cf-btn-in svg{transform:translate(5px,-5px) rotate(8deg)}
.cf-spin{width:16px;height:16px;border-radius:50%;border:2px solid rgba(255,255,255,.35);border-top-color:#fff;animation:cf-spin2 .8s linear infinite}
@keyframes cf-spin2{to{transform:rotate(360deg)}}

.cf-btn-ghost{padding:14px 26px;color:#dbeafe;border:1px solid rgba(96,165,250,.4);background:rgba(12,20,44,.6);transition:background .2s,border-color .2s,box-shadow .2s}
.cf-btn-ghost:hover{background:rgba(37,99,235,.25);border-color:#93c5fd;box-shadow:0 0 28px rgba(59,130,246,.3)}

.cf-note{position:relative;z-index:1;margin:12px 0 0;text-align:center;font-size:12px;color:#64748b;font-weight:600;transition:color .3s}
.cf-note-ok{color:#6ee7b7}

/* success */
.cf-done{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;min-height:460px;padding:24px 6px}
.cf-confetti{position:absolute;inset:-20px;overflow:hidden;pointer-events:none}
.cf-confetti i{position:absolute;top:-12px;border-radius:2px;opacity:0;animation:cf-fall linear forwards;will-change:transform,opacity}
@keyframes cf-fall{
  0%{opacity:1;transform:translate3d(0,0,0) rotate(0)}
  100%{opacity:0;transform:translate3d(var(--x),560px,0) rotate(calc(var(--r) + 540deg))}
}
.cf-check{
  position:relative;width:84px;height:84px;border-radius:50%;display:grid;place-items:center;color:#fff;
  background:linear-gradient(135deg,#059669,#34d399);box-shadow:0 0 56px rgba(52,211,153,.5);
  animation:cf-pop .7s cubic-bezier(.2,.9,.3,1.4) both;
}
.cf-check i{position:absolute;inset:0;border-radius:50%;border:2px solid #34d399;animation:cf-ping 2s ease-out infinite}
.cf-check .cf-pulse2{animation-delay:1s}
.cf-check-path{stroke-dasharray:30;stroke-dashoffset:30;animation:cf-draw .6s ease .35s forwards}
@keyframes cf-draw{to{stroke-dashoffset:0}}
@keyframes cf-pop{from{transform:scale(.3);opacity:0}to{transform:none;opacity:1}}
.cf-done h3{margin:26px 0 10px;font-size:clamp(1.6rem,3vw,2.1rem);font-weight:800;letter-spacing:-.02em;animation:cf-up .7s ease .3s both}
.cf-done p{margin:0 0 26px;max-width:380px;font-size:15px;line-height:1.65;color:#a1a1aa;font-weight:500;animation:cf-up .7s ease .45s both}
.cf-done .cf-btn{animation:cf-up .7s ease .6s both}

/* ---------- marquee ---------- */
.cf-marquee{
  position:relative;z-index:2;margin-top:clamp(56px,7vw,96px);overflow:hidden;
  padding:22px 0;border-top:1px solid rgba(96,165,250,.14);border-bottom:1px solid rgba(96,165,250,.14);
  background:linear-gradient(180deg,rgba(5,10,25,.55),rgba(2,6,18,.75));
  -webkit-mask-image:linear-gradient(90deg,transparent,#000 12%,#000 88%,transparent);
  mask-image:linear-gradient(90deg,transparent,#000 12%,#000 88%,transparent);
}
.cf-mq-track{display:flex;width:max-content;animation:cf-mq 34s linear infinite;will-change:transform}
.cf-marquee:hover .cf-mq-track{animation-play-state:paused}
.cf-mq-set{display:flex;align-items:center}
.cf-mq-set span{
  display:inline-flex;align-items:center;gap:clamp(24px,3vw,44px);padding-right:clamp(24px,3vw,44px);
  font-size:clamp(28px,4.6vw,56px);font-weight:800;letter-spacing:-.03em;white-space:nowrap;
  color:transparent;-webkit-text-stroke:1px rgba(147,197,253,.38);transition:color .3s,-webkit-text-stroke-color .3s;
}
.cf-mq-set span:hover{color:rgba(96,165,250,.9);-webkit-text-stroke-color:transparent}
.cf-mq-set em{font-style:normal;font-size:.5em;color:#3b82f6;-webkit-text-stroke:0;animation:cf-twinkle 2.4s ease-in-out infinite}
@keyframes cf-mq{to{transform:translateX(-50%)}}
@keyframes cf-twinkle{0%,100%{opacity:.4;transform:scale(.8) rotate(0)}50%{opacity:1;transform:scale(1.2) rotate(90deg)}}

/* ================================================================== */
/*  RESPONSIVE: everything below only affects tablets / phones.        */
/*  The desktop view above is untouched.                               */
/* ================================================================== */

/* ---------- tablet and below ---------- */
@media (max-width:980px){
  .cf-wrap{grid-template-columns:1fr;gap:44px}
  .cf-left{align-items:flex-start}
  .cf-mid{max-width:none}

  /* --- speed: remove the expensive effects on touch-size screens --- */
  .cf-orb{filter:none;will-change:auto}
  .cf-orb1,.cf-orb2{animation:none}
  .cf-shoots{display:none}
  .cf-trust span{animation:none}

  /* heading letters: opacity + transform only (no animated blur / drop-shadow filters) */
  .cf-c{filter:none}
  .cf-in .cf-c{animation-name:cf-char-m}
  .cf-l2{filter:none}
  .cf-word{animation:cf-wordin .6s cubic-bezier(.2,.8,.2,1) both}

  /* glow border + button border: static instead of a huge rotating gradient layer */
  .cf-tilt{will-change:auto}
  .cf-tilt::before{animation:none;width:260%}
  .cf-btn-primary::before{animation:none}
  .cf-ready{animation:none;box-shadow:0 10px 44px rgba(124,58,237,.5)}

  /* planet: skip the paint-heavy animations (cloud drift, rotating ticks) */
  .cf-pl-surf{animation:none}
  .cf-pr-ticks{animation:none}

  .cf-card{box-shadow:0 18px 50px rgba(0,0,0,.5),0 0 40px rgba(37,99,235,.16)}

  .cf-marquee{-webkit-mask-image:none;mask-image:none}
  .cf-mq-set em{animation:none}
}

/* ---------- phones ---------- */
@media (max-width:620px){
  .cf-sec{padding-top:56px}
  .cf-wrap{
    gap:36px;
    padding-left:max(18px,env(safe-area-inset-left));
    padding-right:max(18px,env(safe-area-inset-right));
  }
  .cf-chip{font-size:12px;padding:7px 14px}
  .cf-h2{font-size:clamp(2rem,9.4vw,2.7rem);margin:18px 0 14px}
  .cf-lead{font-size:15px;line-height:1.65}
  .cf-trust{gap:8px;margin-bottom:22px}
  .cf-trust span{font-size:12px;padding:7px 12px}

  .cf-mid{grid-template-columns:1fr;gap:26px;margin-bottom:22px}
  .cf-orbit{margin:0 auto;order:-1}

  .cf-card,.cf-tilt{border-radius:22px}
  .cf-card-in{border-radius:21px;padding:20px 16px}
  .cf-grid{grid-template-columns:1fr;gap:12px}
  .cf-field{scroll-margin-top:88px}

  /* 16px inputs stop iOS from zooming the page on focus; 48px+ targets are easy to tap */
  .cf-input{font-size:16px;min-height:50px;padding-top:12px;padding-bottom:12px}
  .cf-area{min-height:132px;resize:none;padding-bottom:32px}
  .cf-pill{min-height:44px;padding:10px 14px;font-size:13.5px}
  .cf-chips{gap:8px}
  .cf-btn-in{min-height:54px;box-sizing:border-box;padding:16px 24px}
  .cf-btn-ghost{min-height:48px}
  .cf-direct a{width:100%;box-sizing:border-box;justify-content:center;min-height:46px}
  .cf-done{min-height:380px}

  .cf-marquee{padding:16px 0;margin-top:48px}
  .cf-mq-track{animation-duration:26s}
}

/* ---------- small phones ---------- */
@media (max-width:380px){
  .cf-h2{font-size:2rem}
  .cf-card-in{padding:18px 14px}
  .cf-head h3{font-size:19px}
  .cf-pill{padding:9px 12px;font-size:13px}
  .cf-step b{font-size:14.5px}
  .cf-step p{font-size:13px}
}

/* ---------- touch devices: no sticky hover states ---------- */
@media (hover:none){
  .cf-pill:hover{transform:none}
  .cf-pill:hover .cf-pill-e{transform:none}
  .cf-pill-on:hover .cf-pill-e{transform:scale(1.2)}
  .cf-direct a:hover{transform:none;box-shadow:none}
  .cf-btn-primary:hover:not(:disabled){transform:none;box-shadow:0 10px 40px rgba(37,99,235,.4)}
  .cf-btn-primary:hover .cf-btn-in svg{transform:none}
  .cf-mq-set span:hover{color:transparent;-webkit-text-stroke-color:rgba(147,197,253,.38)}
  .cf-marquee:hover .cf-mq-track{animation-play-state:running}
}

@media (prefers-reduced-motion:reduce){
  .cf-rev,.cf-up,.cf-c,.cf-field{opacity:1!important;transform:none!important;filter:none!important;animation:none!important}
  .cf-orb,.cf-shoots span,.cf-dot,.cf-trust span,.cf-sat,.cf-pr-glow,.cf-pl-surf,.cf-pr-ticks,.cf-st,.cf-tilt::before,
  .cf-bar i::after,.cf-btn-primary::before,.cf-ready,.cf-word,.cf-mq-track,.cf-mq-set em,.cf-step-on .cf-num::after{animation:none!important}
}
`;