"use client"
/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "../../../lib/supabase"

/* ════════════════════════════════════════════════════════════════
   Daily Work Studio — same table (daily_work) + same storage
   (media/daily-work) as before. No new columns needed.
   ════════════════════════════════════════════════════════════════ */

type Work = {
  id: string
  title: string
  caption: string | null
  media_type: "image" | "video"
  image_url: string | null
  video_url: string | null
  work_date: string
  created_at?: string
}

type QItem = {
  id: number
  file: File
  title: string
  preview: string
  status: "idle" | "opt" | "up" | "done" | "err"
  err?: string
}

type ConfirmState = {
  title: string
  body: string
  ok: string
  run: () => void | Promise<void>
} | null

const MAX_FILES = 20
const MAX_MB = 12

function pathFromUrl(url: string) {
  const marker = "/media/"
  const i = url.indexOf(marker)
  return i === -1 ? null : url.substring(i + marker.length)
}

function ytId(u: string) {
  const m = u.trim().match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/)
  return m ? m[1] : null
}

const ytThumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`

function dayKey(d: Date) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0")
}
function itemDay(w: Work) {
  const v = w.work_date || w.created_at
  if (!v) return ""
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v
  const d = new Date(v)
  return isNaN(+d) ? "" : dayKey(d)
}
function keyToDate(k: string) {
  const [y, m, d] = k.split("-").map(Number)
  return new Date(y, m - 1, d)
}
function dayLabel(k: string) {
  if (!k) return "Undated"
  const today = new Date()
  const y = new Date()
  y.setDate(today.getDate() - 1)
  if (k === dayKey(today)) return "Today"
  if (k === dayKey(y)) return "Yesterday"
  return keyToDate(k).toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short", year: "numeric" })
}
const dayNum = (k: string) => Math.round(Date.UTC(...(k.split("-").map((n, i) => (i === 1 ? Number(n) - 1 : Number(n))) as [number, number, number])) / 86400000)

function cleanName(name: string) {
  return name
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^./, (c) => c.toUpperCase())
}

async function optimiseImage(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file
  try {
    const bmp = await createImageBitmap(file)
    const scale = Math.min(1, 1800 / Math.max(bmp.width, bmp.height))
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

export default function AdminDailyWork() {
  const router = useRouter()
  const [checking, setChecking] = useState(true)
  const [loading, setLoading] = useState(true)
  const [items, setItems] = useState<Work[]>([])

  /* list controls */
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<"all" | "image" | "video">("all")
  const [sort, setSort] = useState<"new" | "old" | "az">("new")
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [lbId, setLbId] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)

  /* composer */
  const [open, setOpen] = useState(false)
  const [type, setType] = useState<"image" | "video">("image")
  const [queue, setQueue] = useState<QItem[]>([])
  const [fileKey, setFileKey] = useState(0)
  const [drag, setDrag] = useState(false)
  const [title, setTitle] = useState("")
  const [caption, setCaption] = useState("")
  const [videoUrl, setVideoUrl] = useState("")
  const [date, setDate] = useState("")
  const [optimise, setOptimise] = useState(true)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState("")

  /* modals */
  const [confirmState, setConfirmState] = useState<ConfirmState>(null)
  const [editItem, setEditItem] = useState<Work | null>(null)
  const [editTitle, setEditTitle] = useState("")
  const [editCaption, setEditCaption] = useState("")
  const [toast, setToast] = useState<{ id: number; msg: string; kind: "ok" | "err" } | null>(null)

  const qid = useRef(1)
  const queueRef = useRef<QItem[]>([])
  queueRef.current = queue

  const notify = useCallback((msg: string, kind: "ok" | "err" = "ok") => setToast({ id: Date.now(), msg, kind }), [])
  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(id)
  }, [toast])

  /* ---------- data ---------- */
  const loadItems = useCallback(async () => {
    const { data, error } = await supabase.from("daily_work").select("*").order("created_at", { ascending: false })
    if (error) notify("Error: " + error.message, "err")
    else {
      const rows = (data || []) as Work[]
      setItems(rows)
      setSelected((prev) => new Set([...prev].filter((id) => rows.some((r) => r.id === id))))
      if (!rows.length) setOpen(true)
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
    if (lsGet("st-dw-optimise") === "0") setOptimise(false)
  }, [router, loadItems])

  useEffect(() => () => queueRef.current.forEach((q) => URL.revokeObjectURL(q.preview)), [])

  /* ---------- composer helpers ---------- */
  function addFiles(list: FileList | File[] | null | undefined) {
    if (!list) return
    const arr = Array.from(list)
    const ok: QItem[] = []
    let skipped = 0
    for (const f of arr) {
      if (!/^image\/(jpeg|png|webp|gif)$/.test(f.type) || f.size > MAX_MB * 1024 * 1024) {
        skipped++
        continue
      }
      if (queueRef.current.length + ok.length >= MAX_FILES) {
        skipped++
        continue
      }
      ok.push({ id: qid.current++, file: f, title: cleanName(f.name), preview: URL.createObjectURL(f), status: "idle" })
    }
    if (ok.length) setQueue((q) => [...q, ...ok])
    if (skipped) notify(`${skipped} file${skipped > 1 ? "s" : ""} skipped (JPG/PNG/WebP/GIF only, up to ${MAX_MB} MB, max ${MAX_FILES} at once).`, "err")
    setFileKey((k) => k + 1)
  }

  function removeQ(id: number) {
    setQueue((q) => {
      const hit = q.find((x) => x.id === id)
      if (hit) URL.revokeObjectURL(hit.preview)
      return q.filter((x) => x.id !== id)
    })
  }

  function clearComposer() {
    queueRef.current.forEach((q) => URL.revokeObjectURL(q.preview))
    setQueue([])
    setTitle("")
    setCaption("")
    setVideoUrl("")
    setDate("")
    setFileKey((k) => k + 1)
  }

  const vid = ytId(videoUrl)

  /* ---------- add (same queries as before) ---------- */
  async function handleAdd() {
    if (busy) return
    if (type === "image") {
      if (!queue.length) return notify("Please choose at least one image.", "err")
      if (queue.some((q) => !q.title.trim())) return notify("Every photo needs a title.", "err")
    } else {
      if (!title.trim()) return notify("Please enter a title.", "err")
      if (!videoUrl.trim()) return notify("Please paste a YouTube link.", "err")
      if (!vid) return notify("That doesn't look like a YouTube link.", "err")
    }

    setBusy(true)
    const extra = date ? { work_date: date } : {}

    if (type === "video") {
      setProgress("Saving video…")
      const { error } = await supabase.from("daily_work").insert({
        title: title.trim(),
        caption: caption.trim() || null,
        media_type: "video",
        image_url: null,
        video_url: videoUrl.trim(),
        ...extra,
      })
      setBusy(false)
      setProgress("")
      if (error) return notify("Error: " + error.message, "err")
      notify("Video added")
      clearComposer()
      loadItems()
      return
    }

    let done = 0
    const total = queue.length
    for (const q of [...queue]) {
      setProgress(`Uploading ${done + 1} of ${total}…`)
      setQueue((s) => s.map((x) => (x.id === q.id ? { ...x, status: optimise ? "opt" : "up", err: undefined } : x)))
      const up = optimise ? await optimiseImage(q.file) : q.file
      setQueue((s) => s.map((x) => (x.id === q.id ? { ...x, status: "up" } : x)))

      const safeName = up.name.replace(/[^a-zA-Z0-9._-]/g, "_")
      const path = `daily-work/${Date.now()}-${safeName}`
      const { error: upErr } = await supabase.storage.from("media").upload(path, up)
      if (upErr) {
        setQueue((s) => s.map((x) => (x.id === q.id ? { ...x, status: "err", err: upErr.message } : x)))
        continue
      }
      const imageUrl = supabase.storage.from("media").getPublicUrl(path).data.publicUrl
      const { error } = await supabase.from("daily_work").insert({
        title: q.title.trim(),
        caption: caption.trim() || null,
        media_type: "image",
        image_url: imageUrl,
        video_url: null,
        ...extra,
      })
      if (error) {
        await supabase.storage.from("media").remove([path])
        setQueue((s) => s.map((x) => (x.id === q.id ? { ...x, status: "err", err: error.message } : x)))
        continue
      }
      done++
      setQueue((s) => s.map((x) => (x.id === q.id ? { ...x, status: "done" } : x)))
    }

    setBusy(false)
    setProgress("")
    await loadItems()
    const failed = total - done
    if (done) notify(`${done} photo${done > 1 ? "s" : ""} added` + (failed ? `, ${failed} failed` : ""), failed ? "err" : "ok")
    else notify("Nothing was uploaded. Check the errors below.", "err")
    setQueue((s) => {
      s.filter((x) => x.status === "done").forEach((x) => URL.revokeObjectURL(x.preview))
      return s.filter((x) => x.status !== "done")
    })
    if (!failed) {
      setCaption("")
      setDate("")
    }
  }

  /* ---------- delete / edit ---------- */
  async function removeFiles(list: Work[]) {
    const paths = list.map((i) => (i.image_url ? pathFromUrl(i.image_url) : null)).filter(Boolean) as string[]
    if (paths.length) await supabase.storage.from("media").remove(paths)
  }

  function askDelete(item: Work) {
    setConfirmState({
      title: "Delete this item?",
      body: `“${item.title}” will be removed permanently${item.image_url ? ", including its image file" : ""}.`,
      ok: "Delete",
      run: async () => {
        await removeFiles([item])
        const { error } = await supabase.from("daily_work").delete().eq("id", item.id)
        if (error) notify("Error: " + error.message, "err")
        else {
          notify("Deleted")
          setLbId(null)
          loadItems()
        }
      },
    })
  }

  function bulkDelete() {
    const ids = [...selected]
    setConfirmState({
      title: `Delete ${ids.length} item${ids.length > 1 ? "s" : ""}?`,
      body: "They and their image files will be removed permanently.",
      ok: "Delete all",
      run: async () => {
        await removeFiles(items.filter((i) => selected.has(i.id)))
        const { error } = await supabase.from("daily_work").delete().in("id", ids)
        if (error) notify("Error: " + error.message, "err")
        else {
          notify("Deleted " + ids.length)
          setSelected(new Set())
          loadItems()
        }
      },
    })
  }

  function startEdit(item: Work) {
    setEditItem(item)
    setEditTitle(item.title)
    setEditCaption(item.caption || "")
  }

  async function saveEdit() {
    if (!editItem) return
    if (!editTitle.trim()) return notify("Title can't be empty.", "err")
    const { error } = await supabase
      .from("daily_work")
      .update({ title: editTitle.trim(), caption: editCaption.trim() || null })
      .eq("id", editItem.id)
    if (error) return notify("Error: " + error.message, "err")
    setItems((l) => l.map((i) => (i.id === editItem.id ? { ...i, title: editTitle.trim(), caption: editCaption.trim() || null } : i)))
    setEditItem(null)
    notify("Saved")
  }

  function copyLink(item: Work) {
    const url = (item.media_type === "video" ? item.video_url : item.image_url) || ""
    if (!url) return
    navigator.clipboard?.writeText(url).then(
      () => notify("Link copied"),
      () => notify(url)
    )
  }

  /* ---------- derived ---------- */
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    const r = items.filter((i) => {
      if (filter !== "all" && i.media_type !== filter) return false
      if (!q) return true
      return (i.title + " " + (i.caption || "")).toLowerCase().includes(q)
    })
    return [...r].sort((a, b) => {
      if (sort === "az") return a.title.localeCompare(b.title)
      const ka = itemDay(a)
      const kb = itemDay(b)
      const d = ka === kb ? +new Date(a.created_at || 0) - +new Date(b.created_at || 0) : ka < kb ? -1 : 1
      return sort === "old" ? d : -d
    })
  }, [items, query, filter, sort])

  const groups = useMemo(() => {
    if (sort === "az") return [{ key: "", label: "", rows: shown }]
    const out: { key: string; label: string; rows: Work[] }[] = []
    for (const w of shown) {
      const k = itemDay(w)
      const last = out[out.length - 1]
      if (last && last.key === k) last.rows.push(w)
      else out.push({ key: k, label: dayLabel(k), rows: [w] })
    }
    return out
  }, [shown, sort])

  const stats = useMemo(() => {
    const photos = items.filter((i) => i.media_type === "image").length
    const counts = new Map<string, number>()
    items.forEach((i) => {
      const k = itemDay(i)
      if (k) counts.set(k, (counts.get(k) || 0) + 1)
    })
    const today = new Date()
    let cursor = new Date(today)
    if (!counts.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1)
    let streak = 0
    while (counts.has(dayKey(cursor))) {
      streak++
      cursor.setDate(cursor.getDate() - 1)
    }
    const nums = [...counts.keys()].map(dayNum).sort((a, b) => a - b)
    let best = 0
    let run = 0
    nums.forEach((n, i) => {
      run = i > 0 && n === nums[i - 1] + 1 ? run + 1 : 1
      best = Math.max(best, run)
    })
    const month = dayKey(today).slice(0, 7)
    return {
      total: items.length,
      photos,
      videos: items.length - photos,
      month: items.filter((i) => itemDay(i).startsWith(month)).length,
      streak,
      best,
      counts,
    }
  }, [items])

  const heat = useMemo(() => {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const start = new Date(today)
    start.setDate(today.getDate() - (11 * 7 + today.getDay()))
    return Array.from({ length: 84 }, (_, i) => {
      const d = new Date(start)
      d.setDate(start.getDate() + i)
      const k = dayKey(d)
      const n = stats.counts.get(k) || 0
      return { k, n, future: d > today, lvl: n === 0 ? 0 : n === 1 ? 1 : n === 2 ? 2 : n <= 4 ? 3 : 4 }
    })
  }, [stats.counts])

  const allShownSelected = shown.length > 0 && shown.every((i) => selected.has(i.id))
  const toggleSel = (id: string) =>
    setSelected((s) => {
      const n = new Set(s)
      n.has(id) ? n.delete(id) : n.add(id)
      return n
    })

  const lbIndex = lbId ? shown.findIndex((i) => i.id === lbId) : -1
  const lb = lbIndex >= 0 ? shown[lbIndex] : null
  const lbMove = useCallback(
    (dir: number) => {
      if (!shown.length || lbIndex < 0) return
      setPlaying(false)
      setLbId(shown[(lbIndex + dir + shown.length) % shown.length].id)
    },
    [shown, lbIndex]
  )

  /* ---------- hotkeys ---------- */
  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      const typing = t?.tagName === "INPUT" || t?.tagName === "TEXTAREA" || t?.tagName === "SELECT"
      if (e.key === "Escape") {
        if (confirmState) setConfirmState(null)
        else if (editItem) setEditItem(null)
        else if (lbId) {
          setLbId(null)
          setPlaying(false)
        }
      } else if (lbId && !confirmState && !editItem) {
        if (e.key === "ArrowRight") lbMove(1)
        else if (e.key === "ArrowLeft") lbMove(-1)
      } else if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && open) {
        e.preventDefault()
        handleAdd()
      } else if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && e.key === "n") {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    window.addEventListener("keydown", kd)
    return () => window.removeEventListener("keydown", kd)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [confirmState, editItem, lbId, open, lbMove, type, queue, title, videoUrl, caption, date, busy, optimise])

  /* ════════════════ render ════════════════ */

  if (checking) {
    return (
      <main className="dw">
        <style>{CSS}</style>
        <span className="sk" style={{ height: 34, width: 260, marginBottom: 20 }} />
        <section className="stat-row">
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} className="sk" style={{ height: 86 }} />
          ))}
        </section>
      </main>
    )
  }

  const thumb = (i: Work) => (i.media_type === "video" ? (i.video_url && ytId(i.video_url) ? ytThumb(ytId(i.video_url) as string) : null) : i.image_url)

  return (
    <main className="dw">
      <style>{CSS}</style>

      <header className="dw-head">
        <div>
          <h1>Daily Work Studio</h1>
          <p>Your day-by-day gallery of photos and videos.</p>
        </div>
        <button className="btn primary" onClick={() => setOpen((o) => !o)}>
          {open ? "✕ Close" : "＋ Add work"} <kbd>N</kbd>
        </button>
      </header>

      {/* ───── stats + activity ───── */}
      <section className="top-row">
        <section className="stat-row">
          {[
            { l: "Total items", n: stats.total, s: stats.month + " this month" },
            { l: "Photos", n: stats.photos, s: "uploaded images" },
            { l: "Videos", n: stats.videos, s: "YouTube links" },
            { l: "Current streak", n: stats.streak + (stats.streak ? " 🔥" : ""), s: stats.streak ? "days in a row" : "post today to start one", hot: stats.streak > 0 },
            { l: "Best streak", n: stats.best, s: "days in a row" },
          ].map((c) => (
            <article key={c.l} className="stat">
              <span className="stat-l">{c.l}</span>
              <b>{loading ? "–" : c.n}</b>
              <span className={"stat-s" + (c.hot ? " hot" : "")}>{c.s}</span>
            </article>
          ))}
        </section>

        <article className="heat">
          <span className="stat-l">Last 12 weeks</span>
          <span className="heat-grid">
            {heat.map((c) => (
              <i key={c.k} className={"cell l" + c.lvl + (c.future ? " fut" : "")} title={c.future ? "" : `${dayLabel(c.k)} — ${c.n} item${c.n === 1 ? "" : "s"}`} />
            ))}
          </span>
        </article>
      </section>

      {/* ───── composer ───── */}
      {open && (
        <section className="composer">
          <span className="seg">
            <button className={"btn" + (type === "image" ? " on" : "")} onClick={() => setType("image")} disabled={busy}>
              🖼️ Photos
            </button>
            <button className={"btn" + (type === "video" ? " on" : "")} onClick={() => setType("video")} disabled={busy}>
              🎬 YouTube video
            </button>
          </span>

          {type === "image" ? (
            <>
              <label
                htmlFor="dw-file"
                className={"drop" + (drag ? " over" : "")}
                onDragOver={(e) => {
                  e.preventDefault()
                  setDrag(true)
                }}
                onDragLeave={() => setDrag(false)}
                onDrop={(e) => {
                  e.preventDefault()
                  setDrag(false)
                  addFiles(e.dataTransfer.files)
                }}
              >
                <span>📸</span>
                <b>Drop photos here or click to browse</b>
                <small>Select many at once · JPG, PNG, WebP, GIF · up to {MAX_MB} MB each</small>
              </label>
              <input id="dw-file" key={fileKey} className="hide" type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" onChange={(e) => addFiles(e.target.files)} />

              {queue.length > 0 && (
                <ul className="queue">
                  {queue.map((q) => (
                    <li key={q.id} className={"q " + q.status}>
                      <img src={q.preview} alt="" />
                      <span className="q-body">
                        <input value={q.title} onChange={(e) => setQueue((s) => s.map((x) => (x.id === q.id ? { ...x, title: e.target.value } : x)))} placeholder="Title" disabled={busy} />
                        <small>
                          {(q.file.size / 1024).toFixed(0)} KB
                          {q.status === "opt" && " · optimising…"}
                          {q.status === "up" && " · uploading…"}
                          {q.status === "done" && " · ✓ done"}
                          {q.status === "err" && " · ✕ " + q.err}
                        </small>
                      </span>
                      <button className="btn sm ic danger" onClick={() => removeQ(q.id)} disabled={busy} aria-label="Remove">
                        ✕
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <span className="vid-box">
              <input placeholder="Paste YouTube link (watch, youtu.be, shorts…)" value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} disabled={busy} />
              {videoUrl.trim() && (
                <span className={"vid-prev" + (vid ? "" : " bad")}>
                  {vid ? <img src={ytThumb(vid)} alt="Video thumbnail" /> : <em>Not a recognised YouTube link</em>}
                </span>
              )}
              <input placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} disabled={busy} />
            </span>
          )}

          <span className="row2">
            <input placeholder={type === "image" ? "Caption for all photos (optional)" : "Caption (optional)"} value={caption} onChange={(e) => setCaption(e.target.value)} disabled={busy} />
            <label className="datef">
              <small>Date (optional)</small>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} disabled={busy} max={dayKey(new Date())} />
            </label>
          </span>

          <span className="comp-foot">
            {type === "image" && (
              <label className="chk">
                <input
                  type="checkbox"
                  checked={optimise}
                  onChange={(e) => {
                    setOptimise(e.target.checked)
                    lsSet("st-dw-optimise", e.target.checked ? "1" : "0")
                  }}
                />
                Optimise for speed (WebP, max 1800px)
              </label>
            )}
            <span className="comp-act">
              {(queue.length > 0 || title || videoUrl) && !busy && (
                <button className="btn" onClick={clearComposer}>
                  Clear
                </button>
              )}
              <button className="btn primary" onClick={handleAdd} disabled={busy}>
                {busy ? progress || "Saving…" : type === "image" ? `Add ${queue.length > 1 ? queue.length + " photos" : "to Daily Work"}` : "Add video"} <kbd>Ctrl ↵</kbd>
              </button>
            </span>
          </span>
        </section>
      )}

      {/* ───── toolbar ───── */}
      <section className="bar">
        <label className="search">
          <span>⌕</span>
          <input placeholder="Search title or caption…" value={query} onChange={(e) => setQuery(e.target.value)} />
          {query && (
            <button className="x" onClick={() => setQuery("")} aria-label="Clear search">
              ✕
            </button>
          )}
        </label>
        <span className="seg">
          {(["all", "image", "video"] as const).map((f) => (
            <button key={f} className={"btn" + (filter === f ? " on" : "")} onClick={() => setFilter(f)}>
              {f === "all" ? "All" : f === "image" ? "Photos" : "Videos"}
              <i>{f === "all" ? stats.total : f === "image" ? stats.photos : stats.videos}</i>
            </button>
          ))}
        </span>
        <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort">
          <option value="new">Newest first</option>
          <option value="old">Oldest first</option>
          <option value="az">Title A → Z</option>
        </select>
      </section>

      {selected.size > 0 && (
        <section className="bulk">
          <label className="chk">
            <input type="checkbox" checked={allShownSelected} onChange={() => setSelected(allShownSelected ? new Set() : new Set(shown.map((i) => i.id)))} />
            <b>{selected.size} selected</b>
          </label>
          <span className="bulk-act">
            <button className="btn danger" onClick={bulkDelete}>
              Delete
            </button>
            <button className="btn" onClick={() => setSelected(new Set())}>
              Clear
            </button>
          </span>
        </section>
      )}

      {/* ───── gallery ───── */}
      {loading ? (
        <section className="grid">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="sk" style={{ height: 230 }} />
          ))}
        </section>
      ) : shown.length === 0 ? (
        <section className="empty">
          <span className="empty-i">{items.length ? "🔭" : "🎬"}</span>
          <h3>{items.length ? "Nothing matches your search" : "Your gallery is empty"}</h3>
          <p>{items.length ? "Try a different word or clear the filters." : "Add your first photo or video above."}</p>
          {items.length > 0 && (
            <button
              className="btn"
              onClick={() => {
                setQuery("")
                setFilter("all")
              }}
            >
              Clear filters
            </button>
          )}
        </section>
      ) : (
        groups.map((g) => (
          <section key={g.key || "all"} className="grp">
            {g.label && (
              <h3 className="grp-h">
                {g.label}
                <i>{g.rows.length}</i>
              </h3>
            )}
            <section className="grid">
              {g.rows.map((i) => {
                const t = thumb(i)
                return (
                  <article key={i.id} className={"card" + (selected.has(i.id) ? " sel" : "")}>
                    <span
                      className="media"
                      onClick={() => {
                        setPlaying(false)
                        setLbId(i.id)
                      }}
                    >
                      {t ? <img src={t} alt={i.title} loading="lazy" onError={(e) => ((e.currentTarget as HTMLImageElement).style.display = "none")} /> : null}
                      <em>{i.media_type === "video" ? "▶" : "🖼"}</em>
                      {i.media_type === "video" && <span className="play">▶</span>}
                      <label className="pick" onClick={(e) => e.stopPropagation()}>
                        <input type="checkbox" checked={selected.has(i.id)} onChange={() => toggleSel(i.id)} />
                      </label>
                      <span className={"tag " + i.media_type}>{i.media_type === "video" ? "Video" : "Photo"}</span>
                    </span>
                    <span className="info">
                      <h4>{i.title}</h4>
                      {i.caption && <p>{i.caption}</p>}
                    </span>
                    <span className="acts">
                      <button className="btn sm" onClick={() => startEdit(i)}>
                        Edit
                      </button>
                      <button className="btn sm ic" title="Copy link" onClick={() => copyLink(i)}>
                        🔗
                      </button>
                      <button className="btn sm ic danger" title="Delete" onClick={() => askDelete(i)}>
                        🗑
                      </button>
                    </span>
                  </article>
                )
              })}
            </section>
          </section>
        ))
      )}

      {/* ───── lightbox ───── */}
      {lb && (
        <section
          className="lb"
          onMouseDown={() => {
            setLbId(null)
            setPlaying(false)
          }}
        >
          <button
            className="lb-x"
            onClick={() => {
              setLbId(null)
              setPlaying(false)
            }}
            aria-label="Close"
          >
            ✕
          </button>
          {shown.length > 1 && (
            <>
              <button
                className="lb-nav l"
                onMouseDown={(e) => e.stopPropagation()}
                onClick={() => lbMove(-1)}
                aria-label="Previous"
              >
                ‹
              </button>
              <button
                className="lb-nav r"
                onMouseDown={(e) => e.stopPropagation()}
                onClick={() => lbMove(1)}
                aria-label="Next"
              >
                ›
              </button>
            </>
          )}
          <article className="lb-box" onMouseDown={(e) => e.stopPropagation()}>
            <span className="lb-stage">
              {lb.media_type === "video" ? (
                playing && lb.video_url && ytId(lb.video_url) ? (
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${ytId(lb.video_url)}?autoplay=1&rel=0`}
                    title={lb.title}
                    allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                    allowFullScreen
                  />
                ) : (
                  <span className="lb-vid" onClick={() => setPlaying(true)}>
                    {thumb(lb) && <img src={thumb(lb) as string} alt="" />}
                    <b>▶</b>
                  </span>
                )
              ) : (
                lb.image_url && <img src={lb.image_url} alt={lb.title} />
              )}
            </span>
            <span className="lb-info">
              <span>
                <h3>{lb.title}</h3>
                {lb.caption && <p>{lb.caption}</p>}
                <small>
                  {dayLabel(itemDay(lb))} · {lbIndex + 1} / {shown.length}
                </small>
              </span>
              <span className="lb-act">
                <button className="btn sm" onClick={() => startEdit(lb)}>
                  Edit
                </button>
                <button className="btn sm" onClick={() => copyLink(lb)}>
                  🔗 Copy link
                </button>
                <button className="btn sm danger" onClick={() => askDelete(lb)}>
                  🗑 Delete
                </button>
              </span>
            </span>
          </article>
        </section>
      )}

      {/* ───── edit modal ───── */}
      {editItem && (
        <section className="modal-back" onMouseDown={() => setEditItem(null)}>
          <article className="modal" onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-label="Edit item">
            <h3>Edit details</h3>
            <label className="fld">
              <small>Title</small>
              <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} autoFocus />
            </label>
            <label className="fld">
              <small>Caption</small>
              <input value={editCaption} onChange={(e) => setEditCaption(e.target.value)} placeholder="Optional" />
            </label>
            <span className="modal-act">
              <button className="btn" onClick={() => setEditItem(null)}>
                Cancel
              </button>
              <button className="btn primary" onClick={saveEdit}>
                Save changes
              </button>
            </span>
          </article>
        </section>
      )}

      {/* ───── confirm modal ───── */}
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
        <span className={"dw-toast " + toast.kind} key={toast.id}>
          <i /> {toast.msg}
        </span>
      )}
    </main>
  )
}

/* ════════════════════════════════════════════════════════════════ */

const CSS = `
.dw{--a:var(--ac,#60a5fa);--a2:var(--ac2,#a78bfa);--r:var(--rgb,96,165,250);
  position:relative;max-width:1400px;margin:0 auto;color:#e2e8f0}
.dw h1,.dw h2,.dw h3,.dw h4{margin:0}
.dw kbd{font:inherit;font-size:10px;font-weight:700;margin-left:8px;padding:1px 6px;border-radius:5px;color:var(--a);background:rgba(var(--r),.1);border:1px solid rgba(var(--r),.3)}
.dw .hide{display:none}
.dw small{color:#64748b}
.dw ul{list-style:none;margin:0;padding:0}

/* ---------- buttons ---------- */
.adm-content .dw button.btn{
  display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:9px 15px;cursor:pointer;
  font:inherit;font-size:13.5px;font-weight:700;border-radius:11px!important;white-space:nowrap;
  background:rgba(8,14,32,.85)!important;color:#dbeafe!important;border:1px solid rgba(var(--r),.3)!important;
}
.adm-content .dw button.btn:hover{border-color:var(--a)!important;box-shadow:0 0 18px rgba(var(--r),.25)}
.adm-content .dw button.btn.on{background:linear-gradient(135deg,rgba(var(--r),.4),rgba(var(--r),.12))!important;color:#fff!important;border-color:rgba(var(--r),.6)!important}
.adm-content .dw button.btn.primary{background:linear-gradient(135deg,var(--a2),var(--a))!important;color:#fff!important;border-color:transparent!important;box-shadow:0 8px 26px rgba(var(--r),.38)}
.adm-content .dw button.btn.primary:hover{box-shadow:0 10px 34px rgba(var(--r),.55)}
.adm-content .dw button.btn.danger{background:rgba(220,38,38,.13)!important;color:#fecaca!important;border-color:rgba(248,113,113,.45)!important}
.adm-content .dw button.btn.danger:hover{border-color:#f87171!important;box-shadow:0 0 18px rgba(220,38,38,.3)}
.adm-content .dw button.btn.danger.solid{background:linear-gradient(135deg,#dc2626,#ef4444)!important;color:#fff!important;border-color:transparent!important}
.adm-content .dw button.btn.sm{padding:6px 11px;font-size:12.5px;border-radius:9px!important}
.adm-content .dw button.btn.ic{padding:6px 9px}
.adm-content .dw button.btn:disabled{opacity:.5;cursor:not-allowed;box-shadow:none}
.adm-content .dw button.x{background:transparent!important;border:0!important;color:#64748b!important;padding:2px 6px;box-shadow:none!important}

/* ---------- header / stats ---------- */
.dw-head{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap;margin-bottom:22px}
.dw-head h1{font-size:clamp(24px,3vw,32px);font-weight:800;letter-spacing:-.03em;background:linear-gradient(100deg,#fff,var(--a));-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}
.dw-head p{margin:5px 0 0;font-size:13.5px;color:#64748b!important}
.top-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:14px;margin-bottom:22px;align-items:stretch}
.stat-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:14px}
.stat{position:relative;overflow:hidden;display:flex;flex-direction:column;gap:3px;padding:16px 18px;border-radius:16px;border:1px solid var(--line);background:linear-gradient(180deg,rgba(11,18,38,.8),rgba(3,7,20,.9))}
.stat::before{content:"";position:absolute;right:-30px;top:-30px;width:90px;height:90px;border-radius:50%;background:radial-gradient(circle,rgba(var(--r),.25),transparent 70%)}
.stat-l{font-size:11.5px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#64748b}
.stat b{font-size:30px;font-weight:800;letter-spacing:-.03em;color:#fff}
.stat-s{font-size:12px;font-weight:600;color:#64748b}.stat-s.hot{color:#fbbf24}
.heat{display:flex;flex-direction:column;gap:10px;padding:16px 18px;border-radius:16px;border:1px solid var(--line);background:linear-gradient(180deg,rgba(11,18,38,.8),rgba(3,7,20,.9))}
.heat-grid{display:grid;grid-template-rows:repeat(7,13px);grid-auto-flow:column;grid-auto-columns:13px;gap:4px}
.cell{display:block;border-radius:3px;background:rgba(var(--r),.07)}
.cell.l1{background:rgba(var(--r),.3)}.cell.l2{background:rgba(var(--r),.5)}.cell.l3{background:rgba(var(--r),.75)}
.cell.l4{background:var(--a);box-shadow:0 0 8px rgba(var(--r),.8)}
.cell.fut{opacity:.25}

/* ---------- composer ---------- */
.composer{display:flex;flex-direction:column;gap:14px;padding:18px;margin-bottom:22px;border-radius:20px;border:1px solid rgba(var(--r),.4);
  background:linear-gradient(180deg,rgba(11,18,38,.9),rgba(3,7,20,.95));box-shadow:0 0 50px rgba(var(--r),.12);animation:dwIn .3s both}
.drop{display:flex;flex-direction:column;align-items:center;gap:4px;padding:34px 12px;text-align:center;cursor:pointer;border-radius:16px;border:1.5px dashed rgba(var(--r),.4);background:rgba(var(--r),.04);transition:border-color .2s,background .2s}
.drop:hover,.drop.over{border-color:var(--a);background:rgba(var(--r),.12)}
.drop span{font-size:34px}.drop b{font-size:14.5px;color:#e2e8f0}.drop small{font-size:12px}
.queue{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:10px}
.q{display:flex;align-items:center;gap:10px;padding:8px;border-radius:12px;border:1px solid var(--line);background:rgba(8,14,32,.6)}
.q img{flex:0 0 64px;width:64px;height:48px;object-fit:cover;border-radius:8px}
.q-body{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}
.q-body small{font-size:11.5px}
.q.done{border-color:rgba(52,211,153,.5)}.q.err{border-color:rgba(248,113,113,.6)}
.q.opt,.q.up{border-color:rgba(var(--r),.6);animation:dwPulse 1.2s ease-in-out infinite}
.vid-box{display:flex;flex-direction:column;gap:10px}
.vid-prev{display:block;max-width:320px;aspect-ratio:16/9;border-radius:12px;overflow:hidden;border:1px solid var(--line);background:#050a18}
.vid-prev img{width:100%;height:100%;object-fit:cover}
.vid-prev.bad{display:grid;place-items:center;border-color:rgba(248,113,113,.5)}
.vid-prev em{font-style:normal;font-size:12.5px;color:#fca5a5}
.row2{display:flex;gap:10px;flex-wrap:wrap}
.row2 > input{flex:1 1 260px;min-width:0}
.datef{display:flex;flex-direction:column;gap:3px}
.comp-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.comp-act{display:flex;gap:8px;margin-left:auto}
.chk{display:flex;align-items:center;gap:8px;font-size:13px;color:#cbd5e1;cursor:pointer}

/* ---------- toolbar ---------- */
.bar{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-bottom:16px}
.search{flex:1 1 260px;display:flex;align-items:center;gap:8px;padding:0 12px;border-radius:12px;border:1px solid rgba(var(--r),.25);background:rgba(8,14,32,.85)}
.search:focus-within{border-color:var(--a);box-shadow:0 0 0 4px rgba(var(--r),.14)}
.search span{color:var(--a);font-size:17px}
.adm-content .dw .search input{flex:1;border:0!important;background:transparent!important;box-shadow:none!important;padding:10px 0;min-width:0}
.seg{display:inline-flex;gap:4px;padding:3px;border-radius:13px;border:1px solid var(--line);background:rgba(8,14,32,.6)}
.adm-content .dw .seg button.btn{border-color:transparent!important;background:transparent!important;padding:6px 12px}
.adm-content .dw .seg button.btn.on{background:linear-gradient(135deg,rgba(var(--r),.4),rgba(var(--r),.12))!important;border-color:rgba(var(--r),.5)!important}
.seg i{font-style:normal;font-size:11px;padding:1px 7px;border-radius:99px;background:rgba(var(--r),.18);color:var(--a)}
.adm-content .dw select{padding:10px 12px}
.bulk{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:10px 14px;margin-bottom:16px;border-radius:14px;border:1px solid rgba(var(--r),.5);background:rgba(var(--r),.1);animation:dwIn .25s both}
.bulk-act{display:flex;gap:8px}

/* ---------- gallery ---------- */
.grp{margin-bottom:26px}
.grp-h{display:flex;align-items:center;gap:10px;margin-bottom:12px!important;font-size:13px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#93a4c0}
.grp-h::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,var(--line),transparent)}
.grp-h i{font-style:normal;font-size:11px;padding:1px 8px;border-radius:99px;background:rgba(var(--r),.15);color:var(--a);order:1}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:16px}
.card{position:relative;display:flex;flex-direction:column;overflow:hidden;border-radius:16px;border:1px solid var(--line);background:linear-gradient(180deg,rgba(11,18,38,.85),rgba(3,7,20,.92));
  transition:transform .25s,border-color .25s,box-shadow .25s;animation:dwIn .4s both}
.card:hover{transform:translateY(-3px);border-color:rgba(var(--r),.6);box-shadow:0 0 30px rgba(var(--r),.2)}
.card.sel{border-color:var(--a);box-shadow:0 0 0 2px rgba(var(--r),.35),0 0 28px rgba(var(--r),.25)}
.media{position:relative;display:block;aspect-ratio:4/3;overflow:hidden;cursor:zoom-in;background:linear-gradient(135deg,rgba(var(--r),.22),rgba(3,7,20,.95))}
.media img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:transform .5s}
.card:hover .media img{transform:scale(1.07)}
.media > em{position:absolute;inset:0;display:grid;place-items:center;font-style:normal;font-size:38px;opacity:.35}
.play{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:48px;height:48px;border-radius:50%;display:grid;place-items:center;font-size:17px;color:#fff;
  background:rgba(0,0,10,.6);backdrop-filter:blur(6px);border:1px solid rgba(255,255,255,.4);transition:transform .25s,background .25s}
.card:hover .play{transform:translate(-50%,-50%) scale(1.12);background:rgba(var(--r),.65)}
.pick{position:absolute;top:10px;left:10px;display:grid;place-items:center;width:26px;height:26px;border-radius:8px;background:rgba(0,0,10,.65);backdrop-filter:blur(6px);border:1px solid rgba(var(--r),.4);cursor:pointer;z-index:2}
.tag{position:absolute;top:10px;right:10px;padding:3px 10px;border-radius:99px;font-size:11px;font-weight:800;backdrop-filter:blur(6px);z-index:2}
.tag.image{color:#93c5fd;background:rgba(6,20,50,.75);border:1px solid rgba(96,165,250,.45)}
.tag.video{color:#fca5a5;background:rgba(50,10,12,.75);border:1px solid rgba(248,113,113,.45)}
.info{display:flex;flex-direction:column;gap:5px;padding:12px 14px 4px;flex:1}
.info h4{font-size:14.5px;font-weight:800;color:#f8fafc;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.info p{margin:0;font-size:12.5px;line-height:1.5;color:#94a3b8!important;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.acts{display:flex;gap:6px;padding:10px 14px 14px}

.empty{display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;padding:56px 20px;border-radius:20px;border:1px dashed rgba(var(--r),.3);background:rgba(8,14,32,.4)}
.empty-i{font-size:44px}.empty h3{font-size:19px;color:#f8fafc}
.empty p{margin:0 0 10px;color:#64748b!important;font-size:14px}
.sk{display:block;border-radius:16px;background:linear-gradient(100deg,rgba(var(--r),.06) 30%,rgba(var(--r),.16) 50%,rgba(var(--r),.06) 70%);background-size:300% 100%;animation:dwSk 1.4s linear infinite}

/* ---------- lightbox ---------- */
.lb{position:fixed;inset:0;z-index:110;display:grid;place-items:center;padding:20px;background:rgba(0,0,6,.88);backdrop-filter:blur(8px);animation:dwFade .2s both}
.adm-content .dw button.lb-x{position:absolute;top:18px;right:18px;width:42px;height:42px;padding:0;border-radius:50%!important;font-size:16px}
.adm-content .dw button.lb-nav{position:absolute;top:50%;transform:translateY(-50%);width:48px;height:64px;padding:0;font-size:34px;line-height:1;border-radius:14px!important}
.adm-content .dw button.lb-nav.l{left:18px}.adm-content .dw button.lb-nav.r{right:18px}
.lb-box{display:flex;flex-direction:column;gap:12px;width:min(1000px,calc(100vw - 150px));max-height:calc(100vh - 40px);animation:dwIn .3s both}
.lb-stage{display:grid;place-items:center;border-radius:16px;overflow:hidden;background:#02040c;border:1px solid rgba(var(--r),.35);box-shadow:0 0 70px rgba(var(--r),.2);aspect-ratio:16/9;max-height:calc(100vh - 170px);width:100%}
.lb-stage > img{max-width:100%;max-height:100%;width:100%;height:100%;object-fit:contain}
.lb-stage iframe{width:100%;height:100%;border:0}
.lb-vid{position:relative;display:block;width:100%;height:100%;cursor:pointer}
.lb-vid img{width:100%;height:100%;object-fit:cover;opacity:.75}
.lb-vid b{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:72px;height:72px;border-radius:50%;display:grid;place-items:center;font-size:26px;color:#fff;background:rgba(var(--r),.75);box-shadow:0 0 40px rgba(var(--r),.8)}
.lb-info{display:flex;justify-content:space-between;align-items:flex-end;gap:14px;flex-wrap:wrap}
.lb-info h3{font-size:18px;color:#fff}
.lb-info p{margin:4px 0;font-size:13.5px;color:#94a3b8!important}
.lb-act{display:flex;gap:8px;flex-wrap:wrap}

/* ---------- modal + toast ---------- */
.modal-back{position:fixed;inset:0;z-index:120;display:grid;place-items:center;padding:16px;background:rgba(0,0,6,.65);backdrop-filter:blur(6px);animation:dwFade .2s both}
.modal{display:flex;flex-direction:column;gap:12px;width:100%;max-width:440px;padding:24px;border-radius:20px;border:1px solid rgba(var(--r),.45);background:linear-gradient(180deg,rgba(11,18,38,.98),rgba(3,7,20,.99));box-shadow:0 40px 100px rgba(0,0,0,.7),0 0 60px rgba(var(--r),.2);animation:dwIn .3s both}
.modal h3{font-size:19px;color:#fff}
.modal p{margin:0;font-size:14px;line-height:1.6;color:#94a3b8!important}
.fld{display:flex;flex-direction:column;gap:4px}
.modal-act{display:flex;justify-content:flex-end;gap:10px;margin-top:6px}
.dw-toast{position:fixed;right:24px;bottom:28px;z-index:130;display:flex;align-items:center;gap:10px;max-width:min(92vw,380px);padding:11px 18px;border-radius:14px;font-size:13.5px;font-weight:600;color:#e0ecff;
  background:rgba(8,14,32,.96);border:1px solid rgba(var(--r),.5);box-shadow:0 0 30px rgba(var(--r),.3);animation:dwToast .35s cubic-bezier(.2,.8,.2,1) both}
.dw-toast i{flex:0 0 8px;height:8px;border-radius:50%;background:var(--a);box-shadow:0 0 10px var(--a)}
.dw-toast.err{border-color:rgba(248,113,113,.6);color:#fecaca}.dw-toast.err i{background:#f87171;box-shadow:0 0 10px #f87171}

@keyframes dwIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes dwFade{from{opacity:0}to{opacity:1}}
@keyframes dwToast{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@keyframes dwSk{to{background-position:-300% 0}}
@keyframes dwPulse{0%,100%{box-shadow:0 0 0 rgba(var(--r),0)}50%{box-shadow:0 0 18px rgba(var(--r),.4)}}

@media (max-width:1100px){.top-row{grid-template-columns:1fr}.heat{overflow-x:auto}}
@media (max-width:900px){
  .lb-box{width:100%}
  .adm-content .dw button.lb-nav{top:auto;bottom:16px;transform:none;height:46px}
  .dw-toast{left:16px;right:16px;bottom:96px}
}
@media (prefers-reduced-motion:reduce){.dw *{animation-duration:.01ms!important;transition-duration:.01ms!important}}
`