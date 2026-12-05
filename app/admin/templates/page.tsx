"use client"
/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "../../../lib/supabase"

/* ════════════════════════════════════════════════════════════════
   Template Store — same table (templates) + same storage
   (media/templates) as before. No new columns needed.
   ════════════════════════════════════════════════════════════════ */

type Template = {
  id: string
  name: string
  category: string | null
  price: string | null
  description: string | null
  preview_url: string | null
  demo_url: string | null
  published: boolean
  created_at?: string
}
type ConfirmState = { title: string; body: string; ok: string; run: () => void | Promise<void> } | null

const SUGGESTED = ["Portfolio", "Business", "E-commerce", "Restaurant", "Real Estate", "Agency", "Blog", "Landing Page"]
const PRICE_CHIPS = ["Free", "₹999", "₹1,999", "₹4,999", "₹9,999"]

function pathFromUrl(url: string) {
  const marker = "/media/"
  const i = url.indexOf(marker)
  return i === -1 ? null : url.substring(i + marker.length)
}
function priceNum(p: string | null) {
  if (!p) return null
  if (/free/i.test(p)) return 0
  const d = p.replace(/,/g, "").match(/\d+(\.\d+)?/)
  return d ? parseFloat(d[0]) : null
}
const urlOk = (u: string) => !u.trim() || /^https?:\/\/[^\s.]+\.[^\s]+$/i.test(u.trim())
const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN")
function csvCell(v: unknown) {
  const s = String(v ?? "")
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s
}
async function optimiseImage(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file
  try {
    const bmp = await createImageBitmap(file)
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height))
    const w = Math.round(bmp.width * scale)
    const h = Math.round(bmp.height * scale)
    const cv = document.createElement("canvas")
    cv.width = w
    cv.height = h
    cv.getContext("2d")!.drawImage(bmp, 0, 0, w, h)
    const blob: Blob | null = await new Promise((r) => cv.toBlob(r, "image/webp", 0.86))
    if (!blob || blob.size >= file.size) return file
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".webp", { type: "image/webp" })
  } catch {
    return file
  }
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

export default function AdminTemplates() {
  const router = useRouter()
  const [checking, setChecking] = useState(true)
  const [loading, setLoading] = useState(true)
  const [items, setItems] = useState<Template[]>([])

  /* list controls */
  const [view, setView] = useState<"list" | "edit">("list")
  const [query, setQuery] = useState("")
  const [statusF, setStatusF] = useState<"all" | "published" | "draft">("all")
  const [catF, setCatF] = useState("")
  const [sort, setSort] = useState<"new" | "az" | "low" | "high">("new")
  const [layout, setLayout] = useState<"grid" | "rows">("grid")
  const [selected, setSelected] = useState<Set<string>>(new Set())

  /* editor */
  const [editing, setEditing] = useState<Template | null>(null)
  const [name, setName] = useState("")
  const [category, setCategory] = useState("")
  const [price, setPrice] = useState("")
  const [description, setDescription] = useState("")
  const [demoUrl, setDemoUrl] = useState("")
  const [published, setPublished] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [filePreview, setFilePreview] = useState<string | null>(null)
  const [fileKey, setFileKey] = useState(0)
  const [drag, setDrag] = useState(false)
  const [optimise, setOptimise] = useState(true)
  const [busy, setBusy] = useState(false)
  const [stage, setStage] = useState("")
  const [baseSnap, setBaseSnap] = useState("")

  const [confirmState, setConfirmState] = useState<ConfirmState>(null)
  const [toast, setToast] = useState<{ id: number; msg: string; kind: "ok" | "err" } | null>(null)

  const notify = useCallback((msg: string, kind: "ok" | "err" = "ok") => setToast({ id: Date.now(), msg, kind }), [])
  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(id)
  }, [toast])

  /* ---------- data ---------- */
  const loadItems = useCallback(async () => {
    const { data, error } = await supabase.from("templates").select("*").order("created_at", { ascending: false })
    if (error) notify("Error: " + error.message, "err")
    else {
      const rows = (data || []) as Template[]
      setItems(rows)
      setSelected((prev) => new Set([...prev].filter((id) => rows.some((r) => r.id === id))))
    }
    setLoading(false)
  }, [notify])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) router.push("/admin/login")
      else {
        setChecking(false)
        loadItems()
      }
    })
    const l = lsGet("st-tp-layout")
    if (l === "grid" || l === "rows") setLayout(l)
    if (lsGet("st-tp-optimise") === "0") setOptimise(false)
  }, [router, loadItems])

  useEffect(() => {
    if (!file) {
      setFilePreview(null)
      return
    }
    const u = URL.createObjectURL(file)
    setFilePreview(u)
    return () => URL.revokeObjectURL(u)
  }, [file])

  /* ---------- editor state ---------- */
  const snapOf = (v: string[]) => JSON.stringify(v)
  const snap = snapOf([name, category, price, description, demoUrl, String(published), file ? "f" : ""])
  const dirty = view === "edit" && snap !== baseSnap

  useEffect(() => {
    if (!dirty) return
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ""
    }
    window.addEventListener("beforeunload", h)
    return () => window.removeEventListener("beforeunload", h)
  }, [dirty])

  function openEditor(t: Template | null) {
    const v = [t?.name ?? "", t?.category ?? "", t?.price ?? "", t?.description ?? "", t?.demo_url ?? "", String(t?.published ?? false), ""]
    setEditing(t)
    setName(v[0])
    setCategory(v[1])
    setPrice(v[2])
    setDescription(v[3])
    setDemoUrl(v[4])
    setPublished(t?.published ?? false)
    setFile(null)
    setFileKey((k) => k + 1)
    setBaseSnap(snapOf(v))
    setView("edit")
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  function leaveEditor() {
    if (dirty) {
      setConfirmState({ title: "Discard your changes?", body: "This template has changes that haven't been saved.", ok: "Discard", run: () => setView("list") })
      return
    }
    setView("list")
  }

  function pickFile(f: File | null | undefined) {
    if (!f) return
    if (!/^image\/(jpeg|png|webp|gif)$/.test(f.type)) return notify("Use a JPG, PNG, WebP or GIF image.", "err")
    if (f.size > 12 * 1024 * 1024) return notify("Image is over 12 MB. Pick a smaller one.", "err")
    setFile(f)
  }

  /* ---------- save (same queries as before) ---------- */
  async function handleSave(stay = false) {
    if (busy) return
    if (!name.trim()) return notify("Please enter a template name.", "err")
    if (!editing && !file) return notify("Please choose a preview image.", "err")
    if (!urlOk(demoUrl)) return notify("Demo link should start with https:// and be a full address.", "err")

    setBusy(true)
    let previewUrl: string | null = editing?.preview_url || null

    if (file) {
      let up = file
      if (optimise) {
        setStage("Optimising image…")
        up = await optimiseImage(file)
      }
      setStage("Uploading preview…")
      const safeName = up.name.replace(/[^a-zA-Z0-9._-]/g, "_")
      const path = `templates/${Date.now()}-${safeName}`
      const { error: upErr } = await supabase.storage.from("media").upload(path, up)
      if (upErr) {
        setBusy(false)
        setStage("")
        return notify("Upload error: " + upErr.message, "err")
      }
      if (editing?.preview_url) {
        const oldPath = pathFromUrl(editing.preview_url)
        if (oldPath) await supabase.storage.from("media").remove([oldPath])
      }
      previewUrl = supabase.storage.from("media").getPublicUrl(path).data.publicUrl
    }

    setStage("Saving template…")
    const values = {
      name: name.trim(),
      category: category.trim() || null,
      price: price.trim() || null,
      description: description.trim() || null,
      demo_url: demoUrl.trim() || null,
      preview_url: previewUrl,
      published,
    }

    const r = editing
      ? await supabase.from("templates").update(values).eq("id", editing.id).select().maybeSingle()
      : await supabase.from("templates").insert(values).select().maybeSingle()

    setBusy(false)
    setStage("")
    if (r.error) return notify("Error: " + r.error.message, "err")

    notify(editing ? "Template updated" : "Template added")
    await loadItems()
    const saved = (r.data as Template) || null
    if (stay && saved) {
      setEditing(saved)
      setFile(null)
      setFileKey((k) => k + 1)
      setName(saved.name)
      setBaseSnap(snapOf([saved.name, category, price, description, demoUrl, String(published), ""]))
    } else setView("list")
  }

  const saveRef = useRef(handleSave)
  saveRef.current = handleSave
  const leaveRef = useRef(leaveEditor)
  leaveRef.current = leaveEditor

  /* ---------- row actions ---------- */
  async function togglePublish(t: Template) {
    const { error } = await supabase.from("templates").update({ published: !t.published }).eq("id", t.id)
    if (error) notify("Error: " + error.message, "err")
    else {
      setItems((l) => l.map((x) => (x.id === t.id ? { ...x, published: !t.published } : x)))
      notify(t.published ? "Moved to drafts" : "Published")
    }
  }

  function askDelete(ids: string[]) {
    const one = ids.length === 1 ? items.find((t) => t.id === ids[0]) : null
    setConfirmState({
      title: one ? "Delete this template?" : `Delete ${ids.length} templates?`,
      body: one ? `“${one.name}” and its preview image will be removed permanently.` : "They and their preview images will be removed permanently.",
      ok: "Delete",
      run: async () => {
        const paths = items
          .filter((t) => ids.includes(t.id) && t.preview_url)
          .map((t) => pathFromUrl(t.preview_url as string))
          .filter(Boolean) as string[]
        if (paths.length) await supabase.storage.from("media").remove(paths)
        const q = supabase.from("templates").delete()
        const { error } = ids.length === 1 ? await q.eq("id", ids[0]) : await q.in("id", ids)
        if (error) notify("Error: " + error.message, "err")
        else {
          notify(ids.length === 1 ? "Deleted" : `Deleted ${ids.length}`)
          setSelected(new Set())
          if (editing && ids.includes(editing.id)) setView("list")
          loadItems()
        }
      },
    })
  }

  async function duplicate(t: Template) {
    let preview: string | null = null
    if (t.preview_url) {
      const from = pathFromUrl(t.preview_url)
      if (from) {
        const ext = from.includes(".") ? from.substring(from.lastIndexOf(".")) : ""
        const to = `templates/${Date.now()}-copy${ext}`
        const { error } = await supabase.storage.from("media").copy(from, to)
        if (!error) preview = supabase.storage.from("media").getPublicUrl(to).data.publicUrl
      }
    }
    const { error } = await supabase.from("templates").insert({
      name: t.name + " (copy)",
      category: t.category,
      price: t.price,
      description: t.description,
      demo_url: t.demo_url,
      preview_url: preview,
      published: false,
    })
    if (error) notify("Error: " + error.message, "err")
    else {
      notify("Duplicated as a draft")
      loadItems()
    }
  }

  async function bulkPublish(pub: boolean) {
    const ids = [...selected]
    const { error } = await supabase.from("templates").update({ published: pub }).in("id", ids)
    if (error) return notify("Error: " + error.message, "err")
    setItems((l) => l.map((x) => (selected.has(x.id) ? { ...x, published: pub } : x)))
    setSelected(new Set())
    notify(`${ids.length} template${ids.length > 1 ? "s" : ""} ${pub ? "published" : "moved to drafts"}`)
  }

  function exportCsv() {
    const head = ["name", "category", "price", "description", "demo_url", "preview_url", "status"]
    const rows = shown.map((t) => [t.name, t.category, t.price, t.description, t.demo_url, t.preview_url, t.published ? "published" : "draft"])
    const csv = [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\n")
    const a = document.createElement("a")
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }))
    a.download = `shivaytech-templates-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
    notify(`Exported ${shown.length} templates`)
  }

  /* ---------- derived ---------- */
  const cats = useMemo(() => {
    const c = new Map<string, number>()
    items.forEach((t) => t.category && c.set(t.category, (c.get(t.category) || 0) + 1))
    return [...c.entries()].sort((a, b) => b[1] - a[1])
  }, [items])

  const stats = useMemo(() => {
    const pub = items.filter((t) => t.published)
    const val = pub.reduce((n, t) => n + (priceNum(t.price) || 0), 0)
    return {
      total: items.length,
      pub: pub.length,
      draft: items.length - pub.length,
      cats: cats.length,
      free: items.filter((t) => priceNum(t.price) === 0).length,
      value: val,
    }
  }, [items, cats])

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    const r = items.filter((t) => {
      if (statusF === "published" && !t.published) return false
      if (statusF === "draft" && t.published) return false
      if (catF && t.category !== catF) return false
      if (!q) return true
      return [t.name, t.category, t.price, t.description].join(" ").toLowerCase().includes(q)
    })
    return [...r].sort((a, b) => {
      if (sort === "az") return a.name.localeCompare(b.name)
      if (sort === "low" || sort === "high") {
        const pa = priceNum(a.price)
        const pb = priceNum(b.price)
        const va = pa === null ? (sort === "low" ? Infinity : -1) : pa
        const vb = pb === null ? (sort === "low" ? Infinity : -1) : pb
        return sort === "low" ? va - vb : vb - va
      }
      return +new Date(b.created_at || 0) - +new Date(a.created_at || 0)
    })
  }, [items, query, statusF, catF, sort])

  const allShownSelected = shown.length > 0 && shown.every((t) => selected.has(t.id))
  const toggleSel = (id: string) =>
    setSelected((s) => {
      const n = new Set(s)
      n.has(id) ? n.delete(id) : n.add(id)
      return n
    })
  const sameName = items.some((t) => t.id !== editing?.id && t.name.trim().toLowerCase() === name.trim().toLowerCase() && name.trim())
  const catChoices = [...cats.map(([c]) => c), ...SUGGESTED.filter((s) => !cats.some(([c]) => c.toLowerCase() === s.toLowerCase()))].slice(0, 10)

  /* ---------- hotkeys ---------- */
  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      const typing = t?.tagName === "INPUT" || t?.tagName === "TEXTAREA" || t?.tagName === "SELECT"
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s" && view === "edit") {
        e.preventDefault()
        saveRef.current(true)
      } else if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && view === "edit") {
        e.preventDefault()
        saveRef.current(false)
      } else if (e.key === "Escape") {
        if (confirmState) setConfirmState(null)
        else if (view === "edit") leaveRef.current()
      } else if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && view === "list" && e.key === "n") {
        e.preventDefault()
        openEditor(null)
      }
    }
    window.addEventListener("keydown", kd)
    return () => window.removeEventListener("keydown", kd)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, confirmState])

  /* ════════════════ render ════════════════ */

  if (checking) {
    return (
      <main className="tp">
        <style>{CSS}</style>
        <span className="sk" style={{ height: 34, width: 240, marginBottom: 20 }} />
        <section className="stat-row">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="sk" style={{ height: 86 }} />
          ))}
        </section>
      </main>
    )
  }

  const coverShown = filePreview || editing?.preview_url || null

  return (
    <main className="tp">
      <style>{CSS}</style>

      {/* ───────────── LIST VIEW ───────────── */}
      {view === "list" && (
        <>
          <header className="tp-head">
            <div>
              <h1>Template Store</h1>
              <p>Manage the website templates you showcase and sell.</p>
            </div>
            <span className="head-act">
              <button className="btn" onClick={exportCsv} disabled={!shown.length}>
                ⤓ Export CSV
              </button>
              <button className="btn primary" onClick={() => openEditor(null)}>
                ＋ New template <kbd>N</kbd>
              </button>
            </span>
          </header>

          <section className="stat-row">
            {[
              { l: "Templates", n: stats.total, s: stats.cats + (stats.cats === 1 ? " category" : " categories") },
              { l: "Published", n: stats.pub, s: "live in the store", hot: true },
              { l: "Drafts", n: stats.draft, s: "not visible yet" },
              { l: "Free", n: stats.free, s: "lead magnets" },
              { l: "Catalogue value", n: stats.value ? inr(stats.value) : "—", s: "published, numeric prices" },
            ].map((c) => (
              <article key={c.l} className="stat">
                <span className="stat-l">{c.l}</span>
                <b>{loading ? "–" : c.n}</b>
                <span className={"stat-s" + (c.hot ? " hot" : "")}>{c.s}</span>
              </article>
            ))}
          </section>

          <section className="bar">
            <label className="search">
              <span>⌕</span>
              <input placeholder="Search name, category, price or description…" value={query} onChange={(e) => setQuery(e.target.value)} />
              {query && (
                <button className="x" onClick={() => setQuery("")} aria-label="Clear search">
                  ✕
                </button>
              )}
            </label>
            <span className="seg">
              {(["all", "published", "draft"] as const).map((f) => (
                <button key={f} className={"btn" + (statusF === f ? " on" : "")} onClick={() => setStatusF(f)}>
                  {f === "all" ? "All" : f === "published" ? "Published" : "Drafts"}
                  <i>{f === "all" ? stats.total : f === "published" ? stats.pub : stats.draft}</i>
                </button>
              ))}
            </span>
            <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort">
              <option value="new">Newest first</option>
              <option value="az">Name A → Z</option>
              <option value="low">Price: low → high</option>
              <option value="high">Price: high → low</option>
            </select>
            <span className="seg">
              <button
                className={"btn" + (layout === "grid" ? " on" : "")}
                title="Card view"
                onClick={() => {
                  setLayout("grid")
                  lsSet("st-tp-layout", "grid")
                }}
              >
                ▦
              </button>
              <button
                className={"btn" + (layout === "rows" ? " on" : "")}
                title="List view"
                onClick={() => {
                  setLayout("rows")
                  lsSet("st-tp-layout", "rows")
                }}
              >
                ☰
              </button>
            </span>
          </section>

          {cats.length > 0 && (
            <section className="chips">
              <button className={"pill" + (!catF ? " on" : "")} onClick={() => setCatF("")}>
                All categories
              </button>
              {cats.map(([c, n]) => (
                <button key={c} className={"pill" + (catF === c ? " on" : "")} onClick={() => setCatF(catF === c ? "" : c)}>
                  {c} <i>{n}</i>
                </button>
              ))}
            </section>
          )}

          {selected.size > 0 && (
            <section className="bulk">
              <label className="chk">
                <input type="checkbox" checked={allShownSelected} onChange={() => setSelected(allShownSelected ? new Set() : new Set(shown.map((t) => t.id)))} />
                <b>{selected.size} selected</b>
              </label>
              <span className="head-act">
                <button className="btn" onClick={() => bulkPublish(true)}>
                  Publish
                </button>
                <button className="btn" onClick={() => bulkPublish(false)}>
                  Move to drafts
                </button>
                <button className="btn danger" onClick={() => askDelete([...selected])}>
                  Delete
                </button>
                <button className="btn" onClick={() => setSelected(new Set())}>
                  Clear
                </button>
              </span>
            </section>
          )}

          {loading ? (
            <section className="grid">
              {[0, 1, 2].map((i) => (
                <span key={i} className="sk" style={{ height: 300 }} />
              ))}
            </section>
          ) : shown.length === 0 ? (
            <section className="empty">
              <span className="empty-i">{items.length ? "🔭" : "🧩"}</span>
              <h3>{items.length ? "No templates match" : "No templates yet"}</h3>
              <p>{items.length ? "Try a different word or clear the filters." : "Add your first template to start building your store."}</p>
              {items.length ? (
                <button
                  className="btn"
                  onClick={() => {
                    setQuery("")
                    setStatusF("all")
                    setCatF("")
                  }}
                >
                  Clear filters
                </button>
              ) : (
                <button className="btn primary" onClick={() => openEditor(null)}>
                  ＋ Add first template
                </button>
              )}
            </section>
          ) : (
            <section className={layout === "grid" ? "grid" : "rows"}>
              {shown.map((t, idx) => (
                <article key={t.id} className={"card" + (selected.has(t.id) ? " sel" : "") + (layout === "rows" ? " row" : "")} style={{ animationDelay: Math.min(idx, 8) * 30 + "ms" }}>
                  <span className="cover" onClick={() => openEditor(t)}>
                    {t.preview_url ? <img src={t.preview_url} alt={t.name} loading="lazy" /> : <em>{(t.name[0] || "T").toUpperCase()}</em>}
                    <label className="pick" onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox" checked={selected.has(t.id)} onChange={() => toggleSel(t.id)} />
                    </label>
                    <span className={"badge " + (t.published ? "live" : "draft")}>{t.published ? "● Live" : "Draft"}</span>
                    {t.price && <span className={"price" + (priceNum(t.price) === 0 ? " free" : "")}>{t.price}</span>}
                  </span>

                  <span className="body">
                    <h3 onClick={() => openEditor(t)}>{t.name}</h3>
                    {t.category && <em className="cat">{t.category}</em>}
                    {t.description && <p>{t.description}</p>}
                  </span>

                  <span className="acts">
                    <button className="btn sm" onClick={() => openEditor(t)}>
                      Edit
                    </button>
                    <button className="btn sm" onClick={() => togglePublish(t)}>
                      {t.published ? "Unpublish" : "Publish"}
                    </button>
                    {t.demo_url && (
                      <a className="btn sm ic" href={t.demo_url} target="_blank" rel="noopener noreferrer" title="Open live demo">
                        ↗
                      </a>
                    )}
                    <button className="btn sm ic" title="Duplicate as draft" onClick={() => duplicate(t)}>
                      ⧉
                    </button>
                    <button className="btn sm ic danger" title="Delete" onClick={() => askDelete([t.id])}>
                      🗑
                    </button>
                  </span>
                </article>
              ))}
            </section>
          )}
        </>
      )}

      {/* ───────────── EDITOR VIEW ───────────── */}
      {view === "edit" && (
        <>
          <header className="tp-head">
            <div className="ed-title">
              <button className="btn" onClick={leaveEditor}>
                ← Templates
              </button>
              <div>
                <h1>{editing ? "Editing template" : "New template"}</h1>
                <p className={dirty ? "unsaved" : "saved"}>{busy ? stage : dirty ? "● Unsaved changes" : "✓ All changes saved"}</p>
              </div>
            </div>
            <span className="head-act">
              <button className="btn" onClick={() => handleSave(true)} disabled={busy}>
                Save <kbd>Ctrl S</kbd>
              </button>
              <button className="btn primary" onClick={() => handleSave(false)} disabled={busy}>
                {busy ? "Saving…" : editing ? "Save & close" : "Add template"}
              </button>
            </span>
          </header>

          <section className="ed-grid">
            <section className="ed-main">
              <section className="panel">
                <h4>Details</h4>
                <label className="fld">
                  <small>Template name</small>
                  <input placeholder="Template name" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
                  {sameName && <small className="warn">Another template already uses this name.</small>}
                </label>

                <label className="fld">
                  <small>Category</small>
                  <input placeholder="Portfolio, Business, E-commerce…" value={category} onChange={(e) => setCategory(e.target.value)} />
                </label>
                <span className="chips tight">
                  {catChoices.map((c) => (
                    <button key={c} className={"pill" + (category.trim().toLowerCase() === c.toLowerCase() ? " on" : "")} onClick={() => setCategory(c)}>
                      {c}
                    </button>
                  ))}
                </span>

                <label className="fld">
                  <small>Price</small>
                  <input placeholder="₹4,999 or Free" value={price} onChange={(e) => setPrice(e.target.value)} />
                </label>
                <span className="chips tight">
                  {PRICE_CHIPS.map((p) => (
                    <button key={p} className={"pill" + (price.trim() === p ? " on" : "")} onClick={() => setPrice(p)}>
                      {p}
                    </button>
                  ))}
                </span>

                <label className="fld">
                  <small>
                    Short description <span className={description.length > 160 ? "over" : ""}>({description.length}/160 recommended)</span>
                  </small>
                  <textarea placeholder="What makes this template great? Who is it for?" value={description} onChange={(e) => setDescription(e.target.value)} rows={4} />
                </label>

                <label className="fld">
                  <small>Live demo link (optional)</small>
                  <span className="row2">
                    <input placeholder="https://demo.yoursite.com" value={demoUrl} onChange={(e) => setDemoUrl(e.target.value)} />
                    <a
                      className={"btn" + (!demoUrl.trim() || !urlOk(demoUrl) ? " disabled" : "")}
                      href={demoUrl.trim() && urlOk(demoUrl) ? demoUrl.trim() : undefined}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-disabled={!demoUrl.trim() || !urlOk(demoUrl)}
                    >
                      ↗ Test link
                    </a>
                  </span>
                  {!urlOk(demoUrl) && <small className="warn">Must be a full address starting with https://</small>}
                </label>
              </section>

              <section className="panel">
                <h4>Preview image {editing ? "" : "(required)"}</h4>
                {coverShown ? (
                  <span className="cov">
                    <img src={coverShown} alt="Preview" />
                    <span className="cov-act">
                      <label className="btn sm" htmlFor="tp-file">
                        Replace image
                      </label>
                    </span>
                  </span>
                ) : (
                  <label
                    htmlFor="tp-file"
                    className={"drop" + (drag ? " over" : "")}
                    onDragOver={(e) => {
                      e.preventDefault()
                      setDrag(true)
                    }}
                    onDragLeave={() => setDrag(false)}
                    onDrop={(e) => {
                      e.preventDefault()
                      setDrag(false)
                      pickFile(e.dataTransfer.files?.[0])
                    }}
                  >
                    <span>🖼️</span>
                    <b>Drop a screenshot or click to browse</b>
                    <small>JPG, PNG, WebP or GIF · up to 12 MB</small>
                  </label>
                )}
                <input id="tp-file" key={fileKey} className="hide" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => pickFile(e.target.files?.[0])} />
                <label className="chk">
                  <input
                    type="checkbox"
                    checked={optimise}
                    onChange={(e) => {
                      setOptimise(e.target.checked)
                      lsSet("st-tp-optimise", e.target.checked ? "1" : "0")
                    }}
                  />
                  Optimise for speed (WebP, max 1600px)
                </label>
                {file && (
                  <small className="note">
                    {file.name} · {(file.size / 1024).toFixed(0)} KB
                  </small>
                )}
              </section>

              <section className="panel">
                <label className="switch">
                  <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} />
                  <span className="track" />
                  <span className="sw-t">
                    <b>{published ? "Published" : "Draft"}</b>
                    <small>{published ? "Visible to visitors in the store" : "Only you can see this"}</small>
                  </span>
                </label>
              </section>
            </section>

            <aside className="ed-side">
              <section className="panel">
                <span className="ph">
                  <h4>Store card preview</h4>
                  <small>as visitors see it</small>
                </span>
                <article className="card pv">
                  <span className="cover">
                    {coverShown ? <img src={coverShown} alt="" /> : <em>{(name[0] || "T").toUpperCase()}</em>}
                    <span className={"badge " + (published ? "live" : "draft")}>{published ? "● Live" : "Draft"}</span>
                    {price.trim() && <span className={"price" + (priceNum(price) === 0 ? " free" : "")}>{price.trim()}</span>}
                  </span>
                  <span className="body">
                    <h3>{name.trim() || "Template name"}</h3>
                    {category.trim() && <em className="cat">{category.trim()}</em>}
                    <p>{description.trim() || "Your short description appears here."}</p>
                    {demoUrl.trim() && urlOk(demoUrl) && <span className="demo">↗ Live demo</span>}
                  </span>
                </article>
                <small className="note">Approximate — your website's own styling applies.</small>
              </section>
              {editing && (
                <section className="panel">
                  <h4>Actions</h4>
                  <span className="head-act">
                    <button className="btn sm" onClick={() => duplicate(editing)}>
                      ⧉ Duplicate
                    </button>
                    <button className="btn sm danger" onClick={() => askDelete([editing.id])}>
                      🗑 Delete
                    </button>
                  </span>
                </section>
              )}
            </aside>
          </section>
        </>
      )}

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
        <span className={"tp-toast " + toast.kind} key={toast.id}>
          <i /> {toast.msg}
        </span>
      )}
    </main>
  )
}

/* ════════════════════════════════════════════════════════════════ */

const CSS = `
.tp{--a:var(--ac,#60a5fa);--a2:var(--ac2,#a78bfa);--r:var(--rgb,96,165,250);
  position:relative;max-width:1400px;margin:0 auto;color:#e2e8f0}
.tp h1,.tp h2,.tp h3,.tp h4{margin:0}
.tp kbd{font:inherit;font-size:10px;font-weight:700;margin-left:8px;padding:1px 6px;border-radius:5px;color:var(--a);background:rgba(var(--r),.1);border:1px solid rgba(var(--r),.3)}
.tp .hide{display:none}
.tp small{color:#64748b}
.tp small.warn{color:#fcd34d}.tp small .over{color:#fca5a5}

/* ---------- buttons ---------- */
.adm-content .tp button.btn,.adm-content .tp a.btn,.adm-content .tp label.btn{
  display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:9px 15px;cursor:pointer;text-decoration:none;
  font:inherit;font-size:13.5px;font-weight:700;border-radius:11px!important;white-space:nowrap;
  background:rgba(8,14,32,.85)!important;color:#dbeafe!important;border:1px solid rgba(var(--r),.3)!important;
}
.adm-content .tp button.btn:hover,.adm-content .tp a.btn:hover,.adm-content .tp label.btn:hover{border-color:var(--a)!important;box-shadow:0 0 18px rgba(var(--r),.25)}
.adm-content .tp a.btn.disabled{opacity:.45;pointer-events:none}
.adm-content .tp button.btn.on{background:linear-gradient(135deg,rgba(var(--r),.4),rgba(var(--r),.12))!important;color:#fff!important;border-color:rgba(var(--r),.6)!important}
.adm-content .tp .btn.primary{background:linear-gradient(135deg,var(--a2),var(--a))!important;color:#fff!important;border-color:transparent!important;box-shadow:0 8px 26px rgba(var(--r),.38)}
.adm-content .tp .btn.danger{background:rgba(220,38,38,.13)!important;color:#fecaca!important;border-color:rgba(248,113,113,.45)!important}
.adm-content .tp .btn.danger:hover{border-color:#f87171!important;box-shadow:0 0 18px rgba(220,38,38,.3)}
.adm-content .tp button.btn.danger.solid{background:linear-gradient(135deg,#dc2626,#ef4444)!important;color:#fff!important;border-color:transparent!important}
.adm-content .tp .btn.sm{padding:6px 11px;font-size:12.5px;border-radius:9px!important}
.adm-content .tp .btn.ic{padding:6px 10px}
.adm-content .tp button.btn:disabled{opacity:.5;cursor:not-allowed;box-shadow:none}
.adm-content .tp button.x{background:transparent!important;border:0!important;color:#64748b!important;padding:2px 6px;box-shadow:none!important}
.adm-content .tp button.pill{display:inline-flex;align-items:center;gap:6px;padding:5px 13px;font-size:12.5px;border-radius:99px!important;background:rgba(8,14,32,.7)!important;color:#94a3b8!important;border:1px solid var(--line)!important}
.adm-content .tp button.pill:hover{color:#fff!important;border-color:rgba(var(--r),.6)!important}
.adm-content .tp button.pill.on{background:rgba(var(--r),.2)!important;color:#fff!important;border-color:rgba(var(--r),.6)!important}
.pill i{font-style:normal;font-size:10.5px;padding:0 6px;border-radius:99px;background:rgba(var(--r),.2);color:var(--a)}

/* ---------- header / stats ---------- */
.tp-head{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap;margin-bottom:22px}
.tp-head h1{font-size:clamp(24px,3vw,32px);font-weight:800;letter-spacing:-.03em;background:linear-gradient(100deg,#fff,var(--a));-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
.tp-head p{margin:5px 0 0;font-size:13.5px;color:#64748b!important}
.unsaved{color:#fcd34d!important}.saved{color:#6ee7b7!important}
.head-act{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.ed-title{display:flex;align-items:center;gap:14px}
.stat-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:14px;margin-bottom:22px}
.stat{position:relative;overflow:hidden;display:flex;flex-direction:column;gap:3px;padding:16px 18px;border-radius:16px;border:1px solid var(--line);background:linear-gradient(180deg,rgba(11,18,38,.8),rgba(3,7,20,.9))}
.stat::before{content:"";position:absolute;right:-30px;top:-30px;width:90px;height:90px;border-radius:50%;background:radial-gradient(circle,rgba(var(--r),.25),transparent 70%)}
.stat-l{font-size:11.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#64748b}
.stat b{font-size:28px;font-weight:800;letter-spacing:-.03em;color:#fff}
.stat-s{font-size:12px;font-weight:600;color:#64748b}.stat-s.hot{color:#6ee7b7}

/* ---------- toolbar ---------- */
.bar{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-bottom:14px}
.search{flex:1 1 260px;display:flex;align-items:center;gap:8px;padding:0 12px;border-radius:12px;border:1px solid rgba(var(--r),.25);background:rgba(8,14,32,.85)}
.search:focus-within{border-color:var(--a);box-shadow:0 0 0 4px rgba(var(--r),.14)}
.search span{color:var(--a);font-size:17px}
.adm-content .tp .search input{flex:1;border:0!important;background:transparent!important;box-shadow:none!important;padding:10px 0;min-width:0}
.seg{display:inline-flex;gap:4px;padding:3px;border-radius:13px;border:1px solid var(--line);background:rgba(8,14,32,.6)}
.adm-content .tp .seg button.btn{border-color:transparent!important;background:transparent!important;padding:6px 12px}
.adm-content .tp .seg button.btn.on{background:linear-gradient(135deg,rgba(var(--r),.4),rgba(var(--r),.12))!important;border-color:rgba(var(--r),.5)!important}
.seg i{font-style:normal;font-size:11px;padding:1px 7px;border-radius:99px;background:rgba(var(--r),.18);color:var(--a)}
.adm-content .tp select{padding:10px 12px}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px}
.chips.tight{margin:0}
.chk{display:flex;align-items:center;gap:8px;font-size:13px;color:#cbd5e1;cursor:pointer}
.bulk{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:10px 14px;margin-bottom:16px;border-radius:14px;border:1px solid rgba(var(--r),.5);background:rgba(var(--r),.1);animation:tpIn .25s both}

/* ---------- cards ---------- */
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:18px}
.rows{display:flex;flex-direction:column;gap:10px}
.card{position:relative;display:flex;flex-direction:column;overflow:hidden;border-radius:18px;border:1px solid var(--line);background:linear-gradient(180deg,rgba(11,18,38,.85),rgba(3,7,20,.92));
  transition:transform .25s,border-color .25s,box-shadow .25s;animation:tpIn .4s both}
.card:hover{transform:translateY(-3px);border-color:rgba(var(--r),.6);box-shadow:0 0 32px rgba(var(--r),.2)}
.card.pv:hover{transform:none}
.card.sel{border-color:var(--a);box-shadow:0 0 0 2px rgba(var(--r),.35),0 0 30px rgba(var(--r),.25)}
.cover{position:relative;display:block;aspect-ratio:16/10;overflow:hidden;cursor:pointer;background:linear-gradient(135deg,rgba(var(--r),.25),rgba(3,7,20,.9))}
.cover img{width:100%;height:100%;object-fit:cover;object-position:top;transition:transform .6s}
.card:hover .cover img{transform:scale(1.05)}
.cover em{position:absolute;inset:0;display:grid;place-items:center;font-style:normal;font-size:54px;font-weight:800;color:rgba(var(--r),.5)}
.pick{position:absolute;top:10px;left:10px;display:grid;place-items:center;width:26px;height:26px;border-radius:8px;background:rgba(0,0,10,.65);backdrop-filter:blur(6px);border:1px solid rgba(var(--r),.4);cursor:pointer;z-index:2}
.badge{position:absolute;top:10px;right:10px;padding:3px 10px;border-radius:99px;font-size:11px;font-weight:800;backdrop-filter:blur(6px)}
.badge.live{color:#6ee7b7;background:rgba(5,40,28,.75);border:1px solid rgba(52,211,153,.5)}
.badge.draft{color:#fcd34d;background:rgba(45,34,5,.75);border:1px solid rgba(251,191,36,.45)}
.price{position:absolute;left:10px;bottom:10px;padding:4px 12px;border-radius:99px;font-size:13px;font-weight:800;color:#fff;background:rgba(0,0,10,.7);backdrop-filter:blur(8px);border:1px solid rgba(var(--r),.5);box-shadow:0 0 16px rgba(var(--r),.35)}
.price.free{color:#6ee7b7;border-color:rgba(52,211,153,.5);box-shadow:0 0 16px rgba(52,211,153,.3)}
.body{display:flex;flex-direction:column;align-items:flex-start;gap:7px;padding:14px 16px 6px;flex:1}
.body h3{font-size:17px;font-weight:800;letter-spacing:-.01em;color:#f8fafc;cursor:pointer;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.body h3:hover{color:var(--a)}
.cat{font-style:normal;font-size:11px;font-weight:700;padding:2px 10px;border-radius:99px;color:var(--a);background:rgba(var(--r),.1);border:1px solid rgba(var(--r),.3)}
.body p{margin:0;font-size:13px;line-height:1.55;color:#94a3b8!important;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.demo{font-size:12.5px;font-weight:700;color:var(--a)}
.acts{display:flex;flex-wrap:wrap;gap:6px;padding:10px 16px 14px}
.card.row{flex-direction:row;align-items:center;gap:14px;padding:8px 14px 8px 8px;border-radius:14px}
.card.row:hover{transform:none}
.card.row .cover{flex:0 0 150px;aspect-ratio:16/10;border-radius:10px}
.card.row .cover em{font-size:30px}
.card.row .badge{top:6px;right:6px;font-size:10px;padding:2px 7px}
.card.row .price{left:6px;bottom:6px;font-size:11px;padding:2px 9px}
.card.row .body{padding:0}
.card.row .body p{-webkit-line-clamp:1}
.card.row .acts{padding:0}

.empty{display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;padding:56px 20px;border-radius:20px;border:1px dashed rgba(var(--r),.3);background:rgba(8,14,32,.4)}
.empty-i{font-size:44px}.empty h3{font-size:19px;color:#f8fafc}
.empty p{margin:0 0 10px;color:#64748b!important;font-size:14px}
.sk{display:block;border-radius:16px;background:linear-gradient(100deg,rgba(var(--r),.06) 30%,rgba(var(--r),.16) 50%,rgba(var(--r),.06) 70%);background-size:300% 100%;animation:tpSk 1.4s linear infinite}

/* ---------- editor ---------- */
.ed-grid{display:grid;grid-template-columns:minmax(0,1fr) 380px;gap:22px;align-items:start}
.ed-main{display:flex;flex-direction:column;gap:14px;min-width:0}
.ed-side{position:sticky;top:96px;display:flex;flex-direction:column;gap:14px}
.panel{display:flex;flex-direction:column;gap:12px;padding:16px;border-radius:16px;border:1px solid var(--line);background:linear-gradient(180deg,rgba(11,18,38,.82),rgba(3,7,20,.9))}
.panel h4{font-size:11.5px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--a)}
.ph{display:flex;justify-content:space-between;align-items:center;gap:10px}
.fld{display:flex;flex-direction:column;gap:5px}
.row2{display:flex;gap:10px}.row2 > input{flex:1;min-width:0}
.adm-content .tp textarea{width:100%;box-sizing:border-box;padding:12px;font-size:14px;line-height:1.6;resize:vertical}
.drop{display:flex;flex-direction:column;align-items:center;gap:4px;padding:34px 12px;text-align:center;cursor:pointer;border-radius:14px;border:1.5px dashed rgba(var(--r),.4);background:rgba(var(--r),.04);transition:border-color .2s,background .2s}
.drop:hover,.drop.over{border-color:var(--a);background:rgba(var(--r),.12)}
.drop span{font-size:34px}.drop b{font-size:14px;color:#e2e8f0}.drop small{font-size:12px}
.cov{position:relative;display:block;border-radius:12px;overflow:hidden;border:1px solid var(--line)}
.cov img{display:block;width:100%;max-height:340px;object-fit:cover;object-position:top}
.cov-act{position:absolute;left:10px;bottom:10px}
.note{display:block;font-size:11.5px}
.switch{display:flex;align-items:center;gap:12px;cursor:pointer}
.switch input{position:absolute;opacity:0;pointer-events:none}
.track{position:relative;flex:0 0 46px;height:26px;border-radius:99px;background:rgba(100,116,139,.3);border:1px solid rgba(100,116,139,.5);transition:background .25s,box-shadow .25s}
.track::after{content:"";position:absolute;top:2px;left:2px;width:20px;height:20px;border-radius:50%;background:#fff;transition:transform .25s}
.switch input:checked + .track{background:linear-gradient(135deg,var(--a2),var(--a));border-color:transparent;box-shadow:0 0 18px rgba(var(--r),.5)}
.switch input:checked + .track::after{transform:translateX(20px)}
.switch input:focus-visible + .track{outline:2px solid var(--a);outline-offset:2px}
.sw-t{display:flex;flex-direction:column;line-height:1.3}.sw-t b{font-size:14px;color:#f1f5f9}

/* ---------- modal + toast ---------- */
.modal-back{position:fixed;inset:0;z-index:120;display:grid;place-items:center;padding:16px;background:rgba(0,0,6,.65);backdrop-filter:blur(6px);animation:tpFade .2s both}
.modal{width:100%;max-width:440px;padding:24px;border-radius:20px;border:1px solid rgba(var(--r),.45);background:linear-gradient(180deg,rgba(11,18,38,.98),rgba(3,7,20,.99));box-shadow:0 40px 100px rgba(0,0,0,.7),0 0 60px rgba(var(--r),.2);animation:tpIn .3s both}
.modal h3{font-size:19px;color:#fff;margin-bottom:8px}
.modal p{margin:0 0 20px;font-size:14px;line-height:1.6;color:#94a3b8!important}
.modal-act{display:flex;justify-content:flex-end;gap:10px}
.tp-toast{position:fixed;right:24px;bottom:28px;z-index:130;display:flex;align-items:center;gap:10px;max-width:min(92vw,380px);padding:11px 18px;border-radius:14px;font-size:13.5px;font-weight:600;color:#e0ecff;
  background:rgba(8,14,32,.96);border:1px solid rgba(var(--r),.5);box-shadow:0 0 30px rgba(var(--r),.3);animation:tpToast .35s cubic-bezier(.2,.8,.2,1) both}
.tp-toast i{flex:0 0 8px;height:8px;border-radius:50%;background:var(--a);box-shadow:0 0 10px var(--a)}
.tp-toast.err{border-color:rgba(248,113,113,.6);color:#fecaca}.tp-toast.err i{background:#f87171;box-shadow:0 0 10px #f87171}

@keyframes tpIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes tpFade{from{opacity:0}to{opacity:1}}
@keyframes tpToast{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes tpSk{to{background-position:-300% 0}}

@media (max-width:1100px){.ed-grid{grid-template-columns:1fr}.ed-side{position:static}}
@media (max-width:700px){
  .card.row{flex-wrap:wrap}
  .card.row .cover{flex-basis:110px}
  .tp-toast{left:16px;right:16px;bottom:96px}
}
@media (prefers-reduced-motion:reduce){.tp *{animation-duration:.01ms!important;transition-duration:.01ms!important}}
`