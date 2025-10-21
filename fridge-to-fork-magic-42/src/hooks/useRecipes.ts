import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabaseClient'
import type { Recipe } from '@/types/recipe'

export type RecipeFilters = {
  q?: string
  maxTime?: number | null
  lowCal?: boolean
  lowCarb?: boolean
  highProtein?: boolean
  tags?: string[]
}

// -------- utils --------
const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')                 // strip accents
    .replace(/\p{Diacritic}/gu, '')
    .trim()

const tokenize = (q?: string) =>
  (q ? norm(q).split(/[^a-z0-9]+/).filter(t => t.length > 1) : [])

function scoreRecipe(r: Recipe, q: string): number {
  if (!q) return 0
  const tokens = tokenize(q)
  if (!tokens.length) return 0

  const title = norm(r.title || '')
  const ingreds = (r.ingredients || []).map(i => norm(i))
  const tags = (r.tags || []).map(t => norm(t))
  const full = norm(q)

  let score = 0

  // phrase bonuses (title > ingredients > tags)
  if (title.includes(full)) score += 6
  if (ingreds.some(i => i.includes(full))) score += 2
  if (tags.some(t => t.includes(full))) score += 2

  // per-token scoring
  for (const t of tokens) {
    // Title weights
    if (title.includes(t)) score += 3
    if (new RegExp(`\\b${t}`).test(title)) score += 2         // starts-with at word
    if (new RegExp(`\\b${t}\\b`).test(title)) score += 2      // whole word match

    // Ingredients weights
    const ingHitIndex = ingreds.findIndex(i => i.includes(t))
    if (ingHitIndex >= 0) {
      score += 1.5
      if ( ingHitIndex <= 4 ) score += 0.5                   // early ingredients matter more
    }

    // Tag weights
    if (tags.some(tag => tag.includes(t))) score += 1.2
  }

  return score
}

function passFilters(r: Recipe, f: RecipeFilters): boolean {
  if (f.maxTime != null && (r.time_min ?? Number.POSITIVE_INFINITY) > f.maxTime) return false

  const n = r.nutrition || {}
  if (f.lowCal && !(typeof n.kcal === 'number' && n.kcal < 500)) return false
  if (f.lowCarb && !(typeof n.carbs_g === 'number' && n.carbs_g < 30)) return false
  if (f.highProtein && !(typeof n.protein_g === 'number' && n.protein_g >= 25)) return false

  if (f.tags?.length) {
    const rtags = new Set((r.tags || []).map(t => norm(t)))
    for (const t of f.tags) if (!rtags.has(norm(t))) return false
  }

  return true
}

// -------- main hook --------
export function useRecipes(filters: RecipeFilters) {
  return useQuery({
    queryKey: ['recipes', filters],
    queryFn: async (): Promise<Recipe[]> => {
      const { data, error } = await supabase
        .from('recipes')
        .select('*')
        .limit(1000)

      if (error) throw error
      const list = (data as Recipe[]) || []

      // filter first (time/nutrition/tags)
      const filtered = list.filter(r => passFilters(r, filters))

      // rank by search relevance if q present
      const q = filters.q?.trim() || ''
      if (!q) {
        // no query: maybe sort by recency or time
        return filtered.sort((a, b) => (a.time_min ?? 9999) - (b.time_min ?? 9999))
      }

      const ranked = filtered
        .map(r => ({ r, s: scoreRecipe(r, q) }))
        .filter(x => x.s > 0)                                // require some match
        .sort((a, b) => b.s - a.s || (a.r.time_min ?? 9999) - (b.r.time_min ?? 9999))

      return ranked.map(x => x.r)
    },
  })
}
