import { useState } from "react"
import { Navigate, useNavigate } from "react-router-dom"
import { useAuth } from "../lib/auth"
import { supabase } from "../lib/supabaseClient"

export default function SubmitRecipePage() {
  const { user, loading } = useAuth()
  const nav = useNavigate()
  const [saving, setSaving] = useState(false)

  const [title, setTitle] = useState("")
  const [imageUrl, setImageUrl] = useState("")
  const [timeMin, setTimeMin] = useState<number | "">("")
  const [yieldCount, setYieldCount] = useState<number | "">("")
  const [yieldUnit, setYieldUnit] = useState("servings")
  const [tags, setTags] = useState<string>("")
  const [ingredients, setIngredients] = useState<string>("")
  const [steps, setSteps] = useState<string>("")

  if (!loading && !user) return <Navigate to="/signin" replace />

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!user) return
    setSaving(true)

    const payload = {
      id: crypto.randomUUID(),
      user_id: user.id,
      title: title.trim(),
      image_url: imageUrl.trim() || null,
      time_min: typeof timeMin === "number" ? timeMin : null,
      yield_count: typeof yieldCount === "number" ? yieldCount : null,
      yield_unit: yieldUnit || null,
      tags: tags.split(",").map(t => t.trim()).filter(Boolean),
      ingredients: ingredients.split("\n").map(l => l.trim()).filter(Boolean),
      steps: steps.split("\n").map(l => l.trim()).filter(Boolean),
      status: "pending" as const
    }

    const { error } = await supabase.from("user_recipes").insert(payload)
    setSaving(false)
    if (error) { alert(error.message); return }
    nav("/my")
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl">
      <h1 className="text-2xl font-bold mb-6">Contribute a Recipe</h1>

      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-1">Title</label>
          <input className="w-full rounded-md border px-3 py-2" value={title} onChange={e=>setTitle(e.target.value)} required />
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-sm font-medium mb-1">Time (min)</label>
            <input type="number" className="w-full rounded-md border px-3 py-2" value={timeMin}
                   onChange={e=>setTimeMin(e.target.value ? Number(e.target.value) : "")} />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Yield count</label>
            <input type="number" className="w-full rounded-md border px-3 py-2" value={yieldCount}
                   onChange={e=>setYieldCount(e.target.value ? Number(e.target.value) : "")} />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Yield unit</label>
            <input className="w-full rounded-md border px-3 py-2" value={yieldUnit} onChange={e=>setYieldUnit(e.target.value)} />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Tags (comma separated)</label>
          <input className="w-full rounded-md border px-3 py-2" value={tags} onChange={e=>setTags(e.target.value)} />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Image URL</label>
          <input className="w-full rounded-md border px-3 py-2" value={imageUrl} onChange={e=>setImageUrl(e.target.value)} />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Ingredients (one per line)</label>
          <textarea className="w-full rounded-md border px-3 py-2 h-36" value={ingredients} onChange={e=>setIngredients(e.target.value)} />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Steps (one per line)</label>
          <textarea className="w-full rounded-md border px-3 py-2 h-36" value={steps} onChange={e=>setSteps(e.target.value)} />
        </div>

        <button type="submit" disabled={saving}
                className="rounded-md bg-green-700 text-white px-4 py-2 hover:bg-green-800 disabled:opacity-50">
          {saving ? "Submitting…" : "Submit recipe"}
        </button>
      </form>
    </div>
  )
}
