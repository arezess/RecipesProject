#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import os, json, time, random, httpx
from pathlib import Path
from bs4 import BeautifulSoup
from dotenv import load_dotenv

# --- Load .env from project root (one level above /scraper) ---
ENV_PATH = Path(__file__).resolve().parents[1] / ".env"
load_dotenv(dotenv_path=ENV_PATH)

URL = os.environ["SUPABASE_URL"].rstrip("/")
SRV = os.environ["SUPABASE_SERVICE_ROLE_KEY"]  # service role (server-side only)
TABLE = "recipes"

HEADERS_DB = {
    "apikey": SRV,
    "Authorization": f"Bearer {SRV}",
    "Accept": "application/json",
    "Content-Type": "application/json",
}

TIMEOUT = httpx.Timeout(connect=10.0, read=30.0, write=20.0, pool=60.0)
UA = "RecipeAPI-Backfill/0.2 (+https://github.com/yourname/recipeapi)"
BATCH = 100
RETRY_STATUSES = {429, 500, 502, 503, 504}

def backoff(attempt: int):
    time.sleep((2 ** (attempt - 1)) * random.uniform(0.7, 1.3))

def extract_image_url_from_html(html: str) -> str | None:
    soup = BeautifulSoup(html, "lxml")

    # Priority: og:image, twitter:image
    for sel in [
        ('meta[property="og:image"]', "content"),
        ('meta[name="twitter:image"]', "content"),
        ('meta[property="og:image:url"]', "content"),
    ]:
        tag = soup.select_one(sel[0])
        if tag and tag.get(sel[1]):
            return tag.get(sel[1]).strip()

    # Fallback: first reasonably large <img> (very naive)
    img = soup.find("img")
    if img and img.get("src"):
        return img["src"].strip()

    return None

def get_missing_rows(client: httpx.Client, limit: int = BATCH):
    r = client.get(
        f"{URL}/rest/v1/{TABLE}",
        headers=HEADERS_DB,
        params={
            "select": "id,source_url",
            "image_url": "is.null",
            "limit": str(limit),
        },
        timeout=TIMEOUT,
    )
    r.raise_for_status()
    return r.json()

def fetch_image_for_url(client: httpx.Client, page_url: str) -> str | None:
    if not page_url or not page_url.startswith("http"):
        return None
    last = None
    for attempt in range(1, 5):
        try:
            res = client.get(page_url, headers={"User-Agent": UA}, follow_redirects=True, timeout=TIMEOUT)
            if res.status_code in RETRY_STATUSES:
                last = RuntimeError(f"HTTP {res.status_code}")
                backoff(attempt); continue
            res.raise_for_status()
            return extract_image_url_from_html(res.text)
        except (httpx.ConnectError, httpx.ReadTimeout, httpx.RemoteProtocolError) as e:
            last = e
            backoff(attempt)
        except httpx.HTTPStatusError as e:
            if e.response.status_code in RETRY_STATUSES:
                last = e
                backoff(attempt)
                continue
            # hard 4xx — give up for this URL
            return None
    if last:
        print("  fetch error:", last)
    return None

def patch_image_url(client: httpx.Client, rec_id: str, image_url: str):
    # PATCH one row by id
    r = client.patch(
        f"{URL}/rest/v1/{TABLE}",
        headers=HEADERS_DB,
        params={"id": f"eq.{rec_id}"},
        content=json.dumps({"image_url": image_url}),
        timeout=TIMEOUT,
    )
    if r.status_code >= 400:
        try:
            print("  PATCH error:", r.json())
        except Exception:
            print("  PATCH error text:", r.text)
        r.raise_for_status()

def main():
    updated_total = 0
    with httpx.Client(http2=True) as client:
        # quick ping for troubleshooting
        ping = client.get(f"{URL}/rest/v1/{TABLE}", headers=HEADERS_DB, params={"select": "id", "limit": "1"})
        print("Ping:", ping.status_code)

        while True:
            rows = get_missing_rows(client, limit=BATCH)
            if not rows:
                print("No more rows missing image_url. Done.")
                break

            updates = 0
            for row in rows:
                rec_id = row.get("id")
                src = row.get("source_url")
                if not rec_id or not src:
                    continue

                img = fetch_image_for_url(client, src)
                if img and img.startswith("http"):
                    try:
                        patch_image_url(client, rec_id, img)
                        updates += 1
                    except Exception as e:
                        print(f"  Failed to patch id={rec_id}: {e}")
                time.sleep(0.5)  # polite crawl

            updated_total += updates
            print(f"Updated {updates} rows (total {updated_total}).")
            # small pause between batches
            time.sleep(1.0)

if __name__ == "__main__":
    main()