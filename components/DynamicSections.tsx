"use client"
import { useEffect, useState } from "react"
import { supabase } from "../lib/supabase"

type Item = { title: string; text: string }
type Section = {
  id: string
  type: "text" | "image_text" | "cards" | "faq" | "cta"
  title: string | null
  body: string | null
  image_url: string | null
  button_text: string | null
  button_link: string | null
  items: Item[] | null
}

function safeHref(link: string | null) {
  if (!link) return null
  const l = link.trim()
  return l.startsWith("/") || l.startsWith("https://") || l.startsWith("http://") ? l : null
}

const wrap = { maxWidth: 1100, margin: "0 auto", padding: "40px 24px" } as const
const border = "1px solid rgba(128,128,128,0.35)"

function Block({ s }: { s: Section }) {
  const href = safeHref(s.button_link)

  if (s.type === "text") {
    return (
      <section style={wrap}>
        {s.title && <h2 style={{ fontSize: 30, fontWeight: 700, marginBottom: 12 }}>{s.title}</h2>}
        {s.body && <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.8, fontSize: 18 }}>{s.body}</p>}
      </section>
    )
  }

  if (s.type === "image_text") {
    return (
      <section style={{ ...wrap, display: "flex", gap: 32, flexWrap: "wrap", alignItems: "center" }}>
        {s.image_url && (
          <img
            src={s.image_url}
            alt={s.title || ""}
            style={{ flex: "1 1 320px", maxWidth: "100%", borderRadius: 12, objectFit: "cover" }}
          />
        )}
        <div style={{ flex: "1 1 320px" }}>
          {s.title && <h2 style={{ fontSize: 30, fontWeight: 700, marginBottom: 12 }}>{s.title}</h2>}
          {s.body && <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.8, fontSize: 18 }}>{s.body}</p>}
          {href && s.button_text && (
            <a href={href} style={{ display: "inline-block", marginTop: 16, padding: "10px 20px", border, borderRadius: 8 }}>
              {s.button_text}
            </a>
          )}
        </div>
      </section>
    )
  }

  if (s.type === "cards") {
    return (
      <section style={wrap}>
        {s.title && <h2 style={{ fontSize: 30, fontWeight: 700, marginBottom: 8 }}>{s.title}</h2>}
        {s.body && <p style={{ lineHeight: 1.8, fontSize: 18, marginBottom: 20 }}>{s.body}</p>}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 20 }}>
          {(s.items || []).map((item, i) => (
            <div key={i} style={{ border, borderRadius: 12, padding: 18 }}>
              <h3 style={{ fontWeight: 600, fontSize: 18, marginBottom: 6 }}>{item.title}</h3>
              <p style={{ lineHeight: 1.6, opacity: 0.85 }}>{item.text}</p>
            </div>
          ))}
        </div>
      </section>
    )
  }

  if (s.type === "faq") {
    return (
      <section style={{ ...wrap, maxWidth: 800 }}>
        {s.title && <h2 style={{ fontSize: 30, fontWeight: 700, marginBottom: 16 }}>{s.title}</h2>}
        {(s.items || []).map((item, i) => (
          <details key={i} style={{ border, borderRadius: 10, padding: "12px 16px", marginBottom: 10 }}>
            <summary style={{ cursor: "pointer", fontWeight: 600 }}>{item.title}</summary>
            <p style={{ marginTop: 10, lineHeight: 1.7, opacity: 0.9 }}>{item.text}</p>
          </details>
        ))}
      </section>
    )
  }

  // cta
  return (
    <section style={{ ...wrap, textAlign: "center" }}>
      {s.title && <h2 style={{ fontSize: 32, fontWeight: 700, marginBottom: 12 }}>{s.title}</h2>}
      {s.body && <p style={{ lineHeight: 1.8, fontSize: 18, marginBottom: 20 }}>{s.body}</p>}
      {href && s.button_text && (
        <a href={href} style={{ display: "inline-block", padding: "12px 28px", border, borderRadius: 999, fontWeight: 600 }}>
          {s.button_text}
        </a>
      )}
    </section>
  )
}

export default function DynamicSections({ page }: { page: string }) {
  const [sections, setSections] = useState<Section[]>([])

  useEffect(() => {
    async function load() {
      const { data, error } = await supabase
        .from("sections")
        .select("*")
        .eq("page", page)
        .eq("visible", true)
        .order("sort_order", { ascending: true })
      if (error) console.error(error.message)
      else setSections((data as Section[]) || [])
    }
    load()
  }, [page])

  return (
    <>
      {sections.map((s) => (
        <Block key={s.id} s={s} />
      ))}
    </>
  )
}