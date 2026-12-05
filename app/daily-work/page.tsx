"use client"
import { useEffect, useState } from "react"
import { supabase } from "../../lib/supabase"

type Work = {
  id: string
  title: string
  caption: string | null
  media_type: "image" | "video"
  image_url: string | null
  video_url: string | null
  work_date: string
}

function getYouTubeId(url: string): string | null {
  const match = url.match(
    /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/
  )
  return match ? match[1] : null
}

function VideoCard({ id }: { id: string }) {
  const [playing, setPlaying] = useState(false)

  return (
    <div
      onMouseEnter={() => setPlaying(true)}
      onMouseLeave={() => setPlaying(false)}
      onClick={() => setPlaying((p) => !p)}
      style={{ position: "relative", aspectRatio: "16 / 9", background: "#000", cursor: "pointer" }}
    >
      {playing ? (
        <iframe
          src={`https://www.youtube.com/embed/${id}?autoplay=1&mute=1&controls=0&loop=1&playlist=${id}&playsinline=1&modestbranding=1`}
          allow="autoplay; encrypted-media"
          title="Daily work video"
          style={{ width: "100%", height: "100%", border: 0, pointerEvents: "none" }}
        />
      ) : (
        <>
          <img
            src={`https://img.youtube.com/vi/${id}/hqdefault.jpg`}
            alt=""
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
          <div
            style={{
              position: "absolute", inset: 0, display: "flex",
              alignItems: "center", justifyContent: "center",
              color: "white", fontSize: 48, textShadow: "0 0 12px black",
            }}
          >
            ▶
          </div>
        </>
      )}
    </div>
  )
}

export default function DailyWorkPage() {
  const [items, setItems] = useState<Work[]>([])
  const [error, setError] = useState("")

  useEffect(() => {
    async function load() {
      const { data, error } = await supabase
        .from("daily_work")
        .select("*")
        .order("work_date", { ascending: false })
        .order("created_at", { ascending: false })
      if (error) setError(error.message)
      else setItems(data || [])
    }
    load()
  }, [])

  return (
    <main style={{ padding: "160px 40px 80px", background: "white", color: "black", minHeight: "60vh" }}>
      <h1 style={{ fontSize: 32, marginBottom: 24 }}>Our Daily Work</h1>
      {error && <p style={{ color: "red" }}>Error: {error}</p>}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 24 }}>
        {items.map((item) => {
          const videoId = item.video_url ? getYouTubeId(item.video_url) : null
          return (
            <div key={item.id} style={{ border: "1px solid #ddd", borderRadius: 12, overflow: "hidden" }}>
              {item.media_type === "video" && videoId && <VideoCard id={videoId} />}
              {item.media_type === "image" && item.image_url && (
                <img
                  src={item.image_url}
                  alt={item.title}
                  style={{ width: "100%", aspectRatio: "16 / 9", objectFit: "cover", display: "block" }}
                />
              )}
              <div style={{ padding: 12 }}>
                <h3 style={{ fontWeight: 600 }}>{item.title}</h3>
                {item.caption && <p style={{ color: "#555", fontSize: 14 }}>{item.caption}</p>}
              </div>
            </div>
          )
        })}
      </div>
    </main>
  )
}