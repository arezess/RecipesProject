import { Link } from "react-router-dom"
import { useRelatedRecipes } from "../hooks/useRelatedRecipes"
import { fmtKcal } from "../lib/format"

type Props = {
  currentId: string
  tags: string[] | null | undefined
}

export default function RelatedRecipes({ currentId, tags }: Props) {
  const { data, isLoading, isError } = useRelatedRecipes(currentId, tags ?? [])

  if (isLoading || isError || !data || data.length === 0) return null

  return (
    <section className="container mx-auto mt-12">
      <div className="mb-4 flex items-end justify-between">
        <h2 className="text-xl font-semibold">You might also like</h2>
      </div>

      {/* Netflix-style ribbon */}
      <div className="flex gap-4 overflow-x-auto pb-2 snap-x [-ms-overflow-style:none] [scrollbar-width:none]"
           style={{ scrollbarWidth: "none" }}>
        {data.map((r) => (
          <Link
            key={r.id}
            to={`/recipe/${r.id}`}
            className="snap-start shrink-0 w-[280px] rounded-xl border bg-card hover:shadow-md transition-shadow"
          >
            <div className="relative h-[160px] w-full overflow-hidden rounded-t-xl bg-muted">
              <img
                src={r.image_url || "/placeholder.svg"}
                alt={r.title}
                className="absolute inset-0 h-full w-full object-cover object-center"
                loading="lazy"
              />
              {/* subtle gradient for title legibility if we ever overlay text */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/15 via-transparent to-transparent" />
            </div>

            <div className="p-3">
              <h3 className="line-clamp-2 text-sm font-medium">{r.title}</h3>
              <div className="mt-2 flex items-center gap-3 text-xs text-muted-foreground">
                {r.time_min != null && <span>⏱ {r.time_min} min</span>}
                <span>🔥 {fmtKcal(r.nutrition?.kcal ?? null)}</span>
              </div>
              {r.tags && r.tags.length > 0 && (
                <div className="mt-2 text-[11px] text-muted-foreground line-clamp-1">
                  {r.tags.slice(0, 2).join(" · ")}
                </div>
              )}
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}