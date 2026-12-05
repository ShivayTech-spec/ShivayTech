"use client"
import { useEffect, useState } from "react"
import Link from "next/link"
import { supabase } from "../../../lib/supabase"

type Post = {
  id: string
  title: string
  content: string
  cover_url: string | null
  created_at: string
}

export default function BlogPost({ slug }: { slug: string }) {
  const [post, setPost] = useState<Post | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    async function load() {
      const { data, error } = await supabase
        .from("posts")
        .select("id, title, content, cover_url, created_at")
        .eq("slug", slug)
        .eq("published", true)
        .maybeSingle()
      if (error) setError(error.message)
      else setPost(data)
      setLoading(false)
    }
    load()
  }, [slug])

  return (
    <main style={{ padding: "160px 40px 80px", background: "white", color: "black", minHeight: "60vh" }}>
      <div style={{ maxWidth: 760, margin: "0 auto" }}>
        <Link href="/blog">← Back to Blog</Link>

        {loading && <p style={{ marginTop: 20 }}>Loading...</p>}
        {error && <p style={{ color: "red", marginTop: 20 }}>Error: {error}</p>}
        {!loading && !post && !error && <p style={{ marginTop: 20 }}>This post was not found.</p>}

        {post && (
          <article style={{ marginTop: 20 }}>
            <h1 style={{ fontSize: 34, fontWeight: 700 }}>{post.title}</h1>
            <p style={{ color: "#888", margin: "8px 0 20px" }}>
              {new Date(post.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}
            </p>
            {post.cover_url && (
              <img
                src={post.cover_url}
                alt={post.title}
                style={{ width: "100%", borderRadius: 12, marginBottom: 24 }}
              />
            )}
            <div style={{ whiteSpace: "pre-wrap", lineHeight: 1.8, fontSize: 18 }}>{post.content}</div>
          </article>
        )}
      </div>
    </main>
  )
}