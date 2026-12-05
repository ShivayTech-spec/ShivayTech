"use client"
import { useEffect, useState } from "react"
import { supabase } from "../../lib/supabase"

type Template = {
  id: string
  name: string
  category: string | null
  price: string | null
  description: string | null
  preview_url: string | null
  demo_url: string | null
}

export default function TemplatesPage() {
  const [items, setItems] = useState<Template[]>([])
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)
  const [active, setActive] = useState("All")

  useEffect(() => {
    async function load() {
      const { data, error } = await supabase
        .from("templates")
        .select("id, name, category, price, description, preview_url, demo_url")
        .eq("published", true)
        .order("created_at", { ascending: false })
      if (error) setError(error.message)
      else setItems(data || [])
      setLoading(false)
    }
    load()
  }, [])

  const categories = ["All", ...Array.from(new Set(items.map((i) => i.category).filter(Boolean) as string[]))]
  const shown = active === "All" ? items : items.filter((i) => i.category === active)

  return (
    <main style={{ padding: "160px 40px 80px", background: "white", color: "black", minHeight: "60vh" }}>
      <h1 style={{ fontSize: 32, marginBottom: 16 }}>Website Templates</h1>

      {categories.length > 2 && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 24 }}>
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setActive(c)}
              style={{
                padding: "6px 14px",
                borderRadius: 999,
                border: "1px solid #999",
                background: active === c ? "black" : "white",
                color: active === c ? "white" : "black",
              }}
            >
              {c}
            </button>
          ))}
        </div>
      )}

      {error && <p style={{ color: "red" }}>Error: {error}</p>}
      {!loading && items.length === 0 && !error && <p>No templates yet. Please check back soon.</p>}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 24 }}>
        {shown.map((item) => (
          <div key={item.id} style={{ border: "1px solid #ddd", borderRadius: 12, overflow: "hidden" }}>
            {item.preview_url && (
              <img
                src={item.preview_url}
                alt={item.name}
                style={{ width: "100%", aspectRatio: "16 / 10", objectFit: "cover", display: "block" }}
              />
            )}
            <div style={{ padding: 14 }}>
              {item.category && <p style={{ color: "#888", fontSize: 12 }}>{item.category}</p>}
              <h3 style={{ fontWeight: 600, fontSize: 18 }}>{item.name}</h3>
              {item.description && <p style={{ color: "#555", fontSize: 14, marginTop: 6 }}>{item.description}</p>}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12 }}>
                <b>{item.price}</b>
                {item.demo_url && (
                  <a
                    href={item.demo_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ padding: "6px 14px", background: "black", color: "white", borderRadius: 8 }}
                  >
                    Live Demo
                  </a>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </main>
  )
}