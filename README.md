# RecipesProject

A full-stack recipe discovery app: **Python scrapers** collect recipes + nutrition into **Supabase**, and a **React (Vite) frontend** lets users search, filter, save favorites, and personalize the homepage with dietary preferences.

## ✨ Features
- Recipe scraping from popular sites (JSON-LD + HTML fallback)
- Normalized nutrition (kcal, protein, carbs, fat) with 0-values treated as missing
- Images backfilled from `og:image`/`twitter:image`
- Supabase Postgres + RLS-secured tables
- User auth (Email magic link / Google)
- Favorites (♥) and profile preferences (low-carb, gluten-free, vegan, etc.)
- Netflix-style “You might also like” carousel on recipe pages
- Modern UI with React + Vite + Tailwind

---

## 🧱 Tech Stack
- **Frontend:** Vite + React + TypeScript + Tailwind + @tanstack/react-query
- **Backend/DB:** Supabase (Postgres, Auth, Row Level Security)
- **Scraper:** Python 3.11+ (`httpx`, `extruct`, `BeautifulSoup`, `orjson`)
- **Hosting:** Any static host for the frontend (Vercel/Netlify/GitHub Pages). Supabase hosts the DB.

---

## 📦 Repo Structure
.
├─ scraper/ # Python data pipeline
│ ├─ scrape_recipes.py # Scrape URLs → recipes.jsonl
│ ├─ load_to_supabase.py # Safe upsert to Supabase (non-destructive)
│ ├─ backfill_images_supabase.py # Fill missing image_url from source pages
│ └─ urls.txt # Seed URLs to scrape
├─ fridge-to-fork-magic-42/ # Vite React frontend
│ ├─ src/
│ │ ├─ lib/ # supabaseClient, format helpers
│ │ ├─ hooks/ # auth, favorites, preferences, related
│ │ ├─ components/ # UI + RelatedRecipes ribbon, FavoriteButton
│ │ └─ pages/ # Index, Recipe, Profile, SignIn
│ └─ .env # VITE_ env vars (not committed)
└─ .env # Python/Supabase service env (not committed)

yaml

---

## 🔐 Environment
**Never commit `.env` files.** They’re ignored by `.gitignore`.

**Root `.env` (Python scripts only):**
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY # server-side ONLY

ruby

**Frontend `.env` (`fridge-to-fork-magic-42/.env`):**
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_ANON_KEY # public key

sql

> Get keys from Supabase: **Settings → API**.  
> Use **service role key only in Python**, never in the frontend.

---

## 🗄️ Supabase Schema (run in SQL editor once)

This creates **profiles**, **preferences**, and **favorites** with RLS policies:

```sql
-- PROFILES
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text,
  avatar_url text,
  created_at timestamptz default now()
);
alter table public.profiles enable row level security;
create policy "profiles: read own" on public.profiles for select using (auth.uid() = id);
create policy "profiles: upsert own" on public.profiles for insert with check (auth.uid() = id);
create policy "profiles: update own" on public.profiles for update using (auth.uid() = id);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  insert into public.preferences (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- PREFERENCES
create table if not exists public.preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  low_carb boolean default false,
  gluten_free boolean default false,
  vegetarian boolean default false,
  vegan boolean default false,
  dairy_free boolean default false,
  updated_at timestamptz default now()
);
alter table public.preferences enable row level security;
create policy "preferences: read own" on public.preferences for select using (auth.uid() = user_id);
create policy "preferences: upsert own" on public.preferences for insert with check (auth.uid() = user_id);
create policy "preferences: update own" on public.preferences for update using (auth.uid() = user_id);

-- FAVORITES
create table if not exists public.favorites (
  user_id uuid references auth.users(id) on delete cascade,
  recipe_id text references public.recipes(id) on delete cascade,
  created_at timestamptz default now(),
  primary key (user_id, recipe_id)
);
alter table public.favorites enable row level security;
create policy "favorites: read own" on public.favorites for select using (auth.uid() = user_id);
create policy "favorites: insert own" on public.favorites for insert with check (auth.uid() = user_id);
create policy "favorites: delete own" on public.favorites for delete using (auth.uid() = user_id);

🧰 Scraper Quickstart

1) Create and activate venv
bash
python3 -m venv .venv
source .venv/bin/activate
pip install -U pip
pip install httpx beautifulsoup4 orjson extruct w3lib python-dotenv lxml

2) Scrape URLs → JSONL
bash
python scraper/scrape_recipes.py scraper/urls.txt --out scraper/recipes.jsonl

3) Load to Supabase (non-destructive upsert)
bash
python scraper/load_to_supabase.py scraper/recipes.jsonl

4) Backfill missing images
bash
python scraper/backfill_images_supabase.py
Nutrition zeros are normalized to null in the scraper and UI renders — instead of 0 cal.

🖥️ Frontend Quickstart
bash
cd fridge-to-fork-magic-42
npm install
npm run dev           # http://localhost:5173 (or specify -- --port 8080)
Build & preview

bash
npm run build
npm run preview
🔎 Troubleshooting
Blank page: check browser console. Most common cause is a broken import path. Use relative imports like ../lib/format.

Auth not working locally: in Supabase Authentication → URL Configuration, set Site URL to your local dev URL (e.g., http://localhost:5173).

Images not showing: run the backfill script; some sites block hotlinking—in that case, mirror to Supabase Storage and rewrite image_url.

“0 cal” displayed: DB cleanup set to null; UI uses formatters to show —. Re-scrape old rows if needed.

🗺️ Roadmap
Supabase Storage image mirroring

Server-side filtering by preferences

Pagination & infinite scroll

Better ratings & difficulty signals

Multi-site crawlers with robots.txt politeness

📝 License
MIT © 2025 Your Name
