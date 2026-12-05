"use client"
import { useEffect, useState } from "react"
import { supabase } from "../../lib/supabase"

type Skill = {
  id: string
  name: string
  level: number
  category: string
}

export default function TestPage() {
  const [skills, setSkills] = useState<Skill[]>([])
  const [error, setError] = useState("")

  useEffect(() => {
    async function loadSkills() {
      const { data, error } = await supabase.from("skills").select("*")
      if (error) setError(error.message)
      else setSkills(data || [])
    }
    loadSkills()
  }, [])

  return (
<main style={{ padding: "160px 40px 40px", color: "black", background: "white" }}>      <h1>Supabase Test</h1>
      {error && <p style={{ color: "red" }}>Error: {error}</p>}
      <ul>
        {skills.map((s) => (
          <li key={s.id}>
            {s.name} - {s.level}% ({s.category})
          </li>
        ))}
      </ul>
    </main>
  )
}