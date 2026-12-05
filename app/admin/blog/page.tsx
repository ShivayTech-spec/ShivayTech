"use client"
/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "../../../lib/supabase"

/* ════════════════════════════════════════════════════════════════
   Blog Studio — same table (posts) + same storage bucket (media/blog)
   as before. No new columns needed.
   ════════════════════════════════════════════════════════════════ */

type Post = {
  id: string
  title: string
  slug: string
  excerpt: string | null
  content: string
  cover_url: string | null
  published: boolean
  created_at: string
  updated_at?: string | null
}

type ConfirmState = {
  title: string
  body: string
  ok: string
  danger?: boolean
  run: () => void | Promise<void>
} | null

function makeSlug(text: string) {
  const s = text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
  return s || `post-${Date.now()}`
}

function pathFromUrl(url: string) {
  const marker = "/media/"
  const i = url.indexOf(marker)
  return i === -1 ? null : url.substring(i + marker.length)
}

const words = (t: string) => (t.trim() ? t.trim().split(/\s+/).length : 0)
const readMin = (t: string) => Math.max(1, Math.ceil(words(t) / 200))

function timeAgo(iso?: string | null) {
  if (!iso) return ""
  const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000))
  if (s < 60) return "just now"
  const m = Math.floor(s / 60)
  if (m < 60) return m + "m ago"
  const h = Math.floor(m / 60)
  if (h < 24) return h + "h ago"
  const d = Math.floor(h / 24)
  if (d < 30) return d + "d ago"
  return new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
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
function lsDel(k: string) {
  try {
    localStorage.removeItem(k)
  } catch {}
}

export default function AdminBlog() {
  const router = useRouter()
  const [checking, setChecking] = useState(true)
  const [loading, setLoading] = useState(true)
  const [posts, setPosts] = useState<Post[]>([])

  /* list controls */
  const [view, setView] = useState<"list" | "edit">("list")
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<"all" | "published" | "draft">("all")
  const [sort, setSort] = useState<"new" | "old" | "az" | "long">("new")
  const [layout, setLayout] = useState<"grid" | "rows">("grid")
  const [selected, setSelected] = useState<Set<string>>(new Set())

  /* editor */
  const [editing, setEditing] = useState<Post | null>(null)
  const [title, setTitle] = useState("")
  const [excerpt, setExcerpt] = useState("")
  const [content, setContent] = useState("")
  const [published, setPublished] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [fileKey, setFileKey] = useState(0)
  const [filePreview, setFilePreview] = useState<string | null>(null)
  const [removeCover, setRemoveCover] = useState(false)
  const [optimise, setOptimise] = useState(true)
  const [tab, setTab] = useState<"write" | "preview">("write")
  const [zen, setZen] = useState(false)
  const [drag, setDrag] = useState(false)
  const [busy, setBusy] = useState(false)
  const [stage, setStage] = useState("")
  const [draft, setDraft] = useState<{ title: string; excerpt: string; content: string; published: boolean } | null>(null)

  /* ui */
  const [confirmState, setConfirmState] = useState<ConfirmState>(null)
  const [toast, setToast] = useState<{ id: number; msg: string; kind: "ok" | "err" } | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  const notify = useCallback((msg: string, kind: "ok" | "err" = "ok") => setToast({ id: Date.now(), msg, kind }), [])
  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(id)
  }, [toast])

  /* ---------- data ---------- */
  const loadPosts = useCallback(async () => {
    const { data, error } = await supabase.from("posts").select("*").order("created_at", { ascending: false })
    if (error) notify("Error: " + error.message, "err")
    else {
      const rows = (data || []) as Post[]
      setPosts(rows)
      setSelected((prev) => new Set([...prev].filter((id) => rows.some((p) => p.id === id))))
    }
    setLoading(false)
  }, [notify])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) router.push("/admin/login")
      else {
        setChecking(false)
        loadPosts()
      }
    })
    const l = lsGet("st-blog-layout")
    if (l === "grid" || l === "rows") setLayout(l)
  }, [router, loadPosts])

  /* ---------- editor state helpers ---------- */
  const draftKey = "st-blog-draft:" + (editing?.id ?? "new")
  const base = {
    title: editing?.title ?? "",
    excerpt: editing?.excerpt ?? "",
    content: editing?.content ?? "",
    published: editing?.published ?? false,
  }
  const dirty =
    view === "edit" &&
    (title !== base.title || excerpt !== base.excerpt || content !== base.content || published !== base.published || !!file || removeCover)

  useEffect(() => {
    if (!file) {
      setFilePreview(null)
      return
    }
    const u = URL.createObjectURL(file)
    setFilePreview(u)
    return () => URL.revokeObjectURL(u)
  }, [file])

  /* autosave local draft */
  useEffect(() => {
    if (!dirty) return
    const id = setTimeout(() => lsSet(draftKey, JSON.stringify({ title, excerpt, content, published })), 700)
    return () => clearTimeout(id)
  }, [dirty, title, excerpt, content, published, draftKey])

  /* warn before leaving with unsaved work */
  useEffect(() => {
    if (!dirty) return
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ""
    }
    window.addEventListener("beforeunload", h)
    return () => window.removeEventListener("beforeunload", h)
  }, [dirty])

  function openEditor(post: Post | null) {
    setEditing(post)
    setTitle(post?.title ?? "")
    setExcerpt(post?.excerpt ?? "")
    setContent(post?.content ?? "")
    setPublished(post?.published ?? false)
    setFile(null)
    setRemoveCover(false)
    setTab("write")
    setZen(false)
    setFileKey((k) => k + 1)
    setDraft(null)
    const raw = lsGet("st-blog-draft:" + (post?.id ?? "new"))
    if (raw) {
      try {
        const d = JSON.parse(raw)
        const same =
          d.title === (post?.title ?? "") &&
          d.excerpt === (post?.excerpt ?? "") &&
          d.content === (post?.content ?? "") &&
          d.published === (post?.published ?? false)
        if (!same) setDraft(d)
      } catch {}
    }
    setView("edit")
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  function resetEditor() {
    setEditing(null)
    setTitle("")
    setExcerpt("")
    setContent("")
    setPublished(false)
    setFile(null)
    setRemoveCover(false)
    setDraft(null)
    setFileKey((k) => k + 1)
  }

  function leaveEditor(force = false) {
    if (dirty && !force) {
      setConfirmState({
        title: "Leave without saving?",
        body: "Your changes are kept as a local draft on this device, so you can restore them next time you open this post.",
        ok: "Leave editor",
        run: () => {
          setView("list")
          resetEditor()
        },
      })
      return
    }
    setView("list")
    resetEditor()
  }

  function pickFile(f: File | null | undefined) {
    if (!f) return
    if (!/^image\/(jpeg|png|webp|gif)$/.test(f.type)) return notify("Use a JPG, PNG, WebP or GIF image.", "err")
    if (f.size > 12 * 1024 * 1024) return notify("Image is over 12 MB. Pick a smaller one.", "err")
    setFile(f)
    setRemoveCover(false)
  }

  /* ---------- save (same queries as before) ---------- */
  async function handleSave(stay = false) {
    if (busy) return
    if (!title.trim()) return notify("Please enter a title.", "err")
    if (!content.trim()) return notify("Please write some content.", "err")

    setBusy(true)
    let coverUrl: string | null = removeCover ? null : editing?.cover_url || null

    if (file) {
      let up = file
      if (optimise) {
        setStage("Optimising image…")
        up = await optimiseImage(file)
      }
      setStage("Uploading cover…")
      const safeName = up.name.replace(/[^a-zA-Z0-9._-]/g, "_")
      const path = `blog/${Date.now()}-${safeName}`
      const { error: upErr } = await supabase.storage.from("media").upload(path, up)
      if (upErr) {
        setBusy(false)
        setStage("")
        return notify("Upload error: " + upErr.message, "err")
      }
      if (editing?.cover_url) {
        const oldPath = pathFromUrl(editing.cover_url)
        if (oldPath) await supabase.storage.from("media").remove([oldPath])
      }
      coverUrl = supabase.storage.from("media").getPublicUrl(path).data.publicUrl
    } else if (removeCover && editing?.cover_url) {
      const oldPath = pathFromUrl(editing.cover_url)
      if (oldPath) await supabase.storage.from("media").remove([oldPath])
    }

    setStage("Saving post…")
    let error: { code?: string; message: string } | null = null
    let saved: Post | null = null
    if (editing) {
      const result = await supabase
        .from("posts")
        .update({
          title: title.trim(),
          excerpt: excerpt.trim() || null,
          content,
          cover_url: coverUrl,
          published,
          updated_at: new Date().toISOString(),
        })
        .eq("id", editing.id)
        .select()
        .maybeSingle()
      error = result.error
      saved = (result.data as Post) || null
    } else {
      const result = await supabase
        .from("posts")
        .insert({
          title: title.trim(),
          slug: makeSlug(title),
          excerpt: excerpt.trim() || null,
          content,
          cover_url: coverUrl,
          published,
        })
        .select()
        .maybeSingle()
      error = result.error
      saved = (result.data as Post) || null
    }

    setBusy(false)
    setStage("")
    if (error) {
      if (error.code === "23505") return notify("A post with a very similar title already exists. Please change the title a little.", "err")
      return notify("Error: " + error.message, "err")
    }

    lsDel(draftKey)
    notify(editing ? "Post updated" : "Post created")
    await loadPosts()
    if (stay && saved) {
      setEditing(saved)
      setTitle(saved.title)
      setExcerpt(saved.excerpt || "")
      setFile(null)
      setRemoveCover(false)
      setFileKey((k) => k + 1)
      setDraft(null)
    } else {
      setView("list")
      resetEditor()
    }
  }

  const saveRef = useRef(handleSave)
  saveRef.current = handleSave
  const leaveRef = useRef(leaveEditor)
  leaveRef.current = leaveEditor

  /* ---------- row actions ---------- */
  async function togglePublish(post: Post) {
    const { error } = await supabase.from("posts").update({ published: !post.published }).eq("id", post.id)
    if (error) notify("Error: " + error.message, "err")
    else {
      setPosts((ps) => ps.map((p) => (p.id === post.id ? { ...p, published: !post.published } : p)))
      notify(post.published ? "Moved to drafts" : "Published")
    }
  }

  function askDelete(post: Post) {
    setConfirmState({
      title: "Delete this post?",
      body: `“${post.title}” and its cover image will be removed permanently.`,
      ok: "Delete post",
      danger: true,
      run: async () => {
        if (post.cover_url) {
          const path = pathFromUrl(post.cover_url)
          if (path) await supabase.storage.from("media").remove([path])
        }
        const { error } = await supabase.from("posts").delete().eq("id", post.id)
        if (error) notify("Error: " + error.message, "err")
        else {
          notify("Deleted")
          lsDel("st-blog-draft:" + post.id)
          if (editing?.id === post.id) {
            setView("list")
            resetEditor()
          }
          loadPosts()
        }
      },
    })
  }

  async function duplicate(post: Post) {
    let cover: string | null = null
    if (post.cover_url) {
      const from = pathFromUrl(post.cover_url)
      if (from) {
        const ext = from.includes(".") ? from.substring(from.lastIndexOf(".")) : ""
        const to = `blog/${Date.now()}-copy${ext}`
        const { error } = await supabase.storage.from("media").copy(from, to)
        if (!error) cover = supabase.storage.from("media").getPublicUrl(to).data.publicUrl
      }
    }
    const { error } = await supabase.from("posts").insert({
      title: post.title + " (copy)",
      slug: makeSlug(post.title + " copy " + Math.random().toString(36).slice(2, 6)),
      excerpt: post.excerpt,
      content: post.content,
      cover_url: cover,
      published: false,
    })
    if (error) notify("Error: " + error.message, "err")
    else {
      notify("Duplicated as a draft")
      loadPosts()
    }
  }

  function copyLink(post: Post) {
    const url = `${window.location.origin}/blog/${post.slug}`
    navigator.clipboard?.writeText(url).then(
      () => notify("Link copied"),
      () => notify(url)
    )
  }

  function exportPosts() {
    const blob = new Blob([JSON.stringify(posts, null, 2)], { type: "application/json" })
    const a = document.createElement("a")
    a.href = URL.createObjectURL(blob)
    a.download = `shivaytech-blog-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
    notify("Exported " + posts.length + " posts")
  }

  /* ---------- bulk ---------- */
  async function bulkPublish(pub: boolean) {
    const ids = [...selected]
    const { error } = await supabase.from("posts").update({ published: pub }).in("id", ids)
    if (error) return notify("Error: " + error.message, "err")
    setPosts((ps) => ps.map((p) => (selected.has(p.id) ? { ...p, published: pub } : p)))
    setSelected(new Set())
    notify(`${ids.length} post${ids.length > 1 ? "s" : ""} ${pub ? "published" : "moved to drafts"}`)
  }

  function bulkDelete() {
    const ids = [...selected]
    setConfirmState({
      title: `Delete ${ids.length} post${ids.length > 1 ? "s" : ""}?`,
      body: "They and their cover images will be removed permanently.",
      ok: "Delete all",
      danger: true,
      run: async () => {
        const paths = posts
          .filter((p) => selected.has(p.id) && p.cover_url)
          .map((p) => pathFromUrl(p.cover_url as string))
          .filter(Boolean) as string[]
        if (paths.length) await supabase.storage.from("media").remove(paths)
        const { error } = await supabase.from("posts").delete().in("id", ids)
        if (error) notify("Error: " + error.message, "err")
        else {
          notify("Deleted " + ids.length)
          setSelected(new Set())
          loadPosts()
        }
      },
    })
  }

  /* ---------- derived ---------- */
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    let r = posts.filter((p) => {
      if (filter === "published" && !p.published) return false
      if (filter === "draft" && p.published) return false
      if (!q) return true
      return (p.title + " " + (p.excerpt || "") + " " + p.content).toLowerCase().includes(q)
    })
    r = [...r].sort((a, b) => {
      if (sort === "old") return +new Date(a.created_at) - +new Date(b.created_at)
      if (sort === "az") return a.title.localeCompare(b.title)
      if (sort === "long") return words(b.content) - words(a.content)
      return +new Date(b.created_at) - +new Date(a.created_at)
    })
    return r
  }, [posts, query, filter, sort])

  const stats = useMemo(() => {
    const pub = posts.filter((p) => p.published).length
    const monthAgo = Date.now() - 30 * 86400000
    return {
      total: posts.length,
      pub,
      draft: posts.length - pub,
      words: posts.reduce((n, p) => n + words(p.content), 0),
      recent: posts.filter((p) => +new Date(p.created_at) > monthAgo).length,
    }
  }, [posts])

  const allShownSelected = shown.length > 0 && shown.every((p) => selected.has(p.id))
  function toggleSel(id: string) {
    setSelected((s) => {
      const n = new Set(s)
      n.has(id) ? n.delete(id) : n.add(id)
      return n
    })
  }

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
        else if (zen) setZen(false)
        else if (view === "edit") leaveRef.current()
      } else if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && view === "list" && e.key === "n") {
        e.preventDefault()
        openEditor(null)
      }
    }
    window.addEventListener("keydown", kd)
    return () => window.removeEventListener("keydown", kd)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, confirmState, zen])

  /* ---------- editor helpers ---------- */
  function autoExcerpt() {
    const first = content.trim().split(/\n\s*\n/)[0]?.replace(/\s+/g, " ") || ""
    if (!first) return notify("Write some content first.", "err")
    let t = first
    if (t.length > 155) {
      t = t.slice(0, 155)
      t = t.slice(0, t.lastIndexOf(" ") > 90 ? t.lastIndexOf(" ") : 155).replace(/[,.;:\s]+$/, "") + "…"
    }
    setExcerpt(t)
  }
  function cleanSpacing() {
    setContent(content.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim())
    notify("Spacing cleaned")
  }

  /* ════════════════ render ════════════════ */

  if (checking) {
    return (
      <main className="bl">
        <style>{CSS}</style>
        <div className="sk-wrap">
          <span className="sk" style={{ height: 34, width: 240 }} />
          <div className="stat-row">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="sk" style={{ height: 88 }} />
            ))}
          </div>
        </div>
      </main>
    )
  }

  const coverShown = filePreview || (!removeCover ? editing?.cover_url : null)
  const slugShown = editing ? editing.slug : makeSlug(title || "your-post-title")
  const host = typeof window !== "undefined" ? window.location.host : "shivaytech.com"
  const titleLen = title.trim().length
  const exLen = excerpt.trim().length
  const meter = (n: number, lo: number, hi: number) => (n === 0 ? "dim" : n < lo ? "warn" : n <= hi ? "good" : "bad")
  const paragraphs = content.split(/\n\s*\n/).filter((p) => p.trim())

  return (
    <main className={"bl" + (zen ? " zen" : "")}>
      <style>{CSS}</style>

      {/* ───────────── LIST VIEW ───────────── */}
      {view === "list" && (
        <>
          <header className="bl-head">
            <div>
              <h1>Blog Studio</h1>
              <p>Write, publish and manage every post on your website.</p>
            </div>
            <button className="btn primary" onClick={() => openEditor(null)}>
              ＋ New post <kbd>N</kbd>
            </button>
          </header>

          <section className="stat-row">
            {[
              { l: "Total posts", n: stats.total, s: stats.recent + " in last 30 days" },
              { l: "Published", n: stats.pub, s: "live on website", hot: true },
              { l: "Drafts", n: stats.draft, s: "waiting to go live" },
              { l: "Words written", n: stats.words.toLocaleString("en-IN"), s: "≈ " + Math.ceil(stats.words / 200) + " min of reading" },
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
              <input ref={searchRef} placeholder="Search title, summary or content…" value={query} onChange={(e) => setQuery(e.target.value)} />
              {query && (
                <button className="x" onClick={() => setQuery("")} aria-label="Clear search">
                  ✕
                </button>
              )}
            </label>

            <span className="seg">
              {(["all", "published", "draft"] as const).map((f) => (
                <button key={f} className={"btn" + (filter === f ? " on" : "")} onClick={() => setFilter(f)}>
                  {f === "all" ? "All" : f === "published" ? "Published" : "Drafts"}
                  <i>{f === "all" ? stats.total : f === "published" ? stats.pub : stats.draft}</i>
                </button>
              ))}
            </span>

            <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort">
              <option value="new">Newest first</option>
              <option value="old">Oldest first</option>
              <option value="az">Title A → Z</option>
              <option value="long">Longest first</option>
            </select>

            <span className="seg">
              <button
                className={"btn" + (layout === "grid" ? " on" : "")}
                title="Card view"
                onClick={() => {
                  setLayout("grid")
                  lsSet("st-blog-layout", "grid")
                }}
              >
                ▦
              </button>
              <button
                className={"btn" + (layout === "rows" ? " on" : "")}
                title="List view"
                onClick={() => {
                  setLayout("rows")
                  lsSet("st-blog-layout", "rows")
                }}
              >
                ☰
              </button>
            </span>
            <button className="btn" onClick={exportPosts} disabled={!posts.length} title="Download all posts as JSON">
              ⤓ Export
            </button>
          </section>

          {selected.size > 0 && (
            <section className="bulk">
              <label className="chk">
                <input type="checkbox" checked={allShownSelected} onChange={() => setSelected(allShownSelected ? new Set() : new Set(shown.map((p) => p.id)))} />
                <b>{selected.size} selected</b>
              </label>
              <span className="bulk-act">
                <button className="btn" onClick={() => bulkPublish(true)}>
                  Publish
                </button>
                <button className="btn" onClick={() => bulkPublish(false)}>
                  Move to drafts
                </button>
                <button className="btn danger" onClick={bulkDelete}>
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
                <span key={i} className="sk" style={{ height: 270 }} />
              ))}
            </section>
          ) : shown.length === 0 ? (
            <section className="empty">
              <span className="empty-i">{posts.length ? "🔭" : "✍️"}</span>
              <h3>{posts.length ? "No posts match your search" : "No posts yet"}</h3>
              <p>{posts.length ? "Try a different word or clear the filters." : "Write your first post — it takes a minute."}</p>
              {posts.length ? (
                <button
                  className="btn"
                  onClick={() => {
                    setQuery("")
                    setFilter("all")
                  }}
                >
                  Clear filters
                </button>
              ) : (
                <button className="btn primary" onClick={() => openEditor(null)}>
                  ＋ Write first post
                </button>
              )}
            </section>
          ) : (
            <section className={layout === "grid" ? "grid" : "rows"}>
              {shown.map((p) => (
                <article key={p.id} className={"card" + (selected.has(p.id) ? " sel" : "") + (layout === "rows" ? " row" : "")}>
                  <span className="cover" onClick={() => openEditor(p)}>
                    {p.cover_url ? <img src={p.cover_url} alt="" loading="lazy" /> : <em>{(p.title[0] || "S").toUpperCase()}</em>}
                    <label className="pick" onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggleSel(p.id)} />
                    </label>
                    <span className={"badge " + (p.published ? "live" : "draft")}>{p.published ? "● Live" : "Draft"}</span>
                  </span>

                  <span className="body">
                    <h3 onClick={() => openEditor(p)}>{p.title}</h3>
                    {p.excerpt && <p>{p.excerpt}</p>}
                    <span className="meta">
                      <span>{new Date(p.created_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</span>
                      <span>{words(p.content).toLocaleString("en-IN")} words</span>
                      <span>{readMin(p.content)} min read</span>
                      {p.updated_at && <span>edited {timeAgo(p.updated_at)}</span>}
                    </span>
                  </span>

                  <span className="acts">
                    <button className="btn sm" onClick={() => openEditor(p)}>
                      Edit
                    </button>
                    <button className="btn sm" onClick={() => togglePublish(p)}>
                      {p.published ? "Unpublish" : "Publish"}
                    </button>
                    <button className="btn sm ic" title="Duplicate as draft" onClick={() => duplicate(p)}>
                      ⧉
                    </button>
                    <button className="btn sm ic" title="Copy public link" onClick={() => copyLink(p)}>
                      🔗
                    </button>
                    <button className="btn sm ic danger" title="Delete" onClick={() => askDelete(p)}>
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
          <header className="bl-head ed-head">
            <div className="ed-title">
              <button className="btn" onClick={() => leaveEditor()}>
                ← Posts
              </button>
              <div>
                <h1>{editing ? "Editing post" : "New post"}</h1>
                <p className={dirty ? "unsaved" : "saved"}>{busy ? stage : dirty ? "● Unsaved changes — draft autosaved on this device" : "✓ All changes saved"}</p>
              </div>
            </div>
            <span className="ed-actions">
              <button className="btn" onClick={() => setZen((z) => !z)} title="Distraction-free writing">
                {zen ? "Exit zen" : "Zen mode"}
              </button>
              <button className="btn" onClick={() => handleSave(true)} disabled={busy}>
                Save <kbd>Ctrl S</kbd>
              </button>
              <button className="btn primary" onClick={() => handleSave(false)} disabled={busy}>
                {busy ? "Saving…" : editing ? "Save & close" : "Create post"}
              </button>
            </span>
          </header>

          {draft && (
            <section className="banner">
              <span>📝 An unsaved local draft was found for this post.</span>
              <span>
                <button
                  className="btn sm"
                  onClick={() => {
                    setTitle(draft.title)
                    setExcerpt(draft.excerpt)
                    setContent(draft.content)
                    setPublished(draft.published)
                    setDraft(null)
                    notify("Draft restored")
                  }}
                >
                  Restore
                </button>
                <button
                  className="btn sm"
                  onClick={() => {
                    lsDel(draftKey)
                    setDraft(null)
                  }}
                >
                  Discard
                </button>
              </span>
            </section>
          )}

          <section className="ed-grid">
            {/* ---- writing column ---- */}
            <section className="ed-main">
              <input className="tin" placeholder="Post title" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />

              <span className="field-row">
                <input placeholder="Short summary (shown on the blog list)" value={excerpt} onChange={(e) => setExcerpt(e.target.value)} />
                <button className="btn" onClick={autoExcerpt} title="Build a summary from the first paragraph">
                  ✨ Auto
                </button>
              </span>

              <span className="tools">
                <span className="seg">
                  <button className={"btn" + (tab === "write" ? " on" : "")} onClick={() => setTab("write")}>
                    Write
                  </button>
                  <button className={"btn" + (tab === "preview" ? " on" : "")} onClick={() => setTab("preview")}>
                    Preview
                  </button>
                </span>
                <button className="btn" onClick={cleanSpacing} title="Remove extra blank lines and trailing spaces">
                  Clean spacing
                </button>
                <span className="counts">
                  {words(content).toLocaleString("en-IN")} words · {content.length.toLocaleString("en-IN")} chars · {readMin(content)} min read · {paragraphs.length} paragraphs
                </span>
              </span>

              {tab === "write" ? (
                <textarea
                  className="area"
                  placeholder="Write your post here. Press Enter twice to start a new paragraph."
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  rows={zen ? 28 : 18}
                />
              ) : (
                <article className="preview">
                  {coverShown && <img src={coverShown} alt="" />}
                  <h2>{title || "Untitled post"}</h2>
                  {excerpt && <p className="lead">{excerpt}</p>}
                  <span className="pmeta">
                    {new Date(editing?.created_at || Date.now()).toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" })} · {readMin(content)} min read
                  </span>
                  {paragraphs.length ? paragraphs.map((p, i) => <p key={i}>{p}</p>) : <p className="dim">Nothing to preview yet.</p>}
                </article>
              )}
            </section>

            {/* ---- side column ---- */}
            <aside className="ed-side">
              <section className="panel">
                <h4>Visibility</h4>
                <label className="switch">
                  <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} />
                  <span className="track" />
                  <span className="sw-t">
                    <b>{published ? "Published" : "Draft"}</b>
                    <small>{published ? "Visible to visitors" : "Only you can see this"}</small>
                  </span>
                </label>
              </section>

              <section className="panel">
                <h4>Cover image</h4>
                {coverShown ? (
                  <span className="cov">
                    <img src={coverShown} alt="Cover preview" />
                    <span className="cov-act">
                      <label className="btn sm" htmlFor="cover-in">
                        Replace
                      </label>
                      <button
                        className="btn sm danger"
                        onClick={() => {
                          setFile(null)
                          setFileKey((k) => k + 1)
                          if (editing?.cover_url) setRemoveCover(true)
                        }}
                      >
                        Remove
                      </button>
                    </span>
                  </span>
                ) : (
                  <label
                    htmlFor="cover-in"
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
                <input id="cover-in" key={fileKey} className="hide" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => pickFile(e.target.files?.[0])} />
                {removeCover && !file && <small className="note">Cover will be removed when you save.</small>}
                <label className="chk small">
                  <input type="checkbox" checked={optimise} onChange={(e) => setOptimise(e.target.checked)} />
                  Optimise for speed (WebP, max 1600px)
                </label>
                {file && (
                  <small className="note">
                    {file.name} · {(file.size / 1024).toFixed(0)} KB
                  </small>
                )}
              </section>

              <section className="panel">
                <h4>Search preview</h4>
                <span className="serp">
                  <small>
                    {host} › blog › {slugShown}
                  </small>
                  <b>{title.trim() ? (titleLen > 60 ? title.trim().slice(0, 58) + "…" : title.trim()) : "Your post title"}</b>
                  <span>{excerpt.trim() ? (exLen > 160 ? excerpt.trim().slice(0, 157) + "…" : excerpt.trim()) : "Add a short summary so Google shows a helpful description."}</span>
                </span>
                <span className="meters">
                  <span className={"m " + meter(titleLen, 25, 60)}>
                    <i style={{ width: Math.min(100, (titleLen / 60) * 100) + "%" }} />
                    <em>
                      Title {titleLen}/60 {titleLen > 60 ? "· too long" : titleLen > 0 && titleLen < 25 ? "· a bit short" : ""}
                    </em>
                  </span>
                  <span className={"m " + meter(exLen, 70, 160)}>
                    <i style={{ width: Math.min(100, (exLen / 160) * 100) + "%" }} />
                    <em>
                      Summary {exLen}/160 {exLen > 160 ? "· too long" : exLen > 0 && exLen < 70 ? "· a bit short" : ""}
                    </em>
                  </span>
                </span>
                <small className="note">
                  Link: /blog/{slugShown}
                  {editing ? " (locked after creation)" : ""}
                </small>
              </section>

              {editing && (
                <section className="panel">
                  <h4>Details</h4>
                  <small className="note">Created {new Date(editing.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</small>
                  {editing.updated_at && <small className="note">Last edited {timeAgo(editing.updated_at)}</small>}
                  <span className="side-acts">
                    <button className="btn sm" onClick={() => duplicate(editing)}>
                      ⧉ Duplicate
                    </button>
                    <button className="btn sm" onClick={() => copyLink(editing)}>
                      🔗 Copy link
                    </button>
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

      {/* ───────────── confirm modal ───────────── */}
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
                className={"btn " + (confirmState.danger ? "danger solid" : "primary")}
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
        <span className={"bl-toast " + toast.kind} key={toast.id}>
          <i /> {toast.msg}
        </span>
      )}
    </main>
  )
}

/* ════════════════════════════════════════════════════════════════ */

const CSS = `
.bl{--a:var(--ac,#60a5fa);--a2:var(--ac2,#a78bfa);--r:var(--rgb,96,165,250);
  position:relative;max-width:1400px;margin:0 auto;color:#e2e8f0}
.bl h1,.bl h2,.bl h3,.bl h4{margin:0}
.bl kbd{font:inherit;font-size:10px;font-weight:700;margin-left:8px;padding:1px 6px;border-radius:5px;color:var(--a);background:rgba(var(--r),.1);border:1px solid rgba(var(--r),.3)}
.bl .hide{display:none}
.bl small,.bl .dim{color:#64748b}

/* ---------- buttons (beat the shell's global button rules) ---------- */
.adm-content .bl button.btn,.adm-content .bl label.btn{
  display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:9px 15px;cursor:pointer;
  font:inherit;font-size:13.5px;font-weight:700;border-radius:11px!important;white-space:nowrap;
  background:rgba(8,14,32,.85)!important;color:#dbeafe!important;border:1px solid rgba(var(--r),.3)!important;
}
.adm-content .bl button.btn:hover,.adm-content .bl label.btn:hover{border-color:var(--a)!important;box-shadow:0 0 18px rgba(var(--r),.25)}
.adm-content .bl button.btn.on{background:linear-gradient(135deg,rgba(var(--r),.4),rgba(var(--r),.12))!important;color:#fff!important;border-color:rgba(var(--r),.6)!important}
.adm-content .bl button.btn.primary{background:linear-gradient(135deg,var(--a2),var(--a))!important;color:#fff!important;border-color:transparent!important;box-shadow:0 8px 26px rgba(var(--r),.38)}
.adm-content .bl button.btn.primary:hover{box-shadow:0 10px 34px rgba(var(--r),.55)}
.adm-content .bl button.btn.danger{background:rgba(220,38,38,.13)!important;color:#fecaca!important;border-color:rgba(248,113,113,.45)!important}
.adm-content .bl button.btn.danger:hover{border-color:#f87171!important;box-shadow:0 0 18px rgba(220,38,38,.3)}
.adm-content .bl button.btn.danger.solid{background:linear-gradient(135deg,#dc2626,#ef4444)!important;color:#fff!important;border-color:transparent!important}
.adm-content .bl button.btn.sm,.adm-content .bl label.btn.sm{padding:6px 11px;font-size:12.5px;border-radius:9px!important}
.adm-content .bl button.btn.ic{padding:6px 9px}
.adm-content .bl button.btn:disabled{opacity:.5;cursor:not-allowed;box-shadow:none}
.adm-content .bl button.x{background:transparent!important;border:0!important;color:#64748b!important;padding:2px 6px;box-shadow:none!important}

/* ---------- header / stats ---------- */
.bl-head{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap;margin-bottom:22px}
.bl-head h1{font-size:clamp(24px,3vw,32px);font-weight:800;letter-spacing:-.03em;background:linear-gradient(100deg,#fff,var(--a));-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
.bl-head p{margin:5px 0 0;font-size:13.5px;color:#64748b!important}
.stat-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:14px;margin-bottom:22px}
.stat{position:relative;overflow:hidden;display:flex;flex-direction:column;gap:3px;padding:16px 18px;border-radius:16px;border:1px solid var(--line);background:linear-gradient(180deg,rgba(11,18,38,.8),rgba(3,7,20,.9))}
.stat::before{content:"";position:absolute;right:-30px;top:-30px;width:90px;height:90px;border-radius:50%;background:radial-gradient(circle,rgba(var(--r),.25),transparent 70%)}
.stat-l{font-size:11.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#64748b}
.stat b{font-size:32px;font-weight:800;letter-spacing:-.03em;color:#fff}
.stat-s{font-size:12px;font-weight:600;color:#64748b}.stat-s.hot{color:#6ee7b7}

/* ---------- toolbar ---------- */
.bar{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-bottom:16px}
.search{flex:1 1 260px;display:flex;align-items:center;gap:8px;padding:0 12px;border-radius:12px;border:1px solid rgba(var(--r),.25);background:rgba(8,14,32,.85)}
.search:focus-within{border-color:var(--a);box-shadow:0 0 0 4px rgba(var(--r),.14)}
.search span{color:var(--a);font-size:17px}
.adm-content .bl .search input{flex:1;border:0!important;background:transparent!important;box-shadow:none!important;padding:10px 0;min-width:0}
.seg{display:inline-flex;gap:4px;padding:3px;border-radius:13px;border:1px solid var(--line);background:rgba(8,14,32,.6)}
.adm-content .bl .seg button.btn{border-color:transparent!important;background:transparent!important;padding:6px 12px}
.adm-content .bl .seg button.btn.on{background:linear-gradient(135deg,rgba(var(--r),.4),rgba(var(--r),.12))!important;border-color:rgba(var(--r),.5)!important}
.seg i{font-style:normal;font-size:11px;padding:1px 7px;border-radius:99px;background:rgba(var(--r),.18);color:var(--a)}
.adm-content .bl select{padding:10px 12px}

.bulk{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:10px 14px;margin-bottom:16px;border-radius:14px;border:1px solid rgba(var(--r),.5);background:rgba(var(--r),.1);animation:blIn .25s both}
.bulk-act{display:flex;gap:8px;flex-wrap:wrap}
.chk{display:flex;align-items:center;gap:8px;font-size:13.5px;color:#cbd5e1;cursor:pointer}
.chk.small{font-size:12.5px;margin-top:4px}

/* ---------- cards ---------- */
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:18px}
.rows{display:flex;flex-direction:column;gap:10px}
.card{position:relative;display:flex;flex-direction:column;overflow:hidden;border-radius:18px;border:1px solid var(--line);background:linear-gradient(180deg,rgba(11,18,38,.85),rgba(3,7,20,.92));
  transition:transform .25s,border-color .25s,box-shadow .25s;animation:blIn .4s both}
.card:hover{transform:translateY(-3px);border-color:rgba(var(--r),.6);box-shadow:0 0 32px rgba(var(--r),.2)}
.card.sel{border-color:var(--a);box-shadow:0 0 0 2px rgba(var(--r),.35),0 0 30px rgba(var(--r),.25)}
.cover{position:relative;display:block;aspect-ratio:16/9;overflow:hidden;cursor:pointer;background:linear-gradient(135deg,rgba(var(--r),.25),rgba(3,7,20,.9))}
.cover img{width:100%;height:100%;object-fit:cover;transition:transform .5s}
.card:hover .cover img{transform:scale(1.06)}
.cover em{position:absolute;inset:0;display:grid;place-items:center;font-style:normal;font-size:54px;font-weight:800;color:rgba(var(--r),.5)}
.pick{position:absolute;top:10px;left:10px;display:grid;place-items:center;width:26px;height:26px;border-radius:8px;background:rgba(0,0,10,.65);backdrop-filter:blur(6px);border:1px solid rgba(var(--r),.4);cursor:pointer}
.badge{position:absolute;top:10px;right:10px;padding:3px 10px;border-radius:99px;font-size:11px;font-weight:800;letter-spacing:.04em;backdrop-filter:blur(6px)}
.badge.live{color:#6ee7b7;background:rgba(5,40,28,.75);border:1px solid rgba(52,211,153,.5)}
.badge.draft{color:#fcd34d;background:rgba(45,34,5,.75);border:1px solid rgba(251,191,36,.45)}
.body{display:flex;flex-direction:column;gap:8px;padding:14px 16px 6px;flex:1}
.body h3{font-size:16.5px;font-weight:800;letter-spacing:-.01em;color:#f8fafc;cursor:pointer;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.body h3:hover{color:var(--a)}
.body p{margin:0;font-size:13px;line-height:1.5;color:#94a3b8!important;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.meta{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:11.5px;font-weight:600;color:#64748b}
.acts{display:flex;flex-wrap:wrap;gap:6px;padding:10px 16px 14px}
.card.row{flex-direction:row;align-items:center;gap:14px;padding:8px 14px 8px 8px;border-radius:14px}
.card.row:hover{transform:none}
.card.row .cover{flex:0 0 120px;aspect-ratio:16/10;border-radius:10px}
.card.row .cover em{font-size:30px}
.card.row .badge{top:6px;right:6px;font-size:10px;padding:2px 7px}
.card.row .body{padding:0}
.card.row .body p{display:none}
.card.row .acts{padding:0;flex-wrap:nowrap}

.empty{display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;padding:56px 20px;border-radius:20px;border:1px dashed rgba(var(--r),.3);background:rgba(8,14,32,.4)}
.empty-i{font-size:44px}
.empty h3{font-size:19px;color:#f8fafc}
.empty p{margin:0 0 10px;color:#64748b!important;font-size:14px}

.sk-wrap{display:flex;flex-direction:column;gap:20px}
.sk{display:block;border-radius:16px;background:linear-gradient(100deg,rgba(var(--r),.06) 30%,rgba(var(--r),.16) 50%,rgba(var(--r),.06) 70%);background-size:300% 100%;animation:blSk 1.4s linear infinite}

/* ---------- editor ---------- */
.ed-title{display:flex;align-items:center;gap:14px}
.ed-actions{display:flex;gap:8px;flex-wrap:wrap}
.unsaved{color:#fcd34d!important}.saved{color:#6ee7b7!important}
.banner{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:11px 16px;margin-bottom:18px;border-radius:14px;font-size:13.5px;color:#fde68a;border:1px solid rgba(251,191,36,.45);background:rgba(251,191,36,.08)}
.banner span:last-child{display:flex;gap:8px}
.ed-grid{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:22px;align-items:start}
.ed-main{display:flex;flex-direction:column;gap:12px;min-width:0}
.adm-content .bl input.tin.tin{font-size:clamp(22px,3vw,32px);font-weight:800;letter-spacing:-.02em;padding:14px 16px}
.field-row{display:flex;gap:8px}
.field-row input{flex:1;min-width:0}
.tools{display:flex;flex-wrap:wrap;align-items:center;gap:10px}
.counts{margin-left:auto;font-size:12px;font-weight:600;color:#64748b}
.adm-content .bl textarea.area.area{width:100%;box-sizing:border-box;padding:18px;font-size:15.5px;line-height:1.75;resize:vertical;min-height:380px}
.preview{padding:26px clamp(16px,3vw,36px);border-radius:16px;border:1px solid var(--line);background:rgba(8,14,32,.6);min-height:380px}
.preview img{width:100%;max-height:340px;object-fit:cover;border-radius:12px;margin-bottom:18px}
.preview h2{font-size:clamp(24px,3vw,34px);font-weight:800;letter-spacing:-.03em;color:#fff}
.preview .lead{font-size:17px;color:#93c5fd!important;margin:10px 0}
.preview .pmeta{display:block;font-size:12.5px;font-weight:600;color:#64748b;margin-bottom:18px}
.preview p{font-size:16px;line-height:1.8;margin:0 0 16px}

.ed-side{position:sticky;top:96px;display:flex;flex-direction:column;gap:14px}
.panel{display:flex;flex-direction:column;gap:10px;padding:16px;border-radius:16px;border:1px solid var(--line);background:linear-gradient(180deg,rgba(11,18,38,.82),rgba(3,7,20,.9))}
.panel h4{font-size:11.5px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--a)}
.note{display:block;font-size:12px;color:#64748b;word-break:break-all}

.switch{display:flex;align-items:center;gap:12px;cursor:pointer}
.switch input{position:absolute;opacity:0;pointer-events:none}
.track{position:relative;flex:0 0 46px;height:26px;border-radius:99px;background:rgba(100,116,139,.3);border:1px solid rgba(100,116,139,.5);transition:background .25s,box-shadow .25s}
.track::after{content:"";position:absolute;top:2px;left:2px;width:20px;height:20px;border-radius:50%;background:#fff;transition:transform .25s}
.switch input:checked + .track{background:linear-gradient(135deg,var(--a2),var(--a));border-color:transparent;box-shadow:0 0 18px rgba(var(--r),.5)}
.switch input:checked + .track::after{transform:translateX(20px)}
.switch input:focus-visible + .track{outline:2px solid var(--a);outline-offset:2px}
.sw-t{display:flex;flex-direction:column;line-height:1.3}
.sw-t b{font-size:14px;color:#f1f5f9}.sw-t small{font-size:12px}

.drop{display:flex;flex-direction:column;align-items:center;gap:4px;padding:26px 12px;text-align:center;cursor:pointer;border-radius:14px;border:1.5px dashed rgba(var(--r),.4);background:rgba(var(--r),.04);transition:border-color .2s,background .2s}
.drop:hover,.drop.over{border-color:var(--a);background:rgba(var(--r),.12)}
.drop span{font-size:30px}.drop b{font-size:13.5px;color:#e2e8f0}.drop small{font-size:11.5px}
.cov{position:relative;display:block;border-radius:12px;overflow:hidden;border:1px solid var(--line)}
.cov img{display:block;width:100%;aspect-ratio:16/9;object-fit:cover}
.cov-act{position:absolute;left:8px;bottom:8px;display:flex;gap:6px}

.serp{display:flex;flex-direction:column;gap:3px;padding:12px;border-radius:12px;background:#0b1224;border:1px solid var(--line)}
.serp small{font-size:11.5px;color:#7dd3a8}
.serp b{font-size:16.5px;font-weight:600;color:#8ab4f8;line-height:1.3}
.serp > span{font-size:12.5px;line-height:1.5;color:#a8b0bd}
.meters{display:flex;flex-direction:column;gap:9px}
.m{position:relative;display:block;height:5px;border-radius:5px;background:rgba(100,116,139,.25)}
.m i{display:block;height:100%;border-radius:5px;background:#64748b;transition:width .3s,background .3s}
.m em{position:absolute;top:9px;left:0;font-style:normal;font-size:11.5px;font-weight:600;color:#64748b;white-space:nowrap}
.m{margin-bottom:12px}
.m.good i{background:#34d399}.m.good em{color:#6ee7b7}
.m.warn i{background:#fbbf24}.m.warn em{color:#fcd34d}
.m.bad i{background:#f87171}.m.bad em{color:#fca5a5}
.side-acts{display:flex;flex-wrap:wrap;gap:6px}

/* ---------- zen ---------- */
.bl.zen .ed-side,.bl.zen .field-row,.bl.zen .banner{display:none}
.bl.zen .ed-grid{grid-template-columns:minmax(0,820px);justify-content:center}

/* ---------- modal + toast ---------- */
.modal-back{position:fixed;inset:0;z-index:120;display:grid;place-items:center;padding:16px;background:rgba(0,0,6,.65);backdrop-filter:blur(6px);animation:blFade .2s both}
.modal{width:100%;max-width:440px;padding:24px;border-radius:20px;border:1px solid rgba(var(--r),.45);background:linear-gradient(180deg,rgba(11,18,38,.98),rgba(3,7,20,.99));box-shadow:0 40px 100px rgba(0,0,0,.7),0 0 60px rgba(var(--r),.2);animation:blIn .3s both}
.modal h3{font-size:19px;color:#fff;margin-bottom:8px}
.modal p{margin:0 0 20px;font-size:14px;line-height:1.6;color:#94a3b8!important}
.modal-act{display:flex;justify-content:flex-end;gap:10px}
.bl-toast{position:fixed;right:24px;bottom:28px;z-index:130;display:flex;align-items:center;gap:10px;max-width:min(92vw,380px);padding:11px 18px;border-radius:14px;font-size:13.5px;font-weight:600;color:#e0ecff;
  background:rgba(8,14,32,.96);border:1px solid rgba(var(--r),.5);box-shadow:0 0 30px rgba(var(--r),.3);animation:blToast .35s cubic-bezier(.2,.8,.2,1) both}
.bl-toast i{flex:0 0 8px;height:8px;border-radius:50%;background:var(--a);box-shadow:0 0 10px var(--a)}
.bl-toast.err{border-color:rgba(248,113,113,.6);color:#fecaca}.bl-toast.err i{background:#f87171;box-shadow:0 0 10px #f87171}

@keyframes blIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes blFade{from{opacity:0}to{opacity:1}}
@keyframes blToast{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes blSk{to{background-position:-300% 0}}

@media (max-width:1100px){
  .ed-grid{grid-template-columns:1fr}
  .ed-side{position:static}
}
@media (max-width:700px){
  .card.row{flex-wrap:wrap}
  .card.row .acts{flex-wrap:wrap}
  .counts{margin-left:0;width:100%}
  .bl-toast{left:16px;right:16px;bottom:96px}
}
@media (prefers-reduced-motion:reduce){.bl *{animation-duration:.01ms!important;transition-duration:.01ms!important}}
`