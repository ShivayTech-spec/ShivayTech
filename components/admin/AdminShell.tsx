"use client"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { supabase } from "@/lib/supabase"

/* ════════════════════════════════════════════════════════════════
   ShivayTech Admin — "F.R.I.D.A.Y" command shell
   Same backend hooks as before: supabase auth session + logout,
   same routes. Everything new is front-end only.
   ════════════════════════════════════════════════════════════════ */

const NAV = [
  { href: "/admin", icon: "📊", label: "Dashboard", kw: "home overview stats" },
  { href: "/admin/messages", icon: "💬", label: "Messages", kw: "inbox leads contact enquiries" },
  { href: "/admin/blog", icon: "📝", label: "Blog", kw: "posts articles write" },
  { href: "/admin/templates", icon: "🧩", label: "Templates", kw: "designs themes" },
  { href: "/admin/daily-work", icon: "🎬", label: "Daily Work", kw: "videos reels tasks" },
  { href: "/admin/sections", icon: "🧱", label: "Custom Sections", kw: "blocks builder" },
]

const THEMES = [
  { id: "blue", name: "Arc Blue", rgb: "96,165,250", a: "#60a5fa", b: "#a78bfa" },
  { id: "cyan", name: "Friday Cyan", rgb: "34,211,238", a: "#22d3ee", b: "#3b82f6" },
  { id: "violet", name: "Nebula", rgb: "167,139,250", a: "#a78bfa", b: "#f472b6" },
  { id: "emerald", name: "Matrix", rgb: "52,211,153", a: "#34d399", b: "#22d3ee" },
  { id: "gold", name: "Stark Gold", rgb: "250,204,21", a: "#facc15", b: "#f59e0b" },
]

type Action = {
  id: string
  group: string
  icon: string
  label: string
  hint?: string
  kw?: string
  run: () => void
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

/* ---------- starfield canvas ---------- */
function Starfield() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    const ctx = cv.getContext("2d")
    if (!ctx) return
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    let w = 0,
      h = 0,
      raf = 0,
      mx = 0,
      my = 0
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    type Star = { x: number; y: number; r: number; l: number; p: number; s: number; blue: boolean }
    let stars: Star[] = []
    let shoot: { x: number; y: number; vx: number; vy: number; life: number } | null = null

    const resize = () => {
      w = window.innerWidth
      h = window.innerHeight
      cv.width = w * dpr
      cv.height = h * dpr
      cv.style.width = w + "px"
      cv.style.height = h + "px"
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const n = Math.min(240, Math.floor((w * h) / 9000))
      stars = Array.from({ length: n }, () => {
        const l = Math.random() < 0.6 ? 0 : Math.random() < 0.7 ? 1 : 2
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          r: 0.4 + l * 0.45 + Math.random() * 0.4,
          l,
          p: Math.random() * 6.28,
          s: 0.6 + Math.random() * 1.6,
          blue: Math.random() < 0.65,
        }
      })
    }
    const onMove = (e: MouseEvent) => {
      mx = e.clientX / w - 0.5
      my = e.clientY / h - 0.5
    }
    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h)
      for (const s of stars) {
        const tw = reduce ? 0.8 : 0.45 + 0.55 * Math.sin(t / 1000 * s.s + s.p)
        const ox = mx * (s.l + 1) * 14
        const oy = my * (s.l + 1) * 14
        ctx.globalAlpha = tw
        ctx.fillStyle = s.blue ? "#9cc4ff" : "#ffffff"
        ctx.beginPath()
        ctx.arc(s.x + ox, s.y + oy, s.r, 0, 6.283)
        ctx.fill()
      }
      if (!reduce) {
        if (!shoot && Math.random() < 0.0035) {
          shoot = { x: Math.random() * w * 0.8, y: Math.random() * h * 0.4, vx: 7 + Math.random() * 5, vy: 3 + Math.random() * 3, life: 1 }
        }
        if (shoot) {
          const g = ctx.createLinearGradient(shoot.x, shoot.y, shoot.x - shoot.vx * 9, shoot.y - shoot.vy * 9)
          g.addColorStop(0, "rgba(180,215,255," + shoot.life + ")")
          g.addColorStop(1, "rgba(180,215,255,0)")
          ctx.globalAlpha = 1
          ctx.strokeStyle = g
          ctx.lineWidth = 1.5
          ctx.beginPath()
          ctx.moveTo(shoot.x, shoot.y)
          ctx.lineTo(shoot.x - shoot.vx * 9, shoot.y - shoot.vy * 9)
          ctx.stroke()
          shoot.x += shoot.vx
          shoot.y += shoot.vy
          shoot.life -= 0.012
          if (shoot.life <= 0 || shoot.x > w + 50 || shoot.y > h + 50) shoot = null
        }
      }
      ctx.globalAlpha = 1
    }
    const loop = (t: number) => {
      draw(t)
      raf = requestAnimationFrame(loop)
    }
    const vis = () => {
      cancelAnimationFrame(raf)
      if (!document.hidden) raf = requestAnimationFrame(loop)
    }
    resize()
    raf = requestAnimationFrame(loop)
    window.addEventListener("resize", resize)
    window.addEventListener("mousemove", onMove, { passive: true })
    document.addEventListener("visibilitychange", vis)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener("resize", resize)
      window.removeEventListener("mousemove", onMove)
      document.removeEventListener("visibilitychange", vis)
    }
  }, [])
  return <canvas ref={ref} className="adm-stars" aria-hidden />
}

/* ════════════════════════════════════════════════════════════════ */

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const [email, setEmail] = useState("")
  const isLogin = pathname === "/admin/login"

  const [now, setNow] = useState<Date | null>(null)
  const [online, setOnline] = useState(true)
  const [latency, setLatency] = useState<number | null>(null)
  const [dbState, setDbState] = useState<"checking" | "ok" | "down" | "na">("checking")
  const [uptime, setUptime] = useState(0)
  const [collapsed, setCollapsed] = useState(false)
  const [themeId, setThemeId] = useState("blue")
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [sel, setSel] = useState(0)
  const [toast, setToast] = useState<{ id: number; msg: string } | null>(null)
  const [boot, setBoot] = useState<"done" | "run">("done")
  const [bootPct, setBootPct] = useState(0)
  const [isFull, setIsFull] = useState(false)
  const [focusMode, setFocusMode] = useState(false)

  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const gPending = useRef(false)

  const theme = THEMES.find((t) => t.id === themeId) || THEMES[0]
  const name = email ? email.split("@")[0] : "Commander"

  const say = useCallback((msg: string) => {
    setToast({ id: Date.now(), msg })
  }, [])

  /* ---- auth (same backend call as before) ---- */
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user.email || ""))
  }, [pathname])
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_e, session) => setEmail(session?.user.email || ""))
    return () => data.subscription.unsubscribe()
  }, [])

  async function logout() {
    await supabase.auth.signOut()
    router.push("/admin/login")
  }

  /* ---- restore preferences + boot sequence ---- */
  useEffect(() => {
    const t = lsGet("st-adm-theme")
    if (t && THEMES.some((x) => x.id === t)) setThemeId(t)
    setCollapsed(lsGet("st-adm-collapsed") === "1")
    let seen = false
    try {
      seen = sessionStorage.getItem("st-adm-boot") === "1"
    } catch {}
    if (!seen && window.location.pathname !== "/admin/login") {
      setBoot("run")
      try {
        sessionStorage.setItem("st-adm-boot", "1")
      } catch {}
    }
  }, [])

  useEffect(() => {
    if (boot !== "run") return
    const start = performance.now()
    const id = setInterval(() => {
      const p = Math.min(100, ((performance.now() - start) / 2600) * 100)
      setBootPct(p)
      if (p >= 100) {
        clearInterval(id)
        setTimeout(() => setBoot("done"), 350)
      }
    }, 40)
    return () => clearInterval(id)
  }, [boot])

  /* ---- clock + uptime ---- */
  useEffect(() => {
    setNow(new Date())
    const id = setInterval(() => {
      setNow(new Date())
      setUptime((u) => u + 1)
    }, 1000)
    return () => clearInterval(id)
  }, [])

  /* ---- network + core link health ---- */
  useEffect(() => {
    setOnline(navigator.onLine)
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener("online", on)
    window.addEventListener("offline", off)
    return () => {
      window.removeEventListener("online", on)
      window.removeEventListener("offline", off)
    }
  }, [])

  useEffect(() => {
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL
    if (!base) {
      setDbState("na")
      return
    }
    let dead = false
    const ping = async () => {
      const t0 = performance.now()
      try {
        await fetch(base + "/auth/v1/health", { mode: "no-cors", cache: "no-store" })
        if (dead) return
        setLatency(Math.round(performance.now() - t0))
        setDbState("ok")
      } catch {
        if (dead) return
        setLatency(null)
        setDbState("down")
      }
    }
    ping()
    const id = setInterval(ping, 20000)
    return () => {
      dead = true
      clearInterval(id)
    }
  }, [])

  /* ---- fullscreen state ---- */
  useEffect(() => {
    const f = () => setIsFull(!!document.fullscreenElement)
    document.addEventListener("fullscreenchange", f)
    return () => document.removeEventListener("fullscreenchange", f)
  }, [])

  /* ---- cursor spotlight ---- */
  useEffect(() => {
    const el = rootRef.current
    if (!el) return
    const mv = (e: MouseEvent) => {
      el.style.setProperty("--mx", e.clientX + "px")
      el.style.setProperty("--my", e.clientY + "px")
    }
    window.addEventListener("mousemove", mv, { passive: true })
    return () => window.removeEventListener("mousemove", mv)
  }, [])

  /* ---- toast auto-hide ---- */
  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(null), 2800)
    return () => clearTimeout(id)
  }, [toast])

  /* ---- helpers ---- */
  const go = useCallback(
    (href: string, label?: string) => {
      router.push(href)
      if (label) say("Opening " + label)
    },
    [router, say]
  )

  const toggleFull = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen?.()
    else document.documentElement.requestFullscreen?.()
  }, [])

  const setTheme = useCallback(
    (id: string) => {
      setThemeId(id)
      lsSet("st-adm-theme", id)
      const t = THEMES.find((x) => x.id === id)
      if (t) say("Theme: " + t.name)
    },
    [say]
  )

  const toggleCollapse = useCallback(() => {
    setCollapsed((c) => {
      lsSet("st-adm-collapsed", c ? "0" : "1")
      return !c
    })
  }, [])

  /* ---- command list (palette) ---- */
  const actions: Action[] = useMemo(() => {
    const list: Action[] = NAV.map((n, i) => ({
      id: "nav" + n.href,
      group: "Navigate",
      icon: n.icon,
      label: n.label,
      hint: "Alt+" + (i + 1),
      kw: n.kw,
      run: () => go(n.href, n.label),
    }))
    list.push(
      { id: "site", group: "System", icon: "🌐", label: "Open live website", kw: "view public site", run: () => window.open("/", "_blank") },
      { id: "full", group: "System", icon: "⛶", label: isFull ? "Exit fullscreen" : "Enter fullscreen", hint: "F", kw: "screen", run: toggleFull },
      { id: "focus", group: "System", icon: "🎯", label: focusMode ? "Leave focus mode" : "Focus mode (hide sidebar)", hint: "Shift+F", kw: "distraction zen", run: () => setFocusMode((f) => !f) },
      { id: "collapse", group: "System", icon: "◧", label: collapsed ? "Expand sidebar" : "Collapse sidebar", hint: "[", kw: "menu", run: toggleCollapse },
      { id: "reload", group: "System", icon: "🔄", label: "Reload page", kw: "refresh", run: () => window.location.reload() },
      { id: "logout", group: "System", icon: "⏻", label: "Log out", kw: "sign out exit", run: logout }
    )
    THEMES.forEach((t) => list.push({ id: "theme" + t.id, group: "Theme", icon: "🎨", label: "Theme · " + t.name, kw: "color accent " + t.id, run: () => setTheme(t.id) }))
    return list
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFull, focusMode, collapsed, go, toggleFull, toggleCollapse, setTheme])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
    if (!q.length) return actions
    return actions.filter((a) => {
      const hay = (a.label + " " + (a.kw || "") + " " + a.group).toLowerCase()
      return q.every((w) => hay.includes(w))
    })
  }, [actions, query])

  const closePalette = useCallback(() => {
    setPaletteOpen(false)
    setQuery("")
    setSel(0)
  }, [])

  const runAction = useCallback(
    (a?: Action) => {
      if (!a) return
      closePalette()
      a.run()
    },
    [closePalette]
  )

  /* ---- global hotkeys ---- */
  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (e.target as HTMLElement)?.isContentEditable
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setPaletteOpen((o) => !o)
        setQuery("")
        setSel(0)
        return
      }
      if (e.key === "Escape") {
        if (paletteOpen) closePalette()
        else if (focusMode) setFocusMode(false)
        return
      }
      if (typing || e.ctrlKey || e.metaKey) return
      if (e.altKey && /^[1-9]$/.test(e.key)) {
        const n = NAV[Number(e.key) - 1]
        if (n) {
          e.preventDefault()
          go(n.href, n.label)
        }
        return
      }
      if (e.altKey) return
      if (e.key === "/") {
        e.preventDefault()
        setPaletteOpen(true)
      } else if (e.key === "[") toggleCollapse()
      else if (e.key === "F") setFocusMode((f) => !f)
      else if (e.key === "f") toggleFull()
      else if (e.key.toLowerCase() === "g") {
        gPending.current = true
        setTimeout(() => (gPending.current = false), 900)
      } else if (gPending.current) {
        gPending.current = false
        const map: Record<string, number> = { d: 0, m: 1, b: 2, t: 3, w: 4, s: 5 }
        const i = map[e.key.toLowerCase()]
        if (i !== undefined) go(NAV[i].href, NAV[i].label)
      }
    }
    window.addEventListener("keydown", kd)
    return () => window.removeEventListener("keydown", kd)
  }, [paletteOpen, focusMode, go, toggleCollapse, toggleFull, closePalette])

  useEffect(() => {
    if (paletteOpen) setTimeout(() => inputRef.current?.focus(), 30)
  }, [paletteOpen])
  useEffect(() => setSel(0), [query])

  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : !!pathname?.startsWith(href))
  const current = NAV.find((n) => isActive(n.href))

  const hh = now ? now.getHours() : 12
  const greet = hh < 5 ? "Burning the midnight oil" : hh < 12 ? "Good morning" : hh < 17 ? "Good afternoon" : hh < 21 ? "Good evening" : "Good night"
  const fmtUp = (s: number) => {
    const m = Math.floor(s / 60)
    const sec = s % 60
    return String(m).padStart(2, "0") + ":" + String(sec).padStart(2, "0")
  }

  const styleVars = { "--rgb": theme.rgb, "--ac": theme.a, "--ac2": theme.b } as React.CSSProperties

  /* ───────────── login view ───────────── */
  if (isLogin) {
    return (
      <div className="adm adm-login" ref={rootRef} style={styleVars}>
        <style>{CSS}</style>
        <Starfield />
        <div className="adm-spot" aria-hidden />
        <div className="adm-scan" aria-hidden />
        <div className="adm-content">{children}</div>
      </div>
    )
  }

  const coreColor = dbState === "ok" ? (latency !== null && latency > 600 ? "warn" : "good") : dbState === "down" ? "bad" : "dim"

  return (
    <div className={"adm" + (collapsed ? " is-collapsed" : "") + (focusMode ? " is-focus" : "")} ref={rootRef} style={styleVars}>
      <style>{CSS}</style>
      <Starfield />
      <div className="adm-spot" aria-hidden />
      <div className="adm-scan" aria-hidden />
      <i className="hud-c tl" aria-hidden />
      <i className="hud-c tr" aria-hidden />
      <i className="hud-c bl" aria-hidden />
      <i className="hud-c br" aria-hidden />

      {/* ───── boot overlay ───── */}
      {boot === "run" && (
        <div className="adm-boot" onClick={() => setBoot("done")}>
          <div className="boot-reactor">
            <span />
            <span />
            <span />
            <b>ST</b>
          </div>
          <div className="boot-title">
            SHIVAY<em>TECH</em> · F.R.I.D.A.Y
          </div>
          <ul className="boot-log">
            {[
              "Initialising core systems",
              "Establishing secure link",
              "Verifying operator session",
              "Loading modules  6 / 6",
              "All systems nominal",
            ].map((l, i) => (
              <li key={l} className={bootPct > i * 20 ? "on" : ""}>
                <i /> {l}
              </li>
            ))}
          </ul>
          <div className="boot-bar">
            <span style={{ width: bootPct + "%" }} />
          </div>
          <small>click to skip</small>
        </div>
      )}

      {/* ───── sidebar ───── */}
      <aside className="adm-side">
        <div className="adm-brandrow">
          <div className="reactor" aria-hidden>
            <span />
            <span />
            <b />
          </div>
          <div className="adm-brand">
            Shivay<span>Tech</span>
            <small>Command Deck</small>
          </div>
        </div>

        <nav className="adm-nav">
          {NAV.map((n, i) => (
            <Link key={n.href} href={n.href} title={n.label + "  (Alt+" + (i + 1) + ")"} className={isActive(n.href) ? "on" : ""}>
              <span className="ni">{n.icon}</span>
              <span className="nl">{n.label}</span>
              <kbd>{i + 1}</kbd>
            </Link>
          ))}
        </nav>

        <div className="adm-foot">
          <div className="adm-user">
            <div className="av">{(name[0] || "S").toUpperCase()}</div>
            <div className="who">
              <b>{name}</b>
              <span>Administrator</span>
            </div>
          </div>
          <Link href="/" target="_blank" className="adm-site">
            <span>↗</span>
            <i>View website</i>
          </Link>
          <button onClick={logout} className="adm-out">
            <span>⏻</span>
            <i>Log out</i>
          </button>
          <button className="adm-collapse" onClick={toggleCollapse} aria-label="Collapse sidebar">
            {collapsed ? "»" : "«"}
          </button>
        </div>
      </aside>

      {/* ───── main column ───── */}
      <div className="adm-body">
        <header className="adm-top">
          <div className="adm-mbrand">
            Shivay<span>Tech</span>
          </div>
          <div className="crumb">
            <span className="dot" />
            <span>ROOT</span>
            <em>/</em>
            <b>{current ? current.label : "Admin"}</b>
          </div>

          <button className="adm-search" onClick={() => setPaletteOpen(true)}>
            <span>⌕</span>
            <i>Search or run a command…</i>
            <kbd>Ctrl K</kbd>
          </button>

          <div className="adm-chips">
            <div className={"chip " + (online ? "good" : "bad")} title="Network">
              <i /> NET <b>{online ? "ONLINE" : "OFFLINE"}</b>
            </div>
            <div className={"chip " + coreColor} title="Backend link (Supabase)">
              <i /> CORE <b>{dbState === "ok" && latency !== null ? latency + "ms" : dbState === "down" ? "DOWN" : dbState === "na" ? "—" : "…"}</b>
            </div>
            <div className={"chip " + (email ? "good" : "warn")} title="Session">
              <i /> AUTH <b>{email ? "SECURE" : "…"}</b>
            </div>
            <div className="chip dim" title="Time on this session">
              <i /> UP <b>{fmtUp(uptime)}</b>
            </div>
          </div>

          <div className="adm-clock">
            <b>{now ? now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true }) : "--:--:--"}</b>
            <span>{now ? now.toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short", year: "numeric" }) : ""}</span>
          </div>

          <div className="adm-tools">
            <div className="themes" role="group" aria-label="Theme">
              {THEMES.map((t) => (
                <button key={t.id} className={"sw" + (t.id === themeId ? " on" : "")} title={t.name} aria-label={t.name} onClick={() => setTheme(t.id)} style={{ background: "linear-gradient(135deg," + t.a + "," + t.b + ")" }} />
              ))}
            </div>
            <button className="tool" onClick={toggleFull} title="Fullscreen (F)" aria-label="Fullscreen">
              {isFull ? "🗗" : "⛶"}
            </button>
            <button className="tool" onClick={() => setFocusMode((f) => !f)} title="Focus mode (Shift+F)" aria-label="Focus mode">
              🎯
            </button>
          </div>
        </header>

        <div className="adm-greet">
          <h2>
            {greet}, <span>{name}</span>.
          </h2>
          <p>
            All systems {online && dbState !== "down" ? "nominal" : "degraded"}. Press <kbd>Ctrl K</kbd> for commands.
          </p>
        </div>

        <div className="adm-content adm-page" key={pathname}>
          {children}
        </div>
      </div>

      {/* ───── toast ───── */}
      {toast && (
        <div className="adm-toast" key={toast.id}>
          <i /> {toast.msg}
        </div>
      )}

      {/* ───── command palette ───── */}
      {paletteOpen && (
        <div className="pal-back" onMouseDown={closePalette}>
          <div className="pal" onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-label="Command palette">
            <div className="pal-in">
              <span>⌕</span>
              <input
                ref={inputRef}
                value={query}
                placeholder="Type a page or command…  (try “blog”, “theme”, “logout”)"
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault()
                    setSel((s) => Math.min(results.length - 1, s + 1))
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault()
                    setSel((s) => Math.max(0, s - 1))
                  } else if (e.key === "Enter") {
                    e.preventDefault()
                    runAction(results[sel])
                  }
                }}
              />
              <kbd>esc</kbd>
            </div>
            <div className="pal-list">
              {results.length === 0 && <p className="pal-empty">No command matches “{query}”.</p>}
              {results.map((a, i) => (
                <button key={a.id} className={"pal-row" + (i === sel ? " on" : "")} onMouseEnter={() => setSel(i)} onClick={() => runAction(a)}>
                  <span className="pi">{a.icon}</span>
                  <span className="pl">{a.label}</span>
                  <em>{a.group}</em>
                  {a.hint && <kbd>{a.hint}</kbd>}
                </button>
              ))}
            </div>
            <div className="pal-foot">
              <span>↑↓ navigate</span>
              <span>↵ run</span>
              <span>g then d/m/b/t/w/s — jump</span>
              <span>/ — open</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/* ════════════════════════════════════════════════════════════════ */

const CSS = `
/* neutralise site-wide styles that target bare tags (header, section, aside, nav...) */
.adm :where(header,section,article,aside,nav,main,figure,footer){
  position:static;display:block;float:none;inset:auto;width:auto;height:auto;min-width:0;min-height:0;max-width:none;
  margin:0;padding:0;border:0;background:none;box-shadow:none;transform:none;z-index:auto;opacity:1;overflow:visible;
  backdrop-filter:none;filter:none;
}
.adm{
  --rgb:96,165,250;--ac:#60a5fa;--ac2:#a78bfa;
  --line:rgba(var(--rgb),.2);--mx:50vw;--my:30vh;--sw:256px;
  position:relative;min-height:100vh;display:grid;grid-template-columns:var(--sw) minmax(0,1fr);color:#e2e8f0;
  background:
    radial-gradient(900px 500px at 85% -5%,rgba(37,99,235,.2),transparent 60%),
    radial-gradient(700px 500px at -10% 105%,rgba(124,58,237,.15),transparent 60%),
    #000;
  transition:grid-template-columns .35s cubic-bezier(.4,0,.2,1);
}
.adm.is-collapsed{--sw:78px}
.adm.is-focus{--sw:0px}
.adm.is-focus .adm-side{transform:translateX(-110%);opacity:0;pointer-events:none}
.adm.adm-login{display:flex;align-items:center;justify-content:center;padding:24px}
.adm kbd{font:inherit;font-size:10.5px;font-weight:700;padding:2px 6px;border-radius:6px;color:var(--ac);background:rgba(var(--rgb),.1);border:1px solid rgba(var(--rgb),.3)}

/* ---------- ambient layers ---------- */
.adm-stars{position:fixed;inset:0;z-index:0;pointer-events:none}
.adm-spot{position:fixed;inset:0;z-index:0;pointer-events:none;
  background:radial-gradient(520px circle at var(--mx) var(--my),rgba(var(--rgb),.09),transparent 65%)}
.adm-scan{position:fixed;inset:0;z-index:60;pointer-events:none;opacity:.5;
  background:repeating-linear-gradient(0deg,rgba(255,255,255,.012) 0 1px,transparent 1px 3px)}
.hud-c{position:fixed;z-index:61;width:22px;height:22px;pointer-events:none;border:0 solid rgba(var(--rgb),.55)}
.hud-c.tl{top:8px;left:8px;border-top-width:2px;border-left-width:2px}
.hud-c.tr{top:8px;right:8px;border-top-width:2px;border-right-width:2px}
.hud-c.bl{bottom:8px;left:8px;border-bottom-width:2px;border-left-width:2px}
.hud-c.br{bottom:8px;right:8px;border-bottom-width:2px;border-right-width:2px}

.adm-content{min-width:0}
.adm-side,.adm-body{position:relative;z-index:2}

/* ---------- sidebar ---------- */
.adm-side{
  grid-column:1;grid-row:1;position:sticky;top:0;height:100vh;box-sizing:border-box;padding:20px 14px;overflow:hidden;
  display:flex;flex-direction:column;gap:6px;
  border-right:1px solid var(--line);
  background:linear-gradient(180deg,rgba(8,14,32,.9),rgba(2,5,14,.94));
  backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);
  transition:transform .35s,opacity .3s;
}
.adm-side::after{content:"";position:absolute;top:0;right:-1px;width:1px;height:100%;
  background:linear-gradient(180deg,transparent,var(--ac),transparent);opacity:.55}
.adm-brandrow{display:flex;align-items:center;gap:12px;margin:0 6px 20px;min-height:44px}
.reactor{position:relative;flex:0 0 40px;width:40px;height:40px;border-radius:50%;display:grid;place-items:center}
.reactor span{position:absolute;inset:0;border-radius:50%;border:2px solid transparent;border-top-color:var(--ac);border-bottom-color:var(--ac2);animation:spin 5s linear infinite}
.reactor span+span{inset:6px;animation-duration:3s;animation-direction:reverse;border-top-color:var(--ac2);border-bottom-color:var(--ac)}
.reactor b{width:12px;height:12px;border-radius:50%;background:#fff;box-shadow:0 0 14px 4px rgba(var(--rgb),.9),0 0 34px 8px rgba(var(--rgb),.45);animation:pulse 2.4s ease-in-out infinite}
.adm-brand{font-size:19px;font-weight:800;letter-spacing:-.02em;color:#f8fafc;white-space:nowrap;line-height:1.1}
.adm-brand span{background:linear-gradient(100deg,var(--ac),var(--ac2));-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
.adm-brand small{display:block;margin-top:3px;font-size:9.5px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:#64748b}

.adm-nav{display:flex;flex-direction:column;gap:4px}
.adm-nav a{
  position:relative;display:flex;align-items:center;gap:11px;padding:10px 12px;border-radius:12px;white-space:nowrap;
  font-size:14px;font-weight:600;color:#a5b4cc;text-decoration:none;
  border:1px solid transparent;transition:background .2s,color .2s,border-color .2s,box-shadow .2s,transform .2s;
}
.adm-nav a .ni{flex:0 0 22px;text-align:center;font-size:16px}
.adm-nav a .nl{flex:1}
.adm-nav a kbd{opacity:0;transition:opacity .2s}
.adm-nav a:hover{color:#fff;background:rgba(var(--rgb),.12);transform:translateX(3px)}
.adm-nav a:hover kbd{opacity:1}
.adm-nav a.on{
  color:#fff;border-color:rgba(var(--rgb),.5);
  background:linear-gradient(135deg,rgba(var(--rgb),.38),rgba(var(--rgb),.1));
  box-shadow:0 0 24px rgba(var(--rgb),.28),inset 0 0 18px rgba(var(--rgb),.1);
}
.adm-nav a.on::before{content:"";position:absolute;left:-15px;top:22%;height:56%;width:3px;border-radius:0 3px 3px 0;background:var(--ac);box-shadow:0 0 12px var(--ac)}

.adm-foot{margin-top:auto;display:flex;flex-direction:column;gap:8px}
.adm-user{display:flex;align-items:center;gap:10px;padding:10px;border-radius:14px;border:1px solid var(--line);background:rgba(var(--rgb),.06)}
.adm-user .av{flex:0 0 34px;height:34px;border-radius:50%;display:grid;place-items:center;font-weight:800;color:#fff;background:linear-gradient(135deg,var(--ac),var(--ac2));box-shadow:0 0 16px rgba(var(--rgb),.5)}
.adm-user .who{min-width:0;display:flex;flex-direction:column;line-height:1.25}
.adm-user .who b{font-size:13px;color:#f1f5f9;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.adm-user .who span{font-size:10.5px;color:#64748b;letter-spacing:.08em;text-transform:uppercase}
.adm-site{display:flex;align-items:center;gap:10px;font-size:13px;font-weight:600;color:var(--ac);text-decoration:none;padding:8px 12px;border-radius:10px;white-space:nowrap}
.adm-site span{flex:0 0 22px;text-align:center}
.adm-site i{font-style:normal}
.adm-site:hover{color:#fff;background:rgba(var(--rgb),.1)}
.adm-out{
  display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;font:inherit;font-size:14px;font-weight:700;cursor:pointer;white-space:nowrap;
  color:#fecaca;background:rgba(220,38,38,.12);border:1px solid rgba(248,113,113,.4);
  transition:background .2s,border-color .2s,box-shadow .2s;
}
.adm-out span{flex:0 0 22px;text-align:center}
.adm-out i{font-style:normal}
.adm-out:hover{background:rgba(220,38,38,.25);border-color:rgba(248,113,113,.7);box-shadow:0 0 20px rgba(220,38,38,.25)}
.adm-collapse{padding:6px;border-radius:10px;font:inherit;font-size:16px;font-weight:800;cursor:pointer;color:#64748b;background:transparent;border:1px dashed rgba(var(--rgb),.25);transition:color .2s,border-color .2s}
.adm-collapse:hover{color:var(--ac);border-color:var(--ac)}

.is-collapsed .adm-brand,.is-collapsed .adm-nav .nl,.is-collapsed .adm-nav kbd,.is-collapsed .adm-user .who,.is-collapsed .adm-site i,.is-collapsed .adm-out i{display:none}
.is-collapsed .adm-brandrow{justify-content:center;margin:0 0 20px}
.is-collapsed .adm-nav a,.is-collapsed .adm-site,.is-collapsed .adm-out{justify-content:center;padding-left:0;padding-right:0}
.is-collapsed .adm-user{justify-content:center;padding:8px 0}
.is-collapsed .adm-nav a.on::before{left:-14px}

/* ---------- top bar ---------- */
.adm-body{grid-column:2;grid-row:1;display:flex;flex-direction:column;min-width:0}
.adm-top{
  position:sticky;top:0;z-index:20;display:flex;align-items:center;gap:14px;flex-wrap:wrap;
  padding:12px clamp(16px,3vw,44px);
  border-bottom:1px solid var(--line);
  background:rgba(2,5,14,.72);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);
}
.adm-mbrand{display:none;font-weight:800;font-size:17px;color:#f8fafc}
.adm-mbrand span{background:linear-gradient(100deg,var(--ac),var(--ac2));-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
.crumb{display:flex;align-items:center;gap:8px;font-size:12px;font-weight:700;letter-spacing:.14em;color:#64748b;white-space:nowrap}
.crumb b{color:#f1f5f9;letter-spacing:.06em}
.crumb em{font-style:normal;color:rgba(var(--rgb),.5)}
.crumb .dot{width:7px;height:7px;border-radius:50%;background:var(--ac);box-shadow:0 0 10px var(--ac);animation:pulse 2s ease-in-out infinite}

.adm-search{
  flex:1 1 220px;max-width:380px;display:flex;align-items:center;gap:10px;padding:9px 12px;border-radius:12px;cursor:pointer;
  font:inherit;font-size:13.5px;color:#64748b;text-align:left;
  background:rgba(8,14,32,.8);border:1px solid rgba(var(--rgb),.25);transition:border-color .2s,box-shadow .2s;
}
.adm-search span{color:var(--ac);font-size:16px}
.adm-search i{font-style:normal;flex:1}
.adm-search:hover{border-color:var(--ac);box-shadow:0 0 22px rgba(var(--rgb),.22)}

.adm-chips{display:flex;gap:8px;margin-left:auto;flex-wrap:wrap}
.chip{display:flex;align-items:center;gap:6px;padding:5px 10px;border-radius:999px;font-size:10.5px;font-weight:700;letter-spacing:.1em;color:#64748b;border:1px solid rgba(100,116,139,.3);background:rgba(8,14,32,.6);white-space:nowrap}
.chip i{width:6px;height:6px;border-radius:50%;background:#64748b}
.chip b{color:#cbd5e1;letter-spacing:.04em}
.chip.good{border-color:rgba(52,211,153,.4)}.chip.good i{background:#34d399;box-shadow:0 0 8px #34d399;animation:pulse 2s infinite}.chip.good b{color:#6ee7b7}
.chip.warn{border-color:rgba(251,191,36,.4)}.chip.warn i{background:#fbbf24;box-shadow:0 0 8px #fbbf24}.chip.warn b{color:#fcd34d}
.chip.bad{border-color:rgba(248,113,113,.5)}.chip.bad i{background:#f87171;box-shadow:0 0 8px #f87171}.chip.bad b{color:#fca5a5}

.adm-clock{display:flex;flex-direction:column;align-items:flex-end;line-height:1.2;font-variant-numeric:tabular-nums}
.adm-clock b{font-size:15px;color:#f8fafc;letter-spacing:.04em}
.adm-clock span{font-size:10.5px;color:#64748b;letter-spacing:.06em}

.adm-tools{display:flex;align-items:center;gap:6px}
.themes{display:flex;gap:5px;padding:4px 6px;border-radius:999px;border:1px solid var(--line);background:rgba(8,14,32,.6)}
.adm .themes .sw{width:16px;height:16px;padding:0;border-radius:50%;cursor:pointer;border:2px solid transparent;transition:transform .2s,border-color .2s}
.adm .themes .sw:hover{transform:scale(1.2)}
.adm .themes .sw.on{border-color:#fff;box-shadow:0 0 10px rgba(var(--rgb),.8)}
.adm .tool{width:34px;height:34px;border-radius:10px;cursor:pointer;font-size:15px;color:#cbd5e1;background:rgba(8,14,32,.8);border:1px solid rgba(var(--rgb),.25);transition:border-color .2s,box-shadow .2s,transform .2s}
.adm .tool:hover{border-color:var(--ac);box-shadow:0 0 16px rgba(var(--rgb),.3);transform:translateY(-1px)}

.adm-greet{padding:22px clamp(16px,3vw,44px) 0}
.adm-greet h2{margin:0;font-size:clamp(20px,2.4vw,28px);font-weight:800;letter-spacing:-.02em;color:#f8fafc}
.adm-greet h2 span{background:linear-gradient(100deg,var(--ac),var(--ac2));-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;text-transform:capitalize}
.adm-greet p{margin:6px 0 0;font-size:13px;color:#64748b}
.adm-page{animation:pageIn .45s cubic-bezier(.2,.7,.2,1) both}

/* ---------- page content (re-themes the existing admin pages) ---------- */
.adm-content main{
  background:transparent!important;color:inherit!important;min-height:0!important;
  padding:20px clamp(16px,3vw,44px) 90px!important;
}
.adm-content main > a:first-child[href="/admin"]{display:none}
.adm-content h1,.adm-content h2,.adm-content h3{color:#f8fafc;letter-spacing:-.02em}
.adm-content a{color:var(--ac)}
.adm-content a[style*="border"]{border-color:rgba(var(--rgb),.3)!important;border-radius:10px}
.adm-content label{color:#dbeafe}
.adm-content p{color:#cbd5e1}

.adm-content input:not([type=checkbox]):not([type=file]),
.adm-content select,
.adm-content textarea{
  background:rgba(8,14,32,.85)!important;color:#fff!important;
  border:1px solid rgba(var(--rgb),.25)!important;border-radius:12px!important;
  font:inherit;font-size:14.5px;outline:none;transition:border-color .25s,box-shadow .25s;
}
.adm-content input::placeholder,.adm-content textarea::placeholder{color:#4f5b75}
.adm-content input:focus,.adm-content select:focus,.adm-content textarea:focus{
  border-color:var(--ac)!important;box-shadow:0 0 0 4px rgba(var(--rgb),.16),0 0 24px rgba(var(--rgb),.2);
}
.adm-content select option{background:#0b1224;color:#fff}
.adm-content input[type=file]{color:#a1a1aa}
.adm-content input[type=file]::file-selector-button{
  margin-right:12px;padding:8px 14px;border-radius:10px;cursor:pointer;font:inherit;font-weight:700;
  color:#dbeafe;background:rgba(var(--rgb),.22);border:1px solid rgba(var(--rgb),.4);
}
.adm-content input[type=checkbox]{accent-color:var(--ac);width:16px;height:16px}

.adm-content button{
  background:rgba(8,14,32,.85)!important;color:#dbeafe!important;
  border:1px solid rgba(var(--rgb),.3)!important;border-radius:10px!important;
  font:inherit;font-size:14px;font-weight:600;cursor:pointer;transition:border-color .2s,box-shadow .2s,transform .2s;
}
.adm-content button:hover{border-color:var(--ac)!important;box-shadow:0 0 18px rgba(var(--rgb),.25)}
.adm-content button:active{transform:scale(.97)}
.adm-content button[style*="black"]{
  background:linear-gradient(135deg,var(--ac2),var(--ac))!important;color:#fff!important;
  border-color:transparent!important;font-weight:700;box-shadow:0 8px 28px rgba(var(--rgb),.4);
}
.adm-content button[style*="crimson"]{
  background:rgba(220,38,38,.15)!important;color:#fecaca!important;border-color:rgba(248,113,113,.5)!important;
}
.adm-content button:disabled{opacity:.6;cursor:wait}

/* list rows and message cards */
.adm-content div{border-color:var(--line)!important}
.adm-content div[style*="border"]{background:rgba(11,18,38,.62);border-radius:14px;backdrop-filter:blur(6px);transition:border-color .2s,box-shadow .2s,transform .2s}
.adm-content div[style*="border"]:hover{box-shadow:0 0 26px rgba(var(--rgb),.14)}
.adm-content .msg-unread{border-left-color:var(--ac)!important}

/* ---------- login ---------- */
.adm-login .adm-content{position:relative;z-index:2;width:100%;max-width:420px}
.adm-login main{
  position:relative;border:1px solid var(--line);border-radius:24px;padding:36px!important;
  background:linear-gradient(180deg,rgba(11,18,38,.9),rgba(3,7,20,.95))!important;
  backdrop-filter:blur(16px);
  box-shadow:0 30px 90px rgba(0,0,0,.55),0 0 70px rgba(var(--rgb),.2);
  animation:pageIn .6s both;
}
.adm-login main::before{content:"";position:absolute;inset:-1px;border-radius:24px;padding:1px;pointer-events:none;
  background:conic-gradient(from var(--ang,0deg),transparent 0 70%,var(--ac) 85%,transparent 100%);
  -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;
  animation:ang 5s linear infinite}
@property --ang{syntax:"<angle>";inherits:false;initial-value:0deg}
@keyframes ang{to{--ang:360deg}}

/* ---------- dashboard ---------- */
.dash-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:16px;margin-top:22px}
.adm-content a.dash-card{
  position:relative;overflow:hidden;display:block;padding:20px;border-radius:18px;text-decoration:none;color:#fff;
  border:1px solid var(--line);background:linear-gradient(180deg,rgba(11,18,38,.85),rgba(3,7,20,.92));
  transition:transform .25s,border-color .25s,box-shadow .25s;
}
.adm-content a.dash-card::after{content:"";position:absolute;top:0;left:-60%;width:40%;height:100%;
  background:linear-gradient(100deg,transparent,rgba(var(--rgb),.14),transparent);transform:skewX(-18deg);transition:left .7s}
.adm-content a.dash-card:hover::after{left:130%}
.adm-content a.dash-card:hover{transform:translateY(-4px);border-color:rgba(var(--rgb),.7);box-shadow:0 0 34px rgba(var(--rgb),.3)}
.dash-top{display:flex;justify-content:space-between;align-items:center;font-size:13px;font-weight:700;color:var(--ac)}
.dash-n{margin:14px 0 4px;font-size:38px;font-weight:800;letter-spacing:-.03em;
  background:linear-gradient(180deg,#fff,var(--ac));-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
.dash-note{font-size:12.5px;font-weight:600;color:#64748b}
.dash-note.hot{color:#6ee7b7}

/* ---------- toast ---------- */
.adm-toast{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:90;display:flex;align-items:center;gap:10px;padding:10px 18px;border-radius:999px;
  font-size:13px;font-weight:600;color:#e0ecff;background:rgba(8,14,32,.94);border:1px solid rgba(var(--rgb),.5);box-shadow:0 0 30px rgba(var(--rgb),.3);animation:toast .35s cubic-bezier(.2,.8,.2,1) both}
.adm-toast i{width:7px;height:7px;border-radius:50%;background:var(--ac);box-shadow:0 0 10px var(--ac)}

/* ---------- command palette ---------- */
.pal-back{position:fixed;inset:0;z-index:100;display:flex;justify-content:center;align-items:flex-start;padding:12vh 16px 16px;background:rgba(0,0,6,.62);backdrop-filter:blur(6px);animation:fade .2s both}
.pal{width:100%;max-width:580px;border-radius:20px;overflow:hidden;border:1px solid rgba(var(--rgb),.45);
  background:linear-gradient(180deg,rgba(11,18,38,.98),rgba(3,7,20,.99));box-shadow:0 40px 110px rgba(0,0,0,.7),0 0 80px rgba(var(--rgb),.22);animation:pageIn .3s cubic-bezier(.2,.8,.2,1) both}
.pal-in{display:flex;align-items:center;gap:12px;padding:14px 16px;border-bottom:1px solid var(--line)}
.pal-in span{font-size:19px;color:var(--ac)}
.pal-in input{flex:1;background:transparent;border:0;outline:0;color:#fff;font:inherit;font-size:15.5px}
.pal-in input::placeholder{color:#4f5b75}
.pal-list{max-height:min(52vh,420px);overflow-y:auto;padding:8px}
.pal-empty{margin:0;padding:22px;text-align:center;font-size:13.5px;color:#64748b}
.adm .pal-row{width:100%;display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:12px;cursor:pointer;font:inherit;font-size:14px;color:#cbd5e1;text-align:left;background:transparent;border:1px solid transparent}
.adm .pal-row .pi{flex:0 0 24px;text-align:center;font-size:16px}
.adm .pal-row .pl{flex:1;font-weight:600}
.adm .pal-row em{font-style:normal;font-size:10.5px;letter-spacing:.1em;text-transform:uppercase;color:#64748b}
.adm .pal-row.on{color:#fff;background:linear-gradient(135deg,rgba(var(--rgb),.3),rgba(var(--rgb),.08));border-color:rgba(var(--rgb),.45)}
.pal-foot{display:flex;gap:16px;flex-wrap:wrap;padding:10px 16px;border-top:1px solid var(--line);font-size:11px;color:#64748b}

/* ---------- boot sequence ---------- */
.adm-boot{position:fixed;inset:0;z-index:200;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;cursor:pointer;
  background:radial-gradient(circle at 50% 40%,rgba(var(--rgb),.14),#000 62%);animation:fade .3s both}
.boot-reactor{position:relative;width:120px;height:120px;display:grid;place-items:center}
.boot-reactor span{position:absolute;inset:0;border-radius:50%;border:2px solid transparent;border-top-color:var(--ac);border-right-color:var(--ac);animation:spin 2.2s linear infinite;filter:drop-shadow(0 0 8px var(--ac))}
.boot-reactor span:nth-child(2){inset:14px;border-top-color:var(--ac2);border-right-color:transparent;border-left-color:var(--ac2);animation-duration:1.5s;animation-direction:reverse}
.boot-reactor span:nth-child(3){inset:28px;border-color:rgba(var(--rgb),.4);border-style:dashed;animation-duration:7s}
.boot-reactor b{font-size:26px;font-weight:800;color:#fff;text-shadow:0 0 18px var(--ac),0 0 40px var(--ac)}
.boot-title{font-size:clamp(18px,3vw,26px);font-weight:800;letter-spacing:.28em;color:#f8fafc}
.boot-title em{font-style:normal;color:var(--ac)}
.boot-log{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:7px;min-width:min(86vw,320px);font-size:12.5px;letter-spacing:.06em;color:#475569}
.boot-log li{display:flex;align-items:center;gap:10px;opacity:.35;transition:opacity .3s,color .3s}
.boot-log li i{width:7px;height:7px;border-radius:50%;background:#334155;transition:background .3s,box-shadow .3s}
.boot-log li.on{opacity:1;color:#bfd7ff}
.boot-log li.on i{background:var(--ac);box-shadow:0 0 10px var(--ac)}
.boot-bar{width:min(86vw,320px);height:3px;border-radius:3px;background:rgba(var(--rgb),.15);overflow:hidden}
.boot-bar span{display:block;height:100%;background:linear-gradient(90deg,var(--ac2),var(--ac));box-shadow:0 0 14px var(--ac)}
.adm-boot small{font-size:10.5px;letter-spacing:.16em;text-transform:uppercase;color:#334155}

/* ---------- keyframes ---------- */
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes pulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.7;transform:scale(.92)}}
@keyframes pageIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes fade{from{opacity:0}to{opacity:1}}
@keyframes toast{from{opacity:0;transform:translate(-50%,14px)}to{opacity:1;transform:translate(-50%,0)}}

/* ---------- laptops ---------- */
@media (max-width:1280px){.adm-chips .chip:nth-child(n+3){display:none}}
@media (max-width:1100px){.adm-chips{display:none}.adm-search{margin-left:auto}}

/* ---------- phones and tablets ---------- */
@media (max-width:900px){
  .adm{grid-template-columns:1fr}
  .adm.is-collapsed,.adm.is-focus{--sw:0px}
  .adm-body{grid-column:1}
  .adm-side{
    position:fixed;top:auto;left:0;right:0;bottom:0;height:auto;z-index:50;flex-direction:row;padding:6px 8px calc(6px + env(safe-area-inset-bottom,0px));
    border-right:0;border-top:1px solid var(--line);
  }
  .adm-side::after,.adm-brandrow,.adm-foot,.adm-nav a kbd{display:none}
  .adm-nav{flex-direction:row;flex:1;justify-content:space-around;overflow-x:auto;gap:2px}
  .adm-nav a{flex-direction:column;gap:2px;padding:6px 10px;font-size:10px;border-radius:10px}
  .adm-nav a .nl{flex:none}
  .adm-nav a:hover{transform:none}
  .adm-nav a.on::before{display:none}
  .adm.is-focus .adm-side{transform:translateY(120%)}
  .adm-mbrand{display:block}
  .crumb,.adm-clock,.themes{display:none}
  .adm-top{gap:10px;padding:10px 14px}
  .adm-search{flex:1;max-width:none}
  .adm-search kbd{display:none}
  .adm-greet{padding:16px 16px 0}
  .adm-greet p{display:none}
  .adm-content main{padding-bottom:110px!important}
  .hud-c{display:none}
}
@media (prefers-reduced-motion:reduce){
  .adm *,.adm *::before,.adm *::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}
}
`