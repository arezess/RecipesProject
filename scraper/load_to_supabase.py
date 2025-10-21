#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import os, json, orjson, httpx, sys, time, random
from pathlib import Path
from dotenv import load_dotenv

# Load .env from project root
ENV_PATH = Path(__file__).resolve().parents[1] / ".env"
load_dotenv(dotenv_path=ENV_PATH)

URL = os.environ["SUPABASE_URL"].rstrip("/")
SRV = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
TABLE = "recipes"
DEFAULT_INFILE = Path("scraper/recipes.jsonl")

def is_meaningful(v):
    return not (v is None or v == "" or v == [] or v == {})

def compact(d: dict):
    return {k: v for k, v in d.items() if is_meaningful(v)}

def row_from_rec(rec: dict) -> dict:
    base = {
        "id": rec["id"],
        "title": rec.get("title") or "",
        "source_name": (rec.get("source") or {}).get("name"),
        "source_url": (rec.get("source") or {}).get("url"),
        "servings": rec.get("servings"),
        "servings_raw": rec.get("servings_raw"),
        "yield_count": rec.get("yield_count"),
        "yield_unit": rec.get("yield_unit"),
        "time_min": rec.get("time_min"),
        "tags": rec.get("tags"),
        "ingredients": rec.get("ingredients"),
        "steps": rec.get("steps"),
        "nutrition": rec.get("nutrition"),
        "image_url": rec.get("image_url"),
    }
    row = {"id": base.pop("id"), "title": base.pop("title")}
    row.update(compact(base))
    return row

def backoff(attempt: int):
    time.sleep((2 ** (attempt - 1)) * random.uniform(0.7, 1.3))

def upsert_one(client: httpx.Client, row: dict, max_retries: int = 5):
    params = {"on_conflict": "id"}
    headers = {
        "apikey": SRV,
        "Authorization": f"Bearer {SRV}",
        "Prefer": "resolution=merge-duplicates,return=minimal",
        "Content-Type": "application/json",
        "Accept": "application/json",
    }
    last_err = None
    body = json.dumps(row)
    for attempt in range(1, max_retries + 1):
        try:
            r = client.post(f"{URL}/rest/v1/{TABLE}", params=params, headers=headers, content=body, timeout=60)
            if r.status_code >= 400:
                try:
                    print("Supabase error:", r.json())
                except Exception:
                    print("Supabase error text:", r.text)
                r.raise_for_status()
            return
        except (httpx.ConnectError, httpx.ReadTimeout, httpx.RemoteProtocolError) as e:
            last_err = e
            if attempt == max_retries:
                raise
            backoff(attempt)
        except httpx.HTTPStatusError as e:
            if e.response.status_code in {429, 500, 502, 503, 504} and attempt < max_retries:
                last_err = e
                backoff(attempt)
                continue
            raise
    raise last_err

def main():
    infile = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_INFILE
    if not infile.exists():
        print(f"Input file not found: {infile}")
        sys.exit(1)

    rows = []
    with infile.open("rb") as f:
        for line in f:
            obj = orjson.loads(line)
            if isinstance(obj, dict) and "error" in obj:
                print("skip error:", obj.get("url"), obj.get("error"))
                continue
            rows.append(row_from_rec(obj))

    total = len(rows)
    if not total:
        print("No rows to upload.")
        return

    print(f"Upserting {total} rows to {URL}/rest/v1/{TABLE} (per-row, non-destructive)")
    done = 0
    with httpx.Client(http2=True) as client:
        for row in rows:
            upsert_one(client, row)
            done += 1
            if done % 50 == 0 or done == total:
                print(f"✅ {done}/{total}")

    print("Done.")

if __name__ == "__main__":
    main()
