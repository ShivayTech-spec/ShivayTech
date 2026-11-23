"use client";

/**
 * ReceptionistChat: the chat panel the GuideBot opens when clicked.
 * Put at: components/layout/ReceptionistChat.tsx
 * Loaded lazily by GuideBot (next/dynamic) the first time someone touches the robot,
 * so it adds nothing to the initial page load.
 *
 * Features: chat survives reloads and page changes, live replies from you (via Telegram),
 * quick-reply chips from the bot, voice input (English / Hindi / Punjabi), read-aloud,
 * thumbs up/down on answers, unread badge on the robot while the panel is closed.
 */

import { useCallback, useEffect, useRef, useState } from "react";

type Role = "user" | "assistant" | "owner";
type Msg = { id: number; role: Role; content: string; seq?: number; error?: boolean; vote?: "up" | "down" };
type ServerMsg = { seq: number; role: Role; text: string; ts: number };
type ChatResponse = { reply?: string | null; msgs?: ServerMsg[]; chips?: string[]; handoff?: boolean; lastSeq?: number; error?: string };
type PollResponse = { msgs: ServerMsg[]; lastSeq: number; human: boolean };

type Props = {
  open: boolean;
  onClose: () => void;
  onThinking: (v: boolean) => void;
  onUnread: (n: number) => void;
  whatsappUrl: string;
  phone: string;
};

type RecEvent = { results: { length: number; [i: number]: { [j: number]: { transcript: string } } } };
type Rec = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: RecEvent) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type RecCtor = new () => Rec;

const GREETING =
  "Hi, I'm the ShivayTech virtual receptionist. Ask me about websites, SEO or ads, or tell me what you're building and I'll point you the right way.";
const START_CHIPS = ["What services do you offer?", "I need a new website", "Get a quote", "Talk to a human"];
const LANGS = [
  { tag: "en-IN", label: "EN" },
  { tag: "hi-IN", label: "हि" },
  { tag: "pa-IN", label: "ਪੰ" },
];
const MAX_LEN = 600;
const CID_RE = /^[A-Za-z0-9-]{16,64}$/;

function getCid(): string {
  try {
    const k = "shivaytech_cid";
    let v = localStorage.getItem(k);
    if (!v || !CID_RE.test(v)) {
      v = crypto.randomUUID();
      localStorage.setItem(k, v);
    }
    return v;
  } catch {
    return crypto.randomUUID();
  }
}

export default function ReceptionistChat({ open, onClose, onThinking, onUnread, whatsappUrl, phone }: Props) {
  const [msgs, setMsgs] = useState<Msg[]>([{ id: 0, role: "assistant", content: GREETING }]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [chips, setChips] = useState<string[]>(START_CHIPS);
  const [started, setStarted] = useState(false);
  const [human, setHuman] = useState(false);
  const [voiceOut, setVoiceOut] = useState(false);
  const [langIdx, setLangIdx] = useState(0);
  const [canMic, setCanMic] = useState(false);
  const [listening, setListening] = useState(false);

  const idRef = useRef(1);
  const cidRef = useRef("");
  const lastSeqRef = useRef(0);
  const seenRef = useRef<Set<number>>(new Set());
  const unreadRef = useRef(0);
  const openRef = useRef(open);
  const voiceOutRef = useRef(false);
  const langRef = useRef(LANGS[0].tag);
  const recRef = useRef<Rec | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const closeRef = useRef(onClose);
  const thinkRef = useRef(onThinking);
  const unreadCbRef = useRef(onUnread);

  useEffect(() => {
    closeRef.current = onClose;
    thinkRef.current = onThinking;
    unreadCbRef.current = onUnread;
  }, [onClose, onThinking, onUnread]);

  /* ── helpers ── */

  const speakOut = useCallback((text: string) => {
    if (!voiceOutRef.current || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = langRef.current;
    window.speechSynthesis.speak(u);
  }, []);

  const push = useCallback((m: Omit<Msg, "id">) => {
    setMsgs((p) => [...p, { ...m, id: idRef.current++ }]);
  }, []);

  /** Adds messages from the server we haven't shown yet. Returns how many team/bot messages were new. */
  const mergeServer = useCallback(
    (list: ServerMsg[], includeUser: boolean): number => {
      const fresh = list.filter((m) => !seenRef.current.has(m.seq) && (includeUser || m.role !== "user"));
      if (!fresh.length) return 0;
      fresh.forEach((m) => seenRef.current.add(m.seq));
      setMsgs((p) => [...p, ...fresh.map((m) => ({ id: idRef.current++, role: m.role, content: m.text, seq: m.seq }))]);
      const incoming = fresh.filter((m) => m.role !== "user");
      if (!includeUser && incoming.length) speakOut(incoming[incoming.length - 1].text);
      return incoming.length;
    },
    [speakOut]
  );

  /* ── restore the chat after a reload ── */
  useEffect(() => {
    const cid = getCid();
    cidRef.current = cid;
    setCanMic(Boolean((window as unknown as { SpeechRecognition?: RecCtor; webkitSpeechRecognition?: RecCtor }).SpeechRecognition || (window as unknown as { webkitSpeechRecognition?: RecCtor }).webkitSpeechRecognition));
    (async () => {
      try {
        const r = await fetch(`/api/chat/poll?cid=${cid}&after=0&all=1`, { cache: "no-store" });
        if (!r.ok) return;
        const d = (await r.json()) as PollResponse;
        if (d.msgs?.length) {
          mergeServer(d.msgs, true);
          lastSeqRef.current = d.lastSeq;
          setHuman(d.human);
          setChips([]);
          setStarted(true);
        }
      } catch {
        /* offline: start fresh */
      }
    })();
  }, [mergeServer]);

  /* ── poll for replies from you while the page is open ── */
  useEffect(() => {
    if (!started) return;
    let stop = false;
    let t = 0;
    const tick = async () => {
      if (stop) return;
      if (!document.hidden && cidRef.current) {
        try {
          const r = await fetch(`/api/chat/poll?cid=${cidRef.current}&after=${lastSeqRef.current}`, { cache: "no-store" });
          if (r.ok) {
            const d = (await r.json()) as PollResponse;
            const n = mergeServer(d.msgs, false);
            lastSeqRef.current = Math.max(lastSeqRef.current, d.lastSeq);
            setHuman(d.human);
            if (n && !openRef.current) {
              unreadRef.current += n;
              unreadCbRef.current(unreadRef.current);
            }
          }
        } catch {
          /* try again next tick */
        }
      }
      t = window.setTimeout(tick, openRef.current ? 4000 : 20000);
    };
    t = window.setTimeout(tick, 4000);
    return () => {
      stop = true;
      window.clearTimeout(t);
    };
  }, [started, mergeServer]);

  // robot's eyes pulse while the assistant is "thinking"
  useEffect(() => {
    thinkRef.current(loading);
    return () => thinkRef.current(false);
  }, [loading]);

  useEffect(
    () => () => {
      abortRef.current?.abort();
      recRef.current?.stop();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    },
    []
  );

  // open / close: focus, Escape, clear unread
  useEffect(() => {
    openRef.current = open;
    if (!open) {
      recRef.current?.stop();
      return;
    }
    unreadRef.current = 0;
    unreadCbRef.current(0);
    const t = window.setTimeout(() => inputRef.current?.focus(), 260);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // keep the newest message in view
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ top: el.scrollHeight, behavior: reduced ? "auto" : "smooth" });
  }, [msgs, loading, open, human]);

  /* ── sending ── */

  const send = async (raw: string) => {
    const text = raw.trim().slice(0, MAX_LEN);
    if (!text || loading) return;

    recRef.current?.stop();
    setChips([]);
    push({ role: "user", content: text });
    setInput("");
    if (inputRef.current) inputRef.current.style.height = "auto";
    setStarted(true);
    setLoading(true);

    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const timeout = window.setTimeout(() => ctrl.abort(), 40000);
    let failText = "I couldn't reach the server just now. Please try again in a moment.";

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cid: cidRef.current, text, page: window.location.pathname, after: lastSeqRef.current }),
        signal: ctrl.signal,
      });
      const data = (await res.json().catch(() => null)) as ChatResponse | null;
      if (!res.ok || !data) {
        if (data?.error) failText = data.error;
        throw new Error("chat failed");
      }
      if (typeof data.lastSeq === "number") lastSeqRef.current = Math.max(lastSeqRef.current, data.lastSeq);
      setHuman(Boolean(data.handoff));
      if (data.msgs?.length) {
        data.msgs.forEach((m) => seenRef.current.add(m.seq));
        setMsgs((p) => [...p, ...data.msgs!.map((m) => ({ id: idRef.current++, role: m.role, content: m.text, seq: m.seq }))]);
        speakOut(data.msgs[data.msgs.length - 1].text);
      } else if (data.reply) {
        push({ role: "assistant", content: data.reply });
        speakOut(data.reply);
      }
      setChips(data.chips ?? []);
    } catch {
      push({ role: "assistant", content: failText, error: true });
    } finally {
      window.clearTimeout(timeout);
      setLoading(false);
    }
  };

  /* ── feedback ── */
  const vote = (m: Msg, v: "up" | "down") => {
    if (m.vote || m.seq === undefined) return;
    setMsgs((p) => p.map((x) => (x.id === m.id ? { ...x, vote: v } : x)));
    void fetch("/api/chat/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cid: cidRef.current, seq: m.seq, vote: v }),
    }).catch(() => undefined);
  };

  /* ── voice ── */
  const cycleLang = () => {
    const next = (langIdx + 1) % LANGS.length;
    setLangIdx(next);
    langRef.current = LANGS[next].tag;
  };

  const toggleMic = () => {
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const w = window as unknown as { SpeechRecognition?: RecCtor; webkitSpeechRecognition?: RecCtor };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;
    const rec = new Ctor();
    rec.lang = langRef.current;
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = (e) => {
      const parts: string[] = [];
      for (let i = 0; i < e.results.length; i++) parts.push(e.results[i][0].transcript);
      setInput(parts.join(" ").slice(0, MAX_LEN));
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    try {
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const toggleVoiceOut = () => {
    const next = !voiceOut;
    setVoiceOut(next);
    voiceOutRef.current = next;
    if (!next && "speechSynthesis" in window) window.speechSynthesis.cancel();
  };

  return (
    <>
      <style>{CSS}</style>
      <section className={`rc-panel${open ? " is-open" : ""}`} role="dialog" aria-label="Chat with ShivayTech" data-lenis-prevent>
        <header className="rc-head">
          <span className="rc-avatar" aria-hidden="true">
            <i />
            <i />
          </span>
          <div className="rc-who">
            <strong>ShivayTech Assistant</strong>
            <span>
              <b className="rc-dot" />
              AI receptionist, replies instantly
            </span>
          </div>
          <button type="button" className={`rc-ico${voiceOut ? " is-on" : ""}`} onClick={toggleVoiceOut} aria-pressed={voiceOut} aria-label={voiceOut ? "Turn off read aloud" : "Read replies aloud"}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M11 5 6 9H2v6h4l5 4V5z" />
              {voiceOut ? <path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" /> : <path d="m22 9-6 6m0-6 6 6" />}
            </svg>
          </button>
          <a className="rc-ico" href={whatsappUrl} target="_blank" rel="noopener noreferrer" aria-label="Continue on WhatsApp">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
            </svg>
          </a>
          <button type="button" className="rc-ico" onClick={onClose} aria-label="Close chat">
            ✕
          </button>
        </header>

        {human && (
          <div className="rc-banner" role="status">
            <b className="rc-dot rc-pulse" />
            A team member is on this chat. Their replies will appear here.
          </div>
        )}

        <div ref={listRef} className="rc-list" role="log" aria-live="polite" data-lenis-prevent>
          {msgs.map((m) => (
            <div key={m.id} className={`rc-msg rc-${m.role}${m.error ? " rc-err" : ""}`}>
              {m.role === "owner" && <span className="rc-tag">Team member</span>}
              <p>{m.content}</p>
              {m.error && (
                <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
                  Message us on WhatsApp
                </a>
              )}
              {m.role === "assistant" && m.seq !== undefined && (
                <span className="rc-thumbs">
                  <button type="button" className={m.vote === "up" ? "is-set" : ""} disabled={!!m.vote} onClick={() => vote(m, "up")} aria-label="Helpful">
                    +
                  </button>
                  <button type="button" className={m.vote === "down" ? "is-set" : ""} disabled={!!m.vote} onClick={() => vote(m, "down")} aria-label="Not helpful">
                    -
                  </button>
                </span>
              )}
            </div>
          ))}
          {chips.length > 0 && !loading && (
            <div className="rc-chips">
              {chips.map((c) => (
                <button key={c} type="button" onClick={() => void send(c)}>
                  {c}
                </button>
              ))}
            </div>
          )}
          {loading && (
            <div className="rc-msg rc-assistant rc-typing" aria-label="Assistant is typing">
              <i />
              <i />
              <i />
            </div>
          )}
        </div>

        <form
          className="rc-form"
          onSubmit={(e) => {
            e.preventDefault();
            void send(input);
          }}
        >
          <textarea
            ref={inputRef}
            rows={1}
            value={input}
            maxLength={MAX_LEN}
            placeholder={listening ? "Listening..." : "Type your message"}
            aria-label="Your message"
            onChange={(e) => {
              setInput(e.target.value);
              e.target.style.height = "auto";
              e.target.style.height = `${Math.min(e.target.scrollHeight, 110)}px`;
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send(input);
              }
            }}
          />
          {canMic && (
            <>
              <button type="button" className="rc-lang" onClick={cycleLang} aria-label={`Voice language: ${LANGS[langIdx].tag}. Tap to change`}>
                {LANGS[langIdx].label}
              </button>
              <button type="button" className={`rc-mic${listening ? " is-on" : ""}`} onClick={toggleMic} aria-pressed={listening} aria-label={listening ? "Stop listening" : "Speak your message"}>
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="9" y="2" width="6" height="12" rx="3" />
                  <path d="M5 11a7 7 0 0 0 14 0M12 18v4" />
                </svg>
              </button>
            </>
          )}
          <button type="submit" className="rc-send" disabled={!input.trim() || loading} aria-label="Send message">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M22 2 11 13" />
              <path d="M22 2 15 22l-4-9-9-4 20-7z" />
            </svg>
          </button>
        </form>
        <p className="rc-note">
          AI assistant. For quotes and custom plans, our team steps in. <a href={`tel:${phone}`}>Call us</a>
        </p>
      </section>
    </>
  );
}

/* ───────────────────────── STYLES ───────────────────────── */

const CSS = `
.rc-panel{position:fixed;z-index:9998;right:28px;bottom:186px;width:380px;max-width:calc(100vw - 24px);height:min(580px,calc(100dvh - 210px));min-height:340px;display:flex;flex-direction:column;border-radius:18px;background:rgba(7,10,16,.93);border:1px solid rgba(143,232,230,.35);box-shadow:0 0 0 1px rgba(40,120,255,.12),0 18px 60px rgba(0,0,0,.65),0 0 36px rgba(60,140,255,.18);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);color:#e8f1f5;font-family:inherit;overflow:hidden;opacity:0;visibility:hidden;transform:translateY(14px) scale(.97);transform-origin:100% 100%;transition:opacity .25s ease,transform .25s ease,visibility 0s linear .25s}
.rc-panel.is-open{opacity:1;visibility:visible;transform:none;transition-delay:0s}

.rc-head{display:flex;align-items:center;gap:8px;padding:12px 12px 12px 14px;border-bottom:1px solid rgba(143,232,230,.18)}
.rc-avatar{flex:none;width:36px;height:36px;border-radius:50%;background:radial-gradient(circle at 30% 25%,#1c242c,#05070a 70%);border:1px solid rgba(143,232,230,.35);display:flex;align-items:center;justify-content:center;gap:5px}
.rc-avatar i{display:block;width:5px;height:12px;border-radius:3px;background:#8fe8e6;box-shadow:0 0 8px rgba(143,232,230,.8)}
.rc-who{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.rc-who strong{font-size:14px;font-weight:600;color:#e8f1f5;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rc-who span{display:flex;align-items:center;gap:6px;font-size:11.5px;color:#9fb4bd;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rc-dot{flex:none;width:7px;height:7px;border-radius:50%;background:#25d366;box-shadow:0 0 8px rgba(37,211,102,.7)}
.rc-ico{all:unset;box-sizing:border-box;flex:none;cursor:pointer;width:32px;height:32px;display:grid;place-items:center;border-radius:50%;color:#9fb4bd;font-size:13px;border:1px solid rgba(255,255,255,.12);transition:color .2s,border-color .2s}
.rc-ico:hover,.rc-ico:focus-visible,.rc-ico.is-on{color:#8fe8e6;border-color:rgba(143,232,230,.55)}
.rc-ico:focus-visible{outline:2px solid #8fe8e6;outline-offset:2px}

.rc-banner{display:flex;align-items:center;gap:8px;padding:8px 14px;font-size:12.5px;color:#cfe9e8;background:rgba(37,211,102,.1);border-bottom:1px solid rgba(37,211,102,.25)}
.rc-pulse{animation:rc-pulse 1.4s infinite ease-in-out}
@keyframes rc-pulse{0%,100%{opacity:.4}50%{opacity:1}}

.rc-list{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:14px;display:flex;flex-direction:column;gap:10px;scrollbar-width:thin;scrollbar-color:rgba(143,232,230,.3) transparent}
.rc-msg{position:relative;max-width:84%;padding:9px 13px;border-radius:14px;font-size:14px;line-height:1.5;word-wrap:break-word}
.rc-msg p{margin:0;white-space:pre-wrap}
.rc-assistant{align-self:flex-start;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.08);border-bottom-left-radius:4px;color:#dbe7ec}
.rc-owner{align-self:flex-start;background:rgba(37,211,102,.12);border:1px solid rgba(37,211,102,.4);border-bottom-left-radius:4px;color:#e6f7ec}
.rc-tag{display:block;margin-bottom:3px;font-size:11px;font-weight:600;color:#7fe3a4}
.rc-user{align-self:flex-end;background:linear-gradient(180deg,#2f86ff,#1456d6);border-bottom-right-radius:4px;color:#fff}
.rc-err{border-color:rgba(255,120,120,.4)}
.rc-err a{display:inline-block;margin-top:6px;font-size:13px;font-weight:600;color:#8fe8e6}
.rc-thumbs{display:flex;gap:6px;margin-top:6px}
.rc-thumbs button{all:unset;box-sizing:border-box;cursor:pointer;width:22px;height:22px;display:grid;place-items:center;border-radius:50%;font-size:14px;line-height:1;color:#7d909a;border:1px solid rgba(255,255,255,.14);transition:color .2s,border-color .2s}
.rc-thumbs button:hover:not(:disabled),.rc-thumbs button:focus-visible{color:#8fe8e6;border-color:rgba(143,232,230,.55)}
.rc-thumbs button:disabled{cursor:default;opacity:.35}
.rc-thumbs button.is-set{opacity:1;color:#8fe8e6;border-color:rgba(143,232,230,.55)}
.rc-chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:2px}
.rc-chips button{all:unset;box-sizing:border-box;cursor:pointer;font-size:13px;padding:7px 12px;border-radius:999px;color:#8fe8e6;border:1px solid rgba(143,232,230,.45);transition:background .2s,color .2s}
.rc-chips button:hover,.rc-chips button:focus-visible{background:rgba(143,232,230,.14);color:#fff}
.rc-chips button:focus-visible{outline:2px solid #8fe8e6;outline-offset:2px}
.rc-typing{display:flex;gap:5px;padding:12px 14px}
.rc-typing i{width:6px;height:6px;border-radius:50%;background:#8fe8e6;opacity:.35;animation:rc-bounce 1.1s infinite ease-in-out}
.rc-typing i:nth-child(2){animation-delay:.15s}
.rc-typing i:nth-child(3){animation-delay:.3s}
@keyframes rc-bounce{0%,80%,100%{opacity:.3;transform:none}40%{opacity:1;transform:translateY(-3px)}}

.rc-form{display:flex;align-items:flex-end;gap:6px;padding:10px 12px 6px;border-top:1px solid rgba(143,232,230,.18)}
.rc-form textarea{flex:1;min-width:0;resize:none;min-height:40px;max-height:110px;padding:10px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.05);color:#e8f1f5;font:inherit;font-size:16px;line-height:1.35;outline:none;transition:border-color .2s}
.rc-form textarea::placeholder{color:#7d909a}
.rc-form textarea:focus{border-color:rgba(143,232,230,.6)}
.rc-lang,.rc-mic{all:unset;box-sizing:border-box;flex:none;cursor:pointer;height:40px;display:grid;place-items:center;border-radius:50%;color:#9fb4bd;border:1px solid rgba(255,255,255,.14);transition:color .2s,border-color .2s,background .2s}
.rc-lang{width:34px;font-size:12px;font-weight:600}
.rc-mic{width:40px}
.rc-lang:hover,.rc-lang:focus-visible,.rc-mic:hover,.rc-mic:focus-visible{color:#8fe8e6;border-color:rgba(143,232,230,.55)}
.rc-lang:focus-visible,.rc-mic:focus-visible{outline:2px solid #8fe8e6;outline-offset:2px}
.rc-mic.is-on{color:#fff;background:#d63a4a;border-color:#d63a4a}
.rc-send{all:unset;box-sizing:border-box;flex:none;cursor:pointer;width:40px;height:40px;display:grid;place-items:center;border-radius:50%;background:linear-gradient(180deg,#2f86ff,#1456d6);box-shadow:0 0 16px rgba(47,134,255,.45);transition:transform .15s ease,opacity .2s}
.rc-send:hover:not(:disabled),.rc-send:focus-visible{transform:translateY(-1px)}
.rc-send:focus-visible{outline:2px solid #8fe8e6;outline-offset:2px}
.rc-send:disabled{opacity:.4;cursor:default;box-shadow:none}
.rc-note{margin:0;padding:0 14px 10px;font-size:11px;color:#7d909a;text-align:center}
.rc-note a{color:#8fe8e6}

@media (max-width:639px){
  .rc-panel{right:12px;bottom:124px;width:calc(100vw - 24px);height:min(70dvh,calc(100dvh - 150px))}
}
@media (prefers-reduced-motion:reduce){.rc-panel{transition:none}.rc-typing i,.rc-pulse{animation:none;opacity:.7}}
`;
