import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { supabase } from "../lib/supabaseClient"
import { useAuth } from "../lib/auth"

export function useFavorites() {
  const { user } = useAuth()
  const qc = useQueryClient()

  const list = useQuery({
    queryKey: ["favorites", user?.id],
    enabled: !!user,
    queryFn: async () => {
      if (!user) return [] as string[]
      const { data, error } = await supabase.from("favorites").select("recipe_id").eq("user_id", user.id)
      if (error) throw error
      return (data ?? []).map((r) => r.recipe_id)
    },
  })

  const toggle = useMutation({
    mutationFn: async (recipeId: string) => {
      if (!user) throw new Error("Not signed in")
      const isFav = (list.data ?? []).includes(recipeId)
      if (isFav) {
        const { error } = await supabase.from("favorites").delete().eq("user_id", user.id).eq("recipe_id", recipeId)
        if (error) throw error
      } else {
        const { error } = await supabase.from("favorites").insert({ user_id: user.id, recipe_id: recipeId })
        if (error) throw error
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["favorites", user?.id] }),
  })

  return { favorites: list.data ?? [], isLoading: list.isLoading, toggle }
}
