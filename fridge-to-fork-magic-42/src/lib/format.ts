export function fmtKcal(kcal?: number | null) {
  return typeof kcal === "number" && kcal > 0 ? `${Math.round(kcal)} cal` : "—"
}
export function fmtGrams(g?: number | null) {
  return typeof g === "number" && g > 0 ? `${g} g` : "—"
}