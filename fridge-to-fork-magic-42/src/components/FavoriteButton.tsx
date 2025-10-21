import { useAuth } from "../lib/auth"
import { useFavorites } from "../hooks/useFavorites"

export default function FavoriteButton({ recipeId, className = "" }: { recipeId: string; className?: string }) {
  const { user } = useAuth()
  const { favorites, toggle, isLoading } = useFavorites()
  const isFav = favorites.includes(recipeId)

  const onClick = () => {
    if (!user) {
      alert("Please sign in to save favorites.")
      return
    }
    toggle.mutate(recipeId)
  }

  return (
    <button
      onClick={onClick}
      disabled={isLoading || toggle.isPending}
      className={`rounded-full p-2 transition ${isFav ? "text-rose-600" : "text-gray-500 hover:text-gray-800"} ${className}`}
      aria-pressed={isFav}
      title={isFav ? "Remove from favorites" : "Save to favorites"}
    >
      {/* simple heart without extra icon libs */}
      <svg width="22" height="22" viewBox="0 0 24 24" fill={isFav ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6">
        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
      </svg>
    </button>
  )
}
