# Stewling Pokemon Card Booster Pack — Pack Ripper Simulator

An interactive Pokémon TCG booster pack ripper simulator featuring **tactile swipe-to-rip 3D foil packs**, **150 released English sets** (128 expansions + 22 Limited & Promo Mini-Packs) plus **dual signature Stewling packs** (**Stewling Booster Pack** & **Stewling God Pack**), **100% locally cached pack artwork/logos/chase cards**, authentic era- & set-specific collation (zero doubles), automatic **Pokémon Card Pack Tricks**, 3D holographic card inspection, **live GBP (`£`) market pricing**, a **dual session cost tracker** (`Cost to open today` vs `Release RRP total`), **weekly Sunday midnight auto-sync**, Web Audio sound effects, **12 themes**, and **cookie-based per-browser pull binders**.

![Booster Pack Selector](docs/screenshots/01-pack-selector.png)

---

## Full Feature List

### 1. All 150 Released Booster & Limited Promo Mini-Pack Sets + Dual Signature Stewling Packs
- **Dual Signature Stewling Booster Packs (Side-by-Side at Top):**
  - **Stewling Booster Pack (All-Era Standard):** Draws 11 authentic cards across `18,500+` released English Pokémon TCG cards spanning 1999–2026 with standard booster odds, 2 Reverse Holos, and 1 guaranteed Holo Rare or better.
  - **Stewling God Pack (All-Era High-Value God Pack):** 10 guaranteed high-value hits pulled from every era and set (zero commons, uncommons, or energy; zero doubles) — 2 Holo/Double Rares, 2 Illustration Rares, 2 Ultra Rares, 2 SIR/Secret Rares, 1 **Iconic Chase Grail**, and 1 **Ultimate Crown Grail**, featuring matching obsidian-gold prismatic 3D foil artwork on both the selector and rip screen.
- **128 Individual Expansion Booster Packs + 22 Limited & Promo Mini-Packs:** Every released expansion (from *Base Set*, *Jungle*, *Fossil*, and *Team Rocket* through *Evolving Skies*, *Crown Zenith*, *151*, *Prismatic Evolutions*, *Mega Evolution*, and *30th Celebration*) **plus** a dedicated **Promo & Mini Packs** section featuring:
  - **First Partner Illustration Collection Series 1–3 (2026) & First Partner Pack (2021):** 3-card Full-Art Starter Illustration Rare packs & 3-card regional starter trios!
  - **Halloween — Trick or Trade BOOster Packs (2022, 2023, 2024):** 3-card packs with 2 Non-Holos + **100% Guaranteed Pumpkin-Stamped Holo**!
  - **McDonald's Collection Happy Meal Packs (2021, 2022, 2023, 2024):** 4-card packs with 3 Non-Holos + **100% Guaranteed Confetti Holo**!
  - **General Mills Cereal Promo Packs (2019 & 2021):** 3-card cereal mini-packs with **100% Guaranteed Sequins Holo Pikachu**!
  - **POP Series 1–9 (2004–2009):** 2-card Organized Play league promo packs (including POP Series 5 **Umbreon ☆ & Espeon ☆**)!
- **Strict Set-Only Card Pulls:** Opening any expansion pack pulls **exclusively from cards belonging to that exact set** (with official subsets like Trainer Gallery, Galarian Gallery, and Shiny Vault folded into their parent set's bonus hit slots).
- **Uncropped Real Booster Pack Fronts + Top Chase Card & Top-Right Dual Price Badge:** Every expansion & promo pack on the shelf displays the full, uncropped **actual physical booster pack front (`600×600`)** with the **official set logo positioned cleanly above the pack**, a **top-right price pill showing Today's sealed selling price & original Release RRP in GBP (`£`)**, a **large gold-bordered preview of the set's top chase card** in the bottom-left corner, and the official set symbol in the bottom-right.
- **100% Locally Cached Pack Assets (`/assets-cache/`):** All `150` pack covers, chase cards, set/series logos, set symbols, and `226` locally cached promo/anniversary cards (*30th Classic Collection*, *Celebrations Classic Collection*, & Limited Promo sets) are stored inside `public/assets-cache/`—so the pack shelf and rip screen load instantaneously with **zero external pack-image requests**.
- **Compact Era Tabs, Series Popover, Instant Search & Floating Scroll Arrows:** Filter cleanly with a single-row segmented Era bar (`All Eras`, `Modern`, `Mid-Era`, `Classic`, `Vintage WotC`, `Promo & Mini` — snapping to a clean 3×2 grid on mobile), a **Series popover dropdown** showing all 21 series in a neat grid, instant search by set name/code, and floating **Top (`↑`) / Bottom (`↓`)** smooth auto-scroll buttons pinned to the bottom-right.

### 2. Realistic 3D Swipe-to-Rip Booster Packs & Live Tear Physics
- **Pure Booster Pack Rip Screen:** Clean, unobstructed realistic 3D booster pack with cylindrical foil pillow shading, pointer-reactive metallic glare, sealed bevel highlights, and authentic left/right V-shaped tear notches.
- **Highlighted Tear Line (Mouse & Touch):** Swipe or drag left-to-right or right-to-left across the luminous highlighted tear seam—no scissor icon clutter.
- **Progressive Hinge-Peel Tear Effect:** As you drag across the seam, the top foil strip hinges and peels upward from the side you tear, opens a widening jagged silver-foil gash revealing the cards peeking inside, flexes subtly under pull tension, and emits foil sparks along a glowing tear flare before snapping cleanly off.
- **Synthesized Web Audio SFX:** Real-time foil crinkling while dragging, crisp rip snap when opened, cardstock whooshes during the pack trick, and tiered rarity chimes/fanfare on pulls (with a mute/unmute toggle in the footer).

### 3. Authentic Set- & Era-Specific Booster Pack Rules (All 150 Sets), Zero Doubles & Pack Trick
- **Zero Doubles & Max 1 Basic Energy Per Pack:** Every ripped pack across all 150 sets guarantees **100% unique cards** (no duplicate card IDs or names) and strictly **1 Basic Energy card** on 11-card Energy eras (and **0 Energy cards** on authentic 2/3/4/5/7/9/10-card mini, promo, all-foil, God Pack & pre-Sun & Moon eras).
- **Special All-Foil Mini & Anniversary Packs:**
  - **30th Celebration (5-Card All-Foil):** 2 × 30th Foil Commons, **100% Guaranteed Holo Pikachu Rare** (30 unique artist variants), Bonus Slot (**10%** locally cached gold-border *30th Classic Collection*, **18%** *Illustration Rare*), and Main Final Hit Slot (**21.7%** *Double Rare ex*, **5.5%** *SIR*, **1.2%** *Futuristic Rare*, **0.15%** *RGB Mew Secret Rare*, or *30th Holo Rare*).
  - **Celebrations 25th Anniversary (4-Card All-Foil):** 2 Legendary Foil Holos, **37% locally cached Classic Collection** reprint slot (*Base Charizard, Umbreon ☆, Shining Magikarp, Blastoise, Venusaur*), and Final Hit Slot (*Pokémon V, VMAX, Full Art, Secret Gold Mew*).
  - **Detective Pikachu (4-Card All-Foil), Dragon Vault (5-Card All-Foil) & Double Crisis (7-Card All-Foil):** Authentic all-foil mini-packs with set-accurate Ultra Rare / Secret Rare chase slots.
  - **Generations & Legendary Treasures (10-Card Radiant Collection Packs):** 5 Commons, 2 Uncommons, **2 dedicated Radiant Collection (`RC`) foil slots**, and 1 Main Rare/EX slot (`3-Back`).
- **Authentic Era Collation Across Every Generation (1999–2026):**
  - **WotC Vintage (`Base` / `Jungle` / `Fossil` / `Base 2` / `Team Rocket` / `Gym` / `Neo` — 11 Cards, `3-Back`):** 1 Basic Energy, 6 Commons, 3 Uncommons, **NO Reverse Holo** (authentic to 1999–2002!), and **1-in-3 (33.3%) Holo Rare** (+ *Shining Pokémon* in *Neo Revelation* & *Neo Destiny*).
  - **Legendary Collection (2002 — 11 Cards, `3-Back`):** 1 Basic Energy + **100% Guaranteed Firework Reverse Holo** + 1-in-3 Holo Rare.
  - **e-Card & EX Series (2002–2007 — Authentic 9 Cards, `2-Back`):** 5 Commons, 2 Uncommons, Stamped EX/e-Card Reverse Holo, and Rare / Holo / Silver-Border *Pokémon-ex* / *Crystal* / *Gold Star ☆* (0 separate Energy).
  - **DP, Platinum, HGSS, Call of Legends, Black & White & XY (2007–2016 — Authentic 10 Cards, `3-Back`):** 5 Commons, 3 Uncommons, Reverse Holo (with **9% Call of Legends Shiny Legendaries `SL1–SL11`** & **8% XY Gold BREAK** slots), and authentic Non-Holo Rare vs Holo/EX/Prime/LV.X/Secret Rare odds (0 separate Energy).
  - **Sun & Moon & Sword & Shield (2017–2023 — 11 Cards, `4-Back`):** Standard sets use authentic Non-Holo Rare (~56%) vs Holo/V/GX/Alt/Secret odds + **13.5% Trainer Gallery** (`swsh9`–`swsh12`) & **8% Amazing Rare** (`swsh4`); Holiday Sets (*Hidden Fates, Champion's Path, Shining Fates, Pokémon GO, Crown Zenith*) give **100% Guaranteed Holo Rare+** plus elevated **36% Galarian Gallery** & **26% Shiny Vault** (`sma` / `swsh4.5`) hit rates!
  - **Scarlet & Violet & Mega Evolution (2023–2026 — 11 Cards, `1-Back`):** 100% Guaranteed Holo Rare+, plus authentic special-set mechanics: **151** *Kanto Starter Demi-God Packs* (full matching starter evolution line!), **Paldean Fates** *26% Shiny Vault*, **Prismatic Evolutions** *Poké Ball (33%) & Master Ball (5%) Holos, Demi-God Packs (3 SIRs), & 9-Eeveelution God Packs*, and **Black Bolt / White Flare** *22% Unova IR & Monochrome Black White Rare (`BWR`)*.
- **Automatic Per-Set Pack Trick & Compact Header Controls:** Every set automatically follows its real-world Pack Trick (`1-Back`, `2-Back`, `3-Back`, or `4-Back`)—and skips the Pack Trick animation completely for all-foil mini/anniversary sets that don't require one (*30th Celebration, Celebrations, Detective Pikachu, Dragon Vault, Double Crisis*). The fixed non-scrolling top bar stays ultra-clean with **Rip New Pack** beside the header, a read-only **`!`** authentic pack rules reference modal, and **Binder** button.

### 4. Interactive 3D Holo Card Reveals, Live Market Pricing & Pack Summary
- **Card-by-Card Reveal Stage:** Click, swipe, or press `Space` / `→` to reveal every card in order with 3D flip animations, live progress filmstrip, and confetti celebrations on big hits.
- **Rarity-Accurate 3D Holo Shaders:** Hover or move across revealed cards for interactive 3D tilt and distinct foil reflections for Reverse Holo, Holo Rare, Double Rare, Illustration Rare, Ultra Rare, Special Illustration Rare, and Hyper/Secret Rare cards.
- **Live GBP (`£`) Pricing & Metadata:** Powered by the free, CORS-enabled **TCGdex API** and live exchange-rate conversion (`open.er-api.com`), automatically converting all USD/EUR TCGPlayer & Cardmarket prices into **GBP (`£`)** at the current exchange rate across cards, pack values, binders, and sealed pack prices.
- **Full Pack Summary & Card Inspector:** View all pulls together with **Estimated Pack Value (GBP `£`)**, **Best Pull**, **Holo+ Hit count**, click-to-inspect full-size 3D card modal, and one-click **"Rip Another Pack"** or **"Rip New Pack"**.

### 5. Cookie-Based Per-User Pull Binder & Dual Session Cost Tracker
- **Isolated Per-Browser / Per-Device Binders:** Pulls and ripped pack counts are stored directly in chunked browser cookies (`stewling_uid`, `stewling_packs`, `stewling_b0..N`) safely under the 4KB per-cookie limit—so different users on different devices or browsers automatically keep their own private binders without requiring accounts or a backend database.
- **Filter & Sort:** Filter by `All`, `Holo+ Hits`, or `IR / UR / Chase`, sort by `Highest Value`, `Rarity Tier`, or `Most Recent`, view duplicate counts (`×2`, `×3`), and clear binder cookies anytime.
- **Dual Session Cost Tracker (`Cost to open today` vs `Release RRP total`):** Displayed cleanly in the footer alongside **`Vibecoded with Google Antigravity`**, tracking total packs opened in the current session, **`Cost to open today`** using live/current sealed single booster pack selling prices (sourced from TCGplayer market prices via TCGCSV), and **`Release RRP total`** using the historically accurate UK retail RRP of each pack at its original release (e.g. £2.49 WotC, £2.99 EX/DP/HGSS, £3.29 BW, £3.49 XY, £3.99 SM/SwSh, £4.29 S&V/Mega, £0.40 Trick or Trade mini-pack, £3.49 McDonald's Happy Meal, £0.00 free POP Series league pack).

### 6. Weekly Sunday Midnight Auto-Sync (`0 0 * * 0` — Sets & Pack Prices) & Docker Container (Port 6733)
- **Automatic Weekly New-Set Discovery & Sealed Pack Price Refresh:** Runs every **Sunday at 00:00 (midnight)** across all three layers:
  - **Inside the App (Bottom Footer Row):** Read-only schedule bar positioned at the very bottom of the footer displaying the weekly Sunday midnight schedule, next update time, and last updated timestamp, dynamically discovering new expansions and fetching fresh sealed pack selling prices from `/pack-prices.json`.
  - **Inside the Docker Container:** Built-in BusyBox `crond` runs `scripts/sync-sets.mjs` every Sunday at `00:00` (`0 0 * * 0`) and on container boot, automatically updating `/catalog-sync.json`, refreshing `/pack-prices.json` (live sealed booster pack selling prices in GBP), and caching new sets' pack covers, logos, symbols, and chase cards locally in `/assets-cache/` alongside Nginx on port `6733`.
  - **GitHub Actions Workflow:** `.github/workflows/weekly-set-sync.yml` runs every Sunday at `00:00 UTC` (and supports manual `workflow_dispatch`) to update `public/catalog-sync.json`, refresh `public/pack-prices.json`, locally cache newly released set assets into `public/assets-cache/`, and commit to `main`.
- **Production Nginx Container:** Multi-stage `node:22-alpine` → `nginx:1.27-alpine` build serving on port **`6733`** with gzip compression, `/health` check, SPA routing, 30-day caching for `/assets-cache/`, `no-cache` on `/catalog-sync.json` & `/pack-prices.json`, and expanded `large_client_header_buffers` for large cookie binders.

### 7. Theme Selector (12 Display & Pokémon Colour Themes)
- **Display & Editor Themes:** *Midnight Dark*, *Daylight Light*, *Pure OLED* (`#000000`), and *Dracula*.
- **Pokémon Colour Themes:** *Pikachu Electric*, *Charizard Flame*, *Umbreon Moonlight*, *Gengar Shadow*, *Bulbasaur Forest*, *Squirtle Wave*, *Mewtwo Psychic*, and *Rayquaza Emerald*.
- **Footer Controls & Cookie Persistence:** Accessible from the footer next to the sound toggle and saved per browser in `stewling_theme`.

---

## Screenshots

### Expansion Booster Pack Shelf — Series Popover Filter, Top-Right Today/RRP Price Badges & Floating Scroll Controls
![Expansion Booster Pack Shelf](docs/screenshots/01b-expansion-shelf.png)

### Limited & Promo Mini-Packs Section — First Partner Illustration, Halloween Trick or Trade, McDonald's, General Mills & POP Series
![Promo & Mini Packs Shelf](docs/screenshots/01c-promo-mini-packs.png)

### Signature Stewling Foil Booster Pack (Swipe Across Highlighted Tear Line)
![Stewling Pokemon Card Booster Pack](docs/screenshots/02-stewling-foil-pack.png)

### Stewling God Pack — Obsidian-Gold Prismatic 3D Foil Pack
![Stewling God Pack](docs/screenshots/02b-stewling-god-pack.png)

### Expansion Foil Pack — Realistic 3D Booster Pack & Highlighted Tear Line
![Scarlet & Violet 151 Foil Booster Pack](docs/screenshots/03-set-chase-foil-pack.png)

### Live Foil Tear Effect While Swiping Open
![Live Mid-Tear Foil Peel Effect](docs/screenshots/03b-mid-tear-effect.png)

### Animated Pokémon Card Pack Trick
![Pokémon Card Pack Trick Animation](docs/screenshots/04-pack-trick.png)

### Interactive Card Reveal Stage with Live Pricing & Filmstrip
![Interactive Card Reveal](docs/screenshots/05-card-reveal.png)

### Stewling God Pack — 10-Card All-Hit Pull Summary (GBP Pricing)
![Stewling God Pack 10-Card Pull Summary](docs/screenshots/06e-stewling-god-pack-summary.png)

### Pack Pull Summary, Dual Session Cost Tracker & Bottom Weekly Auto-Sync Bar
![Pack Pull Summary](docs/screenshots/06-pack-summary.png)

### 30th Celebration — 5-Card All-Foil Anniversary Pack Pull Summary
![30th Celebration 5-Card All-Foil Summary](docs/screenshots/06b-30th-celebration-summary.png)

### Celebrations 25th Anniversary — 4-Card All-Foil Pack Pull Summary
![Celebrations 4-Card All-Foil Summary](docs/screenshots/06c-celebrations-4card-summary.png)

### First Partner Illustration Series 1 — 3-Card All-IR Promo Pack Pull Summary
![First Partner Illustration 3-Card Promo Summary](docs/screenshots/06d-promo-pack-summary.png)

### Cookie-Based Per-User Pull Binder
![Cookie-Based Pull Binder](docs/screenshots/07-cookie-binder.png)

### Authentic Booster Pack Rules & Pack Trick Reference
![Standard Booster Pack Formula](docs/screenshots/08-formula-modal.png)

### Theme Selector (Display & Pokémon Colour Themes)
![Theme Selector Modal](docs/screenshots/09-theme-selector.png)

### Daylight Light Theme
![Daylight Light Theme](docs/screenshots/10-theme-light.png)

### Charizard Flame Pokémon Theme
![Charizard Flame Theme](docs/screenshots/11-theme-charizard.png)

### Dracula Theme
![Dracula Theme](docs/screenshots/12-theme-dracula.png)

---

## Mobile Screenshots

Responsive mobile layout featuring side-by-side Dual Stewling Packs with full readable descriptions (zero horizontal scrolling), a clean 3×2 Era tab bar, compact Series dropdown, touch swipe-to-rip 3D foil packs, live GBP (`£`) pricing, and floating Top/Bottom scroll controls.

| Dual Stewling Packs & 3×2 Era Tabs | Expansion Shelf & Price Badges | Stewling God Pack Swipe-to-Rip |
| :---: | :---: | :---: |
| <img src="docs/screenshots/m01-mobile-pack-selector.png" width="260" alt="Mobile Pack Selector" /> | <img src="docs/screenshots/m02-mobile-expansion-shelf.png" width="260" alt="Mobile Expansion Shelf" /> | <img src="docs/screenshots/m03-mobile-god-pack-rip.png" width="260" alt="Mobile Stewling God Pack Rip" /> |

| Interactive Card Reveal (GBP) | 10-Card God Pack Pull Summary | Cookie-Based Pull Binder |
| :---: | :---: | :---: |
| <img src="docs/screenshots/m04-mobile-card-reveal.png" width="260" alt="Mobile Card Reveal" /> | <img src="docs/screenshots/m05-mobile-pack-summary.png" width="260" alt="Mobile Pack Pull Summary" /> | <img src="docs/screenshots/m06-mobile-binder.png" width="260" alt="Mobile Pull Binder" /> |

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6, Lucide Icons, `canvas-confetti`
- **Card Data, Pricing & Local Assets:** Live [TCGdex API](https://tcgdex.dev/), live FX conversion to GBP (`£`) via [ExchangeRate-API](https://open.er-api.com/), and locally cached pack fronts, set/series logos, set symbols, top chase cards & promo sets via [TCGCSV](https://tcgcsv.com/)
- **Audio:** Zero-dependency synthesized Web Audio API sound engine
- **Persistence:** Compact chunked browser cookies (`document.cookie`) + `sessionStorage` for the dual session cost tracker (`Cost to open today` & `Release RRP total`)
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
