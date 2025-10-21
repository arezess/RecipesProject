import { useState } from "react";
import { Filter } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { SearchBar } from "@/components/SearchBar";
import { RecipeCard } from "@/components/RecipeCard";
import { FilterPanel } from "@/components/FilterPanel";
import { Button } from "@/components/ui/button";
import type { Recipe } from "@/types/recipe";
import { useRecipes, type RecipeFilters } from "@/hooks/useRecipes";
import heroImage from "@/assets/hero-cooking.jpg";

export default function Index() {
  const [filters, setFilters] = useState<RecipeFilters>({});
  const [open, setOpen] = useState(false);

  const { data: recipes = [], isLoading, error } = useRecipes(filters);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* Hero */}
      <section className="relative h-[420px] overflow-hidden">
        <img src={heroImage} alt="Cooking" className="absolute inset-0 w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-background/20 via-background/60 to-background"></div>
        <div className="relative container mx-auto px-4 h-full flex flex-col justify-center items-center text-center">
          <h1 className="text-4xl md:text-6xl font-bold mb-4">Discover Your Next <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">Favorite Recipe</span></h1>
          <p className="text-lg text-muted-foreground mb-6 max-w-2xl">Find recipes based on what's in your fridge and your nutrition goals.</p>
          <SearchBar onSearch={(q) => setFilters(prev => ({ ...prev, q }))} />
          <div className="mt-4">
            <Button variant="outline" className="gap-2" onClick={() => setOpen(true)}><Filter className="w-4 h-4" /> All Filters</Button>
          </div>
        </div>
      </section>

      {/* Results */}
      <main className="container mx-auto px-4 py-8">
        {isLoading && <div className="text-muted-foreground">Loading recipes…</div>}
        {error && <div className="text-red-500">Failed to load recipes.</div>}
        {!isLoading && recipes.length === 0 && <div className="text-muted-foreground">No recipes match your filters.</div>}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {recipes.map((r: Recipe) => (
            <RecipeCard
              key={r.id}
              id={r.id}
              title={r.title}
              image={r.image_url || "/placeholder.svg"}                // use a placeholder for now
              cookTime={r.time_min ?? 0}
              calories={r.nutrition?.kcal ?? 0}
              rating={4.6}                              // optional: compute later
              difficulty={"Easy"}                       // optional: compute later
              cuisine={(r.tags?.[0] ?? "—")}
            />
          ))}
        </div>
      </main>

      <FilterPanel open={open} onOpenChange={setOpen} value={filters} onChange={setFilters} />
    </div>
  );
}
