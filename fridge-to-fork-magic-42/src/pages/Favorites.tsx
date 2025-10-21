// src/pages/Favorites.tsx
import { useEffect, useState } from "react"
import { Link, Navigate } from "react-router-dom"
import { useAuth } from "../lib/auth"
import { supabase } from "../lib/supabaseClient"
import { fmtKcal } from "../lib/format"

type RecipeLite = {
  id: string
  title: string
  image_url: string | null
  time_min: number | null
  nutrition: { kcal?: number | null } | null
}

type Row = { recipe_id: string; recipes: RecipeLite | null }

export default function FavoritesPage() {
  const { user, loading } = useAuth()
  const [rows, setRows] = useState<Row[] | null>(null)

  useEffect(() => {
    if (!user) return
    ;(async () => {
      const { data, error } = await supabase
        .from("favorites")
        .select("recipe_id, recipes:recipe_id ( id, title, image_url, time_min, nutrition )")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })

      if (error) {
        console.error(error)
        setRows([])
        return
      }
      // force correct shape
      const normalized: Row[] = (data ?? []).map((d: any) => ({
        recipe_id: String(d.recipe_id),
        recipes: d.recipes as RecipeLite,
      }))
      setRows(normalized)
    })()
  }, [user])

  if (!loading && !user) return <Navigate to="/signin" replace />

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-6">Favorites</h1>
      {!rows ? (
        <div>Loading…</div>
      ) : rows.length === 0 ? (
        <div className="text-sm text-muted-foreground">No favorites yet.</div>
      ) : (
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {rows.map((r) =>
            r.recipes ? (
              <Link key={r.recipe_id} to={`/recipe/${r.recipes.id}`} className="rounded-xl border overflow-hidden hover:shadow">
                <div className="relative h-[150px] bg-muted">
                  <img
                    src={r.recipes.image_url || "/placeholder.svg"}
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                </div>
                <div className="p-3">
                  <div className="text-sm font-medium line-clamp-2">{r.recipes.title}</div>
                  <div className="mt-2 text-xs text-muted-foreground flex gap-3">
                    {r.recipes.time_min != null && <span>⏱ {r.recipes.time_min} min</span>}
                    <span>🔥 {fmtKcal(r.recipes.nutrition?.kcal ?? null)}</span>
                  </div>
                </div>
              </Link>
            ) : null
          )}
        </div>
      )}
    </div>
  )
}
