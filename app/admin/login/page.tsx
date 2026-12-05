"use client"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "../../../lib/supabase"

export default function AdminLogin() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  async function handleLogin() {
    setLoading(true)
    setError("")
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setLoading(false)
    if (error) setError(error.message)
    else router.push("/admin")
  }

  return (
    <main style={{ padding: "160px 40px 80px", background: "white", color: "black", minHeight: "60vh" }}>
      <h1>Admin Login</h1>
      <div style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 320, marginTop: 16 }}>
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          style={{ padding: 10, border: "1px solid #999" }}
        />
        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          style={{ padding: 10, border: "1px solid #999" }}
        />
        <button onClick={handleLogin} disabled={loading} style={{ padding: 10, background: "black", color: "white" }}>
          {loading ? "Logging in..." : "Log in"}
        </button>
        {error && <p style={{ color: "red" }}>{error}</p>}
      </div>
    </main>
  )
}