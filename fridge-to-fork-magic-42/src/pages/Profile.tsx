// src/pages/Profile.tsx
import { useEffect, useState } from "react"
import { Link, Navigate } from "react-router-dom"
import { supabase } from "../lib/supabaseClient"
import { useAuth } from "../lib/auth"

type Prefs = {
  low_carb: boolean
  gluten_free: boolean
  vegetarian: boolean
  vegan: boolean
  dairy_free: boolean
}

type FavLite = { id: string; title: string; image_url: string | null }
type FavRow = { recipe_id: string; recipes: FavLite | null }

export default function ProfilePage() {
  const { user, loading } = useAuth()
  const [prefs, setPrefs] = useState<Prefs>({
    low_carb: false,
    gluten_free: false,
    vegetarian: false,
    vegan: false,
    dairy_free: false,
  })
  const [saving, setSaving] = useState(false)
  const [favs, setFavs] = useState<FavRow[] | null>(null)

  useEffect(() => {
    if (!user) return
    ;(async () => {
      const { data } = await supabase.from("preferences").select("*").eq("user_id", user.id).maybeSingle()
      if (data) {
        setPrefs({
          low_carb: !!data.low_carb,
          gluten_free: !!data.gluten_free,
          vegetarian: !!data.vegetarian,
          vegan: !!data.vegan,
          dairy_free: !!data.dairy_free,
        })
      }
    })()
  }, [user])

  useEffect(() => {
    if (!user) return
    ;(async () => {
      const { data } = await supabase
        .from("favorites")
        .select("recipe_id, recipes:recipe_id ( id, title, image_url )")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
      const normalized: FavRow[] = (data ?? []).map((d: any) => ({
        recipe_id: String(d.recipe_id),
        recipes: d.recipes as FavLite,
      }))
      setFavs(normalized)
    })()
  }, [user])

  if (!loading && !user) return <Navigate to="/signin" replace />

  async function savePrefs() {
    if (!user) return
    setSaving(true)
    const payload = { user_id: user.id, ...prefs }
    const { error } = await supabase.from("preferences").upsert(payload, { onConflict: "user_id" })
    setSaving(false)
    if (error) alert(error.message)
  }

  const toggle = (k: keyof Prefs) => setPrefs((p) => ({ ...p, [k]: !p[k] }))

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-8 flex items-center justify-between">
        <h1 className="text-2xl font-bold">My Profile</h1>
      </div>

      {/* Preferences */}
      <section className="mb-10 rounded-xl border p-5">
        <h2 className="text-lg font-semibold mb-3">Homepage preferences</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
          {([
            ["low_carb", "Low carb"],
            ["gluten_free", "Gluten-free"],
            ["vegetarian", "Vegetarian"],
            ["vegan", "Vegan"],
            ["dairy_free", "Dairy-free"],
          ] as const).map(([key, label]) => (
            <label key={key} className="flex items-center gap-2">
              <input type="checkbox" checked={prefs[key]} onChange={() => toggle(key)} />
              {label}
            </label>
          ))}
        </div>
        <button
          onClick={savePrefs}
          disabled={saving}
          className="mt-4 rounded-md bg-green-700 text-white px-4 py-2 hover:bg-green-800 disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save preferences"}
        </button>
      </section>

      {/* Favorites preview */}
      <section className="mb-12">
        <h2 className="text-lg font-semibold mb-3">Saved recipes</h2>
        {!favs ? (
          <div>Loading…</div>
        ) : favs.length === 0 ? (
          <p className="text-sm text-muted-foreground">No favorites yet.</p>
        ) : (
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {favs.map((f) =>
              f.recipes ? (
                <Link key={f.recipe_id} to={`/recipe/${f.recipes.id}`} className="rounded-lg border overflow-hidden hover:shadow">
                  <div className="h-[140px] w-full bg-muted relative">
                    <img src={f.recipes.image_url || "/placeholder.svg"} className="absolute inset-0 h-full w-full object-cover" />
                  </div>
                  <div className="p-3 text-sm font-medium line-clamp-2">{f.recipes.title}</div>
                </Link>
              ) : null
            )}
          </div>
        )}
      </section>
    </div>
  )
}
