export type Recipe = {
  id: string
  title: string
  source_name: string | null
  source_url: string | null
  servings: string | null
  time_min: number | null
  tags: string[] | null
  ingredients: string[] | null
  steps: string[] | null
  nutrition: {
    kcal?: number
    protein_g?: number
    carbs_g?: number
    fat_g?: number
  } | null
  created_at?: string
  image_url?: string | null
}
