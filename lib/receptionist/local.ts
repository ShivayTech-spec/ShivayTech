/**
 * The built-in "little brain": no AI, no API key, no cost, no internet needed.
 * Put at: lib/receptionist/local.ts
 *
 * How it works (simple rules, not magic):
 *  1. Answers you taught it (with /teach or /learn in Telegram) come first.
 *  2. Then it looks for keywords (English, Hinglish, and basic Hindi / Punjabi words) to find what the visitor
 *     wants: services, pricing, timeline, contact, process, trust, location, hours...
 *  3. For quotes, timelines, calls, complaints and anything it does not understand, it politely collects the
 *     visitor's name, number and need, then alerts you on Telegram.
 *
 * It does not "understand" language like a real AI. It matches words. What it does not know, it hands to you.
 * Every answer you teach it makes it better. Replies are in English, or Hinglish (Roman Hindi) when the
 * visitor writes Hindi / Hinglish / Punjabi script. Teach exact answers in other scripts with /teach.
 */

import { BUSINESS, hoursText, teamOnline } from "./knowledge";
import type { Conv, Flow, TaughtAnswer } from "./types";

export type LocalResult = {
  reply: string;
  chips: string[];
  notify?: { reason: string; summary: string };
  lead?: { name?: string; contact?: string; service?: string; details?: string; score: "hot" | "warm" | "cold" };
};

type Lang = "en" | "hi";
type Bi = { en: string; hi: string }; // hi = Hinglish (Roman Hindi)

const real = (s: string) => !!s && !/X{3,}/i.test(s);
const FLOW_TTL = 30 * 60_000;

/* ───────────────────────── text helpers ───────────────────────── */

const reCache = new Map<string, RegExp>();
/** "pric" matches words STARTING with pric. "seo$" matches only the whole word seo. */
function rootRe(root: string): RegExp {
  let re = reCache.get(root);
  if (!re) {
    const whole = root.endsWith("$");
    const body = (whole ? root.slice(0, -1) : root).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
    const L = "\\p{L}\\p{N}\\p{M}";
    re = new RegExp(`(?<![${L}])${body}${whole ? `(?![${L}])` : ""}`, "u");
    reCache.set(root, re);
  }
  return re;
}

const STOP = new Set([
  "a", "an", "the", "is", "are", "was", "do", "does", "did", "you", "your", "we", "i", "me", "my", "to", "of", "for", "in", "on",
  "and", "or", "it", "can", "how", "what", "will", "with", "at", "be", "hai", "hain", "kya", "ka", "ke", "ki", "ko", "se", "me",
  "mein", "aap", "hum", "kar", "karte", "please", "pls",
]);
const tokens = (s: string) => s.toLowerCase().match(/[\p{L}\p{N}\p{M}]+/gu) ?? [];
const stem = (w: string) => (w.length > 5 ? w.slice(0, 5) : w);
const infoTokens = (s: string) => new Set(tokens(s).filter((w) => !STOP.has(w)).map(stem));

const HI_WORDS = new Set([
  "hai", "hain", "kya", "kaise", "kitna", "kitne", "kitni", "chahiye", "karna", "karte", "karta", "banwana", "banana", "banao", "mujhe",
  "mera", "meri", "mere", "aap", "aapka", "aapki", "aapke", "hum", "humein", "hamari", "kaun", "kab", "kahan", "nahi", "nahin", "haan",
  "bhai", "bhaiya", "yaar", "batao", "bataiye", "bataye", "lagega", "hoga", "hogi", "wala", "wali", "kaam", "paisa", "jaldi", "abhi",
  "shukriya", "dhanyawad", "namaste", "naam", "baat",
]);

function detectLang(text: string, prev?: Lang): Lang {
  if (/[\u0900-\u097F\u0A00-\u0A7F]/.test(text)) return "hi"; // Devanagari or Gurmukhi script
  const words = stripContact(text).toLowerCase().match(/[a-z]+/g) ?? []; // a bare phone number or email says nothing about language
  const hits = words.filter((w) => HI_WORDS.has(w)).length;
  if (hits >= 2 || (hits >= 1 && words.length <= 3)) return "hi";
  if (words.length <= 2) return prev ?? "en"; // "ok", "Ravi": keep the language of the chat
  return "en";
}

function extractContact(text: string): string | undefined {
  const email = text.match(/[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+/);
  if (email) return email[0];
  const m = text.match(/\+?\d[\d\s().-]{8,16}\d/);
  if (!m) return undefined;
  const digits = m[0].replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 13) return undefined;
  return (m[0].trim().startsWith("+") ? "+" : "") + digits;
}

const stripContact = (t: string) =>
  t.replace(/[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+/g, " ").replace(/\+?\d[\d\s().-]{8,16}\d/g, " ").replace(/\s+/g, " ").trim();

function parseName(t: string): string | null {
  let s = t
    .replace(/^(my name is|my name's|i am|i'm|im|this is|it's|its|name|mera naam|mera nam|mera name|main|mai|naam)\s+/i, "")
    .replace(/\s+(here|hai|hoon|hun|h)$/i, "");
  s = s.replace(/[^\p{L}\p{M}\s.'-]/gu, "").replace(/\s+/g, " ").trim();
  const words = s.split(" ").filter(Boolean);
  if (!words.length || words.length > 4 || s.length > 40) return null;
  return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

/* ───────────────────────── intents ───────────────────────── */

type Kind = "action" | "service" | "small" | "info";
type Intent = {
  id: string;
  kind: Kind;
  roots: string[];
  say: () => Bi;
  flow?: Flow["reason"];
  notify?: string;
  alone?: boolean;
  service?: string; // label saved on the lead
};

const waLine = () => [real(BUSINESS.whatsapp) ? `WhatsApp ${BUSINESS.whatsapp}` : "", real(BUSINESS.phone) ? `phone ${BUSINESS.phone}` : ""].filter(Boolean);

// Order = priority. Edit the words and replies here to change what the bot understands and says.
const INTENTS: Intent[] = [
  {
    id: "complaint", kind: "action", alone: true, flow: "complaint", notify: "complaint",
    roots: ["complain", "cheat", "fraud", "scam", "worst", "angry", "not happy", "unhappy", "disappoint", "bad service", "no response", "not responding", "dhokha", "dhoka", "shikayat", "problem with your", "issue with your", "शिकायत", "धोखा", "ਸ਼ਿਕਾਇਤ", "ਧੋਖਾ"],
    say: () => ({
      en: "I'm sorry about that. I've alerted the team right now so they can look into it personally.",
      hi: "Iske liye sorry. Maine abhi team ko alert kar diya hai taaki woh khud ise dekh sakein.",
    }),
  },
  {
    id: "legal", kind: "action", alone: true, flow: "legal", notify: "other",
    roots: ["refund", "contract", "agreement", "invoice", "gst", "legal", "lawyer", "advance payment", "paisa wapas", "रिफंड", "ਰਿਫੰਡ"],
    say: () => ({
      en: "Contracts, payments and refunds are handled by the team directly. I've let them know.",
      hi: "Contract, payment aur refund team khud handle karti hai. Maine unhe bata diya hai.",
    }),
  },
  {
    id: "human", kind: "action", alone: true, flow: "human", notify: "human_requested",
    roots: ["human", "real person", "talk to someone", "talk to a", "speak to", "speak with", "owner", "manager", "representative", "agent$", "call me", "callback", "call back", "contact me", "baat karni", "baat karna", "baat karao", "baat karwa", "kisi se baat", "insaan", "इंसान", "बात करनी", "बात करना", "ਗੱਲ ਕਰਨੀ", "ਗੱਲ ਕਰਨਾ"],
    say: () => ({
      en: "Of course, I'll get a team member for you.",
      hi: "Zaroor, main team ke kisi member ko bula deta hoon.",
    }),
  },
  {
    id: "timeline", kind: "action", flow: "timeline",
    roots: ["how long", "how fast", "how soon", "timeline", "deadline", "delivery time", "turnaround", "kitna time", "kitne din", "kab tak", "kitni der", "time lagega", "time lagta", "ready by", "samay", "कितने दिन", "कब तक", "समय", "ਕਿੰਨੇ ਦਿਨ", "ਕਦੋਂ ਤੱਕ", "ਸਮਾਂ"],
    say: () => ({
      en: "The timeline depends on the size of the project, so the team confirms it once they know your requirements.",
      hi: "Timeline project ke size par depend karti hai, isliye team aapki requirement jaanne ke baad confirm karti hai.",
    }),
  },
  {
    id: "pricing", kind: "action", flow: "pricing",
    roots: ["pric", "cost", "quote", "quotation", "rate$", "rates", "charge", "fees", "fee$", "budget", "how much", "kitna", "kitne", "kharch", "kharcha", "paisa", "paise", "rupee", "₹", "rs$", "inr", "lakh", "कीमत", "कितना", "कितने", "खर्च", "रेट", "भाव", "ਕਿੰਨਾ", "ਕਿੰਨੇ", "ਕੀਮਤ", "ਰੇਟ", "ਖਰਚ"],
    say: () => ({
      en: "Prices depend on what you need, so the team gives a clear quote after a short chat.",
      hi: "Price aapki requirement par depend karta hai, isliye team short baat ke baad clear quote deti hai.",
    }),
  },
  {
    id: "booking", kind: "action", flow: "booking",
    roots: ["book", "meeting", "appointment", "schedule", "demo", "consultation", "video call", "zoom", "google meet", "call karni", "call karna", "मीटिंग", "ਮੀਟਿੰਗ"],
    say: () =>
      BUSINESS.bookingUrl
        ? { en: `You can book a call here: ${BUSINESS.bookingUrl}`, hi: `Aap yahan call book kar sakte hain: ${BUSINESS.bookingUrl}` }
        : { en: "Happy to arrange a call with the team.", hi: "Team ke saath call arrange karne mein khushi hogi." },
  },
  {
    id: "contact", kind: "info", flow: undefined,
    roots: ["contact", "phone$", "phone number", "number$", "whatsapp", "email", "e-mail", "mail id", "reach you", "reach out", "call$", "mobile number", "संपर्क", "नंबर", "फोन", "ਸੰਪਰਕ", "ਨੰਬਰ", "ਫ਼ੋਨ"],
    say: () => {
      const l = waLine().join(" or ");
      return l
        ? { en: `You can reach the team on ${l}. Or leave your details here and they will contact you.`, hi: `Aap team se ${l} par baat kar sakte hain. Ya yahan apni details chhod dijiye, woh aapko contact karenge.` }
        : { en: "Leave your details here and the team will contact you.", hi: "Yahan apni details chhod dijiye, team aapko contact karegi." };
    },
  },
  {
    id: "trust", kind: "info",
    roots: ["reliable", "trust", "genuine", "legit", "real company", "experience", "how many years", "reviews", "review$", "testimonial", "portfolio", "work sample", "previous work", "past work", "our work", "proof", "rating", "bharosa", "भरोसा", "भरोसेमंद", "ਭਰੋਸਾ"],
    say: () => ({
      en: "Fair question. You can see real projects on our Our Work page and what clients say in the reviews on this site. If you like, I can also have the team talk to you directly.",
      hi: "Achha sawaal hai. Hamari Our Work page par real projects aur is site par clients ke reviews dekh sakte hain. Chahein to team aapse seedhe baat kar sakti hai.",
    }),
  },
  {
    id: "seo", kind: "service", flow: "general", service: "SEO",
    roots: ["seo$", "ranking", "rank$", "first page", "organic", "google search", "search engine", "keyword"],
    say: () => ({
      en: "SEO is one of our services: we help your website show up higher on Google so more of the right people find you.",
      hi: "SEO hamari services mein se ek hai: hum aapki website ko Google par upar dikhane mein help karte hain taaki sahi customers aap tak pahunchein.",
    }),
  },
  {
    id: "google_ads", kind: "service", flow: "general", service: "Google Ads",
    roots: ["google ads", "google ad", "adwords", "ppc", "search ads", "ads on google", "गूगल ऐड", "ਗੂਗਲ ਐਡ"],
    say: () => ({
      en: "We run Google Ads campaigns that bring customers who are already searching for what you sell.",
      hi: "Hum Google Ads campaigns chalate hain jo un customers ko laate hain jo pehle se aapki cheez search kar rahe hain.",
    }),
  },
  {
    id: "meta_ads", kind: "service", flow: "general", service: "Meta Ads",
    roots: ["meta ads", "meta ad", "facebook ads", "instagram ads", "fb ads", "insta ads", "social media ads", "social media marketing", "smm$"],
    say: () => ({
      en: "We run Meta Ads on Facebook and Instagram to put your business in front of the right audience.",
      hi: "Hum Facebook aur Instagram par Meta Ads chalate hain taaki aapka business sahi audience tak pahunche.",
    }),
  },
  {
    id: "gbp", kind: "service", flow: "general", service: "Google Business Profile",
    roots: ["google business", "google my business", "gmb$", "gbp$", "google maps", "map listing", "local listing", "business profile"],
    say: () => ({
      en: "We set up and optimise your Google Business Profile so customers nearby can find you on Google Search and Maps.",
      hi: "Hum aapka Google Business Profile set up aur optimise karte hain taaki paas ke customers aapko Google Search aur Maps par dhoondh sakein.",
    }),
  },
  {
    id: "redesign", kind: "service", flow: "general", service: "Website redesign",
    roots: ["redesign", "re-design", "revamp", "rebuild", "new look", "purani website", "old website", "update my website", "upgrade my website", "refresh my website"],
    say: () => ({
      en: "We redesign existing websites to make them faster, cleaner and easier to find on Google.",
      hi: "Hum purani websites ko redesign karte hain taaki woh fast, clean aur Google par dhoondhne mein aasan ho jayein.",
    }),
  },
  {
    id: "maintenance", kind: "service", flow: "general", service: "Website maintenance",
    roots: ["maintenance", "maintain", "website support", "fix my", "not working", "broken", "website down", "hacked", "bug$", "slow website", "website slow"],
    say: () => ({
      en: "We maintain and support websites so they stay fast and up to date. Tell the team what's wrong and they'll take care of it.",
      hi: "Hum websites ki maintenance aur support karte hain taaki woh fast aur up to date rahein. Team ko bataiye kya problem hai, woh sambhal lenge.",
    }),
  },
  {
    id: "web_dev", kind: "service", flow: "general", service: "Web development",
    roots: ["website", "web site", "web design", "web dev", "webdev", "landing page", "ecommerce", "e-commerce", "online store", "site banana", "site banwa", "वेबसाइट", "ਵੈੱਬਸਾਈਟ", "ਵੈਬਸਾਈਟ"],
    say: () => ({
      en: "Websites are what we do: fast, SEO-ready and built around your business. Tell the team what you're building and they will come back with a clear plan.",
      hi: "Websites hamara main kaam hai: fast, SEO-ready aur aapke business ke hisaab se. Team ko bataiye aap kya bana rahe hain, woh clear plan ke saath wapas aayenge.",
    }),
  },
  {
    id: "services", kind: "info",
    roots: ["service$", "services", "what do you do", "what you do", "what do you offer", "what you offer", "what do you provide", "what you provide", "offer$", "offering", "what can you do", "what you can do", "can do more", "do more", "what else", "what more", "how can you help", "how can i use", "tell me more", "more about you", "kya karte", "kya kaam", "kaam kya", "kya kar sakte", "aur kya", "kaun si service", "sevayen", "सेवा", "क्या करते", "क्या कर सकते", "ਸੇਵਾ", "ਕੀ ਕਰਦੇ"],
    say: () => ({
      en: "We help with web development, website redesign, website maintenance, SEO, Google Ads, Meta Ads and Google Business Profile. Which one are you interested in?",
      hi: "Hum web development, website redesign, maintenance, SEO, Google Ads, Meta Ads aur Google Business Profile mein help karte hain. Aapko kis mein interest hai?",
    }),
  },
  {
    id: "process", kind: "info",
    roots: ["process", "how do you work", "how it works", "how does it work", "how does it start", "steps", "workflow", "kaise kaam", "kaise hota", "प्रक्रिया", "ਕਿਵੇਂ ਕੰਮ"],
    say: () => ({
      en: `${BUSINESS.process} Want the team to walk you through it?`,
      hi: "Har project pehli call se launch day tak ek clear process follow karta hai, taaki aapko hamesha pata rahe aage kya hai. Kya team aapko samjha de?",
    }),
  },
  {
    id: "location", kind: "info",
    roots: ["where are you", "where is your", "location", "based in", "office", "address$", "which city", "kahan", "kaha$", "punjab", "कहाँ", "कहां", "ਕਿੱਥੇ"],
    say: () => ({
      en: "ShivayTech is based in Punjab, India. For a meeting or the exact address, the team can help.",
      hi: "ShivayTech Punjab, India mein based hai. Meeting ya exact address ke liye team help kar sakti hai.",
    }),
  },
  {
    id: "hours", kind: "info",
    roots: ["hours", "timing", "timings", "open$", "opening", "available", "when are you", "kab khul", "working time", "office time", "कब खुल"],
    say: () => {
      const on = teamOnline();
      const h = hoursText();
      if (h) {
        return {
          en: `The team is available ${h}${on ? " and is online right now" : ""}. You can leave a message anytime.`,
          hi: `Team ${h} available hai${on ? " aur abhi online hai" : ""}. Aap kabhi bhi message chhod sakte hain.`,
        };
      }
      return { en: "You can message anytime. The team replies as soon as they are available.", hi: "Aap kabhi bhi message kar sakte hain. Team available hote hi reply karti hai." };
    },
  },
  {
    id: "thanks", kind: "small",
    roots: ["thank", "thx", "shukriya", "shukria", "dhanyawad", "dhanyavad", "धन्यवाद", "शुक्रिया", "ਧੰਨਵਾਦ", "ਸ਼ੁਕਰੀਆ"],
    say: () => ({ en: "You're welcome! Is there anything else I can help with?", hi: "Aapka swagat hai! Kya main aur kisi cheez mein help kar sakta hoon?" }),
  },
  {
    id: "bye", kind: "small",
    roots: ["bye", "goodbye", "see you", "tata$", "alvida", "अलविदा", "ਅਲਵਿਦਾ"],
    say: () => ({ en: "Thanks for stopping by. Message anytime if you need anything.", hi: "Aane ka shukriya. Kuch bhi chahiye ho to kabhi bhi message kijiye." }),
  },
  {
    id: "ack", kind: "small",
    roots: ["ok$", "okay", "k$", "theek", "thik", "acha", "accha", "fine$", "got it", "sure$", "alright", "ठीक", "ਠੀਕ"],
    say: () => ({ en: "Great. Is there anything else I can help with?", hi: "Theek hai. Kya main aur kisi cheez mein help kar sakta hoon?" }),
  },
  {
    id: "greeting", kind: "small",
    roots: ["hi$", "hii", "hello", "hey", "namaste", "namaskar", "sat sri akal", "sat shri akal", "ssa$", "good morning", "good afternoon", "good evening", "salaam", "assalam", "ram ram", "hola", "नमस्ते", "नमस्कार", "ਸਤ ਸ੍ਰੀ ਅਕਾਲ", "ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ", "ਨਮਸਤੇ"],
    say: () => ({
      en: "Hi! I'm the ShivayTech virtual receptionist. I can tell you about our services, or take your details so the team can send a quote. What do you need?",
      hi: "Namaste! Main ShivayTech ka virtual receptionist hoon. Main services bata sakta hoon, ya aapki details lekar team se quote bhijwa sakta hoon. Aapko kya chahiye?",
    }),
  },
];

const PROMPTS: Record<Flow["step"], Bi> = {
  name: { en: "May I know your name?", hi: "Aapka naam kya hai?" },
  contact: { en: "What's the best WhatsApp number or email to reach you?", hi: "Aapka WhatsApp number ya email kya hai?" },
  need: { en: "Briefly, what do you need help with?", hi: "Short mein bataiye, aapko kis cheez mein help chahiye?" },
};
const CHIPS: Bi[] = [
  { en: "Get a quote", hi: "Quote chahiye" },
  { en: "Our services", hi: "Services" },
  { en: "Talk to a human", hi: "Human se baat" },
];
const defaultChips = (lang: Lang) => CHIPS.map((c) => c[lang]);
const SKIP: Bi = { en: "Skip", hi: "Skip" };

/* ───────────────────────── matching ───────────────────────── */

function matchTaught(text: string, taught: TaughtAnswer[]): string | null {
  const q = infoTokens(text);
  if (!q.size) return null;
  let best: TaughtAnswer | null = null;
  let bs = 0;
  for (const t of taught) {
    const tt = infoTokens(t.q);
    if (!tt.size) continue;
    let shared = 0;
    for (const w of q) if (tt.has(w)) shared++;
    const score = shared / Math.sqrt(q.size * tt.size);
    if (score > bs) {
      bs = score;
      best = t;
    }
  }
  return best && bs >= 0.55 ? best.a : null;
}

function rawHits(text: string): Intent[] {
  const lower = text.toLowerCase();
  return INTENTS.filter((i) => i.roots.some((r) => rootRe(r).test(lower)));
}

type Answer = { parts: string[]; flow?: Flow["reason"]; service?: string; notify?: { reason: string; summary: string }; taught?: boolean };

/** Works out what the visitor is asking. Returns null when it does not understand. */
function answer(text: string, lang: Lang, taught: TaughtAnswer[]): Answer | null {
  const t = matchTaught(text, taught);
  if (t) return { parts: [t], taught: true };

  let hits = rawHits(text);
  if (!hits.length) return null;
  const n = tokens(text).length;
  const service = hits.find((h) => h.kind === "service")?.service;

  const alone = hits.find((h) => h.alone);
  if (alone) {
    hits = [alone];
  } else {
    const action = hits.find((h) => h.kind === "action");
    hits = hits.filter((h) => h.kind !== "action" || h === action);
    if (action) hits = hits.filter((h) => h.kind !== "service"); // a quote request wins over naming a service
    const bigger = hits.filter((h) => h.kind !== "small");
    if (bigger.length) {
      hits = bigger;
    } else {
      const longEnough = hits.some((h) => h.id === "thanks" || h.id === "bye") ? 8 : 4;
      if (n > longEnough) return null; // "ok" inside a long sentence is not an answer
    }
    hits = hits.slice(0, bigger.length ? 2 : 1); // two real topics at most, or just one small-talk reply
  }

  const withFlow = hits.find((h) => h.flow);
  return {
    parts: hits.map((h) => h.say()[lang]),
    flow: withFlow?.flow,
    service: service ?? withFlow?.service,
    notify: hits.find((h) => h.notify) ? { reason: hits.find((h) => h.notify)!.notify!, summary: text.slice(0, 300) } : undefined,
  };
}

/* ───────────────────────── the details flow ───────────────────────── */

const hasNeed = (f: Flow) => !!(f.need || f.service || (f.seed && f.seed.length >= 20));
const needsNeed = (f: Flow) => !["human", "complaint", "legal"].includes(f.reason);

function nextStep(conv: Conv, f: Flow): Flow["step"] | null {
  if (!f.name && !conv.name && !f.skipName) return "name";
  if (!f.contact && !conv.contact && !f.skipContact) return "contact";
  if (needsNeed(f) && !hasNeed(f)) return "need";
  return null;
}

function finish(conv: Conv, f: Flow, lang: Lang): LocalResult {
  const name = f.name || conv.name;
  const contact = f.contact || conv.contact;
  if (name) conv.name = name;
  if (contact) conv.contact = contact;
  const details = (f.need || f.seed || "").slice(0, 300);
  conv.flow = undefined;
  conv.leadDone = true;

  const hello = name ? `${name}` : "";
  const reply = contact
    ? lang === "hi"
      ? `Shukriya${hello ? " " + hello : ""}! Maine aapki details team ko bhej di hain, woh jaldi aapse ${contact} par contact karenge.`
      : `Thanks${hello ? " " + hello : ""}! I've passed your details to the team and they will contact you soon on ${contact}.`
    : lang === "hi"
      ? `Shukriya${hello ? " " + hello : ""}! Maine aapki request note kar li hai.${waLine().length ? ` Aap team ko ${waLine().join(" ya ")} par bhi message kar sakte hain.` : ""}`
      : `Thanks${hello ? " " + hello : ""}! I've noted your request.${waLine().length ? ` You can also message the team on ${waLine().join(" or ")}.` : ""}`;

  if (f.reason === "human" || f.reason === "complaint" || f.reason === "legal" || f.reason === "unknown") {
    const reason = f.reason === "human" ? "human_requested" : f.reason === "complaint" ? "complaint" : "other";
    return { reply, chips: defaultChips(lang), notify: { reason, summary: `${name || "Client"} left details. Contact: ${contact || "not given"}. ${details}`.trim() } };
  }
  const urgent = /asap|urgent|today|tomorrow|this week|jaldi|abhi|budget|₹|\brs\b|lakh/i.test(`${details} ${f.seed ?? ""}`);
  const score = urgent || ["pricing", "timeline", "booking"].includes(f.reason) ? "hot" : "warm";
  return { reply, chips: defaultChips(lang), lead: { name, contact, service: f.service, details, score } };
}

function progress(conv: Conv, f: Flow, lang: Lang): { text: string; chips: string[]; done?: LocalResult } {
  const next = nextStep(conv, f);
  if (!next) return { text: "", chips: [], done: finish(conv, f, lang) };
  f.step = next;
  f.tries = 0;
  conv.flow = f;
  return { text: PROMPTS[next][lang], chips: next === "contact" ? [SKIP[lang]] : [] };
}

const CANCEL = ["cancel", "stop$", "no thanks", "no thank you", "not now", "leave it", "nevermind", "never mind", "rehne do", "chhod do", "chod do", "nahi chahiye", "रहने दो", "ਰਹਿਣ ਦਿਓ"];
const isCancel = (t: string) => tokens(t).length <= 5 && CANCEL.some((r) => rootRe(r).test(t.toLowerCase()));
const isSkip = (t: string) => /^(skip|no|nope|later|nahi|nahin|not now|rehne do)\W*$/i.test(t.trim());

/* ───────────────────────── entry point ───────────────────────── */

export function localReply(conv: Conv, raw: string, taught: TaughtAnswer[]): LocalResult {
  const text = raw.trim();
  const lang = detectLang(text, conv.lang);
  conv.lang = lang;
  if (conv.flow && Date.now() - conv.flow.startedAt > FLOW_TTL) conv.flow = undefined;

  /* A) we are in the middle of collecting details */
  if (conv.flow) {
    const f = conv.flow;
    if (isCancel(text)) {
      conv.flow = undefined;
      return { reply: lang === "hi" ? "Koi baat nahi. Kuch bhi chahiye ho to kabhi bhi message kijiye." : "No problem. Message me anytime if you need anything.", chips: defaultChips(lang) };
    }

    const contact = extractContact(text);
    if (contact && !f.contact) f.contact = contact;
    const rest = stripContact(text);
    const looksLikeAsk = /\?/.test(text) || rawHits(rest).length > 0;

    if (f.step === "name" && !f.name && rest && !looksLikeAsk) {
      const n = parseName(rest);
      if (n) f.name = n;
    } else if (f.step === "contact" && !f.contact && isSkip(text)) {
      f.skipContact = true;
    } else if (f.step === "need" && !f.need && rest.length >= 3 && !looksLikeAsk) {
      f.need = rest.slice(0, 300);
    }

    const stepDone =
      (f.step === "name" && (f.name || f.skipName)) ||
      (f.step === "contact" && (f.contact || f.skipContact)) ||
      (f.step === "need" && f.need);
    // a phone number given early also counts for later steps
    if (stepDone || (contact && nextStep(conv, f) !== f.step)) {
      const p = progress(conv, f, lang);
      return p.done ?? { reply: p.text, chips: p.chips };
    }

    // the visitor asked something instead of answering: answer it, then ask again
    const side = answer(text, lang, taught);
    if (side) {
      return {
        reply: `${side.parts.join("\n\n")}\n\n${PROMPTS[f.step][lang]}`,
        chips: f.step === "contact" ? [SKIP[lang]] : [],
        notify: side.notify,
      };
    }

    // a new question we don't understand, asked in the middle of collecting details: the owner should see it too
    const lost = looksLikeAsk && !contact ? { reason: "unknown_answer", summary: text.slice(0, 300) } : undefined;
    f.tries += 1;
    if (f.tries >= 2) {
      if (f.step === "name") f.skipName = true;
      else if (f.step === "contact") f.skipContact = true;
      else f.need = rest.slice(0, 300) || text.slice(0, 300);
      const p = progress(conv, f, lang);
      return p.done ? { ...p.done, notify: p.done.notify ?? lost } : { reply: p.text, chips: p.chips, notify: lost };
    }
    const hint =
      f.step === "contact"
        ? lang === "hi"
          ? "Mujhe valid number ya email nahi dikha. Dobara type kar dijiye? (Nahi dena chahte to 'skip' likhiye.)"
          : "I couldn't see a valid number or email. Could you type it again? (If you'd rather not share it, say 'skip'.)"
        : PROMPTS[f.step][lang];
    return { reply: hint, chips: f.step === "contact" ? [SKIP[lang]] : [], notify: lost };
  }

  /* B) a fresh message */
  const ans = answer(text, lang, taught);

  if (ans) {
    let reply = ans.parts.join("\n\n");
    const result: LocalResult = { reply, chips: defaultChips(lang), notify: ans.notify };
    const startable = ans.flow && !(ans.flow === "general" && conv.leadDone);
    if (startable && ans.flow) {
      const f: Flow = { reason: ans.flow, step: "name", service: ans.service, seed: text.slice(0, 200), tries: 0, startedAt: Date.now() };
      const p = progress(conv, f, lang);
      if (p.done) return { ...p.done, reply: `${reply}\n\n${p.done.reply}`, notify: ans.notify ?? p.done.notify };
      reply = `${reply}\n\n${p.text}`;
      return { ...result, reply, chips: p.chips };
    }
    return result;
  }

  /* C) not understood: hand it to the team */
  const f: Flow = { reason: "unknown", step: "name", seed: text.slice(0, 200), tries: 0, startedAt: Date.now() };
  const p = progress(conv, f, lang);
  const intro =
    lang === "hi"
      ? "Is baare mein mujhe pakka nahi pata, isliye maine team se aapko khud jawab dene ko kaha hai."
      : "I'm not sure about that one, so I've asked the team to answer you personally.";
  const notify = { reason: "unknown_answer", summary: text.slice(0, 300) };
  if (p.done) {
    // name and number are already known (returning visitor or WhatsApp): no need to ask again
    const to = conv.contact;
    const tail = to ? (lang === "hi" ? ` Woh aapko ${to} par reply karenge.` : ` They will reply to you on ${to}.`) : "";
    return { reply: `${intro}${tail}`, chips: defaultChips(lang), notify };
  }
  return { reply: `${intro} ${p.text}`, chips: p.chips, notify };
}