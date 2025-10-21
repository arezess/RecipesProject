#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Crawl an entire recipe website (politely), extract recipes, save JSONL.

Usage examples:
  python scraper/crawl_site.py https://www.allrecipes.com --out scraper/allrecipes.jsonl --max 500
  python scraper/crawl_site.py https://www.bbcgoodfood.com --out scraper/bbc.jsonl --max 800 --pattern "/recipes|/recipe/"
"""

import re, sys, time, json, argparse
from pathlib import Path
from urllib.parse import urlparse, urljoin
import httpx
from bs4 import BeautifulSoup
import orjson
import xml.etree.ElementTree as ET
import urllib.robotparser as robotparser

# We reuse the robust page extractor from your scrape_recipes.py
# (make sure the filename is exactly 'scrape_recipes.py' next to this script)
import scrape_recipes as extractor

UA = "RecipeAPI-Crawler/0.2 (+https://github.com/yourname/recipeapi; polite bot)"
REQUEST_TIMEOUT = httpx.Timeout(connect=10.0, read=45.0, write=20.0, pool=60.0)  # was 20
DELAY = 1.0  # seconds between requests (be nice!)
MAX_RETRIES = 4

# Heuristics for URLs that *look* like recipe pages (you can tune/extend):
DEFAULT_RECIPE_PATTERNS = [
    r"/recipe/", r"/recipes/", r"/receita", r"/receitas", r"/food/", r"/dish/",
]

def is_same_host(url, host):
    return urlparse(url).netloc == host

def normalize_url(href, base):
    if not href:
        return None
    href = href.strip()
    if href.startswith("#") or href.startswith("mailto:") or href.startswith("tel:"):
        return None
    return urljoin(base, href)

def guess_is_recipe_url(url, extra_patterns=None):
    pats = list(DEFAULT_RECIPE_PATTERNS)
    if extra_patterns:
        pats.extend([p.strip() for p in extra_patterns if p.strip()])
    path = urlparse(url).path.lower()
    return any(re.search(p, path) for p in pats)

def fetch_text(client, url):
    r = client.get(url, timeout=REQUEST_TIMEOUT, headers={"User-Agent": UA}, follow_redirects=True)
    r.raise_for_status()
    return r.text, r.headers.get("Content-Type","")

def parse_robots_for_sitemaps(client, robots_url):
    try:
        txt, _ = fetch_text(client, robots_url)
    except Exception:
        return []
    sitemaps = []
    for line in txt.splitlines():
        if line.lower().startswith("sitemap:"):
            sitemaps.append(line.split(":", 1)[1].strip())
    return sitemaps

def read_sitemap_urls(client, sitemap_url, same_host):
    urls = []
    try:
        xml, _ = fetch_text(client, sitemap_url)
    except Exception:
        return urls
    try:
        root = ET.fromstring(xml)
    except Exception:
        return urls

    # Handle index of sitemaps vs urlset
    ns = {"sm": "http://www.sitemaps.org/schemas/sitemap/0.9"}
    for loc in root.findall(".//sm:sitemap/sm:loc", ns):
        urls.extend(read_sitemap_urls(client, loc.text.strip(), same_host))
    for loc in root.findall(".//sm:url/sm:loc", ns):
        u = loc.text.strip()
        if same_host(urlparse(u).netloc):
            urls.append(u)
    # Fallback without namespaces
    if not urls:
        for loc in root.findall(".//loc"):
            if loc.text:
                u = loc.text.strip()
                if same_host(urlparse(u).netloc):
                    urls.append(u)
    return urls

def collect_candidates_from_sitemaps(client, base):
    host = urlparse(base).netloc
    robots_url = urljoin(base, "/robots.txt")
    sitemaps = parse_robots_for_sitemaps(client, robots_url)
    candidates = []
    for sm in sitemaps:
        candidates.extend(read_sitemap_urls(client, sm, lambda h: h == host))
    return list(dict.fromkeys(candidates))  # dedupe, preserve order

def polite_allowed(robots_cache, url):
    # Use robotparser per host; cache it
    host = urlparse(url).scheme + "://" + urlparse(url).netloc
    rp = robots_cache.get(host)
    if rp is None:
        rp = robotparser.RobotFileParser()
        rp.set_url(urljoin(host, "/robots.txt"))
        try:
            rp.read()
        except Exception:
            pass
        robots_cache[host] = rp
    try:
        return rp.can_fetch(UA, url)
    except Exception:
        return True  # if robots.txt fails, we err on lenient, but we still throttle

def discover_by_crawling(client, start_url, limit=1000):
    """Small BFS crawl when no sitemap; stays on domain."""
    start = start_url if start_url.endswith("/") else start_url + "/"
    host = urlparse(start).netloc
    seen = set([start])
    q = [start]
    found = []
    robots_cache = {}

    while q and len(seen) < limit:
        url = q.pop(0)
        if not polite_allowed(robots_cache, url):
            continue
        try:
            html, ctype = fetch_text(client, url)
        except Exception:
            time.sleep(DELAY)
            continue

        if "text/html" not in ctype.lower():
            time.sleep(DELAY)
            continue

        # Collect recipe-like URLs from this page
        soup = BeautifulSoup(html, "lxml")
        for a in soup.find_all("a", href=True):
            u = normalize_url(a["href"], url)
            if not u: continue
            if not is_same_host(u, host): continue
            if u in seen: continue
            seen.add(u)
            q.append(u)
            # Keep a light list of "recipe-looking" pages
            if guess_is_recipe_url(u):
                found.append(u)

        time.sleep(DELAY)
    # Dedupe & return
    return list(dict.fromkeys(found))

def load_existing_urls(out_path: Path):
    """So we can resume: read URLs already scraped in the out file."""
    seen = set()
    if out_path.exists():
        with out_path.open("rb") as f:
            for line in f:
                try:
                    obj = orjson.loads(line)
                    if isinstance(obj, dict):
                        # prefer source_url if present; else can't resume by URL
                        su = ((obj.get("source") or {}).get("url")) or obj.get("url")
                        if su: seen.add(su)
                except Exception:
                    continue
    return seen

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("base_url", help="Homepage or any URL on the target domain")
    ap.add_argument("--out", type=Path, default=Path("scraper/site_recipes.jsonl"))
    ap.add_argument("--max", type=int, default=1000, help="Max pages to visit (soft cap)")
    ap.add_argument("--pattern", type=str, default="", help="Extra regex for recipe pages (e.g. '/recipes|/recipe/')")
    ap.add_argument("--use-only-sitemap", action="store_true", help="Do not crawl, only use sitemap URL list")
    args = ap.parse_args()

    base = args.base_url.rstrip("/")
    host = urlparse(base).netloc
    extra_patterns = [args.pattern] if args.pattern else []

    args.out.parent.mkdir(parents=True, exist_ok=True)

    with httpx.Client(http2=True, follow_redirects=True, headers={"User-Agent": UA}) as client:
        # STEP 1: try sitemaps
        print(f"🔎 Discovering URLs from sitemaps on {host}…")
        candidates = collect_candidates_from_sitemaps(client, base)
        print(f"…found {len(candidates)} URLs via sitemap.")

        # STEP 2: if no sitemap results (or user wants), do lightweight crawl
        if (not candidates) and (not args.use_only_sitemap):
            print("🌐 No (useful) sitemaps found. Crawling site (polite BFS)…")
            candidates = discover_by_crawling(client, base, limit=args.max*5)
            print(f"…discovered {len(candidates)} recipe-like URLs by crawling.")

        # STEP 3: filter to likely recipe pages & cap to --max
        filtered = [u for u in candidates if is_same_host(u, host) and guess_is_recipe_url(u, extra_patterns)]
        if not filtered:
            print("No candidate recipe URLs found. Try adjusting --pattern.")
            sys.exit(0)

        filtered = filtered[:args.max]
        print(f"✅ Will scrape {len(filtered)} URLs.")

        # Resume support: skip URLs already present in out file
        already = load_existing_urls(args.out)
        todo = [u for u in filtered if u not in already]
        print(f"⏩ Skipping {len(filtered)-len(todo)} already-scraped URLs (resume). To force, delete {args.out.name}.")

        ok = 0; fail = 0
        with args.out.open("ab") as fout:
            for i, url in enumerate(todo, 1):
                if not polite_allowed({}, url):
                    print(f"[skip robots] {url}")
                    continue
                try:
                    rec = extractor.scrape_one(client, url)  # reuse your tested page extractor
                    # Attach the original URL explicitly (handy for resume)
                    rec["url"] = url
                    fout.write(orjson.dumps(rec) + b"\n")
                    ok += 1
                    print(f"[{i}/{len(todo)}] OK {rec.get('title','')} — {url}")
                except Exception as e:
                    fout.write(orjson.dumps({"error": str(e), "url": url}) + b"\n")
                    fail += 1
                    print(f"[{i}/{len(todo)}] FAIL {url}: {e}")
                time.sleep(DELAY)

        print(f"\nDone. OK={ok} FAIL={fail} → {args.out}")

if __name__ == "__main__":
    main()
