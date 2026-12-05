"use client"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { supabase } from "../../lib/supabase"

type Counts = {
  messages: number
  unread: number
  posts: number
  templates: number
  daily: number
  sections: number
}

const head = { count: "exact" as const, head: true }

export default function AdminHome() {
  const router = useRouter()
  const [checking, setChecking] = useState(true)
  const [c, setC] = useState<Counts | null>(null)

  useEffect(() => {
    async function init() {
      const { data } = await supabase.auth.getSession()
      if (!data.session) {
        router.push("/admin/login")
        return
      }
      setChecking(false)

      const [m, u, p, t, d, s] = await Promise.all([
        supabase.from("messages").select("id", head),
        supabase.from("messages").select("id", head).eq("is_read", false),
        supabase.from("posts").select("id", head),
        supabase.from("templates").select("id", head),
        supabase.from("daily_work").select("id", head),
        supabase.from("sections").select("id", head),
      ])

      setC({
        messages: m.count ?? 0,
        unread: u.count ?? 0,
        posts: p.count ?? 0,
        templates: t.count ?? 0,
        daily: d.count ?? 0,
        sections: s.count ?? 0,
      })
    }
    init()
  }, [router])

  if (checking) return <main>Checking login...</main>

  const n = (v: number | undefined) => (c ? String(v) : "…")

  const cards = [
    {
      href: "/admin/messages",
      icon: "💬",
      label: "Messages",
      value: n(c?.messages),
      note: c ? (c.unread > 0 ? `${c.unread} unread` : "All read") : "",
      hot: !!c && c.unread > 0,
    },
    { href: "/admin/blog", icon: "📝", label: "Blog posts", value: n(c?.posts), note: "Write and publish", hot: false },
    { href: "/admin/templates", icon: "🧩", label: "Templates", value: n(c?.templates), note: "Showcase and sell", hot: false },
    { href: "/admin/daily-work", icon: "🎬", label: "Daily work", value: n(c?.daily), note: "Photos and videos", hot: false },
    { href: "/admin/sections", icon: "🧱", label: "Custom sections", value: n(c?.sections), note: "Edit page blocks", hot: false },
  ]

  return (
    <main>
      <h1 style={{ fontSize: 30 }}>Dashboard</h1>
      <p>Everything on your website, in one place.</p>

      <div className="dash-grid">
        {cards.map((card) => (
          <Link key={card.href} href={card.href} className="dash-card">
            <div className="dash-top">
              <span>{card.label}</span>
              <span style={{ fontSize: 20 }}>{card.icon}</span>
            </div>
            <div className="dash-n">{card.value}</div>
            <div className={`dash-note ${card.hot ? "hot" : ""}`}>{card.note}</div>
          </Link>
        ))}
      </div>
    </main>
  )
}