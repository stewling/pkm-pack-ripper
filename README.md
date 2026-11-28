# Stewling Pokemon Card Booster Pack — Pack Ripper Simulator

An interactive Pokémon TCG booster pack ripper simulator featuring **tactile swipe-to-rip 3D foil packs**, **128 released English expansion sets** plus the signature **Stewling Pokemon Card Booster Pack**, **100% locally cached pack artwork/logos/chase cards**, authentic **Standard Booster Pack** collation (zero doubles, strictly 1 Energy per pack), animated **Pokémon Card Pack Tricks**, 3D holographic card inspection, live market pricing, Web Audio sound effects, a **session UK RRP (£4.29/pack) cost tracker**, **12 themes**, and **cookie-based per-browser pull binders**.

![Booster Pack Selector](docs/screenshots/01-pack-selector.png)

---

## Full Feature List

### 1. All 128 Released Booster Sets + Signature Stewling Pack
- **Stewling Pokemon Card Booster Pack (All-Era Live Pool):** Draws randomly across `18,830+` released English Pokémon TCG cards spanning every era from 1999 through 2026.
- **128 Individual Expansion Booster Packs:** Every released booster set (from *Base Set*, *Jungle*, *Fossil*, and *Team Rocket* through *Evolving Skies*, *Crown Zenith*, *151*, *Surging Sparks*, *Prismatic Evolutions*, and *Mega Evolution*) has its own dedicated booster pack.
- **Strict Set-Only Card Pulls:** Opening any expansion pack pulls **exclusively from cards belonging to that exact set** (with official subsets like Trainer Gallery, Galarian Gallery, and Shiny Vault folded into their parent set's bonus hit slots).
- **Uncropped Real Booster Pack Fronts + Top Chase Card Showcase:** Every expansion pack on the shelf displays the full, uncropped **actual physical booster pack front (`600×600`)** with the **official set logo positioned cleanly above the pack**, a **large gold-bordered preview of the set's top chase card** in the bottom-left corner (just under half the pack width), and the official set symbol in the bottom-right.
- **100% Locally Cached Pack Assets (`/assets-cache/`):** All `128` pack covers, `128` top chase cards, `123` set logos, `16` series logos, and `101` set symbols are cached locally inside `public/assets-cache/`—so the pack shelf and rip screen load instantaneously with **zero external image requests**.
- **Era, Series & Instant Search Navigation:** Browse all sets grouped under series headers, filter by Era (`Modern`, `Mid-Era`, `Classic`, `Vintage WotC`) or Series chip, or search instantly by set name or set code.

### 2. Realistic 3D Swipe-to-Rip Booster Packs & Live Tear Physics
- **Pure Booster Pack Rip Screen:** Clean, unobstructed realistic 3D booster pack with cylindrical foil pillow shading, pointer-reactive metallic glare, sealed bevel highlights, and authentic left/right V-shaped tear notches.
- **Highlighted Tear Line (Mouse & Touch):** Swipe or drag left-to-right or right-to-left across the luminous highlighted tear seam—no scissor icon clutter.
- **Progressive Hinge-Peel Tear Effect:** As you drag across the seam, the top foil strip hinges and peels upward from the side you tear, opens a widening jagged silver-foil gash revealing the cards peeking inside, flexes subtly under pull tension, and emits foil sparks along a glowing tear flare before snapping cleanly off.
- **Synthesized Web Audio SFX:** Real-time foil crinkling while dragging, crisp rip snap when opened, cardstock whooshes during the pack trick, and tiered rarity chimes/fanfare on pulls (with a mute/unmute toggle in the footer).

### 3. Authentic Standard Booster Pack Formula, Zero Doubles & Pack Trick
- **Zero Doubles & Strictly 1 Energy Per Pack:** Every ripped pack is guaranteed to contain **11 completely unique cards** (no duplicate card IDs or duplicate card names) and **strictly 1 Basic Energy card** (all Energy cards are excluded from the 10 game-card slots).
- **Modern Standard Mode (`1-Back` — Scarlet & Violet / Mega Evolution Era):**
  - 4 Commons, 3 Uncommons, 2 Reverse Holo slots (slot 2 upgrades to *Illustration Rare*, *Special Illustration Rare*, or *Hyper / Secret Rare*; slot 1 has a bonus hit chance for *ACE SPEC* / *Radiant* / *Shiny*), 1 Guaranteed *Holo Rare+* hit (*Holo Rare*, *Double Rare*, *Ultra Rare*, or *Chase Secret / Hyper Rare*), 1 Basic Energy, and 1 TCG Live Code Card.
  - **Pack Trick:** Sets aside the TCG Live Code Card and moves **1 card from the back to the front** (Basic Energy first, Reverse Holos & Hits last).
- **Classic Standard Mode (`4-Back` — Sword & Shield / Sun & Moon / Vintage Eras):**
  - 5 Commons, 3 Uncommons, 1 Reverse Holo (with Trainer Gallery / Illustration / Radiant hit chance), 1 Rare+ Hit slot, 1 Basic Energy, and 1 Code Card.
  - **Pack Trick:** Sets aside the Code Card and moves **4 cards from the back to the front** (Basic Energy + 3 Uncommons first, Hits last).
- **Special Set — 30th Celebration (5-Card All-Foil Anniversary Pack):**
  - Uses the authentic **5-card all-foil** 30th Anniversary pack structure (no Basic Energy) calibrated to real pull rates: 2 × 30th Foil Commons, **100% Guaranteed Holo Pikachu Rare** (30 unique artist variants), Bonus Hit Slot (**10%** gold-border *30th Classic Collection*, **18%** *Illustration Rare*, 72% Foil Common), and Main Final Hit Slot (**21.7%** *Double Rare ex*, **5.5%** *Special Illustration Rare*, **1.2%** *Futuristic Rare*, **0.15%** *RGB Mew Secret Rare*, or *30th Holo Rare*).
- **Auto Era Matching + Compact Header Controls:** Fixed non-scrolling top bar with a **Rip New Pack** button right beside the header, `1-Back / 4-Back` mode toggle, compact **`!`** formula reference button, and **Binder** button.

### 4. Interactive 3D Holo Card Reveals, Live Market Pricing & Pack Summary
- **Card-by-Card Reveal Stage:** Click, swipe, or press `Space` / `→` to reveal all 11 cards in post-pack-trick order with 3D flip animations, live progress filmstrip, and confetti celebrations on big hits.
- **Rarity-Accurate 3D Holo Shaders:** Hover or move across revealed cards for interactive 3D tilt and distinct foil reflections for Reverse Holo, Holo Rare, Double Rare, Illustration Rare, Ultra Rare, Special Illustration Rare, and Hyper/Secret Rare cards.
- **Live Pricing & Metadata:** Powered by the free, CORS-enabled **TCGdex API** with live TCGPlayer USD / Cardmarket estimated prices, set numbers, and illustrator credits.
- **Full Pack Summary & Card Inspector:** View all 11 pulls together with **Estimated Pack Value**, **Best Pull**, **Holo+ Hit count**, click-to-inspect full-size 3D card modal, and one-click **"Rip Another Pack"** or **"Rip New Pack"**.

### 5. Cookie-Based Per-User Pull Binder & Session UK RRP Cost Tracker
- **Isolated Per-Browser / Per-Device Binders:** Pulls and ripped pack counts are stored directly in chunked browser cookies (`stewling_uid`, `stewling_packs`, `stewling_b0..N`) safely under the 4KB per-cookie limit—so different users on different devices or browsers automatically keep their own private binders without requiring accounts or a backend database.
- **Filter & Sort:** Filter by `All`, `Holo+ Hits`, or `IR / UR / Chase`, sort by `Highest Value`, `Rarity Tier`, or `Most Recent`, view duplicate counts (`×2`, `×3`), and clear binder cookies anytime.
- **Session Pack Counter & UK RRP Cost Tracker:** Displayed cleanly in the footer alongside **`Vibecoded with Google Antigravity`**, tracking total packs opened in the current session and total equivalent spend at the official **£4.29 UK RRP** per single English Pokémon TCG booster pack.

### 6. Weekly Sunday Midnight Auto-Sync (`0 0 * * 0`) & Docker Container (Port 6733)
- **Automatic Weekly New-Set Discovery:** Checks TCGdex every **Sunday at 00:00 (midnight)** across all three layers:
  - **Inside the App:** Read-only schedule bar displaying the weekly Sunday midnight schedule, next update time, and last updated timestamp, dynamically discovering new expansions and future series with a **`NEW`** badge.
  - **Inside the Docker Container:** Built-in BusyBox `crond` runs `scripts/sync-sets.mjs` every Sunday at `00:00` (`0 0 * * 0`) and on container boot, automatically updating `/catalog-sync.json` and caching new sets' pack covers, logos, symbols, and chase cards locally in `/assets-cache/` alongside Nginx on port `6733`.
  - **GitHub Actions Workflow:** `.github/workflows/weekly-set-sync.yml` runs every Sunday at `00:00 UTC` (and supports manual `workflow_dispatch`) to update `public/catalog-sync.json`, locally cache newly released set assets into `public/assets-cache/`, and commit to `main`.
- **Production Nginx Container:** Multi-stage `node:22-alpine` → `nginx:1.27-alpine` build serving on port **`6733`** with gzip compression, `/health` check, SPA routing, 30-day caching for `/assets-cache/`, `no-cache` on `/catalog-sync.json`, and expanded `large_client_header_buffers` for large cookie binders.

### 7. Theme Selector (12 Display & Pokémon Colour Themes)
- **Display & Editor Themes:** *Midnight Dark*, *Daylight Light*, *Pure OLED* (`#000000`), and *Dracula*.
- **Pokémon Colour Themes:** *Pikachu Electric*, *Charizard Flame*, *Umbreon Moonlight*, *Gengar Shadow*, *Bulbasaur Forest*, *Squirtle Wave*, *Mewtwo Psychic*, and *Rayquaza Emerald*.
- **Footer Controls & Cookie Persistence:** Accessible from the footer next to the sound toggle and saved per browser in `stewling_theme`.

---

## Screenshots

### Expansion Booster Pack Shelf — Uncropped Real Pack Fronts, Logos Above & Bottom-Left Chase Cards
![Expansion Booster Pack Shelf](docs/screenshots/01b-expansion-shelf.png)

### Signature Stewling Foil Booster Pack (Swipe Across Highlighted Tear Line)
![Stewling Pokemon Card Booster Pack](docs/screenshots/02-stewling-foil-pack.png)

### Expansion Foil Pack — Realistic 3D Booster Pack & Highlighted Tear Line
![Scarlet & Violet 151 Foil Booster Pack](docs/screenshots/03-set-chase-foil-pack.png)

### Live Foil Tear Effect While Swiping Open
![Live Mid-Tear Foil Peel Effect](docs/screenshots/03b-mid-tear-effect.png)

### Animated Pokémon Card Pack Trick
![Pokémon Card Pack Trick Animation](docs/screenshots/04-pack-trick.png)

### Interactive Card Reveal Stage with Live Pricing & Filmstrip
![Interactive Card Reveal](docs/screenshots/05-card-reveal.png)

### 11-Card Pack Pull Summary & Footer Session UK RRP Cost Tracker
![Pack Pull Summary](docs/screenshots/06-pack-summary.png)

### 30th Celebration — 5-Card All-Foil Anniversary Pack Pull Summary
![30th Celebration 5-Card All-Foil Summary](docs/screenshots/06b-30th-celebration-summary.png)

### Cookie-Based Per-User Pull Binder
![Cookie-Based Pull Binder](docs/screenshots/07-cookie-binder.png)

### Standard Booster Pack & Pack Trick Formula Reference
![Standard Booster Pack Formula](docs/screenshots/08-formula-modal.png)

### Theme Selector (Display & Pokémon Colour Themes)
![Theme Selector Modal](docs/screenshots/09-theme-selector.png)

### Daylight Light Theme & Read-Only Weekly Auto-Sync Bar
![Daylight Light Theme](docs/screenshots/10-theme-light.png)

### Charizard Flame Pokémon Theme
![Charizard Flame Theme](docs/screenshots/11-theme-charizard.png)

### Dracula Theme
![Dracula Theme](docs/screenshots/12-theme-dracula.png)

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6, Lucide Icons, `canvas-confetti`
- **Card Data & Local Assets:** Live [TCGdex API](https://tcgdex.dev/) + locally cached pack fronts, set/series logos, set symbols, and top chase cards via [TCGCSV](https://tcgcsv.com/)
- **Audio:** Zero-dependency synthesized Web Audio API sound engine
- **Persistence:** Compact chunked browser cookies (`document.cookie`) + `sessionStorage` for session UK RRP tracker
- **Deployment:** Multi-stage Docker + Nginx + BusyBox `crond` on port `6733`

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
