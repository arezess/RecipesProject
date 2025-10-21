// src/pages/Index.tsx
import { useEffect, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { supabase } from "../lib/supabaseClient"
import { RecipeCard } from "../components/RecipeCard" // <-- named import

type RecipeRow = {
  id: string
  title: string
  image_url: string | null
  time_min: number | null
  nutrition: { kcal?: number | null } | null
  tags: string[] | null
}

async function fetchRecipes(q: string): Promise<RecipeRow[]> {
  let query = supabase
    .from("recipes")
    .select("id,title,image_url,time_min,nutrition,tags")
    .limit(40)

  if (q.trim()) {
    query = query.ilike("title", `%${q.trim()}%`)
  }

  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as RecipeRow[]
}

export default function Index() {
  const [q, setQ] = useState("")

  // debounce the search input
  const [debouncedQ, setDebouncedQ] = useState(q)
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), 300)
    return () => clearTimeout(t)
  }, [q])

  const { data = [], isLoading, isError } = useQuery<RecipeRow[]>({
    queryKey: ["home", "recipes", debouncedQ],
    queryFn: () => fetchRecipes(debouncedQ),
    staleTime: 60_000,
  })

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-bold">Discover Your Next Favorite Recipe</h1>

        {/* Search bar */}
        <div className="w-full sm:w-[420px]">
          <div className="relative">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search recipes…"
              className="w-full rounded-xl border px-4 py-2.5 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-green-600"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 select-none">🔎</span>
          </div>
        </div>
      </div>

      <div className="mt-6">
        {isLoading && <div>Loading…</div>}
        {isError && <div className="text-red-600">Failed to load recipes.</div>}
        {!isLoading && !isError && data.length === 0 && (
          <div className="text-sm text-muted-foreground">
            No recipes found{debouncedQ ? ` for “${debouncedQ}”` : ""}.
          </div>
        )}

        {data.length > 0 && (
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {data.map((r) => (
              <RecipeCard
                key={r.id}
                id={r.id}
                title={r.title}
                image={r.image_url}
                cookTime={r.time_min}
                calories={r.nutrition?.kcal ?? null}
                cuisine={r.tags?.[0] ?? ""}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
