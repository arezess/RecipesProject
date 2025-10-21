import { useParams } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { supabase } from "../lib/supabaseClient"
import RelatedRecipes from "../components/RelatedRecipes"
import { fmtKcal, fmtGrams } from "../lib/format"
import FavoriteButton from "../components/FavoriteButton"
import { decodeEntities } from "@/lib/text"


type RecipeRow = {
  id: string
  title: string
  image_url: string | null
  source_url: string | null
  time_min: number | null
  servings: string | null
  servings_raw: string | null
  yield_count: number | null
  yield_unit: string | null
  tags: string[] | null
  ingredients: string[] | null
  steps: string[] | null
  nutrition: {
    kcal?: number | null
    protein_g?: number | null
    carbs_g?: number | null
    fat_g?: number | null
  } | null
}

function nutritionHeading(unit?: string | null) {
  if (unit && unit !== "servings") {
    const singular = unit.endsWith("s") ? unit.slice(0, -1) : unit
    return `Nutrition (per ${singular})`
  }
  return "Nutrition (per serving)"
}

function servingsLabel(count?: number | null, unit?: string | null, raw?: string | null) {
  if (count && unit && unit !== "servings") return `makes ${count} ${unit}`
  if (count && (!unit || unit === "servings")) return `${count} servings`
  return raw || ""
}

async function fetchRecipeById(id: string): Promise<RecipeRow | null> {
  const { data, error } = await supabase.from("recipes").select("*").eq("id", id).single()
  if (error) throw error
  return data as RecipeRow
}

export default function RecipePage() {
  const { id } = useParams<{ id: string }>()
  const { data: r, isLoading, isError } = useQuery({
    queryKey: ["recipe", id],
    queryFn: () => fetchRecipeById(id as string),
    enabled: !!id,
  })

  if (isLoading) return <div className="container mx-auto py-12">Loading…</div>
  if (isError || !r) return <div className="container mx-auto py-12">Recipe not found.</div>

  return (
    <div className="pb-14">
      {/* HERO */}
      <div className="relative h-64 w-full bg-muted">
        <img
          src={r.image_url || "/placeholder.svg"}
          alt={r.title}
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/70 to-transparent" />
        <div className="absolute bottom-0 left-0 w-full px-4 py-6 container mx-auto">
          <h1 className="text-3xl font-bold drop-shadow-md">{decodeEntities(r.title)}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
            {r.time_min != null && <span>⏱ {r.time_min} min</span>}
            {(r.yield_count || r.servings_raw) && (
              <span>🍽 {servingsLabel(r.yield_count ?? null, r.yield_unit ?? null, r.servings_raw ?? null)}</span>
            )}
            {r.tags && r.tags.length > 0 && <span>🏷 {r.tags.slice(0, 3).join(", ")}</span>}
          </div>
        </div>
      </div>

      {/* BODY */}
      <div className="container mx-auto px-4">
        {/* Side-by-side INGREDIENTS | METHOD */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 mt-10">
          <section>
            <h2 className="text-2xl font-bold mb-4">Ingredients</h2>
            <ul className="list-disc pl-5 space-y-2 text-[15px] leading-relaxed">
              {(r.ingredients ?? []).map((it, idx) => (
                <li key={idx}>{it}</li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-bold mb-4">Method</h2>
            <ol className="list-decimal pl-5 space-y-4 text-[15px] leading-relaxed">
              {(r.steps ?? []).map((it, idx) => (
                <li key={idx}>{it}</li>
              ))}
            </ol>
          </section>
        </div>

        {/* Nutrition + Original link */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mt-10">
          <aside className="lg:col-span-1">
            <div className="rounded-xl border p-4 bg-card">
              <h3 className="font-semibold mb-3">{nutritionHeading(r.yield_unit)}</h3>
              <ul className="text-sm space-y-1">
                <li>🔥 Calories: {fmtKcal(r.nutrition?.kcal ?? null)}</li>
                <li>🍗 Protein: {fmtGrams(r.nutrition?.protein_g ?? null)}</li>
                <li>🌾 Carbs: {fmtGrams(r.nutrition?.carbs_g ?? null)}</li>
                <li>🥑 Fat: {fmtGrams(r.nutrition?.fat_g ?? null)}</li>
              </ul>
            </div>

            {r.source_url && (
              <a
                href={r.source_url}
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-flex w-full items-center justify-center rounded-lg bg-green-700 px-4 py-3 text-white hover:bg-green-800"
              >
                Open Original Recipe
              </a>
            )}
          </aside>

          {/* Spacer + optional notes block */}
          <div className="lg:col-span-2" />
        </div>

        {/* Related / Netflix-style ribbon */}
        <RelatedRecipes currentId={r.id} tags={r.tags ?? []} />
      </div>
    </div>
  )
}