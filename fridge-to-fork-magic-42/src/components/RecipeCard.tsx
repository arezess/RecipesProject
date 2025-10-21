import { Link } from "react-router-dom"
import { Heart } from "lucide-react"
import { fmtKcal } from "@/lib/format"


type RecipeCardProps = {
  id: string
  title: string
  image?: string
  cookTime?: number | null
  calories?: number | null
  rating?: number
  difficulty?: string
  cuisine?: string
  href?: string        // optional external fallback
}

/**
 * RecipeCard component
 * - Navigates to `/recipe/:id` by default
 * - If `href` is passed, clicking opens the source in a new tab
 */
export function RecipeCard({
  id,
  title,
  image = "/placeholder.svg",
  cookTime,
  calories,
  rating = 4.6,
  difficulty = "Easy",
  cuisine = "Cuisine",
  href,
}: RecipeCardProps) {

  const CardContent = (
    <article className="relative flex flex-col rounded-xl border bg-card shadow-sm overflow-hidden hover:shadow-md transition cursor-pointer">
      {/* Image */}
      <div className="aspect-[4/3] bg-muted flex items-center justify-center overflow-hidden">
        <img
          src={image}
          alt={title}
          className="h-full w-full object-cover"
          loading="lazy"
        />
      </div>

      {/* Favorite icon (placeholder) */}
      <button
        className="absolute top-2 right-2 rounded-full bg-background/70 p-1 hover:bg-background"
        aria-label="Favorite"
      >
        <Heart className="w-5 h-5 text-foreground/70" />
      </button>

      {/* Content */}
      <div className="p-4 flex flex-col flex-1">
        <h3 className="font-semibold text-lg mb-1 line-clamp-2">{title}</h3>
        <p className="text-sm text-muted-foreground mb-3">{cuisine}</p>

        {/* Stats row */}
        <div className="mt-auto flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          {cookTime != null && (
            <span>⏱ {cookTime} min</span>
          )}
          {rating != null && (
            <span>⭐ {rating.toFixed(1)}</span>
          )}
          {calories != null && (
            <span>{fmtKcal(calories)}</span>
          )}
          {difficulty && (
            <span className="ml-auto inline-block rounded bg-muted px-2 py-0.5 text-xs font-medium">
              {difficulty}
            </span>
          )}
        </div>
      </div>
    </article>
  )

  // If href exists, use external link
  if (href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="block"
      >
        {CardContent}
      </a>
    )
  }

  // Otherwise, use internal navigation
  return (
    <Link to={`/recipe/${id}`} className="block">
      {CardContent}
    </Link>
  )
}
