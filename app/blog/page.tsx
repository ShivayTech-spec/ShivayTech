import { Suspense } from "react"
import BlogPost from "./[slug]/BlogPost"

async function PostLoader({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  return <BlogPost slug={slug} />
}

export default function Page({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense
      fallback={
        <main style={{ padding: "160px 40px", background: "white", color: "black", minHeight: "60vh" }}>
          Loading...
        </main>
      }
    >
      <PostLoader params={params} />
    </Suspense>
  )
}