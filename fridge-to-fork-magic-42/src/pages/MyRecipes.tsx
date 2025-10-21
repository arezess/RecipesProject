import { Link, Navigate } from "react-router-dom"
import { useAuth } from "../lib/auth"
import { useEffect, useState } from "react"
import { supabase } from "../lib/supabaseClient"

type URow = { id: string; title: string; image_url: string | null; status: string | null }

export default function MyRecipesPage() {
  const { user, loading } = useAuth()
  const [rows, setRows] = useState<URow[] | null>(null)

  useEffect(() => {
    if (!user) return
    supabase
      .from("user_recipes")
      .select("id,title,image_url,status")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .then(({ data }) => setRows((data as URow[]) ?? []))
  }, [user])

  if (!loading && !user) return <Navigate to="/signin" replace />

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">My Recipes</h1>
        <Link to="/submit" className="rounded-md bg-green-700 text-white px-4 py-2 hover:bg-green-800">Submit a recipe</Link>
      </div>

      {!rows ? (
        <div>Loading…</div>
      ) : rows.length === 0 ? (
        <div className="text-sm text-muted-foreground">You haven’t submitted any recipes yet.</div>
      ) : (
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {rows.map(r => (
            <div key={r.id} className="rounded-xl border overflow-hidden">
              <div className="relative h-[150px] bg-muted">
                <img src={r.image_url || "/placeholder.svg"} className="absolute inset-0 h-full w-full object-cover" />
              </div>
              <div className="p-3">
                <div className="text-sm font-medium line-clamp-2">{r.title}</div>
                <div className="mt-1 text-xs text-muted-foreground">Status: {r.status ?? "pending"}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
