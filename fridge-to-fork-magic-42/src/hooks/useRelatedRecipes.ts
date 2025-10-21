import { useQuery } from "@tanstack/react-query"
import { supabase } from "../lib/supabaseClient"

/** Minimal shape we need for the carousel */
export type RelatedRecipe = {
  id: string
  title: string
  image_url: string | null
  time_min: number | null
  tags: string[] | null
  nutrition: { kcal?: number | null } | null
}

/** Fetch recipes that share any tags with the current one.
 *  Falls back to recent items if no tags.
 */
async function fetchRelatedRecipes(currentId: string, tags: string[] = []): Promise<RelatedRecipe[]> {
  let q = supabase
    .from("recipes")
    .select("id,title,image_url,time_min,tags,nutrition")
    .neq("id", currentId)
    .limit(48)

  if (tags.length) {
    // text[] column overlap (Postgres &&)
    q = q.overlaps("tags", tags.slice(0, 6))
  } else {
    q = q.order("created_at", { ascending: false })
  }

  const { data, error } = await q
  if (error) throw error

  // Prefer items that have an image
  const withImg = (data ?? []).filter(r => !!r.image_url)
  const withoutImg = (data ?? []).filter(r => !r.image_url)

  const shuffle = <T,>(arr: T[]) => [...arr].sort(() => Math.random() - 0.5)
  const mixed = [...shuffle(withImg), ...shuffle(withoutImg)]
  return mixed.slice(0, 12)
}

export function useRelatedRecipes(currentId: string, tags: string[] = []) {
  return useQuery({
    queryKey: ["related", currentId, tags.slice().sort().join("|")],
    queryFn: () => fetchRelatedRecipes(currentId, tags),
    staleTime: 1000 * 60 * 5, // 5 minutes
  })
}