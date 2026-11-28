# Stewling Pokemon Card Booster Pack — Pack Ripper Simulator

Interactive Pokémon TCG booster pack ripper simulator with swipe-to-rip metallic foil packs, authentic Standard Booster Pack collation, animated Pokémon Card Pack Tricks, live TCGdex card pools across 128+ released English sets, and cookie-based per-browser pull binders.

## Features

- **Swipe-to-Rip Foil Booster Packs** — Drag or swipe across the top tear seam (mouse or touch) with real-time tearing physics, foil sparks, and Web Audio sound effects.
- **Stewling All-Era Pack + 128 Released Expansion Packs** — Rip the signature **Stewling Pokemon Card Booster Pack** (drawing from every released set) or pick any individual Pokémon TCG set grouped by Era & Series, each wrapped with its top chase card and centered official set logo.
- **Strict Set-Only Pulls & Standard Booster Formula** — Follows the authentic 10 game cards + 1 Basic Energy + Code Card booster formula, with cards drawn strictly from the selected expansion.
- **Animated Pokémon Card Pack Trick** — Automatically performs the **1-from-back (Scarlet & Violet / Mega)** or **4-from-back (Classic)** pack trick so hits land at the very end.
- **Cookie-Based Per-User Pull Binder** — Pulls are stored in chunked browser cookies (`stewling_uid`, `stewling_b0..N`) so every user/device keeps their own private binder.

## Local Development

```bash
npm install
npm run dev
```

## Docker Deployment (Port 6733)

```bash
docker compose up -d --build
```

Then open `http://<your-server-ip>:6733`.
