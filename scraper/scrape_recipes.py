#!/usr/bin/env python3
# -*- coding: utf-8 -*-
import re, time, argparse, json
from pathlib import Path
from urllib.parse import urlparse

import httpx, orjson, extruct
from w3lib.html import get_base_url
from bs4 import BeautifulSoup
from fractions import Fraction

UA = "RecipeAPI-Scraper/0.4 (+https://github.com/yourname/recipeapi)"
TIMEOUT = httpx.Timeout(connect=10.0, read=45.0, write=20.0, pool=60.0)
MAX_RETRIES = 4
RETRY_STATUS = {429, 500, 502, 503, 504}

def sleep_backoff(attempt):
    import random
    time.sleep((2 ** (attempt - 1)) * random.uniform(0.7, 1.3))

def fetch_html(client, url):
    last = None
    for attempt in range(1, MAX_RETRIES + 1):
        try:
            r = client.get(url, headers={"User-Agent": UA}, follow_redirects=True, timeout=TIMEOUT)
            if r.status_code in RETRY_STATUS:
                last = RuntimeError(f"HTTP {r.status_code}")
                sleep_backoff(attempt); continue
            r.raise_for_status()
            return r.text
        except (httpx.ConnectError, httpx.ReadTimeout, httpx.RemoteProtocolError) as e:
            last = e; sleep_backoff(attempt)
        except httpx.HTTPStatusError as e:
            if e.response.status_code in RETRY_STATUS:
                last = e; sleep_backoff(attempt); continue
            raise
    raise last

def clean(s):
    if not isinstance(s, str): return s
    return re.sub(r"\s+", " ", s).strip()

def to_list(x):
    if x is None: return []
    return x if isinstance(x, list) else [x]

def pick_first_recipe(items):
    def walk(o):
        if isinstance(o, dict):
            yield o
            for v in o.values(): yield from walk(v)
        elif isinstance(o, list):
            for v in o: yield from walk(v)
    for it in walk(items):
        t = it.get("@type")
        if t == "Recipe" or (isinstance(t, list) and "Recipe" in t):
            return it
    return None

def iso_to_min(s):
    if not isinstance(s, str): return None
    hh = re.findall(r"(\d+(?:\.\d+)?)H", s)
    mm = re.findall(r"(\d+(?:\.\d+)?)M", s)
    h = float(hh[0]) if hh else 0.0
    m = float(mm[0]) if mm else 0.0
    total = h * 60 + m
    return int(round(total)) if total > 0 else None

def _to_num(s):
    s = s.strip()
    trans = {"½":"1/2","⅓":"1/3","⅔":"2/3","¼":"1/4","¾":"3/4","⅛":"1/8","⅜":"3/8","⅝":"5/8","⅞":"7/8"}
    for k,v in trans.items(): s = s.replace(k, v)
    if " " in s and "/" in s:
        a,b = s.split(" ",1)
        try: return float(a) + float(Fraction(b))
        except: pass
    if "/" in s:
        try: return float(Fraction(s))
        except: pass
    try: return float(s)
    except: return None

def parse_yield(y):
    if y is None: return (None, None, None)
    if isinstance(y, list) and y: y = y[0]
    if not isinstance(y, str): y = str(y)
    raw = y.strip()
    s = raw.lower()
    s = re.sub(r"^makes?\s+", "", s).replace(" yield", "").strip()
    m = re.search(r"(\d+(?:\s+\d+\/\d+|\/\d+)?)(?:\s*-\s*(\d+(?:\s+\d+\/\d+|\/\d+)?))?", s)
    count = None
    if m:
        a = _to_num(m.group(1)); b = _to_num(m.group(2)) if m.group(2) else None
        if a is not None and b is not None: count = int(round((a+b)/2))
        elif a is not None: count = int(round(a))
    unit = None
    if m:
        tail = s[m.end():].strip()
        um = re.match(r"([a-z\-]+)", tail)
        if um: unit = um.group(1)
    if unit in {"serving","servings","portion","portions"}: unit = "servings"
    elif unit in {"cookie","cookies"}: unit = "cookies"
    elif unit in {"muffin","muffins"}: unit = "muffins"
    elif unit in {"cupcake","cupcakes"}: unit = "cupcakes"
    elif unit in {"slice","slices"}: unit = "slices"
    return (count, unit, raw)

def extract_image(img):
    if not img: return None
    if isinstance(img, str): return img
    if isinstance(img, dict): return img.get("url") or img.get("@id")
    if isinstance(img, list):
        for it in img:
            u = extract_image(it)
            if u: return u
    return None

def extract_jsonld(html, url):
    base = get_base_url(html, url)
    data = extruct.extract(html, base_url=base, syntaxes=['json-ld'], uniform=True)
    items = data.get('json-ld', []) if data else []
    return pick_first_recipe(items)

def nutrition_from_html(html):
    """Best-effort HTML fallback for calories/macros."""
    soup = BeautifulSoup(html, "lxml")
    txt = soup.get_text(" ", strip=True).lower()

    def find_num(patterns):
        for p in patterns:
            m = re.search(p, txt)
            if m:
                try:
                    return float(m.group(1))
                except:
                    pass
        return None

    kcal = find_num([r'(\d+(?:\.\d+)?)\s*kcal', r'calories?\s*[:\-]?\s*(\d+(?:\.\d+)?)'])
    protein = find_num([r'protein\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*g'])
    carbs   = find_num([r'carb(?:ohydrate)?s?\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*g'])
    fat     = find_num([r'fat\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*g'])

    out = {}
    if kcal and kcal > 0: out["kcal"] = round(kcal,2)
    if protein and protein > 0: out["protein_g"] = round(protein,2)
    if carbs and carbs > 0: out["carbs_g"] = round(carbs,2)
    if fat and fat > 0: out["fat_g"] = round(fat,2)
    return out

def normalize_recipe(rj, url, html):
    source_host = urlparse(url).netloc
    name = rj.get("name") or rj.get("headline") or url

    tprep = iso_to_min(rj.get("prepTime"))
    tcook = iso_to_min(rj.get("cookTime"))
    ttot  = iso_to_min(rj.get("totalTime"))
    time_min = ttot or ((tprep or 0) + (tcook or 0) or None)

    yc, yu, raw = parse_yield(rj.get("recipeYield"))
    servings_val = raw or rj.get("recipeYield")

    ingredients = [clean(x) for x in to_list(rj.get("recipeIngredient")) if clean(x)]

    steps = []
    instr = rj.get("recipeInstructions")
    if isinstance(instr, str):
        for line in re.split(r"[\r\n]+", instr):
            line = clean(line); 
            if line: steps.append(line)
    elif isinstance(instr, list):
        for it in instr:
            if isinstance(it, dict) and it.get("@type") in {"HowToStep","HowToSection"}:
                txt = clean(it.get("text") or it.get("name") or "")
                if txt: steps.append(txt)
            elif isinstance(it, str):
                txt = clean(it)
                if txt: steps.append(txt)

    tags = []
    for k in ("recipeCategory", "recipeCuisine", "keywords"):
        v = rj.get(k)
        if isinstance(v, str):
            tags.extend([clean(x) for x in re.split(r"[,;/]", v) if x.strip()])
        else:
            tags.extend([clean(x) for x in to_list(v)])
    tags = [t for t in tags if t]

    # --- nutrition with 0/negatives treated as missing ---
    nutrition = {}
    n = rj.get("nutrition") or {}
    def _num(key):
        v = n.get(key)
        if v is None: return None
        if isinstance(v, (int,float)):
            val = float(v)
        else:
            m = re.search(r"[-+]?\d+(\.\d+)?", str(v))
            val = float(m.group(0)) if m else None
        return val if (val is not None and val > 0) else None

    kcal = _num("calories")
    protein = _num("proteinContent")
    carbs = _num("carbohydrateContent")
    fat = _num("fatContent")
    if kcal is not None:    nutrition["kcal"] = round(kcal,2)
    if protein is not None: nutrition["protein_g"] = round(protein,2)
    if carbs is not None:   nutrition["carbs_g"]  = round(carbs,2)
    if fat is not None:     nutrition["fat_g"]    = round(fat,2)

    # fallback if JSON-LD had nothing
    if not nutrition:
        nutrition = nutrition_from_html(html)

    image_url = extract_image(rj.get("image"))

    sid = re.sub(r"[^a-z0-9\-]+", "-", (urlparse(url).path or "").strip("/").lower()) or re.sub(r"[^a-z0-9]+", "-", name.lower())
    sid = sid.strip("-")[:160] or "recipe"

    return {
        "id": sid,
        "title": clean(name),
        "source": {"name": source_host, "url": url},
        "servings": str(servings_val) if servings_val is not None else None,
        "servings_raw": raw,
        "yield_count": yc,
        "yield_unit": yu,
        "time_min": time_min,
        "tags": tags or [],
        "ingredients": ingredients or [],
        "steps": steps or [],
        "nutrition": nutrition,
        "image_url": image_url,
    }

def fallback_parse(html, url):
    soup = BeautifulSoup(html, "lxml")
    title = soup.find("meta", property="og:title")
    title = title.get("content").strip() if title and title.get("content") else (soup.title.string.strip() if soup.title and soup.title.string else url)
    og = soup.find("meta", property="og:image") or soup.find("meta", attrs={"name":"twitter:image"})
    image_url = og.get("content").strip() if og and og.get("content") else None
    ingredients, steps = [], []
    for ul in soup.find_all("ul"):
        items = [clean(li.get_text(" ", strip=True)) for li in ul.find_all("li")]
        if any(w in " ".join(items).lower() for w in ("cup","tsp","tbsp","teaspoon","tablespoon","gram","ml","kg","salt")):
            ingredients = items; break
    for ol in soup.find_all("ol"):
        items = [clean(li.get_text(" ", strip=True)) for li in ol.find_all("li")]
        if len(items) >= 2: steps = items; break
    sid = re.sub(r"[^a-z0-9\-]+", "-", (urlparse(url).path or "").strip("/").lower()) or "recipe"
    return {
        "id": sid[:160],
        "title": clean(title),
        "source": {"name": urlparse(url).netloc, "url": url},
        "servings": None, "servings_raw": None, "yield_count": None, "yield_unit": None,
        "time_min": None, "tags": [], "ingredients": ingredients, "steps": steps,
        "nutrition": nutrition_from_html(html),  # try to get something
        "image_url": image_url,
    }

def scrape_one(client, url):
    html = fetch_html(client, url)
    rj = extract_jsonld(html, url)
    if rj:
        return normalize_recipe(rj, url, html)
    return fallback_parse(html, url)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("urls_file")
    ap.add_argument("--out", type=Path, default=Path("scraper/recipes.jsonl"))
    args = ap.parse_args()

    urls = [u.strip() for u in Path(args.urls_file).read_text().splitlines() if u.strip() and not u.strip().startswith("#")]
    args.out.parent.mkdir(parents=True, exist_ok=True)

    ok = fail = 0
    with httpx.Client(http2=True) as client, args.out.open("ab") as fout:
        for i, url in enumerate(urls, 1):
            try:
                rec = scrape_one(client, url)
                fout.write(orjson.dumps(rec) + b"\n")
                ok += 1
                print(f"[{i}/{len(urls)}] OK {rec.get('title','')} — {url}")
            except Exception as e:
                fout.write(orjson.dumps({"error": str(e), "url": url}) + b"\n")
                fail += 1
                print(f"[{i}/{len(urls)}] FAIL {url}: {e}")
    print(f"Done. OK={ok} FAIL={fail} → {args.out}")

if __name__ == "__main__":
    main()