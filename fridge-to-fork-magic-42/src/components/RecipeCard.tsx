import { Link } from "react-router-dom"
import FavoriteButton from "./FavoriteButton"
import { fmtKcal } from "../lib/format"
import { decodeEntities } from "../lib/text"


type Props = {
  id: string
  title: string
  image: string | null
  cookTime: number | null
  calories?: number | null
  cuisine?: string
}

export function RecipeCard({ id, title, image, cookTime, calories }: Props) {
  return (
    <div className="relative rounded-xl border bg-card overflow-hidden hover:shadow-md transition-shadow">
      <Link to={`/recipe/${id}`} className="block">
        <div className="relative h-[170px] w-full bg-muted">
          <img src={image || "/placeholder.svg"} alt={title} className="absolute inset-0 h-full w-full object-cover object-center" loading="lazy" />
        </div>
      </Link>

      <div className="p-3">
        <div className="flex items-start justify-between gap-2">
          <Link to={`/recipe/${id}`} className="flex-1">
            <h3 className="line-clamp-2 text-sm font-medium">{decodeEntities(title)}</h3>
          </Link>
          <FavoriteButton recipeId={id} />
        </div>

        <div className="mt-2 flex items-center gap-3 text-xs text-muted-foreground">
          {cookTime != null && <span>⏱ {cookTime} min</span>}
          <span>🔥 {fmtKcal(calories ?? null)}</span>
        </div>
      </div>
    </div>
  )
}
