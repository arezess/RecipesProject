import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { RecipeFilters } from "@/hooks/useRecipes";
import { useState } from "react";

interface FilterPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: RecipeFilters;
  onChange: (next: RecipeFilters) => void;
}

export const FilterPanel = ({ open, onOpenChange, value, onChange }: FilterPanelProps) => {
  const [local, setLocal] = useState<RecipeFilters>(value);

  const toggle = (key: keyof RecipeFilters) =>
    setLocal(prev => ({ ...prev, [key]: !prev[key as any] }));

  const setMaxTime = (mins: number | null) =>
    setLocal(prev => ({ ...prev, maxTime: mins }));

  const apply = () => { onChange(local); onOpenChange(false); };
  const clear = () => { setLocal({}); onChange({}); };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-md overflow-y-auto">
        <SheetHeader><SheetTitle>Filter Recipes</SheetTitle></SheetHeader>

        <div className="mt-6 space-y-6">
          <div>
            <h3 className="font-semibold mb-3">Cooking Time</h3>
            <div className="space-y-2">
              {[
                { label: "Any", v: null },
                { label: "≤ 15 min", v: 15 },
                { label: "≤ 30 min", v: 30 },
                { label: "≤ 60 min", v: 60 },
              ].map(opt => (
                <label key={String(opt.v)} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="maxTime"
                    checked={local.maxTime === opt.v}
                    onChange={() => setMaxTime(opt.v)}
                  />
                  {opt.label}
                </label>
              ))}
            </div>
          </div>

          <div>
            <h3 className="font-semibold mb-3">Nutrition</h3>
            <label className="flex items-center gap-2"><Checkbox checked={!!local.lowCal} onCheckedChange={() => toggle('lowCal')} /> Low Cal (&lt;500 kcal)</label>
            <label className="flex items-center gap-2"><Checkbox checked={!!local.lowCarb} onCheckedChange={() => toggle('lowCarb')} /> Low Carb (&lt;30 g)</label>
            <label className="flex items-center gap-2"><Checkbox checked={!!local.highProtein} onCheckedChange={() => toggle('highProtein')} /> High Protein (≥25 g)</label>
          </div>

          <div className="flex gap-3 pt-4">
            <Button variant="secondary" onClick={clear}>Clear</Button>
            <Button onClick={apply}>Apply</Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
};
