# Stewling Pokemon Card Booster Pack — Pack Ripper Simulator

An interactive Pokémon TCG booster pack ripper simulator featuring tactile **swipe-to-rip metallic foil packs**, **128 released English expansion sets** plus the signature **Stewling Pokemon Card Booster Pack**, authentic **Standard Booster Pack** collation, animated **Pokémon Card Pack Tricks**, 3D holographic card inspection, live market pricing, Web Audio sound effects, and **cookie-based per-browser pull binders**.

![Booster Pack Selector](docs/screenshots/01-pack-selector.png)

---

## Full Feature List

### 1. All 128 Released Booster Sets + Signature Stewling Pack
- **Stewling Pokemon Card Booster Pack (All-Era Live Pool):** Draws randomly across `18,830+` released English Pokémon TCG cards spanning every era from 1999 through 2026.
- **128 Individual Expansion Booster Packs:** Every released booster set (from *Base Set*, *Jungle*, *Fossil*, and *Team Rocket* through *Evolving Skies*, *Crown Zenith*, *151*, *Surging Sparks*, *Prismatic Evolutions*, and *Mega Evolution*) has its own dedicated foil booster pack.
- **Strict Set-Only Card Pulls:** Opening any expansion pack pulls **exclusively from cards belonging to that exact set** (with official subsets like Trainer Gallery, Galarian Gallery, and Shiny Vault folded into their parent set's bonus hit slots).
- **Uncropped Real Booster Pack Fronts + Top Chase Card Showcase:** Every expansion pack displays the full, uncropped **actual physical booster pack front (`600×600`)** with the **official set logo positioned cleanly above the pack**, a **large gold-bordered preview of the set's top chase card** in the bottom-left corner, and the official set symbol in the bottom-right.
- **100% Locally Cached Pack Assets (`/assets-cache/`):** All 128 pack covers, 128 top chase cards, 123 set logos, 16 series logos, and 101 set symbols are cached locally inside `public/assets-cache/` (and automatically kept updated every Sunday midnight by `scripts/sync-sets.mjs`)—so the main shelf and booster packs load instantly with **zero external image requests**.
- **Era, Series & Instant Search Navigation:** Browse all sets grouped by series headers, filter by Era (`Modern`, `Mid-Era`, `Classic`, `Vintage WotC`) or Series chip, or search instantly by set name/code.

### 2. Tactile Swipe-to-Rip Metallic Foil Booster Packs
- **Mouse & Touch Drag-to-Rip:** Swipe or drag across the top tear seam (left-to-right or right-to-left) to split the foil wrapper open in real time.
- **Physical Tear & Foil Effects:** Features ribbed silver crimped top/bottom foil seals, pointer-reactive 3D tilt & holographic rainbow glare, progressive jagged tear opening, foil sparks, peeling top strip fly-away animation, and peeking card edges.
- **Synthesized Web Audio SFX:** Real-time foil crinkling while dragging, crisp rip snap when opened, cardstock whooshes during the pack trick, and tiered rarity chimes/fanfare on pulls (with a mute/unmute toggle).

### 3. Authentic Standard Booster Pack Formula & Pokémon Card Pack Trick
- **Modern Standard Mode (`1-Back` — Scarlet & Violet / Mega Evolution Era):**
  - 4 Commons, 3 Uncommons, 2 Reverse Holo slots (slot 2 upgrades to *Illustration Rare*, *Special Illustration Rare*, or *Hyper / Secret Rare*; slot 1 has a bonus hit chance for *ACE SPEC* / *Radiant* / *Shiny*), 1 Guaranteed *Holo Rare+* hit (*Holo Rare*, *Double Rare*, *Ultra Rare*, or *Chase Secret / Hyper Rare*), 1 Basic Energy, and 1 TCG Live Code Card.
  - **Pack Trick:** Sets aside the TCG Live Code Card and moves **1 card from the back to the front** (Basic Energy first, Reverse Holos & Hits last).
- **Classic Standard Mode (`4-Back` — Sword & Shield / Sun & Moon / Vintage Eras):**
  - 5 Commons, 3 Uncommons, 1 Reverse Holo (with Trainer Gallery / Illustration / Radiant hit chance), 1 Rare+ Hit slot, 1 Basic Energy, and 1 Code Card.
  - **Pack Trick:** Sets aside the Code Card and moves **4 cards from the back to the front** (Basic Energy + 3 Uncommons first, Hits last).
- **Auto Era Matching + Manual Toggle:** Selecting a set automatically picks its era-accurate pack trick, and you can switch between `1-Back (S&V)` and `4-Back (Classic)` anytime from the top bar.

### 4. Interactive 3D Holo Card Reveals, Live Market Value & Pack Summary
- **Card-by-Card Reveal Stage:** Click, swipe, or use `Space` / `→` to reveal all 11 cards in post-pack-trick order with 3D flip animations, live progress filmstrip, and confetti celebrations on big hits.
- **Rarity-Accurate 3D Holo Shaders:** Hover or move across revealed cards for interactive 3D tilt and distinct foil reflections for Reverse Holo, Holo Rare, Double Rare, Illustration Rare, Ultra Rare, Special Illustration Rare, and Hyper/Secret Rare cards.
- **Live Pricing & Metadata:** Powered by the free, CORS-enabled **TCGdex API** with live TCGPlayer USD / Cardmarket estimated prices, set numbers, and illustrator credits.
- **Full Pack Summary & Card Inspector:** View all 11 pulls together with **Estimated Pack Value**, **Best Pull**, **Holo+ Hit count**, click-to-inspect full-size 3D card modal, and one-click **"Rip Another Pack"** or **"Browse All Sets"**.

### 5. Cookie-Based Per-User Pull Binder
- **Isolated Per-Browser / Per-Device Binders:** Pulls and ripped pack counts are stored directly in chunked browser cookies (`stewling_uid`, `stewling_packs`, `stewling_b0..N`) safely under the 4KB per-cookie limit—so different users on different devices or browsers automatically keep their own private binders without requiring accounts or a backend database.
- **Filter & Sort:** Filter by `All`, `Holo+ Hits`, or `IR / UR / Chase`, sort by `Highest Value`, `Rarity Tier`, or `Most Recent`, see duplicate counts (`×2`, `×3`), and clear binder cookies anytime.

### 6. Weekly Sunday Midnight Auto-Sync (`0 0 * * 0`) & Docker Container (Port 6733)
- **Automatic Weekly New-Set Discovery:** Checks TCGdex every **Sunday at 00:00 (midnight)** across all three layers:
  - **Inside the App:** Automatically schedules a Sunday midnight check and displays the weekly schedule, next update time, and last updated timestamp, dynamically discovering new expansions and future series with a **`NEW`** badge.
  - **Inside the Docker Container:** Built-in BusyBox `crond` runs `scripts/sync-sets.mjs` every Sunday at `00:00` (`0 0 * * 0`) and on container boot, automatically updating `/catalog-sync.json` and caching new sets' pack covers, logos, symbols, and chase cards locally in `/assets-cache/` alongside Nginx on port `6733`.
  - **GitHub Actions Workflow:** `.github/workflows/weekly-set-sync.yml` runs every Sunday at `00:00 UTC` (and supports manual `workflow_dispatch`) to update `public/catalog-sync.json`, locally cache newly released set assets into `public/assets-cache/`, and commit to `main`.
- **Production Nginx Container:** Multi-stage `node:22-alpine` → `nginx:1.27-alpine` build serving on port **`6733`** with gzip compression, `/health` check, SPA routing, 30-day caching for `/assets-cache/`, `no-cache` on `/catalog-sync.json`, and expanded `large_client_header_buffers` for large cookie binders.

### 7. Theme Selector (12 Display & Pokémon Colour Themes)
- **Display & Editor Themes:** *Midnight Dark*, *Daylight Light*, *Pure OLED* (`#000000`), and *Dracula*.
- **Pokémon Colour Themes:** *Pikachu Electric*, *Charizard Flame*, *Umbreon Moonlight*, *Gengar Shadow*, *Bulbasaur Forest*, *Squirtle Wave*, *Mewtwo Psychic*, and *Rayquaza Emerald*.
- **Per-Browser Cookie Persistence:** Saved automatically in `stewling_theme` so each user/device remembers their preferred theme.

---

## Screenshots

### Expansion Booster Pack Shelf — Uncropped Real Pack Fronts, Logos Above & Bottom-Left Chase Cards
![Expansion Booster Pack Shelf](docs/screenshots/01b-expansion-shelf.png)

### Signature Stewling Foil Booster Pack (Swipe Across Top to Rip)
![Stewling Pokemon Card Booster Pack](docs/screenshots/02-stewling-foil-pack.png)

### Expansion Foil Pack — Realistic 3D Booster Pack & Highlighted Tear Line
![Scarlet & Violet 151 Foil Booster Pack](docs/screenshots/03-set-chase-foil-pack.png)

### Live Foil Tear Effect While Swiping Open
![Live Mid-Tear Foil Peel Effect](docs/screenshots/03b-mid-tear-effect.png)

### Animated Pokémon Card Pack Trick
![Pokémon Card Pack Trick Animation](docs/screenshots/04-pack-trick.png)

### Interactive Card Reveal Stage with Live Pricing & Filmstrip
![Interactive Card Reveal](docs/screenshots/05-card-reveal.png)

### 11-Card Pack Pull Summary
![Pack Pull Summary](docs/screenshots/06-pack-summary.png)

### Cookie-Based Per-User Pull Binder
![Cookie-Based Pull Binder](docs/screenshots/07-cookie-binder.png)

### Standard Booster Pack & Pack Trick Formula Reference
![Standard Booster Pack Formula](docs/screenshots/08-formula-modal.png)

### Theme Selector (Display & Pokémon Colour Themes)
![Theme Selector Modal](docs/screenshots/09-theme-selector.png)

### Daylight Light Theme & Weekly Auto-Sync Bar
![Daylight Light Theme](docs/screenshots/10-theme-light.png)

### Charizard Flame Pokémon Theme
![Charizard Flame Theme](docs/screenshots/11-theme-charizard.png)

### Dracula Theme
![Dracula Theme](docs/screenshots/12-theme-dracula.png)

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6, Lucide Icons, `canvas-confetti`
- **Card Data & Artwork:** Live [TCGdex API](https://tcgdex.dev/) (cards, set logos, set symbols, and TCGPlayer/Cardmarket market pricing)
- **Audio:** Zero-dependency synthesized Web Audio API sound engine
- **Persistence:** Compact chunked browser cookies (`document.cookie`)
- **Deployment:** Multi-stage Docker + Nginx on port `6733`

---

## Running Locally

```bash
npm install
npm run dev
```

Open `http://localhost:5173/`.

## Running with Docker (Port 6733)

**Docker Compose:**
```bash
docker compose up -d --build
```

**Or plain Docker CLI:**
```bash
docker build -t stewling-pkm-pack-ripper:latest .
docker run -d --name stewling-pkm-pack-ripper --restart unless-stopped -p 6733:6733 stewling-pkm-pack-ripper:latest
```

Then open `http://<your-server-ip>:6733` (health check available at `/health`).
