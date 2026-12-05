"use client"
/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "../../../lib/supabase"

/* ════════════════════════════════════════════════════════════════
   Section Builder — same table (sections) + same storage
   (media/sections) as before. No new columns needed.
   ════════════════════════════════════════════════════════════════ */

type Item = { title: string; text: string }
type Section = {
  id: string
  page: string
  type: "text" | "image_text" | "cards" | "faq" | "cta"
  title: string | null
  body: string | null
  image_url: string | null
  button_text: string | null
  button_link: string | null
  items: Item[] | null
  sort_order: number
  visible: boolean
}
type Row = { k: number; title: string; text: string; open: boolean }
type ConfirmState = { title: string; body: string; ok: string; run: () => void | Promise<void> } | null

const TYPES: { id: Section["type"]; icon: string; label: string; desc: string }[] = [
  { id: "text", icon: "📝", label: "Text", desc: "Heading and paragraph" },
  { id: "image_text", icon: "🖼️", label: "Image & text", desc: "Picture beside copy, optional button" },
  { id: "cards", icon: "🧩", label: "Cards", desc: "Services or features grid" },
  { id: "faq", icon: "❓", label: "FAQ", desc: "Questions and answers" },
  { id: "cta", icon: "🚀", label: "Call to action", desc: "Heading with a button" },
]

const STARTERS: { id: string; icon: string; label: string; type: Section["type"]; title: string; body: string; items?: Item[]; buttonText?: string; buttonLink?: string }[] = [
  {
    id: "services",
    icon: "🧩",
    label: "Services cards",
    type: "cards",
    title: "Our Services",
    body: "Everything you need to grow online.",
    items: [
      { title: "Web Development", text: "Fast, modern websites built to convert visitors into customers." },
      { title: "SEO Optimization", text: "Rank higher on Google and get found by the right people." },
      { title: "Google Ads", text: "Reach customers who are searching for you right now." },
    ],
  },
  {
    id: "faq",
    icon: "❓",
    label: "FAQ starter",
    type: "faq",
    title: "Frequently Asked Questions",
    body: "",
    items: [
      { title: "How long does a website take?", text: "Most projects take 2–4 weeks depending on size and content." },
      { title: "Do you offer maintenance?", text: "Yes — we offer monthly plans covering updates, backups and support." },
      { title: "How do I get started?", text: "Send us a message and we'll reply within 24 hours with next steps." },
    ],
  },
  { id: "cta", icon: "🚀", label: "Get-a-quote CTA", type: "cta", title: "Ready to start your project?", body: "Tell us what you need and we'll reply within 24 hours.", buttonText: "Get a free quote", buttonLink: "/Contact" },
  { id: "about", icon: "📝", label: "About text", type: "text", title: "About Us", body: "Tell visitors who you are, what you do and why customers trust you." },
]

function pathFromUrl(url: string) {
  const marker = "/media/"
  const i = url.indexOf(marker)
  return i === -1 ? null : url.substring(i + marker.length)
}
function linkOk(l: string) {
  return !l.trim() || /^(\/|#|https?:\/\/|mailto:|tel:)/i.test(l.trim())
}
function pageUrl(p: string) {
  return p === "home" ? "/" : "/" + p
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
    const blob: Blob | null = await new Promise((r) => cv.toBlob(r, "image/webp", 0.85))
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

export default function AdminSections() {
  const router = useRouter()
  const [checking, setChecking] = useState(true)
  const [loading, setLoading] = useState(true)
  const [all, setAll] = useState<Section[]>([])

  /* list controls */
  const [view, setView] = useState<"list" | "edit">("list")
  const [activePage, setActivePage] = useState("all")
  const [extraPages, setExtraPages] = useState<string[]>([])
  const [newPage, setNewPage] = useState("")
  const [addingPage, setAddingPage] = useState(false)
  const [query, setQuery] = useState("")
  const [typeF, setTypeF] = useState("")
  const [visF, setVisF] = useState<"all" | "visible" | "hidden">("all")
  const [dragId, setDragId] = useState<string | null>(null)
  const [overId, setOverId] = useState<string | null>(null)

  /* editor */
  const [editing, setEditing] = useState<Section | null>(null)
  const [page, setPage] = useState("home")
  const [type, setType] = useState<Section["type"]>("text")
  const [title, setTitle] = useState("")
  const [body, setBody] = useState("")
  const [buttonText, setButtonText] = useState("")
  const [buttonLink, setButtonLink] = useState("")
  const [rows, setRows] = useState<Row[]>([])
  const [visible, setVisible] = useState(true)
  const [file, setFile] = useState<File | null>(null)
  const [filePreview, setFilePreview] = useState<string | null>(null)
  const [fileKey, setFileKey] = useState(0)
  const [drag, setDrag] = useState(false)
  const [optimise, setOptimise] = useState(true)
  const [bulkText, setBulkText] = useState("")
  const [showBulk, setShowBulk] = useState(false)
  const [busy, setBusy] = useState(false)
  const [baseSnap, setBaseSnap] = useState("")

  const [confirmState, setConfirmState] = useState<ConfirmState>(null)
  const [toast, setToast] = useState<{ id: number; msg: string; kind: "ok" | "err" } | null>(null)
  const kid = useRef(1)

  const notify = useCallback((msg: string, kind: "ok" | "err" = "ok") => setToast({ id: Date.now(), msg, kind }), [])
  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(id)
  }, [toast])

  /* ---------- data ---------- */
  const loadAll = useCallback(async () => {
    const { data, error } = await supabase.from("sections").select("*").order("page", { ascending: true }).order("sort_order", { ascending: true })
    if (error) notify("Error: " + error.message, "err")
    else setAll((data as Section[]) || [])
    setLoading(false)
  }, [notify])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) router.push("/admin/login")
      else {
        setChecking(false)
        loadAll()
      }
    })
    if (lsGet("st-cs-optimise") === "0") setOptimise(false)
  }, [router, loadAll])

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
  const snapOf = (v: { page: string; type: string; title: string; body: string; bt: string; bl: string; vis: boolean; rows: { title: string; text: string }[]; file: boolean }) =>
    JSON.stringify([v.page, v.type, v.title, v.body, v.bt, v.bl, v.vis, v.rows.map((r) => [r.title, r.text]), v.file])
  const snap = snapOf({ page, type, title, body, bt: buttonText, bl: buttonLink, vis: visible, rows, file: !!file })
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

  function openEditor(s: Section | null, starterId?: string) {
    const st = STARTERS.find((x) => x.id === starterId)
    const v = {
      page: s?.page ?? (activePage !== "all" ? activePage : "home"),
      type: (s?.type ?? st?.type ?? "text") as Section["type"],
      title: s?.title ?? st?.title ?? "",
      body: s?.body ?? st?.body ?? "",
      bt: s?.button_text ?? st?.buttonText ?? "",
      bl: s?.button_link ?? st?.buttonLink ?? "",
      vis: s?.visible ?? true,
      rows: (s?.items ?? st?.items ?? []).map((i) => ({ k: kid.current++, title: i.title, text: i.text, open: false })),
    }
    setEditing(s)
    setPage(v.page)
    setType(v.type)
    setTitle(v.title)
    setBody(v.body)
    setButtonText(v.bt)
    setButtonLink(v.bl)
    setVisible(v.vis)
    setRows(v.rows)
    setFile(null)
    setFileKey((k) => k + 1)
    setShowBulk(false)
    setBulkText("")
    setBaseSnap(snapOf({ ...v, file: false }))
    setView("edit")
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  function applyStarter(id: string) {
    const st = STARTERS.find((x) => x.id === id)
    if (!st) return
    setType(st.type)
    setTitle(st.title)
    setBody(st.body)
    setButtonText(st.buttonText ?? "")
    setButtonLink(st.buttonLink ?? "")
    setRows((st.items ?? []).map((i) => ({ k: kid.current++, title: i.title, text: i.text, open: false })))
  }

  function leaveEditor() {
    if (dirty) {
      setConfirmState({ title: "Discard your changes?", body: "This section has changes that haven't been saved.", ok: "Discard", run: () => setView("list") })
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

  const updRow = (k: number, p: Partial<Row>) => setRows((r) => r.map((x) => (x.k === k ? { ...x, ...p } : x)))
  const moveRow = (k: number, dir: -1 | 1) =>
    setRows((r) => {
      const i = r.findIndex((x) => x.k === k)
      const j = i + dir
      if (i < 0 || j < 0 || j >= r.length) return r
      const n = [...r]
      ;[n[i], n[j]] = [n[j], n[i]]
      return n
    })
  function importBulk() {
    const added = bulkText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => {
        const i = l.indexOf("|")
        return i === -1 ? { title: l, text: "" } : { title: l.slice(0, i).trim(), text: l.slice(i + 1).trim() }
      })
    if (!added.length) return
    setRows((r) => [...r, ...added.map((a) => ({ k: kid.current++, title: a.title, text: a.text, open: false }))])
    setBulkText("")
    setShowBulk(false)
    notify(`${added.length} ${type === "faq" ? "questions" : "cards"} added`)
  }

  /* ---------- save (same queries as before) ---------- */
  async function handleSave(stay = false) {
    if (busy) return
    const pageKey = page.trim().toLowerCase()
    if (!pageKey) return notify("Please enter a page name (for example: home).", "err")
    const cleanItems = rows.filter((i) => i.title.trim() || i.text.trim()).map((i) => ({ title: i.title, text: i.text }))
    if (!title.trim() && !body.trim() && cleanItems.length === 0) return notify("Please add a title, some text, or items.", "err")
    if (type === "image_text" && !file && !editing?.image_url) return notify("Please choose an image.", "err")
    if (!linkOk(buttonLink)) return notify("Button link should start with /, #, https://, mailto: or tel:", "err")

    setBusy(true)
    let imageUrl: string | null = editing?.image_url || null

    if (type === "image_text" && file) {
      const up = optimise ? await optimiseImage(file) : file
      const safeName = up.name.replace(/[^a-zA-Z0-9._-]/g, "_")
      const path = `sections/${Date.now()}-${safeName}`
      const { error: upErr } = await supabase.storage.from("media").upload(path, up)
      if (upErr) {
        setBusy(false)
        return notify("Upload error: " + upErr.message, "err")
      }
      if (editing?.image_url) {
        const oldPath = pathFromUrl(editing.image_url)
        if (oldPath) await supabase.storage.from("media").remove([oldPath])
      }
      imageUrl = supabase.storage.from("media").getPublicUrl(path).data.publicUrl
    }

    const values = {
      page: pageKey,
      type,
      title: title.trim() || null,
      body: body.trim() || null,
      image_url: type === "image_text" ? imageUrl : null,
      button_text: buttonText.trim() || null,
      button_link: buttonLink.trim() || null,
      items: type === "cards" || type === "faq" ? cleanItems : [],
      visible,
    }

    const samePage = all.filter((s) => s.page === pageKey && s.id !== editing?.id)
    const nextOrder = samePage.length ? Math.max(...samePage.map((s) => s.sort_order)) + 1 : 1

    let error: { message: string } | null = null
    let saved: Section | null = null
    if (editing) {
      const moved = editing.page !== pageKey
      const r = await supabase
        .from("sections")
        .update(moved ? { ...values, sort_order: nextOrder } : values)
        .eq("id", editing.id)
        .select()
        .maybeSingle()
      error = r.error
      saved = (r.data as Section) || null
    } else {
      const r = await supabase
        .from("sections")
        .insert({ ...values, sort_order: nextOrder })
        .select()
        .maybeSingle()
      error = r.error
      saved = (r.data as Section) || null
    }

    setBusy(false)
    if (error) return notify("Error: " + error.message, "err")

    notify(editing ? "Section updated" : "Section added")
    setExtraPages((e) => e.filter((p) => p !== pageKey))
    await loadAll()
    if (stay && saved) {
      setEditing(saved)
      setFile(null)
      setFileKey((k) => k + 1)
      setBaseSnap(snapOf({ page: pageKey, type, title, body, bt: buttonText, bl: buttonLink, vis: visible, rows, file: false }))
      setPage(pageKey)
    } else setView("list")
  }

  const saveRef = useRef(handleSave)
  saveRef.current = handleSave
  const leaveRef = useRef(leaveEditor)
  leaveRef.current = leaveEditor

  /* ---------- section actions ---------- */
  async function toggleVisible(s: Section) {
    setAll((l) => l.map((x) => (x.id === s.id ? { ...x, visible: !s.visible } : x)))
    const { error } = await supabase.from("sections").update({ visible: !s.visible }).eq("id", s.id)
    if (error) {
      notify("Error: " + error.message, "err")
      loadAll()
    }
  }

  async function setPageVisible(p: string, vis: boolean) {
    const ids = all.filter((s) => s.page === p && s.visible !== vis).map((s) => s.id)
    if (!ids.length) return
    setAll((l) => l.map((x) => (ids.includes(x.id) ? { ...x, visible: vis } : x)))
    const { error } = await supabase.from("sections").update({ visible: vis }).in("id", ids)
    if (error) {
      notify("Error: " + error.message, "err")
      loadAll()
    } else notify(`${ids.length} section${ids.length > 1 ? "s" : ""} ${vis ? "shown" : "hidden"}`)
  }

  async function persistOrder(pageKey: string, ids: string[]) {
    const before = all
    setAll((l) =>
      l.map((s) => {
        if (s.page !== pageKey) return s
        const i = ids.indexOf(s.id)
        return i >= 0 ? { ...s, sort_order: i + 1 } : s
      })
    )
    const changes = ids.map((id, i) => ({ id, order: i + 1 })).filter((c) => before.find((s) => s.id === c.id)?.sort_order !== c.order)
    if (!changes.length) return
    const res = await Promise.all(changes.map((c) => supabase.from("sections").update({ sort_order: c.order }).eq("id", c.id)))
    const bad = res.find((r) => r.error)
    if (bad?.error) {
      notify("Error: " + bad.error.message, "err")
      loadAll()
    } else notify("Order saved")
  }

  function reorder(fromId: string, toId: string) {
    const from = all.find((s) => s.id === fromId)
    const to = all.find((s) => s.id === toId)
    if (!from || !to || from.page !== to.page) return
    const ids = all
      .filter((s) => s.page === from.page)
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((s) => s.id)
    const movingDown = from.sort_order < to.sort_order
    ids.splice(ids.indexOf(fromId), 1)
    ids.splice(ids.indexOf(toId) + (movingDown ? 1 : 0), 0, fromId)
    persistOrder(from.page, ids)
  }

  function move(s: Section, dir: -1 | 1) {
    const ids = all
      .filter((x) => x.page === s.page)
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((x) => x.id)
    const i = ids.indexOf(s.id)
    const j = i + dir
    if (j < 0 || j >= ids.length) return
    ;[ids[i], ids[j]] = [ids[j], ids[i]]
    persistOrder(s.page, ids)
  }

  async function duplicate(s: Section) {
    let img: string | null = null
    if (s.image_url) {
      const from = pathFromUrl(s.image_url)
      if (from) {
        const ext = from.includes(".") ? from.substring(from.lastIndexOf(".")) : ""
        const to = `sections/${Date.now()}-copy${ext}`
        const { error } = await supabase.storage.from("media").copy(from, to)
        if (!error) img = supabase.storage.from("media").getPublicUrl(to).data.publicUrl
      }
    }
    const same = all.filter((x) => x.page === s.page)
    const { error } = await supabase.from("sections").insert({
      page: s.page,
      type: s.type,
      title: s.title ? s.title + " (copy)" : null,
      body: s.body,
      image_url: img,
      button_text: s.button_text,
      button_link: s.button_link,
      items: s.items || [],
      visible: false,
      sort_order: (same.length ? Math.max(...same.map((x) => x.sort_order)) : 0) + 1,
    })
    if (error) notify("Error: " + error.message, "err")
    else {
      notify("Duplicated (hidden) at the end of the page")
      loadAll()
    }
  }

  function askDelete(s: Section) {
    setConfirmState({
      title: "Delete this section?",
      body: `“${s.title || s.type}” on the ${s.page} page will be removed permanently${s.image_url ? ", including its image" : ""}.`,
      ok: "Delete section",
      run: async () => {
        if (s.image_url) {
          const path = pathFromUrl(s.image_url)
          if (path) await supabase.storage.from("media").remove([path])
        }
        const { error } = await supabase.from("sections").delete().eq("id", s.id)
        if (error) notify("Error: " + error.message, "err")
        else {
          notify("Deleted")
          if (editing?.id === s.id) setView("list")
          loadAll()
        }
      },
    })
  }

  function exportPage() {
    const list = activePage === "all" ? all : all.filter((s) => s.page === activePage)
    const a = document.createElement("a")
    a.href = URL.createObjectURL(new Blob([JSON.stringify(list, null, 2)], { type: "application/json" }))
    a.download = `shivaytech-sections-${activePage}-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
    notify(`Exported ${list.length} sections`)
  }

  /* ---------- derived ---------- */
  const pages = useMemo(() => {
    const m = new Map<string, { n: number; vis: number }>()
    all.forEach((s) => {
      const c = m.get(s.page) || { n: 0, vis: 0 }
      c.n++
      if (s.visible) c.vis++
      m.set(s.page, c)
    })
    extraPages.forEach((p) => {
      if (!m.has(p)) m.set(p, { n: 0, vis: 0 })
    })
    return [...m.entries()].map(([name, v]) => ({ name, ...v }))
  }, [all, extraPages])

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase()
    const match = (s: Section) => {
      if (activePage !== "all" && s.page !== activePage) return false
      if (typeF && s.type !== typeF) return false
      if (visF === "visible" && !s.visible) return false
      if (visF === "hidden" && s.visible) return false
      if (!q) return true
      return [s.page, s.type, s.title, s.body, s.button_text, ...(s.items || []).flatMap((i) => [i.title, i.text])].join(" ").toLowerCase().includes(q)
    }
    const out: { page: string; rows: Section[] }[] = []
    const names = activePage === "all" ? pages.map((p) => p.name) : [activePage]
    names.forEach((p) => {
      const r = all.filter((s) => s.page === p && match(s)).sort((a, b) => a.sort_order - b.sort_order)
      if (r.length || (activePage !== "all" && !q && !typeF && visF === "all")) out.push({ page: p, rows: r })
    })
    return out
  }, [all, pages, activePage, query, typeF, visF])

  const stats = useMemo(
    () => ({
      pages: pages.length,
      sections: all.length,
      visible: all.filter((s) => s.visible).length,
      hidden: all.filter((s) => !s.visible).length,
      items: all.reduce((n, s) => n + (s.items?.length || 0), 0),
    }),
    [all, pages]
  )

  const filtersOn = !!(query || typeF || visF !== "all")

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
  }, [view, confirmState, activePage])

  /* ════════════════ render ════════════════ */

  if (checking) {
    return (
      <main className="cs">
        <style>{CSS}</style>
        <span className="sk" style={{ height: 34, width: 260, marginBottom: 20 }} />
        <section className="stat-row">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="sk" style={{ height: 86 }} />
          ))}
        </section>
      </main>
    )
  }

  const itemWord = type === "faq" ? "question" : "card"
  const imgShown = filePreview || editing?.image_url || null
  const livePreviewItems = rows.filter((r) => r.title.trim() || r.text.trim())
  const typeInfo = (t: string) => TYPES.find((x) => x.id === t) || TYPES[0]

  /* live preview of the section being edited */
  const preview = (
    <article className={"pv pv-" + type}>
      {type === "image_text" ? (
        <span className="pv-split">
          <span className="pv-img">{imgShown ? <img src={imgShown} alt="" /> : <em>🖼️ Image</em>}</span>
          <span className="pv-txt">
            {title && <h3>{title}</h3>}
            {body && <p>{body}</p>}
            {buttonText && <span className="pv-btn">{buttonText}</span>}
          </span>
        </span>
      ) : (
        <>
          {title && <h3>{title}</h3>}
          {body && type !== "faq" && <p>{body}</p>}
          {type === "cards" && (
            <span className="pv-cards">
              {livePreviewItems.map((r) => (
                <span key={r.k} className="pv-card">
                  <b>{r.title || "Untitled"}</b>
                  <small>{r.text}</small>
                </span>
              ))}
            </span>
          )}
          {type === "faq" && (
            <span className="pv-faq">
              {livePreviewItems.map((r, i) => (
                <span key={r.k} className={"pv-q" + (i === 0 ? " o" : "")}>
                  <b>
                    {r.title || "Question"} <i>{i === 0 ? "−" : "+"}</i>
                  </b>
                  {i === 0 && <small>{r.text}</small>}
                </span>
              ))}
            </span>
          )}
          {type === "cta" && buttonText && <span className="pv-btn">{buttonText}</span>}
        </>
      )}
      {!title && !body && livePreviewItems.length === 0 && !buttonText && <span className="pv-empty">Start typing — your section appears here.</span>}
    </article>
  )

  return (
    <main className="cs">
      <style>{CSS}</style>

      {/* ───────────── LIST VIEW ───────────── */}
      {view === "list" && (
        <>
          <header className="cs-head">
            <div>
              <h1>Section Builder</h1>
              <p>Add, reorder and control the content blocks on every page of your website.</p>
            </div>
            <span className="head-act">
              <button className="btn" onClick={exportPage} disabled={!all.length}>
                ⤓ Export
              </button>
              <button className="btn primary" onClick={() => openEditor(null)}>
                ＋ New section <kbd>N</kbd>
              </button>
            </span>
          </header>

          <section className="stat-row">
            {[
              { l: "Pages", n: stats.pages, s: "with custom content" },
              { l: "Sections", n: stats.sections, s: stats.items + " cards & questions inside" },
              { l: "Visible", n: stats.visible, s: "live on website", hot: true },
              { l: "Hidden", n: stats.hidden, s: "saved but not shown" },
            ].map((c) => (
              <article key={c.l} className="stat">
                <span className="stat-l">{c.l}</span>
                <b>{loading ? "–" : c.n}</b>
                <span className={"stat-s" + (c.hot ? " hot" : "")}>{c.s}</span>
              </article>
            ))}
          </section>

          <section className="layout">
            {/* ---- page rail ---- */}
            <aside className="rail">
              <h4>Pages</h4>
              <button className={"pg" + (activePage === "all" ? " on" : "")} onClick={() => setActivePage("all")}>
                <span>All pages</span>
                <i>{stats.sections}</i>
              </button>
              {pages.map((p) => (
                <button key={p.name} className={"pg" + (activePage === p.name ? " on" : "")} onClick={() => setActivePage(p.name)}>
                  <span>{p.name}</span>
                  <i title={`${p.vis} of ${p.n} visible`}>{p.n}</i>
                </button>
              ))}
              {addingPage ? (
                <span className="newpg">
                  <input
                    autoFocus
                    placeholder="page-name"
                    value={newPage}
                    onChange={(e) => setNewPage(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        const n = newPage.trim().toLowerCase().replace(/\s+/g, "-")
                        if (n) {
                          setExtraPages((x) => (x.includes(n) ? x : [...x, n]))
                          setActivePage(n)
                        }
                        setNewPage("")
                        setAddingPage(false)
                      } else if (e.key === "Escape") setAddingPage(false)
                    }}
                  />
                  <small>Enter to add</small>
                </span>
              ) : (
                <button className="pg add" onClick={() => setAddingPage(true)}>
                  ＋ New page
                </button>
              )}
            </aside>

            {/* ---- sections ---- */}
            <section className="content">
              <section className="bar">
                <label className="search">
                  <span>⌕</span>
                  <input placeholder="Search titles, text, buttons…" value={query} onChange={(e) => setQuery(e.target.value)} />
                  {query && (
                    <button className="x" onClick={() => setQuery("")} aria-label="Clear search">
                      ✕
                    </button>
                  )}
                </label>
                <select value={typeF} onChange={(e) => setTypeF(e.target.value)} aria-label="Block type">
                  <option value="">All block types</option>
                  {TYPES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
                <span className="seg">
                  {(["all", "visible", "hidden"] as const).map((f) => (
                    <button key={f} className={"btn" + (visF === f ? " on" : "")} onClick={() => setVisF(f)}>
                      {f === "all" ? "All" : f === "visible" ? "Visible" : "Hidden"}
                    </button>
                  ))}
                </span>
              </section>

              {activePage !== "all" && (
                <section className="pagebar">
                  <span>
                    <b>/{activePage === "home" ? "" : activePage}</b>
                    <small>{all.filter((s) => s.page === activePage).length} sections · drag ⠿ to reorder</small>
                  </span>
                  <span className="head-act">
                    <a className="btn sm" href={pageUrl(activePage)} target="_blank" rel="noopener noreferrer">
                      ↗ View page
                    </a>
                    <button className="btn sm" onClick={() => setPageVisible(activePage, true)}>
                      Show all
                    </button>
                    <button className="btn sm" onClick={() => setPageVisible(activePage, false)}>
                      Hide all
                    </button>
                    <button className="btn sm primary" onClick={() => openEditor(null)}>
                      ＋ Add here
                    </button>
                  </span>
                </section>
              )}

              {loading ? (
                [0, 1, 2].map((i) => <span key={i} className="sk" style={{ height: 78, marginBottom: 10 }} />)
              ) : groups.length === 0 ? (
                <section className="empty">
                  <span className="empty-i">{all.length ? "🔭" : "🧱"}</span>
                  <h3>{all.length ? "No sections match" : "No sections yet"}</h3>
                  <p>{all.length ? "Try a different word or clear the filters." : "Build your first block — text, cards, FAQ, image or call to action."}</p>
                  {filtersOn ? (
                    <button
                      className="btn"
                      onClick={() => {
                        setQuery("")
                        setTypeF("")
                        setVisF("all")
                      }}
                    >
                      Clear filters
                    </button>
                  ) : (
                    <button className="btn primary" onClick={() => openEditor(null)}>
                      ＋ New section
                    </button>
                  )}
                </section>
              ) : (
                groups.map((g) => (
                  <section key={g.page} className="grp">
                    {activePage === "all" && (
                      <h3 className="grp-h">
                        /{g.page === "home" ? "" : g.page}
                        <i>{g.rows.length}</i>
                      </h3>
                    )}
                    {g.rows.length === 0 && (
                      <section className="empty small">
                        <p>No sections on this page yet.</p>
                        <button className="btn primary sm" onClick={() => openEditor(null)}>
                          ＋ Add the first one
                        </button>
                      </section>
                    )}
                    {g.rows.map((s, idx) => {
                      const ti = typeInfo(s.type)
                      const snippet = s.type === "cards" || s.type === "faq" ? `${s.items?.length || 0} ${s.type === "faq" ? "questions" : "cards"}` : (s.body || "").replace(/\s+/g, " ")
                      return (
                        <article
                          key={s.id}
                          className={"blk" + (s.visible ? "" : " off") + (dragId === s.id ? " dragging" : "") + (overId === s.id && dragId !== s.id ? " over" : "")}
                          style={{ animationDelay: Math.min(idx, 8) * 30 + "ms" }}
                          onDragOver={(e) => {
                            const from = all.find((x) => x.id === dragId)
                            if (dragId && dragId !== s.id && from?.page === s.page) {
                              e.preventDefault()
                              setOverId(s.id)
                            }
                          }}
                          onDrop={(e) => {
                            e.preventDefault()
                            if (dragId) reorder(dragId, s.id)
                            setDragId(null)
                            setOverId(null)
                          }}
                        >
                          <span
                            className="grip"
                            draggable
                            title="Drag to reorder"
                            onDragStart={(e) => {
                              setDragId(s.id)
                              e.dataTransfer.effectAllowed = "move"
                              e.dataTransfer.setData("text/plain", s.id)
                            }}
                            onDragEnd={() => {
                              setDragId(null)
                              setOverId(null)
                            }}
                          >
                            ⠿
                          </span>
                          <span className="ord">{s.sort_order}</span>
                          {s.type === "image_text" && s.image_url ? (
                            <span className="thumb">
                              <img src={s.image_url} alt="" loading="lazy" />
                            </span>
                          ) : (
                            <span className="ticon">{ti.icon}</span>
                          )}
                          <span className="b-body" onClick={() => openEditor(s)}>
                            <b>{s.title || "(no heading)"}</b>
                            <small>{snippet || ti.label}</small>
                            <span className="b-tags">
                              <em>{ti.label}</em>
                              {activePage === "all" ? null : <em className="pgtag">{s.page}</em>}
                              {s.button_text && <em>🔘 {s.button_text}</em>}
                            </span>
                          </span>
                          <label className="switch" title={s.visible ? "Visible — click to hide" : "Hidden — click to show"}>
                            <input type="checkbox" checked={s.visible} onChange={() => toggleVisible(s)} />
                            <span className="track" />
                          </label>
                          <span className="acts">
                            <button className="btn sm ic" title="Move up" onClick={() => move(s, -1)}>
                              ↑
                            </button>
                            <button className="btn sm ic" title="Move down" onClick={() => move(s, 1)}>
                              ↓
                            </button>
                            <button className="btn sm" onClick={() => openEditor(s)}>
                              Edit
                            </button>
                            <button className="btn sm ic" title="Duplicate" onClick={() => duplicate(s)}>
                              ⧉
                            </button>
                            <button className="btn sm ic danger" title="Delete" onClick={() => askDelete(s)}>
                              🗑
                            </button>
                          </span>
                        </article>
                      )
                    })}
                  </section>
                ))
              )}
            </section>
          </section>
        </>
      )}

      {/* ───────────── EDITOR VIEW ───────────── */}
      {view === "edit" && (
        <>
          <header className="cs-head">
            <div className="ed-title">
              <button className="btn" onClick={leaveEditor}>
                ← Sections
              </button>
              <div>
                <h1>{editing ? "Editing section" : "New section"}</h1>
                <p className={dirty ? "unsaved" : "saved"}>{busy ? "Saving…" : dirty ? "● Unsaved changes" : "✓ All changes saved"}</p>
              </div>
            </div>
            <span className="head-act">
              <button className="btn" onClick={() => handleSave(true)} disabled={busy}>
                Save <kbd>Ctrl S</kbd>
              </button>
              <button className="btn primary" onClick={() => handleSave(false)} disabled={busy}>
                {busy ? "Saving…" : editing ? "Save & close" : "Add section"}
              </button>
            </span>
          </header>

          <section className="ed-grid">
            <section className="ed-main">
              {!editing && (
                <section className="panel">
                  <h4>Start from a template</h4>
                  <span className="starters">
                    {STARTERS.map((st) => (
                      <button key={st.id} className="pill" onClick={() => applyStarter(st.id)}>
                        {st.icon} {st.label}
                      </button>
                    ))}
                  </span>
                </section>
              )}

              <section className="panel">
                <h4>Block type</h4>
                <span className="types">
                  {TYPES.map((t) => (
                    <button key={t.id} className={"tcard" + (type === t.id ? " on" : "")} onClick={() => setType(t.id)}>
                      <span>{t.icon}</span>
                      <b>{t.label}</b>
                      <small>{t.desc}</small>
                    </button>
                  ))}
                </span>
              </section>

              <section className="panel">
                <h4>Content</h4>
                <label className="fld">
                  <small>Page (lowercase name — for example: home, about, offers)</small>
                  <input list="cs-pages" value={page} onChange={(e) => setPage(e.target.value)} />
                  <datalist id="cs-pages">
                    {["home", "about", "offers", ...pages.map((p) => p.name).filter((p) => !["home", "about", "offers"].includes(p))].map((p) => (
                      <option key={p} value={p} />
                    ))}
                  </datalist>
                </label>
                {editing && editing.page !== page.trim().toLowerCase() && page.trim() && <small className="warn">Saving will move this section to the end of “{page.trim().toLowerCase()}”.</small>}

                <label className="fld">
                  <small>Heading</small>
                  <input placeholder="Heading" value={title} onChange={(e) => setTitle(e.target.value)} />
                </label>
                {type !== "faq" && (
                  <label className="fld">
                    <small>Paragraph text</small>
                    <textarea placeholder="Paragraph text" value={body} onChange={(e) => setBody(e.target.value)} rows={5} />
                  </label>
                )}
              </section>

              {type === "image_text" && (
                <section className="panel">
                  <h4>Image</h4>
                  {imgShown ? (
                    <span className="cov">
                      <img src={imgShown} alt="Preview" />
                      <span className="cov-act">
                        <label className="btn sm" htmlFor="cs-file">
                          Replace
                        </label>
                      </span>
                    </span>
                  ) : (
                    <label
                      htmlFor="cs-file"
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
                      <b>Drop an image or click to browse</b>
                      <small>JPG, PNG, WebP or GIF · up to 12 MB</small>
                    </label>
                  )}
                  <input id="cs-file" key={fileKey} className="hide" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => pickFile(e.target.files?.[0])} />
                  <label className="chk">
                    <input
                      type="checkbox"
                      checked={optimise}
                      onChange={(e) => {
                        setOptimise(e.target.checked)
                        lsSet("st-cs-optimise", e.target.checked ? "1" : "0")
                      }}
                    />
                    Optimise for speed (WebP, max 1600px)
                  </label>
                </section>
              )}

              {(type === "image_text" || type === "cta") && (
                <section className="panel">
                  <h4>Button (optional)</h4>
                  <span className="row2">
                    <input placeholder="Button text" value={buttonText} onChange={(e) => setButtonText(e.target.value)} />
                    <input placeholder="Link — /Contact or https://…" value={buttonLink} onChange={(e) => setButtonLink(e.target.value)} />
                  </span>
                  {!linkOk(buttonLink) && <small className="warn">Link should start with /, #, https://, mailto: or tel:</small>}
                </section>
              )}

              {(type === "cards" || type === "faq") && (
                <section className="panel">
                  <span className="ph">
                    <h4>
                      {type === "faq" ? "Questions" : "Cards"} ({rows.length})
                    </h4>
                    <span className="head-act">
                      <button className="btn sm" onClick={() => setShowBulk((b) => !b)}>
                        ⚡ Quick add
                      </button>
                      <button className="btn sm" onClick={() => setRows((r) => r.map((x) => ({ ...x, open: !r.every((y) => y.open) })))}>
                        Expand / collapse
                      </button>
                    </span>
                  </span>

                  {showBulk && (
                    <span className="bulkbox">
                      <textarea
                        value={bulkText}
                        onChange={(e) => setBulkText(e.target.value)}
                        rows={5}
                        placeholder={`One per line, like:\n${type === "faq" ? "How long does it take? | About 2 weeks" : "Web Design | Beautiful, fast websites"}`}
                      />
                      <span className="head-act">
                        <button className="btn sm primary" onClick={importBulk}>
                          Add to list
                        </button>
                        <button className="btn sm" onClick={() => setShowBulk(false)}>
                          Cancel
                        </button>
                      </span>
                    </span>
                  )}

                  {rows.length === 0 && <small>No {itemWord}s yet — add one below.</small>}
                  {rows.map((r, i) => (
                    <article key={r.k} className="irow">
                      <span className="i-head">
                        <span className="ord">{i + 1}</span>
                        <input
                          placeholder={type === "faq" ? "Question" : "Card title"}
                          value={r.title}
                          onChange={(e) => updRow(r.k, { title: e.target.value })}
                        />
                        <button className="btn sm ic" onClick={() => updRow(r.k, { open: !r.open })} title="Show or hide the text">
                          {r.open ? "▴" : "▾"}
                        </button>
                        <button className="btn sm ic" onClick={() => moveRow(r.k, -1)} disabled={i === 0} title="Move up">
                          ↑
                        </button>
                        <button className="btn sm ic" onClick={() => moveRow(r.k, 1)} disabled={i === rows.length - 1} title="Move down">
                          ↓
                        </button>
                        <button className="btn sm ic" onClick={() => setRows((s) => { const n = [...s]; n.splice(i + 1, 0, { ...r, k: kid.current++ }); return n })} title="Duplicate">
                          ⧉
                        </button>
                        <button className="btn sm ic danger" onClick={() => setRows((s) => s.filter((x) => x.k !== r.k))} title="Remove">
                          ✕
                        </button>
                      </span>
                      {(r.open || !r.text) && (
                        <textarea placeholder={type === "faq" ? "Answer" : "Card text"} value={r.text} onChange={(e) => updRow(r.k, { text: e.target.value })} rows={3} />
                      )}
                      {!r.open && r.text && <small className="clip">{r.text}</small>}
                    </article>
                  ))}
                  <button className="btn" onClick={() => setRows((r) => [...r, { k: kid.current++, title: "", text: "", open: true }])}>
                    ＋ Add {itemWord}
                  </button>
                </section>
              )}

              <section className="panel">
                <label className="switch big">
                  <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} />
                  <span className="track" />
                  <span className="sw-t">
                    <b>{visible ? "Visible on the website" : "Hidden"}</b>
                    <small>{visible ? "Visitors can see this section" : "Saved, but not shown to visitors"}</small>
                  </span>
                </label>
              </section>
            </section>

            <aside className="ed-side">
              <section className="panel">
                <span className="ph">
                  <h4>Live preview</h4>
                  <small>{typeInfo(type).label}</small>
                </span>
                {preview}
                <small className="note">Approximate preview — your website's own colors and fonts apply.</small>
              </section>
              {editing && (
                <section className="panel">
                  <h4>Actions</h4>
                  <span className="head-act">
                    <button className="btn sm" onClick={() => duplicate(editing)}>
                      ⧉ Duplicate
                    </button>
                    <a className="btn sm" href={pageUrl(editing.page)} target="_blank" rel="noopener noreferrer">
                      ↗ View page
                    </a>
                    <button className="btn sm danger" onClick={() => askDelete(editing)}>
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
        <span className={"cs-toast " + toast.kind} key={toast.id}>
          <i /> {toast.msg}
        </span>
      )}
    </main>
  )
}

/* ════════════════════════════════════════════════════════════════ */

const CSS = `
.cs{--a:var(--ac,#60a5fa);--a2:var(--ac2,#a78bfa);--r:var(--rgb,96,165,250);
  position:relative;max-width:1450px;margin:0 auto;color:#e2e8f0}
.cs h1,.cs h2,.cs h3,.cs h4{margin:0}
.cs kbd{font:inherit;font-size:10px;font-weight:700;margin-left:8px;padding:1px 6px;border-radius:5px;color:var(--a);background:rgba(var(--r),.1);border:1px solid rgba(var(--r),.3)}
.cs .hide{display:none}
.cs small{color:#64748b}
.cs small.warn{color:#fcd34d}

/* ---------- buttons ---------- */
.adm-content .cs button.btn,.adm-content .cs a.btn,.adm-content .cs label.btn{
  display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:9px 15px;cursor:pointer;text-decoration:none;
  font:inherit;font-size:13.5px;font-weight:700;border-radius:11px!important;white-space:nowrap;
  background:rgba(8,14,32,.85)!important;color:#dbeafe!important;border:1px solid rgba(var(--r),.3)!important;
}
.adm-content .cs button.btn:hover,.adm-content .cs a.btn:hover,.adm-content .cs label.btn:hover{border-color:var(--a)!important;box-shadow:0 0 18px rgba(var(--r),.25)}
.adm-content .cs button.btn.on{background:linear-gradient(135deg,rgba(var(--r),.4),rgba(var(--r),.12))!important;color:#fff!important;border-color:rgba(var(--r),.6)!important}
.adm-content .cs .btn.primary{background:linear-gradient(135deg,var(--a2),var(--a))!important;color:#fff!important;border-color:transparent!important;box-shadow:0 8px 26px rgba(var(--r),.38)}
.adm-content .cs .btn.danger{background:rgba(220,38,38,.13)!important;color:#fecaca!important;border-color:rgba(248,113,113,.45)!important}
.adm-content .cs .btn.danger:hover{border-color:#f87171!important;box-shadow:0 0 18px rgba(220,38,38,.3)}
.adm-content .cs button.btn.danger.solid{background:linear-gradient(135deg,#dc2626,#ef4444)!important;color:#fff!important;border-color:transparent!important}
.adm-content .cs .btn.sm{padding:6px 11px;font-size:12.5px;border-radius:9px!important}
.adm-content .cs .btn.ic{padding:6px 9px}
.adm-content .cs button.btn:disabled{opacity:.4;cursor:not-allowed;box-shadow:none}
.adm-content .cs button.x{background:transparent!important;border:0!important;color:#64748b!important;padding:2px 6px;box-shadow:none!important}
.adm-content .cs button.pill{padding:6px 13px;font-size:12.5px;border-radius:99px!important;background:rgba(8,14,32,.7)!important;color:#cbd5e1!important;border:1px solid rgba(var(--r),.3)!important}
.adm-content .cs button.pill:hover{color:#fff!important;border-color:var(--a)!important}

/* ---------- header / stats ---------- */
.cs-head{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap;margin-bottom:22px}
.cs-head h1{font-size:clamp(24px,3vw,32px);font-weight:800;letter-spacing:-.03em;background:linear-gradient(100deg,#fff,var(--a));-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
.cs-head p{margin:5px 0 0;font-size:13.5px;color:#64748b!important}
.unsaved{color:#fcd34d!important}.saved{color:#6ee7b7!important}
.head-act{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.ed-title{display:flex;align-items:center;gap:14px}
.stat-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:14px;margin-bottom:22px}
.stat{position:relative;overflow:hidden;display:flex;flex-direction:column;gap:3px;padding:16px 18px;border-radius:16px;border:1px solid var(--line);background:linear-gradient(180deg,rgba(11,18,38,.8),rgba(3,7,20,.9))}
.stat::before{content:"";position:absolute;right:-30px;top:-30px;width:90px;height:90px;border-radius:50%;background:radial-gradient(circle,rgba(var(--r),.25),transparent 70%)}
.stat-l{font-size:11.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#64748b}
.stat b{font-size:30px;font-weight:800;letter-spacing:-.03em;color:#fff}
.stat-s{font-size:12px;font-weight:600;color:#64748b}.stat-s.hot{color:#6ee7b7}

/* ---------- layout ---------- */
.layout{display:grid;grid-template-columns:210px minmax(0,1fr);gap:20px;align-items:start}
.rail{position:sticky;top:84px;display:flex;flex-direction:column;gap:6px;padding:14px;border-radius:18px;border:1px solid var(--line);background:linear-gradient(180deg,rgba(11,18,38,.8),rgba(3,7,20,.9))}
.rail h4{font-size:11.5px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--a);margin:0 4px 6px}
.adm-content .cs button.pg{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:9px 12px;border-radius:11px!important;font-size:13.5px;text-align:left;
  background:transparent!important;color:#a5b4cc!important;border:1px solid transparent!important}
.adm-content .cs button.pg:hover{background:rgba(var(--r),.1)!important;color:#fff!important}
.adm-content .cs button.pg.on{background:linear-gradient(135deg,rgba(var(--r),.38),rgba(var(--r),.1))!important;color:#fff!important;border-color:rgba(var(--r),.5)!important}
.adm-content .cs button.pg.add{color:var(--a)!important;border:1px dashed rgba(var(--r),.35)!important;justify-content:center;margin-top:4px}
.pg i{font-style:normal;font-size:11px;font-weight:700;padding:1px 8px;border-radius:99px;background:rgba(var(--r),.16);color:var(--a)}
.newpg{display:flex;flex-direction:column;gap:3px}
.content{min-width:0}
.bar{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-bottom:14px}
.search{flex:1 1 240px;display:flex;align-items:center;gap:8px;padding:0 12px;border-radius:12px;border:1px solid rgba(var(--r),.25);background:rgba(8,14,32,.85)}
.search:focus-within{border-color:var(--a);box-shadow:0 0 0 4px rgba(var(--r),.14)}
.search span{color:var(--a);font-size:17px}
.adm-content .cs .search input{flex:1;border:0!important;background:transparent!important;box-shadow:none!important;padding:10px 0;min-width:0}
.seg{display:inline-flex;gap:4px;padding:3px;border-radius:13px;border:1px solid var(--line);background:rgba(8,14,32,.6)}
.adm-content .cs .seg button.btn{border-color:transparent!important;background:transparent!important;padding:6px 12px}
.adm-content .cs .seg button.btn.on{background:linear-gradient(135deg,rgba(var(--r),.4),rgba(var(--r),.12))!important;border-color:rgba(var(--r),.5)!important}
.adm-content .cs select{padding:10px 12px}
.pagebar{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding:12px 16px;margin-bottom:14px;border-radius:14px;border:1px solid rgba(var(--r),.35);background:rgba(var(--r),.07)}
.pagebar > span:first-child{display:flex;flex-direction:column;gap:2px}
.pagebar b{font-size:16px;color:#fff}

/* ---------- section blocks ---------- */
.grp{margin-bottom:24px;display:flex;flex-direction:column;gap:10px}
.grp-h{display:flex;align-items:center;gap:10px;font-size:13px;font-weight:800;letter-spacing:.06em;color:#93a4c0}
.grp-h::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,var(--line),transparent)}
.grp-h i{font-style:normal;font-size:11px;padding:1px 8px;border-radius:99px;background:rgba(var(--r),.15);color:var(--a);order:1}
.blk{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:16px;border:1px solid var(--line);
  background:linear-gradient(180deg,rgba(11,18,38,.8),rgba(3,7,20,.9));transition:border-color .2s,box-shadow .2s,opacity .2s,transform .2s;animation:csIn .35s both;flex-wrap:wrap}
.blk:hover{border-color:rgba(var(--r),.5);box-shadow:0 0 26px rgba(var(--r),.14)}
.blk.off{opacity:.55}
.blk.dragging{opacity:.35;transform:scale(.99)}
.blk.over{border-color:var(--a);box-shadow:0 -3px 0 var(--a),0 0 26px rgba(var(--r),.3)}
.grip{cursor:grab;font-size:20px;line-height:1;color:#64748b;padding:4px 2px;user-select:none}
.grip:hover{color:var(--a)}.grip:active{cursor:grabbing}
.ord{flex:0 0 26px;height:26px;border-radius:8px;display:grid;place-items:center;font-size:12px;font-weight:800;color:var(--a);background:rgba(var(--r),.12);border:1px solid rgba(var(--r),.3)}
.ticon,.thumb{flex:0 0 54px;height:54px;border-radius:12px;display:grid;place-items:center;font-size:24px;overflow:hidden;background:linear-gradient(135deg,rgba(var(--r),.22),rgba(3,7,20,.9));border:1px solid var(--line)}
.thumb img{width:100%;height:100%;object-fit:cover}
.b-body{flex:1;min-width:180px;display:flex;flex-direction:column;gap:3px;cursor:pointer}
.b-body b{font-size:15px;color:#f8fafc;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.b-body:hover b{color:var(--a)}
.b-body small{display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden;font-size:12.5px}
.b-tags{display:flex;flex-wrap:wrap;gap:5px;margin-top:2px}
.b-tags em{font-style:normal;font-size:11px;font-weight:700;padding:2px 9px;border-radius:99px;color:var(--a);background:rgba(var(--r),.1);border:1px solid rgba(var(--r),.3)}
.b-tags em.pgtag{color:#cbd5e1;background:rgba(148,163,184,.1);border-color:rgba(148,163,184,.3)}
.acts{display:flex;gap:6px;flex-wrap:wrap}

.switch{display:flex;align-items:center;gap:12px;cursor:pointer}
.switch input{position:absolute;opacity:0;pointer-events:none}
.track{position:relative;flex:0 0 44px;height:25px;border-radius:99px;background:rgba(100,116,139,.3);border:1px solid rgba(100,116,139,.5);transition:background .25s,box-shadow .25s}
.track::after{content:"";position:absolute;top:2px;left:2px;width:19px;height:19px;border-radius:50%;background:#fff;transition:transform .25s}
.switch input:checked + .track{background:linear-gradient(135deg,var(--a2),var(--a));border-color:transparent;box-shadow:0 0 16px rgba(var(--r),.5)}
.switch input:checked + .track::after{transform:translateX(19px)}
.switch input:focus-visible + .track{outline:2px solid var(--a);outline-offset:2px}
.sw-t{display:flex;flex-direction:column;line-height:1.3}.sw-t b{font-size:14px;color:#f1f5f9}

.empty{display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;padding:52px 20px;border-radius:20px;border:1px dashed rgba(var(--r),.3);background:rgba(8,14,32,.4)}
.empty.small{padding:22px}.empty.small p{margin:0}
.empty-i{font-size:44px}.empty h3{font-size:19px;color:#f8fafc}
.empty p{margin:0 0 10px;color:#64748b!important;font-size:14px}
.sk{display:block;border-radius:16px;background:linear-gradient(100deg,rgba(var(--r),.06) 30%,rgba(var(--r),.16) 50%,rgba(var(--r),.06) 70%);background-size:300% 100%;animation:csSk 1.4s linear infinite}

/* ---------- editor ---------- */
.ed-grid{display:grid;grid-template-columns:minmax(0,1fr) 400px;gap:22px;align-items:start}
.ed-main{display:flex;flex-direction:column;gap:14px;min-width:0}
.ed-side{position:sticky;top:96px;display:flex;flex-direction:column;gap:14px}
.panel{display:flex;flex-direction:column;gap:12px;padding:16px;border-radius:16px;border:1px solid var(--line);background:linear-gradient(180deg,rgba(11,18,38,.82),rgba(3,7,20,.9))}
.panel h4{font-size:11.5px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--a)}
.ph{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
.fld{display:flex;flex-direction:column;gap:5px}
.row2{display:flex;gap:10px;flex-wrap:wrap}.row2 > input{flex:1 1 200px;min-width:0}
.starters{display:flex;flex-wrap:wrap;gap:8px}
.types{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.adm-content .cs button.tcard{display:flex;flex-direction:column;align-items:flex-start;gap:3px;padding:12px;text-align:left;border-radius:14px!important;background:rgba(8,14,32,.6)!important;border:1px solid var(--line)!important;color:#cbd5e1!important}
.adm-content .cs button.tcard span{font-size:22px}
.adm-content .cs button.tcard b{font-size:13.5px;color:#f1f5f9}
.adm-content .cs button.tcard small{font-size:11.5px;font-weight:500;color:#64748b!important}
.adm-content .cs button.tcard:hover{border-color:rgba(var(--r),.6)!important}
.adm-content .cs button.tcard.on{background:linear-gradient(135deg,rgba(var(--r),.32),rgba(var(--r),.08))!important;border-color:var(--a)!important;box-shadow:0 0 22px rgba(var(--r),.3)}
.chk{display:flex;align-items:center;gap:8px;font-size:13px;color:#cbd5e1;cursor:pointer}
.irow{display:flex;flex-direction:column;gap:8px;padding:10px;border-radius:14px;border:1px solid var(--line);background:rgba(8,14,32,.5)}
.i-head{display:flex;align-items:center;gap:6px}
.i-head input{flex:1;min-width:0}
.clip{display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden;padding-left:32px}
.bulkbox{display:flex;flex-direction:column;gap:8px}
.adm-content .cs textarea{width:100%;box-sizing:border-box;padding:12px;font-size:14px;line-height:1.6;resize:vertical}

.drop{display:flex;flex-direction:column;align-items:center;gap:4px;padding:28px 12px;text-align:center;cursor:pointer;border-radius:14px;border:1.5px dashed rgba(var(--r),.4);background:rgba(var(--r),.04);transition:border-color .2s,background .2s}
.drop:hover,.drop.over{border-color:var(--a);background:rgba(var(--r),.12)}
.drop span{font-size:30px}.drop b{font-size:13.5px;color:#e2e8f0}.drop small{font-size:11.5px}
.cov{position:relative;display:block;border-radius:12px;overflow:hidden;border:1px solid var(--line)}
.cov img{display:block;width:100%;max-height:260px;object-fit:cover}
.cov-act{position:absolute;left:8px;bottom:8px}
.note{display:block;font-size:11.5px}

/* ---------- live preview ---------- */
.pv{display:flex;flex-direction:column;gap:10px;padding:20px;border-radius:14px;background:#070d1f;border:1px solid var(--line);min-height:120px}
.pv h3{font-size:20px;font-weight:800;color:#fff;letter-spacing:-.02em}
.pv p{margin:0;font-size:13.5px;line-height:1.65;color:#94a3b8!important;white-space:pre-wrap}
.pv-btn{align-self:flex-start;padding:8px 18px;border-radius:99px;font-size:13px;font-weight:700;color:#fff;background:linear-gradient(135deg,var(--a2),var(--a))}
.pv-cta{align-items:center;text-align:center;padding:30px 20px;background:radial-gradient(circle at 50% 0,rgba(var(--r),.2),#070d1f 70%)}
.pv-cta .pv-btn{align-self:center}
.pv-split{display:grid;grid-template-columns:1fr 1fr;gap:14px;align-items:center}
.pv-img{display:grid;place-items:center;aspect-ratio:4/3;border-radius:10px;overflow:hidden;background:rgba(var(--r),.1);border:1px dashed rgba(var(--r),.3)}
.pv-img img{width:100%;height:100%;object-fit:cover}.pv-img em{font-style:normal;font-size:12px;color:#64748b}
.pv-txt{display:flex;flex-direction:column;gap:8px}
.pv-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px}
.pv-card{display:flex;flex-direction:column;gap:4px;padding:12px;border-radius:12px;border:1px solid var(--line);background:rgba(var(--r),.06)}
.pv-card b{font-size:13px;color:#f1f5f9}.pv-card small{font-size:11.5px;line-height:1.5}
.pv-faq{display:flex;flex-direction:column;gap:6px}
.pv-q{display:flex;flex-direction:column;gap:4px;padding:10px 12px;border-radius:10px;border:1px solid var(--line);background:rgba(var(--r),.05)}
.pv-q b{display:flex;justify-content:space-between;gap:8px;font-size:13px;color:#e2e8f0}.pv-q b i{font-style:normal;color:var(--a)}
.pv-q small{font-size:12px;line-height:1.55}
.pv-empty{font-size:12.5px;color:#64748b;text-align:center;padding:20px 0}

/* ---------- modal + toast ---------- */
.modal-back{position:fixed;inset:0;z-index:120;display:grid;place-items:center;padding:16px;background:rgba(0,0,6,.65);backdrop-filter:blur(6px);animation:csFade .2s both}
.modal{width:100%;max-width:440px;padding:24px;border-radius:20px;border:1px solid rgba(var(--r),.45);background:linear-gradient(180deg,rgba(11,18,38,.98),rgba(3,7,20,.99));box-shadow:0 40px 100px rgba(0,0,0,.7),0 0 60px rgba(var(--r),.2);animation:csIn .3s both}
.modal h3{font-size:19px;color:#fff;margin-bottom:8px}
.modal p{margin:0 0 20px;font-size:14px;line-height:1.6;color:#94a3b8!important}
.modal-act{display:flex;justify-content:flex-end;gap:10px}
.cs-toast{position:fixed;right:24px;bottom:28px;z-index:130;display:flex;align-items:center;gap:10px;max-width:min(92vw,380px);padding:11px 18px;border-radius:14px;font-size:13.5px;font-weight:600;color:#e0ecff;
  background:rgba(8,14,32,.96);border:1px solid rgba(var(--r),.5);box-shadow:0 0 30px rgba(var(--r),.3);animation:csToast .35s cubic-bezier(.2,.8,.2,1) both}
.cs-toast i{flex:0 0 8px;height:8px;border-radius:50%;background:var(--a);box-shadow:0 0 10px var(--a)}
.cs-toast.err{border-color:rgba(248,113,113,.6);color:#fecaca}.cs-toast.err i{background:#f87171;box-shadow:0 0 10px #f87171}

@keyframes csIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes csFade{from{opacity:0}to{opacity:1}}
@keyframes csToast{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes csSk{to{background-position:-300% 0}}

@media (max-width:1100px){.ed-grid{grid-template-columns:1fr}.ed-side{position:static}}
@media (max-width:900px){
  .layout{grid-template-columns:1fr}
  .rail{position:static;flex-direction:row;flex-wrap:wrap;align-items:center}
  .rail h4{width:100%}
  .adm-content .cs button.pg{flex:0 0 auto}
  .cs-toast{left:16px;right:16px;bottom:96px}
}
@media (max-width:560px){.pv-split{grid-template-columns:1fr}.acts{width:100%}}
@media (prefers-reduced-motion:reduce){.cs *{animation-duration:.01ms!important;transition-duration:.01ms!important}}
`