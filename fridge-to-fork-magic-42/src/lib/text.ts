// src/lib/text.ts
export function decodeEntities(input?: string | null): string {
  if (!input) return ""
  try {
    const doc = new DOMParser().parseFromString(input, "text/html")
    return doc.documentElement.textContent || input
  } catch {
    // Fallback without replaceAll (works on older TS targets)
    return String(input)
      .replace(/&amp;/g, "&")
      .replace(/&#39;/g, "'")
      .replace(/&apos;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
  }
}
