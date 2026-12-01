# Stewling Pokemon Card Booster Pack — Pack Ripper & Card Shop Simulator

An interactive Pokémon TCG booster pack ripper & trading simulator featuring **two standalone modes** (`Free Rip` and `Card Shop`), **Supabase User Accounts & Cloud Sync** (with offline Guest Demo Mode), **tactile swipe-to-rip 3D foil packs**, **150 released English sets** (128 expansions + 22 Limited & Promo Mini-Packs) plus **dual signature Stewling packs** in Free Rip (**Stewling Booster Pack** & **Stewling Ultra God Pack**), a full **Card Shop & Stewling Grading Simulator** (starting with **£100**, In-Game Days, buying/selling raw singles, sealed packs, **Stewling Slabs** & colourful **Stewling Art Slabs** for both cards & sealed packs), **sequential 1-Pack / ETB (9) / Booster Box (36) ripping**, **Set Chase Preview & Chase Hunt Mode**, **100% locally cached high-res pack artwork/logos/chase cards**, authentic era- & set-specific collation (zero doubles), fast text-free **Pokémon Card Pack Tricks**, **Thumb Peel & Flick Behind** card reveals with **60fps 3D holo shaders** & **Collector Showcase Card Inspector**, **shareable Pull Card PNG export**, **live GBP (`£`) market pricing & session ROI tracker**, **Master Set Progress binder**, **weekly Sunday midnight auto-sync**, Web Audio sound effects, and **12 high-contrast themes**.

![Booster Pack Selector](docs/screenshots/01-pack-selector.png)

---

## Full Feature List

### 1. Modern Glass Bento Pack Shelf, 150 Released Sets & Dual Signature Stewling Packs
- **Dual Signature Stewling Booster Packs (Side-by-Side Glass Bento Hero):**
  - **Stewling Booster Pack (All-Era Standard):** Draws 11 authentic cards across `18,500+` released English Pokémon TCG cards spanning 1999–2026 with standard booster odds, 2 Reverse Holos, and 1 guaranteed Holo Rare or better.
  - **Stewling God Pack (All-Era High-Value Ultra God Pack):** 10 guaranteed high-value hits pulled from every era and set (zero commons, uncommons, or energy; zero doubles) — 2 Holo/Double Rares, 2 Illustration Rares, 2 Ultra Rares, 2 SIR/Secret Rares, 1 **Iconic Chase Grail**, and 1 **Ultimate Crown Grail**, featuring matching obsidian-gold **`ULTRA GOD PACK`** 3D foil artwork on both the selector and rip screen.
- **128 Individual Expansion Booster Packs + 22 Limited & Promo Mini-Packs:** Every released expansion (from *Base Set*, *Jungle*, *Fossil*, and *Team Rocket* through *Evolving Skies*, *Crown Zenith*, *151*, *Prismatic Evolutions*, *Mega Evolution*, *30th Celebration*, and *Delta Reign*) **plus** a dedicated **Promo & Mini Packs** section featuring:
  - **First Partner Illustration Collection Series 1–3 (2026) & First Partner Pack (2021):** 3-card Full-Art Starter Illustration Rare packs & 3-card regional starter trios.
  - **Halloween — Trick or Trade BOOster Packs (2022, 2023, 2024):** 3-card packs with 2 Non-Holos + **100% Guaranteed Pumpkin-Stamped Holo**.
  - **McDonald's Collection Happy Meal Packs (2021, 2022, 2023, 2024):** 4-card packs with 3 Non-Holos + **100% Guaranteed Confetti Holo**.
  - **General Mills Cereal Promo Packs (2019 & 2021):** 3-card cereal mini-packs with **100% Guaranteed Sequins Holo Pikachu**.
  - **POP Series 1–9 (2004–2009):** 2-card Organized Play league promo packs (including POP Series 5 **Umbreon ☆ & Espeon ☆**).
- **Unobstructed Pack Fronts, Footer Price Strips & Quick Actions:**
  - Every set tile displays the full, margin-trimmed, high-resolution **actual physical booster pack front** with the **official set logo cleanly above**, a sleek **footer price strip** showing Today's sealed selling price & original Release RRP in GBP (`£`), a tilted bottom-left chase card that lifts on hover, adaptive `--series-accent` rim glow, and a quick **`👁 Chase`** preview button.
  - **`1 Pack` / `ETB (9)` / `Box (36)` Mode Toggle & `🎲 Surprise Me`:** Switch opening size on the fly (updating displayed Today/RRP costs automatically) or roll a random set across all 150 packs.
- **100% Locally Cached Pack Assets (`/assets-cache/`):** All `150` upgraded pack covers, chase cards, official expansion/promo logos (including *Delta Reign*, *30th Celebration*, *Temporal Forces*, *Furious Fists*, *Undaunted*, *POP Series 1–9*, and *McDonald's 2021–2024*), set symbols, and `226` locally cached promo/anniversary cards are bundled in `public/assets-cache/` for instant loading with zero external shelf requests.
- **Compact Era Tabs, Series Popover, Instant Search & Auto-Hiding Scroll Arrows:** Filter with a single-row segmented Era bar (`All Eras`, `Modern`, `Mid-Era`, `Classic`, `Vintage`, `Promo & Mini` — snapping to a clean 3×2 grid on mobile), a **Series popover dropdown** across all 21 series, instant search, and auto-hiding floating Top (`↑`) / Bottom (`↓`) scroll buttons.

### 2. Sequential ETB (9-Pack) & Booster Box (36-Pack) Opening
- **Pack-by-Pack Multi-Pack Flow:** Selecting `ETB (9)` or `Box (36)` rips packs sequentially one after another with a compact **Box Progress Strip** (`Pack X of 9/36`, running pulled GBP value, optional **`Fast-Rip Remaining`** shortcut, and direct jump to `Box Summary`).
- **Multi-Pack Box Summary Dashboard:** Displays **Total Pulled Value (GBP `£`)**, **Net ROI vs Today Cost**, **Best Pull**, **Box Luck Grade (`S+`–`C`)**, **Rarity Breakdown** (`SIR / Hyper / Secret`, `Illustration Rares`, `Double / Ultra Rares`, `Holo Rares`), **Top Hits Showcase / All Holo+ / All Cards** filter tabs, and one-click **Save Pull Card PNG**.

### 3. Set Chase Preview & Active Chase Hunt Mode
- **Set Chase Preview Modal (`👁 Chase`):** Click `Chase` on any set tile to inspect the set's top live chase cards ranked by GBP (`£`) market price, with **`✓ Owned`** badges for cards already in your binder and a **`Hunt This Card`** button.
- **Active Chase Hunt Banner:** Tracks packs attempted, GBP spent (Today & RRP), provides one-click **`Rip Next Pack`** / **`Box (36)`** shortcuts, and triggers a confetti celebration the moment you pull your target chase card.

### 4. Realistic 3D Swipe-to-Rip Booster Packs, Dynamic Ambient Aura & Studio Floor Shadow
- **Pure Booster Pack Rip Screen:** Clean, unobstructed 3D foil booster pack with cylindrical pillow shading, pointer-reactive metallic glare, breathing foil sheen, **grounded studio floor shadow**, authentic V-shaped tear notches, and a **live dominant-color ambient aura** extracted dynamically from each pack's artwork.
- **Highlighted Tear Line & Progressive Hinge-Peel Tear Physics:** Swipe or drag left-to-right or right-to-left across the luminous tear seam (mouse or touch) to hinge-peel the top foil strip upward, reveal cards peeking through a jagged silver-foil gash, emit sparks, and snap cleanly open.
- **Synthesized Web Audio SFX:** Real-time foil crinkling while dragging, crisp rip snap, cardstock whooshes during the pack trick, and tiered rarity chimes/fanfare on pulls (with a footer mute toggle).

### 5. Authentic Set- & Era-Specific Booster Pack Rules (All 150 Sets), Zero Doubles & Fast Pack Trick
- **Zero Doubles & Max 1 Basic Energy Per Pack:** Every ripped pack guarantees **100% unique cards** (no duplicate IDs or names) and strictly **1 Basic Energy** on 11-card Energy eras (and **0 Energy** on authentic 2/3/4/5/7/9/10-card mini, promo, all-foil, Ultra God Pack & pre-Sun & Moon eras).
- **Special All-Foil Mini & Anniversary Packs:**
  - **30th Celebration (5-Card All-Foil):** 2 × 30th Foil Commons, **100% Guaranteed Holo Pikachu Rare** (30 artist variants), Bonus Slot (**10%** locally cached gold-border *30th Classic Collection*, **18%** *Illustration Rare*), and Main Final Hit Slot (**21.7%** *Double Rare ex*, **5.5%** *SIR*, **1.2%** *Futuristic Rare*, **0.15%** *RGB Mew Secret Rare*, or *30th Holo Rare*).
  - **Celebrations 25th Anniversary (4-Card All-Foil):** 2 Legendary Foil Holos, **37% locally cached Classic Collection** reprint slot (*Base Charizard, Umbreon ☆, Shining Magikarp, Blastoise, Venusaur*), and Final Hit Slot.
  - **Detective Pikachu (4-Card All-Foil), Dragon Vault (5-Card All-Foil) & Double Crisis (7-Card All-Foil):** Authentic all-foil mini-packs with set-accurate Ultra Rare / Secret Rare chase slots.
  - **Generations & Legendary Treasures (10-Card Radiant Collection Packs):** 5 Commons, 2 Uncommons, **2 dedicated Radiant Collection (`RC`) foil slots**, and 1 Main Rare/EX slot (`3-Back`).
- **Authentic Era Collation Across Every Generation (1999–2026):**
  - **WotC Vintage (`Base` / `Jungle` / `Fossil` / `Base 2` / `Team Rocket` / `Gym` / `Neo` — 11 Cards, `3-Back`):** 1 Basic Energy, 6 Commons, 3 Uncommons, **NO Reverse Holo**, and **1-in-3 Holo Rare** (+ *Shining Pokémon* in *Neo Revelation* & *Neo Destiny*).
  - **Legendary Collection (2002 — 11 Cards, `3-Back`):** 1 Basic Energy + **100% Guaranteed Firework Reverse Holo** + 1-in-3 Holo Rare.
  - **e-Card & EX Series (2002–2007 — Authentic 9 Cards, `2-Back`):** 5 Commons, 2 Uncommons, Stamped EX/e-Card Reverse Holo, and Rare / Holo / Silver-Border *Pokémon-ex* / *Crystal* / *Gold Star ☆*.
  - **DP, Platinum, HGSS, Call of Legends, Black & White & XY (2007–2016 — Authentic 10 Cards, `3-Back`):** 5 Commons, 3 Uncommons, Reverse Holo (with **9% Call of Legends Shiny Legendaries `SL1–SL11`** & **8% XY Gold BREAK** slots), and authentic Rare/EX/Prime/LV.X/Secret Rare odds.
  - **Sun & Moon & Sword & Shield (2017–2023 — 11 Cards, `4-Back`):** Authentic Non-Holo Rare vs Holo/V/GX/Alt/Secret odds + **13.5% Trainer Gallery** (`swsh9`–`swsh12`) & **8% Amazing Rare** (`swsh4`); Holiday Sets (*Hidden Fates, Champion's Path, Shining Fates, Pokémon GO, Crown Zenith*) give **100% Guaranteed Holo Rare+** plus elevated **36% Galarian Gallery** & **26% Shiny Vault** hit rates.
  - **Scarlet & Violet & Mega Evolution (2023–2026 — 11 Cards, `1-Back`):** 100% Guaranteed Holo Rare+, plus authentic special-set mechanics: **151** *Kanto Starter Demi-God Packs*, **Paldean Fates** *26% Shiny Vault*, **Prismatic Evolutions** *Poké Ball (33%) & Master Ball (5%) Holos, Demi-God Packs (3 SIRs), & 9-Eeveelution God Packs*, and **Black Bolt / White Flare** *22% Unova IR & Monochrome Black White Rare (`BWR`)*.
- **Fast Text-Free Pack Trick (`1.48s`):** Automatically plays each set's authentic Pack Trick (`1-Back`, `2-Back`, `3-Back`, or `4-Back`) as pure card choreography without text clutter (click anywhere to skip; skipped automatically on all-foil mini/anniversary sets and Stewling God Packs).

### 6. Thumb Peel Card Reveals, 60fps 3D Holo Shaders, Collector Card Inspector & Pull Card PNG
- **Thumb Peel & Flick Behind Reveal:** Click, swipe up, or press `Space` / `↑` / `→` to tuck each revealed card behind the stack with a diagonal thumb-peel arc, holographic glint sweep, dynamic per-card ambient aura, subtle mobile haptics, live filmstrip, and cinematic **Grail Burst Flash** + confetti on big hits.
- **Zero-Lag Pokémon-Accurate 3D Holo Shaders:** Distinct foil shaders (*Cosmos Holo*, *Etched SIR*, *Gold Hyper Rare*, *Reverse Holo*) driven via `requestAnimationFrame` DOM CSS custom properties (zero React re-renders on pointer move) plus mobile gyroscope tilt support.
- **Collector Showcase 3D Card Inspector:** Click **`Inspect`** or any pulled card to open an ambient-glow collector showcase with live GBP market value banner, stat chips (Pack Slot, Category, HP, Type, Illustrator), holo shader pill, and mobile-friendly scrollable layout with pinned close button.
- **Shareable Pull Card PNG Export:** Generate and download (or copy to clipboard) a crisp summary **Pull Card PNG** rendered directly on `<canvas>` from any single-pack or ETB/Booster Box summary, complete with animated odometer value count-up and golden Grail shimmer tiles.
- **Resilient Multi-CDN Card Artwork Loading:** Staggered preload queue (max 3 concurrent requests) with automatic backoff retry chain (`high.webp` → retry → `low.webp` → `high.png` → `images.pokemontcg.io` fallback), shimmer skeletons, and manual `Retry Art` recovery.

### 7. Pull Binder (My Cards + Master Set Progress) & Live Session ROI Footer
- **Isolated Per-Browser Persistence (Cookies + `localStorage` Mirror):** Pulls and pack counts save in chunked browser cookies (`stewling_uid`, `stewling_packs`, `stewling_b0..N`) paired with a `localStorage` mirror backup so large Booster Box collections never truncate.
- **My Cards & Set Progress Tabs:** Filter pulls by `All`, `Holo+ Hits`, or `IR / UR / Chase`, sort by `Highest Value`, `Rarity Tier`, or `Most Recent`, or switch to **`Set Progress`** to track Master Set completion percentages and jump straight back into ripping any set.
- **Live Session ROI Footer:** Displays packs opened, **`Today`** sealed cost, **`RRP`** release cost, **`Pulled`** GBP value, and a live green/red **`+/-£ (+X%)`** ROI badge alongside **`Vibecoded with Google Antigravity`**, Theme Selector, Sound toggle, and Weekly Auto-Sync status bar.

### 8. Supabase User Accounts & Multi-Device Cloud Sync (+ Guest Demo Mode)
- **Account Registration, Login & Cloud Sync:** Powered by **Supabase Auth + Postgres** with Row-Level Security (`supabase/migrations/001_accounts_and_shop.sql`) — sign up or sign in to automatically sync your **Free Rip Binder**, total packs ripped, and **Card Shop Simulator** save across devices, with automatic local-to-cloud merge on first login.
- **Zero-Friction Guest Demo Mode:** If `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` are not configured yet (see `.env.example`), both Free Rip and Card Shop Simulator run immediately offline using browser storage.

### 9. Card Shop & Stewling Grading Simulator (Standalone Game Mode)
- **Completely Isolated Economy (`£100.00` Start, In-Game Days, No Stewling Packs):** Switch anytime via the top-nav **`Free Rip | Card Shop`** toggle. Start at **Day 1** with **£100.00** across the **150 official Pokémon sets** (Dual Stewling Packs are Free Rip only). Click **`End Day →`** to advance days with a **Morning Shop Report** summarizing overnight sales, incoming buyer offers, completed Stewling Grading returns, and daily UK Market Movers.
- **Buy & Wholesale (`Sealed Distributor` + `Daily Singles & Slabs Counter`):**
  - Buy `1 Pack`, `ETB (9)`, or `Box (36)` at live Today GBP prices — plus **3 Daily Distributor Deals** discounted 12%–21% off market. Choose **`Buy & Rip`** or **`Keep Sealed`** in your Vault.
  - Browse a rotating **Daily Singles & Stewling Slabs Trade Counter** featuring underpriced **Binder Finds** (`NM`/`LP`/`MP`), pre-graded **Stewling Slabs**, **Stewling Art Slabs**, and **Graded Sealed Packs** — with one-shot **Haggling**!
- **My Vault & Integrated 3D Pack Ripping:** Rip any owned sealed pack right through the full 3D Swipe-to-Rip → Pack Trick → Thumb Peel flow (depositing pulls straight into your Shop Vault), bulk quick-sell low-value singles (`≤£1`), list items, or send them to grading.
- **Stewling Grading — Stewling Slabs & Colourful Stewling Art Slabs (Cards & Sealed Packs):**
  - Grade **both raw singles AND sealed booster packs** across 3 turnaround tiers (`Stewling Standard` 4d, `Stewling Plus` 2d, `Stewling Ultra Express` 1d).
  - Choose between the classic dark metallic **Stewling Slab** or the vibrant **Stewling Art Slab** (`+£3.00`), featuring a 3-stop art-matched gradient header, **3px colourful gradient slab border** & outer aura, prominent Card Name / Set / Grade typography, 4 subgrades (`CTR / CRN / EDG / SRF`), and a blind Grade Reveal ceremony with confetti on **Stewling 10 Gem Mint** hits!
- **Display Case, NPC Offers, Upgrades & Confirmation Dialogs:**
  - Every buying, selling, Vault, Keep Sealed, ripping, grading, offer, unlist, and upgrade action displays a **Confirmation Modal** showing **Current Balance**, **Total Cost / Sale Payout**, and **Remaining / New Balance** before committing.
  - Sell instantly at **72% Quick-Sell** or list in your **Display Case** with a live asking-price slider (`80%–135%` market) + daily sale chance indicator, negotiate overnight **NPC Buyer Offers**, track cash flow in the **P&L Ledger**, unlock 4 **Shop Upgrades** (`Display Case Expansion`, `Stewling Grading Trade Account`, `Wholesale Distributor License`, `VIP Collector Lounge`), and use the **Weekend Trade Show Shift (`+£25`)** safeguard if cash ever runs low.

### 10. Weekly Sunday Midnight Auto-Sync (`0 0 * * 0`) & 12 High-Contrast Themes
- **Automatic Weekly Set & Sealed Price Sync:** Runs every **Sunday at 00:00** in-app, inside Docker (`crond` running `scripts/sync-sets.mjs`), and via `.github/workflows/weekly-set-sync.yml` while preserving locally cached logos and upgraded pack scans.
- **12 Display & Pokémon Colour Themes:** *Midnight Dark*, *Daylight Light* (audited for crisp pill/chip/modal contrast), *Pure OLED*, *Dracula*, *Pikachu Electric*, *Charizard Flame*, *Umbreon Moonlight*, *Gengar Shadow*, *Bulbasaur Forest*, *Squirtle Wave*, *Mewtwo Psychic*, and *Rayquaza Emerald* (saved per browser in `stewling_theme`).
- **Production Docker Container (Port 6733):** Multi-stage `node:22-alpine` → `nginx:1.27-alpine` build with gzip compression, `/health` check, SPA routing, 30-day `/assets-cache/` caching, and BusyBox `crond`.

---

## Screenshots

### Expansion Booster Pack Shelf — Unobstructed Pack Fronts, Cached Logos, Footer Price Strips & Chase Preview
![Expansion Booster Pack Shelf](docs/screenshots/01b-expansion-shelf.png)

### Limited & Promo Mini-Packs Section — First Partner Illustration, Halloween Trick or Trade, McDonald's, General Mills & POP Series
![Promo & Mini Packs Shelf](docs/screenshots/01c-promo-mini-packs.png)

### Set Chase Preview Modal — Live GBP Prices, Owned Badges & Hunt This Card
![Set Chase Preview Modal](docs/screenshots/07c-chase-preview-modal.png)

### Signature Stewling Foil Booster Pack — Dynamic Ambient Aura & Studio Floor Shadow
![Stewling Pokemon Card Booster Pack](docs/screenshots/02-stewling-foil-pack.png)

### Stewling Ultra God Pack — Obsidian-Gold 3D Foil Pack
![Stewling Ultra God Pack](docs/screenshots/02b-stewling-god-pack.png)

### Expansion Foil Pack — Live Pack-Color Ambient Aura & Highlighted Tear Line
![Scarlet & Violet 151 Foil Booster Pack](docs/screenshots/03-set-chase-foil-pack.png)

### Live Foil Tear Effect While Swiping Open
![Live Mid-Tear Foil Peel Effect](docs/screenshots/03b-mid-tear-effect.png)

### Fast Text-Free Pokémon Card Pack Trick
![Pokémon Card Pack Trick Animation](docs/screenshots/04-pack-trick.png)

### Interactive Card Reveal Stage — 3D Holo Shaders, Dynamic Aura, Live GBP Pricing & Filmstrip
![Interactive Card Reveal](docs/screenshots/05-card-reveal.png)

### Collector Showcase 3D Card Inspector Modal
![Collector Showcase 3D Card Inspector](docs/screenshots/05b-card-inspect.png)

### Pack Pull Summary — Save Pull Card PNG, Live Session ROI Footer & Weekly Auto-Sync Bar
![Pack Pull Summary](docs/screenshots/06-pack-summary.png)

### ETB (9 Packs) / Booster Box (36 Packs) Multi-Pack Summary — Box Luck Grade, Net ROI & Top Hits
![ETB Multi-Pack Summary](docs/screenshots/06f-etb-box-summary.png)

### Stewling Ultra God Pack — 10-Card All-Hit Pull Summary (GBP Pricing)
![Stewling Ultra God Pack 10-Card Pull Summary](docs/screenshots/06e-stewling-god-pack-summary.png)

### 30th Celebration — 5-Card All-Foil Anniversary Pack Pull Summary
![30th Celebration 5-Card All-Foil Summary](docs/screenshots/06b-30th-celebration-summary.png)

### Celebrations 25th Anniversary — 4-Card All-Foil Pack Pull Summary
![Celebrations 4-Card All-Foil Summary](docs/screenshots/06c-celebrations-4card-summary.png)

### First Partner Illustration Series 1 — 3-Card All-IR Promo Pack Pull Summary
![First Partner Illustration 3-Card Promo Summary](docs/screenshots/06d-promo-pack-summary.png)

### Pull Binder — My Cards Collection
![Pull Binder My Cards](docs/screenshots/07-cookie-binder.png)

### Pull Binder — Master Set Completion Progress
![Pull Binder Master Set Progress](docs/screenshots/07b-binder-set-progress.png)

### Authentic Booster Pack Rules & Pack Trick Reference
![Standard Booster Pack Formula](docs/screenshots/08-formula-modal.png)

### Theme Selector (12 Display & Pokémon Colour Themes)
![Theme Selector Modal](docs/screenshots/09-theme-selector.png)

### Daylight Light Theme
![Daylight Light Theme](docs/screenshots/10-theme-light.png)

### Charizard Flame Pokémon Theme
![Charizard Flame Theme](docs/screenshots/11-theme-charizard.png)

### Dracula Theme
![Dracula Theme](docs/screenshots/12-theme-dracula.png)

### Collector Account & Supabase Cloud Sync Modal
![Account & Cloud Sync Modal](docs/screenshots/13-account-auth-modal.png)

### Card Shop Simulator — £100 Start, Market Movers, Distributor Deals & 150 Official Sets
![Card Shop Buy & Wholesale](docs/screenshots/14-card-shop-buy.png)

### Daily Singles & Stewling Slabs Trade Counter — Colourful Stewling Art Slabs, Standard Slabs & Graded Packs
![Daily Singles & Stewling Slabs Counter](docs/screenshots/15-card-shop-counter-slabs.png)

### Action Confirmation Dialog — Cost & Remaining Balance Breakdown
![Card Shop Confirmation Dialog](docs/screenshots/16-card-shop-confirm.png)

### Stewling Grading — Submit Cards & Sealed Booster Packs (Stewling Slab vs Stewling Art Slab)
![Stewling Grading Submission Lab](docs/screenshots/17-stewling-grading-lab.png)

### Stewling Grading Return — Colourful Stewling Art Slab Reveal & Subgrades
![Stewling Art Slab Reveal](docs/screenshots/18-stewling-slab-reveal.png)

### Display Case, Buyer Offers & P&L Ledger
![Card Shop Display Case](docs/screenshots/19-card-shop-display-case.png)

---

## Mobile Screenshots

Responsive mobile layout featuring the `Free Rip | Card Shop` switcher, `Account` sync, side-by-side Dual Stewling Packs (`ULTRA GOD PACK`), `1 Pack / ETB (9) / Box (36)` mode selector, `Surprise Me`, 3×2 Era tabs, touch swipe-to-rip 3D foil packs, gyroscope 3D holo card inspection with pinned close controls, Set Chase preview, ETB progress banner, Pull Binder, and the full **Card Shop & Stewling Grading Simulator**.

| Dual Stewling Packs & Mode Switcher | Expansion Shelf & Footer Price Strips | Ultra God Pack Swipe-to-Rip |
| :---: | :---: | :---: |
| <img src="docs/screenshots/m01-mobile-pack-selector.png" width="260" alt="Mobile Pack Selector" /> | <img src="docs/screenshots/m02-mobile-expansion-shelf.png" width="260" alt="Mobile Expansion Shelf" /> | <img src="docs/screenshots/m03-mobile-god-pack-rip.png" width="260" alt="Mobile Ultra God Pack Rip" /> |

| Interactive Card Reveal (GBP) | Collector Showcase Card Inspector | 10-Card Ultra God Pack Summary |
| :---: | :---: | :---: |
| <img src="docs/screenshots/m04-mobile-card-reveal.png" width="260" alt="Mobile Card Reveal" /> | <img src="docs/screenshots/m07-mobile-card-inspect.png" width="260" alt="Mobile Card Inspector" /> | <img src="docs/screenshots/m05-mobile-pack-summary.png" width="260" alt="Mobile Pack Pull Summary" /> |

| Pull Binder & Set Progress | Set Chase Preview Modal | ETB (9) Progress Strip |
| :---: | :---: | :---: |
| <img src="docs/screenshots/m06-mobile-binder.png" width="260" alt="Mobile Pull Binder" /> | <img src="docs/screenshots/m08-mobile-chase-modal.png" width="260" alt="Mobile Set Chase Modal" /> | <img src="docs/screenshots/m09-mobile-etb-progress.png" width="260" alt="Mobile ETB Progress Strip" /> |

| Mobile Card Shop & Deals | Mobile Stewling Art Slab Reveal | Mobile Shop Upgrades Modal |
| :---: | :---: | :---: |
| <img src="docs/screenshots/m10-mobile-card-shop.png" width="260" alt="Mobile Card Shop" /> | <img src="docs/screenshots/m11-mobile-stewling-slab-reveal.png" width="260" alt="Mobile Stewling Art Slab Reveal" /> | <img src="docs/screenshots/m12-mobile-shop-upgrades.png" width="260" alt="Mobile Shop Upgrades Modal" /> |

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6, Lucide Icons, `canvas-confetti`, pure HTML5 `<canvas>` Pull Card PNG generator & live ambient color extractor
- **Accounts & Cloud Sync:** Optional [Supabase](https://supabase.com/) (`@supabase/supabase-js` Auth + Postgres with Row-Level Security via `supabase/migrations/001_accounts_and_shop.sql`) with automatic offline Guest Demo Mode fallback
- **Card Data, Pricing & Local Assets:** Live [TCGdex API](https://tcgdex.dev/) with staggered preload queue & multi-CDN retry fallback, live FX conversion to GBP (`£`) via [ExchangeRate-API](https://open.er-api.com/), and 100% locally cached upgraded pack fronts, official logos, set symbols, top chase cards & promo sets via [TCGCSV](https://tcgcsv.com/)
- **Audio:** Zero-dependency synthesized Web Audio API sound engine
- **Persistence:** Supabase Cloud Postgres (when signed in) + chunked browser cookies & `localStorage` mirror backup for Free Rip binders and Card Shop saves, plus `sessionStorage` for the live session ROI tracker
- **Deployment:** Multi-stage Docker + Nginx + BusyBox `crond` on port `6733`

---

## Running Locally

```bash
npm install
# Optional: enable Supabase accounts & cloud sync
cp .env.example .env.local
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
