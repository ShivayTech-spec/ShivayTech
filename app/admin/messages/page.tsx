"use client"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "../../../lib/supabase"

/* ════════════════════════════════════════════════════════════════
   Inbox & Leads — same table (messages), same columns.
   Only is_read is written and rows deleted, exactly like before.
   Stars, lead status and private notes are saved on THIS device only
   (no database changes needed).
   ════════════════════════════════════════════════════════════════ */

type Msg = {
  id: string
  name: string
  email: string
  mobile: string | null
  instagram: string | null
  website: string | null
  location: string | null
  needs: string[] | null
  message: string
  is_read: boolean
  created_at: string
}

type Meta = { star?: boolean; status?: string; note?: string }

type ConfirmState = { title: string; body: string; ok: string; run: () => void | Promise<void> } | null

const STATUSES = [
  { id: "new", label: "New", c: "96,165,250" },
  { id: "contacted", label: "Contacted", c: "167,139,250" },
  { id: "quoted", label: "Quote sent", c: "251,191,36" },
  { id: "won", label: "Won", c: "52,211,153" },
  { id: "lost", label: "Lost", c: "148,163,184" },
]

const TEMPLATES = [
  {
    id: "thanks",
    label: "Thanks & acknowledge",
    text: (m: Msg) =>
      `Hi ${first(m.name)},\n\nThanks for reaching out to ShivayTech! I've read your message${needsText(m)} and I'll get back to you shortly with the next steps.\n\nBest regards,\nShivayTech`,
  },
  {
    id: "call",
    label: "Schedule a call",
    text: (m: Msg) =>
      `Hi ${first(m.name)},\n\nThanks for your enquiry${needsText(m)}. I'd love to understand your project better — are you free for a quick 15-minute call this week? Let me know a time that works for you.\n\nBest regards,\nShivayTech`,
  },
  {
    id: "quote",
    label: "Send a quote",
    text: (m: Msg) =>
      `Hi ${first(m.name)},\n\nThank you for your interest${needsText(m)}. Based on your message, I've put together a quote and timeline. Please find the details below, and feel free to ask if anything needs adjusting.\n\nBest regards,\nShivayTech`,
  },
  {
    id: "followup",
    label: "Gentle follow-up",
    text: (m: Msg) =>
      `Hi ${first(m.name)},\n\nJust following up on your enquiry${needsText(m)}. Are you still looking to move ahead? Happy to answer any questions.\n\nBest regards,\nShivayTech`,
  },
]

function first(n: string) {
  return (n || "there").trim().split(/\s+/)[0]
}
function needsText(m: Msg) {
  return m.needs && m.needs.length ? ` about ${m.needs.join(", ")}` : ""
}
function initials(n: string) {
  const p = (n || "?").trim().split(/\s+/)
  return ((p[0]?.[0] || "?") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase()
}
function hue(s: string) {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360
  return h
}
function timeAgo(iso: string) {
  const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000))
  if (s < 60) return "just now"
  const m = Math.floor(s / 60)
  if (m < 60) return m + "m"
  const h = Math.floor(m / 60)
  if (h < 24) return h + "h"
  const d = Math.floor(h / 24)
  if (d < 7) return d + "d"
  return new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })
}
function waDigits(m: Msg) {
  const d = (m.mobile || "").replace(/\D/g, "")
  if (!d) return ""
  return d.length === 10 ? "91" + d : d
}
function esc(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}
function csvCell(v: unknown) {
  const s = String(v ?? "")
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
}
function lsGet(k: string) {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
function lsSet(k: string, v: string) {
  try {
    localStorage.setItem(k, v)
  } catch {}
}

export default function AdminMessages() {
  const router = useRouter()
  const [checking, setChecking] = useState(true)
  const [loading, setLoading] = useState(true)
  const [items, setItems] = useState<Msg[]>([])

  const [query, setQuery] = useState("")
  const [readF, setReadF] = useState<"all" | "unread" | "read" | "starred">("all")
  const [range, setRange] = useState<"all" | "today" | "7" | "30">("all")
  const [needF, setNeedF] = useState("")
  const [statusF, setStatusF] = useState("")
  const [sort, setSort] = useState<"new" | "old" | "unread">("new")
  const [checked, setChecked] = useState<Set<string>>(new Set())
  const [activeId, setActiveId] = useState<string | null>(null)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [autoRead, setAutoRead] = useState(true)
  const [meta, setMeta] = useState<Record<string, Meta>>({})
  const [metaLoaded, setMetaLoaded] = useState(false)

  const [tplId, setTplId] = useState("thanks")
  const [replyText, setReplyText] = useState("")
  const [confirmState, setConfirmState] = useState<ConfirmState>(null)
  const [toast, setToast] = useState<{ id: number; msg: string; kind: "ok" | "err" } | null>(null)

  const known = useRef<Set<string> | null>(null)
  const notify = useCallback((msg: string, kind: "ok" | "err" = "ok") => setToast({ id: Date.now(), msg, kind }), [])
  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(id)
  }, [toast])

  /* ---------- data ---------- */
  const load = useCallback(
    async (silent = false) => {
      const { data, error } = await supabase.from("messages").select("*").order("created_at", { ascending: false })
      if (error) {
        if (!silent) notify("Error: " + error.message, "err")
      } else {
        const rows = (data as Msg[]) || []
        if (known.current) {
          const fresh = rows.filter((r) => !known.current!.has(r.id))
          if (fresh.length) notify(fresh.length === 1 ? `New message from ${fresh[0].name}` : `${fresh.length} new messages`)
        }
        known.current = new Set(rows.map((r) => r.id))
        setItems(rows)
        setChecked((prev) => new Set([...prev].filter((id) => rows.some((r) => r.id === id))))
      }
      setLoading(false)
    },
    [notify]
  )

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) router.push("/admin/login")
      else {
        setChecking(false)
        load()
      }
    })
    try {
      const raw = lsGet("st-msg-meta")
      if (raw) setMeta(JSON.parse(raw))
    } catch {}
    setAutoRead(lsGet("st-msg-autoread") !== "0")
    setMetaLoaded(true)
  }, [router, load])

  useEffect(() => {
    if (metaLoaded) lsSet("st-msg-meta", JSON.stringify(meta))
  }, [meta, metaLoaded])

  /* live updates: realtime if enabled on the table, plus a gentle poll */
  useEffect(() => {
    if (checking) return
    let ch: ReturnType<typeof supabase.channel> | null = null
    try {
      ch = supabase
        .channel("st-messages-live")
        .on("postgres_changes", { event: "*", schema: "public", table: "messages" }, () => load(true))
        .subscribe()
    } catch {}
    const id = setInterval(() => load(true), 45000)
    return () => {
      clearInterval(id)
      if (ch) supabase.removeChannel(ch)
    }
  }, [checking, load])

  const patchMeta = (id: string, p: Meta) => setMeta((m) => ({ ...m, [id]: { ...m[id], ...p } }))

  /* ---------- actions (same queries as before) ---------- */
  async function setRead(ids: string[], read: boolean) {
    const before = items
    setItems((l) => l.map((m) => (ids.includes(m.id) ? { ...m, is_read: read } : m)))
    const q = supabase.from("messages").update({ is_read: read })
    const { error } = ids.length === 1 ? await q.eq("id", ids[0]) : await q.in("id", ids)
    if (error) {
      setItems(before)
      notify("Error: " + error.message, "err")
    }
  }

  function askDelete(ids: string[]) {
    const one = ids.length === 1 ? items.find((m) => m.id === ids[0]) : null
    setConfirmState({
      title: one ? "Delete this message?" : `Delete ${ids.length} messages?`,
      body: one ? `The message from ${one.name} will be removed permanently.` : "They will be removed permanently.",
      ok: "Delete",
      run: async () => {
        const q = supabase.from("messages").delete()
        const { error } = ids.length === 1 ? await q.eq("id", ids[0]) : await q.in("id", ids)
        if (error) return notify("Error: " + error.message, "err")
        notify(ids.length === 1 ? "Message deleted" : `${ids.length} messages deleted`)
        if (activeId && ids.includes(activeId)) {
          setActiveId(null)
          setMobileOpen(false)
        }
        setChecked(new Set())
        load(true)
      },
    })
  }

  function copy(text: string, label: string) {
    navigator.clipboard?.writeText(text).then(
      () => notify(label + " copied"),
      () => notify(text)
    )
  }

  function exportCsv() {
    const head = ["name", "email", "mobile", "location", "instagram", "website", "needs", "message", "read", "received"]
    const rows = shown.map((m) => [m.name, m.email, m.mobile, m.location, m.instagram, m.website, (m.needs || []).join("; "), m.message, m.is_read ? "yes" : "no", m.created_at])
    const csv = [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\n")
    const a = document.createElement("a")
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }))
    a.download = `shivaytech-messages-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
    notify(`Exported ${shown.length} messages`)
  }

  /* ---------- derived ---------- */
  const allNeeds = useMemo(() => {
    const c = new Map<string, number>()
    items.forEach((m) => (m.needs || []).forEach((n) => c.set(n, (c.get(n) || 0) + 1)))
    return [...c.entries()].sort((a, b) => b[1] - a[1])
  }, [items])

  const stats = useMemo(() => {
    const now = Date.now()
    const day = 86400000
    const startToday = new Date()
    startToday.setHours(0, 0, 0, 0)
    const days = Array.from({ length: 14 }, (_, i) => {
      const d = new Date(startToday)
      d.setDate(d.getDate() - (13 - i))
      return { t: +d, n: 0 }
    })
    items.forEach((m) => {
      const t = +new Date(m.created_at)
      for (let i = days.length - 1; i >= 0; i--) {
        if (t >= days[i].t) {
          if (t < days[i].t + day) days[i].n++
          break
        }
      }
    })
    return {
      total: items.length,
      unread: items.filter((m) => !m.is_read).length,
      today: items.filter((m) => +new Date(m.created_at) >= +startToday).length,
      week: items.filter((m) => now - +new Date(m.created_at) < 7 * day).length,
      days,
      won: Object.entries(meta).filter(([id, v]) => v.status === "won" && items.some((m) => m.id === id)).length,
    }
  }, [items, meta])

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    const now = Date.now()
    const startToday = new Date()
    startToday.setHours(0, 0, 0, 0)
    const r = items.filter((m) => {
      if (readF === "unread" && m.is_read) return false
      if (readF === "read" && !m.is_read) return false
      if (readF === "starred" && !meta[m.id]?.star) return false
      if (range === "today" && +new Date(m.created_at) < +startToday) return false
      if (range === "7" && now - +new Date(m.created_at) > 7 * 86400000) return false
      if (range === "30" && now - +new Date(m.created_at) > 30 * 86400000) return false
      if (needF && !(m.needs || []).includes(needF)) return false
      if (statusF && (meta[m.id]?.status || "new") !== statusF) return false
      if (!q) return true
      return [m.name, m.email, m.mobile, m.location, m.instagram, m.website, m.message, (m.needs || []).join(" ")].join(" ").toLowerCase().includes(q)
    })
    return [...r].sort((a, b) => {
      if (sort === "old") return +new Date(a.created_at) - +new Date(b.created_at)
      if (sort === "unread") return Number(a.is_read) - Number(b.is_read) || +new Date(b.created_at) - +new Date(a.created_at)
      return +new Date(b.created_at) - +new Date(a.created_at)
    })
  }, [items, query, readF, range, needF, statusF, sort, meta])

  const active = items.find((m) => m.id === activeId) || null
  const activeMeta: Meta = (active && meta[active.id]) || {}
  const status = STATUSES.find((s) => s.id === (activeMeta.status || "new")) || STATUSES[0]
  const allChecked = shown.length > 0 && shown.every((m) => checked.has(m.id))

  /* template text follows the open message */
  useEffect(() => {
    if (!active) return
    const t = TEMPLATES.find((x) => x.id === tplId) || TEMPLATES[0]
    setReplyText(t.text(active))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, tplId])

  /* auto mark as read after a short look */
  useEffect(() => {
    if (!active || active.is_read || !autoRead) return
    const id = setTimeout(() => setRead([active.id], true), 1200)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, autoRead, active?.is_read])

  function openMsg(id: string) {
    setActiveId(id)
    setMobileOpen(true)
    setTimeout(() => document.getElementById("ms-" + id)?.scrollIntoView({ block: "nearest" }), 0)
  }

  /* ---------- hotkeys ---------- */
  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t?.tagName === "INPUT" || t?.tagName === "TEXTAREA" || t?.tagName === "SELECT") return
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === "Escape") {
        if (confirmState) setConfirmState(null)
        else setMobileOpen(false)
        return
      }
      if (confirmState) return
      const i = shown.findIndex((m) => m.id === activeId)
      if (e.key === "j" || e.key === "ArrowDown") {
        if (!shown.length) return
        e.preventDefault()
        openMsg(shown[Math.min(shown.length - 1, i + 1)].id)
      } else if (e.key === "k" || e.key === "ArrowUp") {
        if (!shown.length) return
        e.preventDefault()
        openMsg(shown[Math.max(0, i - 1)].id)
      } else if (active && e.key === "u") setRead([active.id], !active.is_read)
      else if (active && e.key === "s") patchMeta(active.id, { star: !activeMeta.star })
      else if (active && e.key === "Delete") askDelete([active.id])
    }
    window.addEventListener("keydown", kd)
    return () => window.removeEventListener("keydown", kd)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, activeId, active, activeMeta.star, confirmState])

  const hl = (text: string) => {
    const q = query.trim()
    if (!q) return text
    const parts = text.split(new RegExp("(" + esc(q) + ")", "ig"))
    return parts.map((p, i) => (p.toLowerCase() === q.toLowerCase() ? <mark key={i}>{p}</mark> : p))
  }

  /* ════════════════ render ════════════════ */

  if (checking) {
    return (
      <main className="ms">
        <style>{CSS}</style>
        <span className="sk" style={{ height: 34, width: 220, marginBottom: 20 }} />
        <section className="stat-row">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="sk" style={{ height: 86 }} />
          ))}
        </section>
      </main>
    )
  }

  const maxDay = Math.max(1, ...stats.days.map((d) => d.n))
  const spark = stats.days.map((d, i) => `${(i / 13) * 100},${34 - (d.n / maxDay) * 30}`).join(" ")
  const topNeed = allNeeds[0]?.[1] || 1

  return (
    <main className="ms">
      <style>{CSS}</style>

      <header className="ms-head">
        <div>
          <h1>Inbox &amp; Leads</h1>
          <p>
            {stats.total} total · <b className={stats.unread ? "hot" : ""}>{stats.unread} unread</b> · every enquiry from your website, in one place.
          </p>
        </div>
        <span className="head-act">
          <label className="chk" title="Mark a message as read after 1 second of viewing">
            <input
              type="checkbox"
              checked={autoRead}
              onChange={(e) => {
                setAutoRead(e.target.checked)
                lsSet("st-msg-autoread", e.target.checked ? "1" : "0")
              }}
            />
            Auto-mark read
          </label>
          <button className="btn" onClick={() => load()} title="Refresh now">
            ⟳ Refresh
          </button>
          <button className="btn" onClick={exportCsv} disabled={!shown.length}>
            ⤓ Export CSV
          </button>
        </span>
      </header>

      {/* ───── stats + insights ───── */}
      <section className="stat-row">
        {[
          { l: "Total messages", n: stats.total, s: stats.week + " in last 7 days" },
          { l: "Unread", n: stats.unread, s: stats.unread ? "needs your reply" : "all caught up", hot: stats.unread > 0 },
          { l: "Today", n: stats.today, s: "received since midnight" },
          { l: "Leads won", n: stats.won, s: "marked on this device", good: stats.won > 0 },
        ].map((c) => (
          <article key={c.l} className="stat">
            <span className="stat-l">{c.l}</span>
            <b>{loading ? "–" : c.n}</b>
            <span className={"stat-s" + (c.hot ? " hot" : "") + (c.good ? " good" : "")}>{c.s}</span>
          </article>
        ))}
        <article className="stat wide">
          <span className="stat-l">Messages · last 14 days</span>
          <svg viewBox="0 0 100 38" preserveAspectRatio="none" className="spark" aria-hidden>
            <defs>
              <linearGradient id="ms-sp" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="var(--a)" stopOpacity=".45" />
                <stop offset="1" stopColor="var(--a)" stopOpacity="0" />
              </linearGradient>
            </defs>
            <polyline points={`0,38 ${spark} 100,38`} fill="url(#ms-sp)" stroke="none" />
            <polyline points={spark} fill="none" stroke="var(--a)" strokeWidth="1.4" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
          </svg>
        </article>
        <article className="stat wide">
          <span className="stat-l">Most requested services</span>
          {allNeeds.length === 0 ? (
            <span className="stat-s">No service requests yet</span>
          ) : (
            <span className="needs-bars">
              {allNeeds.slice(0, 4).map(([n, c]) => (
                <span key={n} className="nb">
                  <em>{n}</em>
                  <i style={{ width: (c / topNeed) * 100 + "%" }} />
                  <small>{c}</small>
                </span>
              ))}
            </span>
          )}
        </article>
      </section>

      {/* ───── filters ───── */}
      <section className="bar">
        <label className="search">
          <span>⌕</span>
          <input placeholder="Search name, email, phone, message…" value={query} onChange={(e) => setQuery(e.target.value)} />
          {query && (
            <button className="x" onClick={() => setQuery("")} aria-label="Clear search">
              ✕
            </button>
          )}
        </label>
        <span className="seg">
          {(["all", "unread", "read", "starred"] as const).map((f) => (
            <button key={f} className={"btn" + (readF === f ? " on" : "")} onClick={() => setReadF(f)}>
              {f === "all" ? "All" : f === "unread" ? "Unread" : f === "read" ? "Read" : "★ Starred"}
            </button>
          ))}
        </span>
        <select value={range} onChange={(e) => setRange(e.target.value as typeof range)} aria-label="Date range">
          <option value="all">Any time</option>
          <option value="today">Today</option>
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
        </select>
        {allNeeds.length > 0 && (
          <select value={needF} onChange={(e) => setNeedF(e.target.value)} aria-label="Service">
            <option value="">Any service</option>
            {allNeeds.map(([n, c]) => (
              <option key={n} value={n}>
                {n} ({c})
              </option>
            ))}
          </select>
        )}
        <select value={statusF} onChange={(e) => setStatusF(e.target.value)} aria-label="Lead status">
          <option value="">Any status</option>
          {STATUSES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort">
          <option value="new">Newest first</option>
          <option value="old">Oldest first</option>
          <option value="unread">Unread first</option>
        </select>
      </section>

      {checked.size > 0 && (
        <section className="bulk">
          <label className="chk">
            <input type="checkbox" checked={allChecked} onChange={() => setChecked(allChecked ? new Set() : new Set(shown.map((m) => m.id)))} />
            <b>{checked.size} selected</b>
          </label>
          <span className="bulk-act">
            <button
              className="btn"
              onClick={() => {
                setRead([...checked], true)
                setChecked(new Set())
              }}
            >
              Mark read
            </button>
            <button
              className="btn"
              onClick={() => {
                setRead([...checked], false)
                setChecked(new Set())
              }}
            >
              Mark unread
            </button>
            <button className="btn danger" onClick={() => askDelete([...checked])}>
              Delete
            </button>
            <button className="btn" onClick={() => setChecked(new Set())}>
              Clear
            </button>
          </span>
        </section>
      )}

      {/* ───── inbox ───── */}
      <section className="split">
        <section className="list">
          {loading ? (
            [0, 1, 2, 3, 4].map((i) => <span key={i} className="sk" style={{ height: 84, marginBottom: 8 }} />)
          ) : shown.length === 0 ? (
            <section className="empty">
              <span className="empty-i">{items.length ? "🔭" : "📭"}</span>
              <h3>{items.length ? "No messages match" : "No messages yet"}</h3>
              <p>{items.length ? "Try a different word or clear the filters." : "Enquiries from your website contact form will appear here."}</p>
              {items.length > 0 && (
                <button
                  className="btn"
                  onClick={() => {
                    setQuery("")
                    setReadF("all")
                    setRange("all")
                    setNeedF("")
                    setStatusF("")
                  }}
                >
                  Clear filters
                </button>
              )}
            </section>
          ) : (
            shown.map((m, idx) => {
              const mt = meta[m.id] || {}
              const st = STATUSES.find((s) => s.id === (mt.status || "new")) || STATUSES[0]
              return (
                <article
                  id={"ms-" + m.id}
                  key={m.id}
                  className={"row" + (m.is_read ? "" : " unread") + (m.id === activeId ? " active" : "")}
                  style={{ animationDelay: Math.min(idx, 10) * 25 + "ms" }}
                  onClick={() => openMsg(m.id)}
                >
                  <label className="pick" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={checked.has(m.id)}
                      onChange={() =>
                        setChecked((s) => {
                          const n = new Set(s)
                          n.has(m.id) ? n.delete(m.id) : n.add(m.id)
                          return n
                        })
                      }
                    />
                  </label>
                  <span className="av" style={{ background: `linear-gradient(135deg,hsl(${hue(m.name)} 75% 55%),hsl(${(hue(m.name) + 50) % 360} 75% 45%))` }}>
                    {initials(m.name)}
                  </span>
                  <span className="r-body">
                    <span className="r-top">
                      <b>
                        {!m.is_read && <i className="dot" />}
                        {hl(m.name)}
                      </b>
                      <small>
                        {mt.star && <span className="star">★</span>}
                        {timeAgo(m.created_at)}
                      </small>
                    </span>
                    <span className="r-msg">{hl(m.message.replace(/\s+/g, " "))}</span>
                    <span className="r-tags">
                      {(m.needs || []).slice(0, 2).map((n) => (
                        <em key={n}>{n}</em>
                      ))}
                      {(m.needs || []).length > 2 && <em>+{(m.needs || []).length - 2}</em>}
                      {mt.status && mt.status !== "new" && (
                        <em className="stt" style={{ color: `rgb(${st.c})`, borderColor: `rgba(${st.c},.5)`, background: `rgba(${st.c},.1)` }}>
                          {st.label}
                        </em>
                      )}
                    </span>
                  </span>
                </article>
              )
            })
          )}
        </section>

        {/* ───── detail ───── */}
        <section className={"detail" + (mobileOpen && active ? " open" : "")}>
          {!active ? (
            <span className="d-empty">
              <span>💬</span>
              <b>Select a message</b>
              <small>
                Use <kbd>J</kbd>/<kbd>K</kbd> to move, <kbd>U</kbd> read/unread, <kbd>S</kbd> star, <kbd>Del</kbd> delete
              </small>
            </span>
          ) : (
            <>
              <header className="d-head">
                <button className="btn sm back" onClick={() => setMobileOpen(false)}>
                  ← Inbox
                </button>
                <span className="av lg" style={{ background: `linear-gradient(135deg,hsl(${hue(active.name)} 75% 55%),hsl(${(hue(active.name) + 50) % 360} 75% 45%))` }}>
                  {initials(active.name)}
                </span>
                <span className="d-who">
                  <h2>{active.name}</h2>
                  <small>
                    {new Date(active.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })} · {timeAgo(active.created_at)} ago
                  </small>
                </span>
                <span className="d-tools">
                  <button className={"btn sm ic" + (activeMeta.star ? " on" : "")} title="Star (S)" onClick={() => patchMeta(active.id, { star: !activeMeta.star })}>
                    {activeMeta.star ? "★" : "☆"}
                  </button>
                  <button className="btn sm" title="Toggle read (U)" onClick={() => setRead([active.id], !active.is_read)}>
                    {active.is_read ? "Mark unread" : "Mark read"}
                  </button>
                  <button className="btn sm ic danger" title="Delete" onClick={() => askDelete([active.id])}>
                    🗑
                  </button>
                </span>
              </header>

              <section className="d-scroll">
                <section className="contact">
                  <span className="c-item">
                    <small>Email</small>
                    <a href={`mailto:${active.email}`}>{active.email}</a>
                    <button className="x" onClick={() => copy(active.email, "Email")} title="Copy">
                      ⧉
                    </button>
                  </span>
                  {active.mobile && (
                    <span className="c-item">
                      <small>Phone</small>
                      <a href={`tel:+${waDigits(active)}`}>{active.mobile}</a>
                      <button className="x" onClick={() => copy(active.mobile as string, "Number")} title="Copy">
                        ⧉
                      </button>
                    </span>
                  )}
                  {active.location && (
                    <span className="c-item">
                      <small>Location</small>
                      <b>{active.location}</b>
                    </span>
                  )}
                  {active.instagram && (
                    <span className="c-item">
                      <small>Instagram</small>
                      <a href={`https://instagram.com/${active.instagram.replace(/^@/, "")}`} target="_blank" rel="noopener noreferrer">
                        @{active.instagram.replace(/^@/, "")}
                      </a>
                    </span>
                  )}
                  {active.website && (
                    <span className="c-item">
                      <small>Website</small>
                      <a href={active.website} target="_blank" rel="noopener noreferrer">
                        {active.website.replace(/^https?:\/\//, "")}
                      </a>
                    </span>
                  )}
                </section>

                {active.needs && active.needs.length > 0 && (
                  <span className="needs">
                    {active.needs.map((n) => (
                      <em key={n}>{n}</em>
                    ))}
                  </span>
                )}

                <article className="bubble">{active.message}</article>

                <section className="panel">
                  <h4>Lead status</h4>
                  <span className="pipe">
                    {STATUSES.map((s) => (
                      <button
                        key={s.id}
                        className={"pill" + (status.id === s.id ? " on" : "")}
                        style={status.id === s.id ? { color: `rgb(${s.c})`, borderColor: `rgba(${s.c},.7)`, background: `rgba(${s.c},.15)` } : undefined}
                        onClick={() => patchMeta(active.id, { status: s.id })}
                      >
                        {s.label}
                      </button>
                    ))}
                  </span>
                  <textarea
                    className="note"
                    placeholder="Private notes about this lead (saved on this device only)…"
                    value={activeMeta.note || ""}
                    onChange={(e) => patchMeta(active.id, { note: e.target.value })}
                    rows={2}
                  />
                </section>

                <section className="panel">
                  <h4>Quick reply</h4>
                  <span className="tpl">
                    {TEMPLATES.map((t) => (
                      <button key={t.id} className={"pill" + (tplId === t.id ? " on" : "")} onClick={() => setTplId(t.id)}>
                        {t.label}
                      </button>
                    ))}
                  </span>
                  <textarea className="reply" value={replyText} onChange={(e) => setReplyText(e.target.value)} rows={7} />
                  <span className="send">
                    <a
                      className="btn primary"
                      href={`mailto:${active.email}?subject=${encodeURIComponent("Re: your enquiry to ShivayTech")}&body=${encodeURIComponent(replyText)}`}
                      onClick={() => {
                        patchMeta(active.id, { status: !activeMeta.status || activeMeta.status === "new" ? "contacted" : activeMeta.status })
                        if (!active.is_read) setRead([active.id], true)
                      }}
                    >
                      ✉ Reply by email
                    </a>
                    {waDigits(active) && (
                      <a
                        className="btn wa"
                        href={`https://wa.me/${waDigits(active)}?text=${encodeURIComponent(replyText)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => patchMeta(active.id, { status: !activeMeta.status || activeMeta.status === "new" ? "contacted" : activeMeta.status })}
                      >
                        WhatsApp
                      </a>
                    )}
                    {active.mobile && (
                      <a className="btn" href={`tel:+${waDigits(active)}`}>
                        📞 Call
                      </a>
                    )}
                    <button className="btn" onClick={() => copy(replyText, "Reply")}>
                      ⧉ Copy text
                    </button>
                  </span>
                </section>
              </section>
            </>
          )}
        </section>
      </section>

      {confirmState && (
        <section className="modal-back" onMouseDown={() => setConfirmState(null)}>
          <article className="modal" onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-label={confirmState.title}>
            <h3>{confirmState.title}</h3>
            <p>{confirmState.body}</p>
            <span className="modal-act">
              <button className="btn" onClick={() => setConfirmState(null)}>
                Cancel
              </button>
              <button
                className="btn danger solid"
                onClick={async () => {
                  const run = confirmState.run
                  setConfirmState(null)
                  await run()
                }}
              >
                {confirmState.ok}
              </button>
            </span>
          </article>
        </section>
      )}

      {toast && (
        <span className={"ms-toast " + toast.kind} key={toast.id}>
          <i /> {toast.msg}
        </span>
      )}
    </main>
  )
}

/* ════════════════════════════════════════════════════════════════ */

const CSS = `
.ms{--a:var(--ac,#60a5fa);--a2:var(--ac2,#a78bfa);--r:var(--rgb,96,165,250);
  position:relative;max-width:1500px;margin:0 auto;color:#e2e8f0}
.ms h1,.ms h2,.ms h3,.ms h4{margin:0}
.ms kbd{font:inherit;font-size:10px;font-weight:700;padding:1px 6px;border-radius:5px;color:var(--a);background:rgba(var(--r),.1);border:1px solid rgba(var(--r),.3)}
.ms small{color:#64748b}
.ms mark{background:rgba(var(--r),.35);color:#fff;border-radius:3px;padding:0 2px}

/* ---------- buttons ---------- */
.adm-content .ms button.btn,.adm-content .ms a.btn{
  display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:9px 15px;cursor:pointer;text-decoration:none;
  font:inherit;font-size:13.5px;font-weight:700;border-radius:11px!important;white-space:nowrap;
  background:rgba(8,14,32,.85)!important;color:#dbeafe!important;border:1px solid rgba(var(--r),.3)!important;
}
.adm-content .ms button.btn:hover,.adm-content .ms a.btn:hover{border-color:var(--a)!important;box-shadow:0 0 18px rgba(var(--r),.25)}
.adm-content .ms button.btn.on{background:linear-gradient(135deg,rgba(var(--r),.4),rgba(var(--r),.12))!important;color:#fff!important;border-color:rgba(var(--r),.6)!important}
.adm-content .ms .btn.primary{background:linear-gradient(135deg,var(--a2),var(--a))!important;color:#fff!important;border-color:transparent!important;box-shadow:0 8px 26px rgba(var(--r),.38)}
.adm-content .ms .btn.wa{background:linear-gradient(135deg,#059669,#10b981)!important;color:#fff!important;border-color:transparent!important}
.adm-content .ms button.btn.danger{background:rgba(220,38,38,.13)!important;color:#fecaca!important;border-color:rgba(248,113,113,.45)!important}
.adm-content .ms button.btn.danger:hover{border-color:#f87171!important;box-shadow:0 0 18px rgba(220,38,38,.3)}
.adm-content .ms button.btn.danger.solid{background:linear-gradient(135deg,#dc2626,#ef4444)!important;color:#fff!important;border-color:transparent!important}
.adm-content .ms button.btn.sm{padding:6px 11px;font-size:12.5px;border-radius:9px!important}
.adm-content .ms button.btn.ic{padding:6px 10px}
.adm-content .ms button.btn:disabled{opacity:.5;cursor:not-allowed;box-shadow:none}
.adm-content .ms button.x{background:transparent!important;border:0!important;color:#64748b!important;padding:2px 6px;box-shadow:none!important;font-size:14px}
.adm-content .ms button.x:hover{color:var(--a)!important}
.adm-content .ms button.pill{padding:5px 12px;font-size:12.5px;border-radius:99px!important;background:rgba(8,14,32,.7)!important;color:#94a3b8!important;border:1px solid var(--line)!important}
.adm-content .ms button.pill:hover{color:#fff!important;border-color:rgba(var(--r),.6)!important}
.adm-content .ms button.pill.on{background:rgba(var(--r),.18)!important;color:#fff!important;border-color:rgba(var(--r),.6)!important}

/* ---------- header / stats ---------- */
.ms-head{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap;margin-bottom:22px}
.ms-head h1{font-size:clamp(24px,3vw,32px);font-weight:800;letter-spacing:-.03em;background:linear-gradient(100deg,#fff,var(--a));-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
.ms-head p{margin:5px 0 0;font-size:13.5px;color:#64748b!important}
.ms-head p b.hot{color:#fbbf24}
.head-act{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.chk{display:flex;align-items:center;gap:8px;font-size:13px;color:#cbd5e1;cursor:pointer}
.stat-row{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:22px}
.stat{position:relative;overflow:hidden;display:flex;flex-direction:column;gap:3px;padding:16px 18px;border-radius:16px;border:1px solid var(--line);background:linear-gradient(180deg,rgba(11,18,38,.8),rgba(3,7,20,.9))}
.stat::before{content:"";position:absolute;right:-30px;top:-30px;width:90px;height:90px;border-radius:50%;background:radial-gradient(circle,rgba(var(--r),.25),transparent 70%)}
.stat.wide{grid-column:span 2}
.stat-l{font-size:11.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#64748b}
.stat b{font-size:30px;font-weight:800;letter-spacing:-.03em;color:#fff}
.stat-s{font-size:12px;font-weight:600;color:#64748b}.stat-s.hot{color:#fbbf24}.stat-s.good{color:#6ee7b7}
.spark{width:100%;height:56px;margin-top:6px;overflow:visible}
.needs-bars{display:flex;flex-direction:column;gap:7px;margin-top:6px}
.nb{position:relative;display:flex;align-items:center;gap:10px;font-size:12.5px}
.nb em{flex:0 0 130px;font-style:normal;font-weight:600;color:#cbd5e1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.nb i{display:block;height:6px;border-radius:6px;background:linear-gradient(90deg,var(--a2),var(--a));box-shadow:0 0 10px rgba(var(--r),.5);min-width:6px;transition:width .5s}
.nb small{font-weight:700}

/* ---------- filters ---------- */
.bar{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-bottom:16px}
.search{flex:1 1 260px;display:flex;align-items:center;gap:8px;padding:0 12px;border-radius:12px;border:1px solid rgba(var(--r),.25);background:rgba(8,14,32,.85)}
.search:focus-within{border-color:var(--a);box-shadow:0 0 0 4px rgba(var(--r),.14)}
.search span{color:var(--a);font-size:17px}
.adm-content .ms .search input{flex:1;border:0!important;background:transparent!important;box-shadow:none!important;padding:10px 0;min-width:0}
.seg{display:inline-flex;gap:4px;padding:3px;border-radius:13px;border:1px solid var(--line);background:rgba(8,14,32,.6)}
.adm-content .ms .seg button.btn{border-color:transparent!important;background:transparent!important;padding:6px 12px}
.adm-content .ms .seg button.btn.on{background:linear-gradient(135deg,rgba(var(--r),.4),rgba(var(--r),.12))!important;border-color:rgba(var(--r),.5)!important}
.adm-content .ms select{padding:10px 12px}
.bulk{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:10px 14px;margin-bottom:16px;border-radius:14px;border:1px solid rgba(var(--r),.5);background:rgba(var(--r),.1);animation:msIn .25s both}
.bulk-act{display:flex;gap:8px;flex-wrap:wrap}

/* ---------- split inbox ---------- */
.split{display:grid;grid-template-columns:minmax(320px,440px) minmax(0,1fr);gap:18px;align-items:start}
.list{display:flex;flex-direction:column;gap:8px;max-height:calc(100vh - 150px);overflow-y:auto;padding-right:4px;position:sticky;top:84px}
.row{position:relative;display:flex;align-items:flex-start;gap:10px;padding:12px;border-radius:14px;cursor:pointer;border:1px solid var(--line);border-left:3px solid transparent;
  background:linear-gradient(180deg,rgba(11,18,38,.7),rgba(3,7,20,.85));transition:border-color .2s,box-shadow .2s,background .2s;animation:msIn .35s both}
.row:hover{border-color:rgba(var(--r),.5)}
.row.unread{border-left-color:var(--a);background:linear-gradient(180deg,rgba(var(--r),.08),rgba(3,7,20,.85))}
.row.active{border-color:var(--a);box-shadow:0 0 0 1px rgba(var(--r),.5),0 0 28px rgba(var(--r),.2)}
.pick{display:grid;place-items:center;width:20px;height:36px}
.av{flex:0 0 38px;height:38px;border-radius:50%;display:grid;place-items:center;font-size:13px;font-weight:800;color:#fff;box-shadow:0 0 14px rgba(var(--r),.25)}
.av.lg{flex:0 0 52px;height:52px;font-size:18px}
.r-body{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.r-top{display:flex;justify-content:space-between;gap:8px;align-items:baseline}
.r-top b{font-size:14px;color:#f1f5f9;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:flex;align-items:center;gap:6px}
.row.unread .r-top b{color:#fff}
.dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--a);box-shadow:0 0 10px var(--a);flex:0 0 8px}
.r-top small{font-size:11.5px;white-space:nowrap;display:flex;gap:6px;align-items:center}
.star{color:#fbbf24}
.r-msg{font-size:12.5px;line-height:1.45;color:#94a3b8;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.r-tags{display:flex;flex-wrap:wrap;gap:5px;margin-top:2px}
.r-tags em,.needs em{font-style:normal;font-size:11px;font-weight:700;padding:2px 9px;border-radius:99px;color:var(--a);background:rgba(var(--r),.1);border:1px solid rgba(var(--r),.3)}
.r-tags em.stt{font-weight:800}

.detail{position:sticky;top:84px;display:flex;flex-direction:column;max-height:calc(100vh - 150px);border-radius:20px;border:1px solid var(--line);background:linear-gradient(180deg,rgba(11,18,38,.85),rgba(3,7,20,.93));overflow:hidden}
.d-empty{display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;padding:80px 20px}
.d-empty > span{font-size:46px;opacity:.7}.d-empty b{font-size:17px;color:#e2e8f0}
.d-head{display:flex;align-items:center;gap:14px;padding:16px 20px;border-bottom:1px solid var(--line);flex-wrap:wrap}
.d-head .back{display:none}
.d-who{flex:1;min-width:0}
.d-who h2{font-size:20px;font-weight:800;color:#fff;letter-spacing:-.02em;overflow:hidden;text-overflow:ellipsis}
.d-who small{font-size:12.5px}
.d-tools{display:flex;gap:6px}
.d-scroll{display:flex;flex-direction:column;gap:16px;padding:18px 20px 22px;overflow-y:auto}
.contact{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px}
.c-item{display:flex;flex-wrap:wrap;align-items:center;gap:2px 6px;padding:10px 12px;border-radius:12px;border:1px solid var(--line);background:rgba(8,14,32,.55);min-width:0}
.c-item small{flex:0 0 100%;font-size:10.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase}
.c-item a,.c-item b{flex:1;min-width:0;font-size:13.5px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.c-item b{color:#e2e8f0}
.needs{display:flex;flex-wrap:wrap;gap:6px}
.bubble{white-space:pre-wrap;word-break:break-word;font-size:15px;line-height:1.75;color:#e2e8f0;padding:18px 20px;border-radius:6px 18px 18px 18px;border:1px solid rgba(var(--r),.3);background:linear-gradient(135deg,rgba(var(--r),.12),rgba(8,14,32,.6))}
.panel{display:flex;flex-direction:column;gap:10px;padding:14px;border-radius:14px;border:1px solid var(--line);background:rgba(8,14,32,.5)}
.panel h4{font-size:11.5px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--a)}
.pipe,.tpl,.send{display:flex;flex-wrap:wrap;gap:8px}
.adm-content .ms textarea.note,.adm-content .ms textarea.reply{width:100%;box-sizing:border-box;padding:12px;font-size:13.5px;line-height:1.6;resize:vertical}

.empty{display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;padding:48px 20px;border-radius:20px;border:1px dashed rgba(var(--r),.3);background:rgba(8,14,32,.4)}
.empty-i{font-size:42px}.empty h3{font-size:18px;color:#f8fafc}
.empty p{margin:0 0 10px;color:#64748b!important;font-size:13.5px}
.sk{display:block;border-radius:14px;background:linear-gradient(100deg,rgba(var(--r),.06) 30%,rgba(var(--r),.16) 50%,rgba(var(--r),.06) 70%);background-size:300% 100%;animation:msSk 1.4s linear infinite}

/* ---------- modal + toast ---------- */
.modal-back{position:fixed;inset:0;z-index:120;display:grid;place-items:center;padding:16px;background:rgba(0,0,6,.65);backdrop-filter:blur(6px);animation:msFade .2s both}
.modal{width:100%;max-width:440px;padding:24px;border-radius:20px;border:1px solid rgba(var(--r),.45);background:linear-gradient(180deg,rgba(11,18,38,.98),rgba(3,7,20,.99));box-shadow:0 40px 100px rgba(0,0,0,.7),0 0 60px rgba(var(--r),.2);animation:msIn .3s both}
.modal h3{font-size:19px;color:#fff;margin-bottom:8px}
.modal p{margin:0 0 20px;font-size:14px;line-height:1.6;color:#94a3b8!important}
.modal-act{display:flex;justify-content:flex-end;gap:10px}
.ms-toast{position:fixed;right:24px;bottom:28px;z-index:130;display:flex;align-items:center;gap:10px;max-width:min(92vw,380px);padding:11px 18px;border-radius:14px;font-size:13.5px;font-weight:600;color:#e0ecff;
  background:rgba(8,14,32,.96);border:1px solid rgba(var(--r),.5);box-shadow:0 0 30px rgba(var(--r),.3);animation:msToast .35s cubic-bezier(.2,.8,.2,1) both}
.ms-toast i{flex:0 0 8px;height:8px;border-radius:50%;background:var(--a);box-shadow:0 0 10px var(--a)}
.ms-toast.err{border-color:rgba(248,113,113,.6);color:#fecaca}.ms-toast.err i{background:#f87171;box-shadow:0 0 10px #f87171}

@keyframes msIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@keyframes msFade{from{opacity:0}to{opacity:1}}
@keyframes msToast{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes msSk{to{background-position:-300% 0}}

@media (max-width:1100px){.stat-row{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:1000px){
  .split{grid-template-columns:1fr}
  .list{position:static;max-height:none}
  .detail{display:none;position:fixed;inset:0;z-index:105;max-height:none;border-radius:0;border:0;background:#030712}
  .detail.open{display:flex;animation:msIn .25s both}
  .d-head .back{display:inline-flex}
  .ms-toast{left:16px;right:16px;bottom:96px}
}
@media (max-width:560px){.stat.wide{grid-column:span 2}.nb em{flex-basis:90px}}
@media (prefers-reduced-motion:reduce){.ms *{animation-duration:.01ms!important;transition-duration:.01ms!important}}
`