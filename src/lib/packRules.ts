import type { PackTrickMode } from '../types'
import type { SeriesId } from './seriesCatalog'

export type PackRuleKind =
  | '30th-celebration'
  | 'cel25-celebrations'
  | 'det1-detective-pikachu'
  | 'dv1-dragon-vault'
  | 'dc1-double-crisis'
  | 'firstpartner-illustration-3'
  | 'firstpartner-2021-3'
  | 'trick-or-trade-3'
  | 'mcdonalds-4'
  | 'general-mills-3'
  | 'pop-series-2'
  | 'radiant-collection-10'
  | 'wotc-vintage-11'
  | 'lc-firework-11'
  | 'ex-ecard-9'
  | 'classic-10'
  | 'sm-swsh-holiday-11'
  | 'sm-swsh-standard-11'
  | 'sv-mega-modern-11'
  | 'stewling-all-era'
  | 'stewling-god-pack'

export interface PackRuleProfile {
  kind: PackRuleKind
  title: string
  shortBadge: string
  cardCount: number
  hasBasicEnergy: boolean
  isAllFoil: boolean
  trickMoveCount: number
  hasCodeCard: boolean
  guaranteedHoloRare: boolean
  summaryLine: string
  slotsDescription: string[]
}

const SM_SWSH_HOLIDAY_SETS = new Set([
  'sm115',
  'swsh3.5',
  'swsh4.5',
  'swsh10.5',
  'swsh12.5',
])

const TRAINER_GALLERY_SETS = new Set(['swsh9', 'swsh10', 'swsh11', 'swsh12'])

export function isTrainerGallerySet(setId: string): boolean {
  return TRAINER_GALLERY_SETS.has(setId)
}

export function getPackRuleProfile(
  setId: string,
  seriesId: SeriesId,
  userTrickMode: PackTrickMode = 'modern',
): PackRuleProfile {
  if (setId === 'stewling-god') {
    return {
      kind: 'stewling-god-pack',
      title: 'Stewling God Pack (10-Card All-Era High-Value God Pack)',
      shortBadge: '10-Card All-Hit God Pack • Iconic Grails • No Pack Trick',
      cardCount: 10,
      hasBasicEnergy: false,
      isAllFoil: true,
      trickMoveCount: 0,
      hasCodeCard: false,
      guaranteedHoloRare: true,
      summaryLine:
        '10 guaranteed high-value hits across every era (zero commons/energy, no pack trick) ending with Iconic & Crown Chase Grails!',
      slotsDescription: [
        'Cards 1–2: 2 × All-Era Double Rare (ex / V / VMAX / VSTAR) or Vintage Holo Rares',
        'Cards 3–4: 2 × Guaranteed Illustration Rares / Special Bonus Hits',
        'Cards 5–6: 2 × Guaranteed Ultra Rares / Full Arts / Mega Attack / Prime / LV.X',
        'Cards 7–8: 2 × Guaranteed Special Illustration Rares / Hyper / Secret Rares',
        'Card 9: Iconic Grail Slot — Fan-Favourite Chase Pokémon (Charizard, Umbreon, Pikachu, Lugia, Rayquaza, Mewtwo, Gengar, Giratina, etc.)',
        'Card 10 (Final Crown Grail): Ultimate Flagship Chase Secret / SIR / Vintage Grail from across Pokémon TCG history!',
      ],
    }
  }

  if (setId === 'stewling') {
    const isModern = userTrickMode === 'modern'
    return {
      kind: 'stewling-all-era',
      title: isModern
        ? 'Stewling All-Era Pack (Modern 1-Back)'
        : 'Stewling All-Era Pack (Classic 4-Back)',
      shortBadge: isModern ? '11 Cards • All-Era 1-Back' : '11 Cards • All-Era 4-Back',
      cardCount: 11,
      hasBasicEnergy: true,
      isAllFoil: false,
      trickMoveCount: isModern ? 1 : 4,
      hasCodeCard: true,
      guaranteedHoloRare: isModern,
      summaryLine: isModern
        ? '1 Basic Energy + 10 All-Era Game Cards (2 Reverse Holos & Guaranteed Holo Rare+)'
        : '1 Basic Energy + 10 All-Era Game Cards (Classic 4-Back collation)',
      slotsDescription: isModern
        ? [
            'Card 1 (Moved from back): Basic Energy',
            'Cards 2–5: 4 × Common cards (zero doubles)',
            'Cards 6–8: 3 × Uncommon cards',
            'Card 9: Reverse Holo #1 (with ACE SPEC / Radiant / Shiny bonus chance)',
            'Card 10: Reverse Holo #2 — upgrades to IR, SIR, or Hyper / Secret Rare',
            'Card 11: Guaranteed Holo Rare — upgrades to Double Rare, Ultra Rare, or Chase Secret Rare',
          ]
        : [
            'Card 1: Basic Energy (moved via 4-Back trick)',
            'Cards 2–4: 3 × Uncommon cards',
            'Cards 5–9: 5 × Common cards (zero doubles)',
            'Card 10: Reverse Holo (with Trainer Gallery / Radiant / Amazing Rare bonus chance)',
            'Card 11: Rare Hit Slot (Holo Rare, V/VMAX/VSTAR/GX/EX, Ultra Rare, or Secret Rare)',
          ],
    }
  }

  // Promo & Mini Packs: First Partner Illustration Collection (2026) — 3-Card All-IR Starter Pack
  if (setId === 'fpi1' || setId === 'fpi2' || setId === 'fpi3') {
    return {
      kind: 'firstpartner-illustration-3',
      title: 'First Partner Illustration Collection (3-Card All-IR Promo Pack)',
      shortBadge: '3-Card All-IR • Starter Promos • No Pack Trick',
      cardCount: 3,
      hasBasicEnergy: false,
      isAllFoil: true,
      trickMoveCount: 0,
      hasCodeCard: false,
      guaranteedHoloRare: true,
      summaryLine:
        '3 full-art Illustration Rare First Partner starter cards (no Energy, no Pack Trick)',
      slotsDescription: [
        'Cards 1–3: 3 unique Full-Art Illustration Rare First Partner Pokémon from this 9-card Series',
      ],
    }
  }

  // Promo & Mini Packs: First Partner Pack (2021 25th Anniversary) — 3-Card Regional Starter Pack
  if (setId === 'fpp21') {
    return {
      kind: 'firstpartner-2021-3',
      title: 'First Partner Pack 2021 (3-Card Regional Starter Promo Pack)',
      shortBadge: '3-Card Regional Starters • 25th Stamp • No Pack Trick',
      cardCount: 3,
      hasBasicEnergy: false,
      isAllFoil: true,
      trickMoveCount: 0,
      hasCodeCard: false,
      guaranteedHoloRare: true,
      summaryLine:
        '3 classic First Partner starters from a matching region (Kanto through Galar) with 25th Anniversary stamp',
      slotsDescription: [
        'Cards 1–3: Complete 3-starter Grass / Fire / Water trio from one random region (Kanto, Johto, Hoenn, Sinnoh, Unova, Kalos, Alola, or Galar)',
      ],
    }
  }

  // Promo & Mini Packs: Halloween Trick or Trade BOOster Packs (2022–2024) — 3-Card Mini Pack
  if (seriesId === 'trickortrade' || setId === 'tt22' || setId === 'tt23' || setId === 'tt24') {
    return {
      kind: 'trick-or-trade-3',
      title: 'Halloween Trick or Trade BOOster Pack (3-Card Mini Pack)',
      shortBadge: '3-Card Halloween Pack • 100% Pumpkin Holo • No Pack Trick',
      cardCount: 3,
      hasBasicEnergy: false,
      isAllFoil: false,
      trickMoveCount: 0,
      hasCodeCard: false,
      guaranteedHoloRare: true,
      summaryLine:
        '3 Pikachu-pumpkin-stamped Halloween cards (2 Non-Holo + 1 Guaranteed Cosmos Holo, no Pack Trick)',
      slotsDescription: [
        'Cards 1–2: 2 × Trick or Trade Pumpkin-Stamped Non-Holo cards',
        'Card 3 (100% Guaranteed): Trick or Trade Pumpkin-Stamped Cosmos Holo Rare!',
      ],
    }
  }

  // Promo & Mini Packs: McDonald's Collection Happy Meal Packs (2021–2024) — 4-Card Promo Pack
  if (seriesId === 'mcdonalds' || /^mc2\d$/.test(setId)) {
    return {
      kind: 'mcdonalds-4',
      title: "McDonald's Collection Happy Meal Pack (4-Card Promo Pack)",
      shortBadge: '4-Card Happy Meal • 100% Confetti Holo • No Pack Trick',
      cardCount: 4,
      hasBasicEnergy: false,
      isAllFoil: false,
      trickMoveCount: 0,
      hasCodeCard: false,
      guaranteedHoloRare: true,
      summaryLine:
        "4 McDonald's Happy Meal cards (3 Non-Holo + 1 Guaranteed Confetti Holo, no Pack Trick)",
      slotsDescription: [
        "Cards 1–3: 3 × McDonald's Collection Non-Holo Promo cards",
        "Card 4 (100% Guaranteed): McDonald's Exclusive Confetti Holo!",
      ],
    }
  }

  // Promo & Mini Packs: General Mills Cereal Promo Packs (2019 & 2021) — 3-Card Cereal Pack
  if (seriesId === 'generalmills' || setId === 'gm19' || setId === 'gm21') {
    return {
      kind: 'general-mills-3',
      title: 'General Mills Cereal Promo Pack (3-Card Mini Pack)',
      shortBadge: '3-Card Cereal Pack • 100% Sequins Holo Pikachu • No Pack Trick',
      cardCount: 3,
      hasBasicEnergy: false,
      isAllFoil: false,
      trickMoveCount: 0,
      hasCodeCard: false,
      guaranteedHoloRare: true,
      summaryLine:
        '3 General Mills cereal promo cards: 2 Non-Holo Promos + 1 Guaranteed Sequins Holo Pikachu!',
      slotsDescription: [
        'Cards 1–2: 2 × General Mills Cereal Non-Holo Promo cards',
        'Card 3 (100% Guaranteed): Sequins Holo Promo Pikachu!',
      ],
    }
  }

  // Promo & Mini Packs: POP Series 1–9 (2004–2009) — 2-Card Organized Play Promo Pack
  if (seriesId === 'pop' || /^pop[1-9]$/.test(setId)) {
    const isPop5 = setId === 'pop5'
    return {
      kind: 'pop-series-2',
      title: isPop5
        ? 'POP Series 5 (2-Card League Pack • Umbreon ☆ & Espeon ☆ Chase)'
        : 'POP Series (2-Card Organized Play Promo Pack)',
      shortBadge: isPop5
        ? '2-Card POP Pack • Gold Star Chase • No Pack Trick'
        : '2-Card POP Promo Pack • No Pack Trick',
      cardCount: 2,
      hasBasicEnergy: false,
      isAllFoil: false,
      trickMoveCount: 0,
      hasCodeCard: false,
      guaranteedHoloRare: false,
      summaryLine: isPop5
        ? '2 Organized Play promo cards (1 Common/Uncommon + 1 Rare / Delta Holo / Umbreon ☆ or Espeon ☆!)'
        : '2 Organized Play promo cards (1 Common/Uncommon + 1 Rare / Holo / Pokémon-ex, no Pack Trick)',
      slotsDescription: [
        'Card 1: 1 × POP Series Common or Uncommon promo card',
        isPop5
          ? 'Card 2 (Hit Slot): POP Series 5 Rare / Holo — upgrades to ultra-scarce Gold Star Umbreon ☆ or Espeon ☆ (~3%)!'
          : 'Card 2 (Hit Slot): POP Series Rare / Holo — upgrades to Pokémon-ex (~12%)!',
      ],
    }
  }

  // 1. 30th Celebration (5-Card All-Foil Anniversary Pack — No Pack Trick)
  if (setId === '30th') {
    return {
      kind: '30th-celebration',
      title: '30th Celebration (5-Card All-Foil Anniversary Pack)',
      shortBadge: '5-Card All-Foil • 100% Pikachu Rare • No Pack Trick',
      cardCount: 5,
      hasBasicEnergy: false,
      isAllFoil: true,
      trickMoveCount: 0,
      hasCodeCard: true,
      guaranteedHoloRare: true,
      summaryLine:
        '5 all-foil cards (no Energy, no Pack Trick): Guaranteed Holo Pikachu Rare + Classic Collection / IR + Final Hit',
      slotsDescription: [
        'Cards 1–2: 2 × 30th Anniversary Foil Commons',
        'Card 3 (100% Guaranteed): Holo Pikachu Rare (1 of 30 unique artist variants)',
        'Card 4 (Bonus Hit Slot): 10% Gold-Border 30th Classic Collection, 18% Illustration Rare, or 72% 30th Foil',
        'Card 5 (Main Final Hit): 30th Holo Rare (71.45%) — upgrades to Double Rare ex (21.7%), SIR (5.5%), Futuristic Rare (1.2%), or RGB Mew Secret Rare (0.15%)',
      ],
    }
  }

  // 2. Celebrations 25th Anniversary (4-Card All-Foil Pack — No Pack Trick)
  if (setId === 'cel25') {
    return {
      kind: 'cel25-celebrations',
      title: 'Celebrations 25th Anniversary (4-Card All-Foil Pack)',
      shortBadge: '4-Card All-Foil • 37% Classic Collection • No Pack Trick',
      cardCount: 4,
      hasBasicEnergy: false,
      isAllFoil: true,
      trickMoveCount: 0,
      hasCodeCard: true,
      guaranteedHoloRare: true,
      summaryLine:
        '4 all-foil anniversary cards (no Energy, no Pack Trick) with ~37% Classic Collection gold-stamp hit rate',
      slotsDescription: [
        'Cards 1–2: 2 × Celebrations Main Set Legendary Foil Holos',
        'Card 3 (Classic Collection Slot): 37% Celebrations Classic Collection reprint (Base Charizard, Umbreon ☆, Shining Magikarp, etc.) or 63% Main Set Holo',
        'Card 4 (Final Hit Slot): Celebrations Holo — upgrades to Pokémon V (18%), VMAX / Full Art Professor’s Research (5.5%), or Secret Gold Mew (1.5%)',
      ],
    }
  }

  // 3. Detective Pikachu (4-Card All-Foil Mini Pack — No Pack Trick)
  if (setId === 'det1') {
    return {
      kind: 'det1-detective-pikachu',
      title: 'Detective Pikachu (4-Card All-Foil Mini Pack)',
      shortBadge: '4-Card All-Foil • 25% Ultra Rare • No Pack Trick',
      cardCount: 4,
      hasBasicEnergy: false,
      isAllFoil: true,
      trickMoveCount: 0,
      hasCodeCard: true,
      guaranteedHoloRare: true,
      summaryLine: '4 all-foil live-action cards (no Energy, no Pack Trick) with 1 guaranteed Holo Rare or Ultra Rare',
      slotsDescription: [
        'Cards 1–3: 3 × Detective Pikachu All-Foil Common / Uncommon cards',
        'Card 4 (Final Hit Slot): 25% Detective Pikachu Ultra Rare (Charizard, Mewtwo, Greninja, Detective Pikachu) or 75% Holo Rare',
      ],
    }
  }

  // 4. Dragon Vault (5-Card All-Foil Mini Pack — No Pack Trick)
  if (setId === 'dv1') {
    return {
      kind: 'dv1-dragon-vault',
      title: 'Dragon Vault (5-Card All-Foil Mini Pack)',
      shortBadge: '5-Card All-Foil • Dragon Mini-Set • No Pack Trick',
      cardCount: 5,
      hasBasicEnergy: false,
      isAllFoil: true,
      trickMoveCount: 0,
      hasCodeCard: true,
      guaranteedHoloRare: true,
      summaryLine: '5 all-foil Dragon-type cards (no Energy, no Pack Trick) with ~10% Secret Rare Kyurem chase',
      slotsDescription: [
        'Cards 1–4: 4 × Dragon Vault All-Foil Dragon & Trainer cards',
        'Card 5 (Final Hit Slot): Dragon Vault Holo Rare — upgrades to Secret Rare Kyurem (#21/20, 10%)',
      ],
    }
  }

  // 5. Double Crisis (7-Card All-Foil Mini Pack — No Pack Trick)
  if (setId === 'dc1') {
    return {
      kind: 'dc1-double-crisis',
      title: 'Double Crisis (7-Card All-Foil Mini Pack)',
      shortBadge: '7-Card All-Foil • Team Magma vs Aqua • No Pack Trick',
      cardCount: 7,
      hasBasicEnergy: false,
      isAllFoil: true,
      trickMoveCount: 0,
      hasCodeCard: true,
      guaranteedHoloRare: true,
      summaryLine: '7 all-foil Team Magma & Team Aqua cards (no Energy, no Pack Trick) + Full Art Groudon/Kyogre-EX',
      slotsDescription: [
        'Cards 1–4: 4 × Double Crisis Foil Commons',
        'Cards 5–6: 2 × Double Crisis Foil Uncommons',
        'Card 7 (Final Hit Slot): 22% Full Art Team Magma’s Groudon-EX or Team Aqua’s Kyogre-EX, or 78% Double Crisis Holo Rare',
      ],
    }
  }

  // 6 & 7. Generations (g1) & Legendary Treasures (bw11) — 10-Card Radiant Collection Packs
  if (setId === 'g1' || setId === 'bw11') {
    const label = setId === 'g1' ? 'Generations (20th Anniversary)' : 'Legendary Treasures'
    return {
      kind: 'radiant-collection-10',
      title: `${label} — 10-Card Radiant Collection Pack`,
      shortBadge: '10 Cards • 2× Radiant Collection Slots',
      cardCount: 10,
      hasBasicEnergy: false,
      isAllFoil: false,
      trickMoveCount: 3,
      hasCodeCard: true,
      guaranteedHoloRare: false,
      summaryLine:
        '10 cards (no separate Energy) featuring 2 dedicated Radiant Collection (RC) foil slots every pack',
      slotsDescription: [
        'Cards 1–5: 5 × Main Set Commons',
        'Cards 6–7: 2 × Main Set Uncommons',
        'Card 8 (Radiant Collection #1): Guaranteed Radiant Collection foil card',
        'Card 9 (Radiant Collection #2): Guaranteed Radiant Collection Rare / Full Art / EX hit',
        'Card 10 (Main Rare Slot): Non-Holo Rare (~52%), Holo Rare (~22%), or Pokémon-EX / M-EX / Secret Rare (~26%)',
      ],
    }
  }

  // 8. Legendary Collection (2002) — 11 Cards with Guaranteed Firework Reverse Holo
  if (setId === 'lc') {
    return {
      kind: 'lc-firework-11',
      title: 'Legendary Collection (11-Card Firework Reverse Pack)',
      shortBadge: '11 Cards • Firework Reverse Holo',
      cardCount: 11,
      hasBasicEnergy: true,
      isAllFoil: false,
      trickMoveCount: 3,
      hasCodeCard: false,
      guaranteedHoloRare: false,
      summaryLine:
        '11 vintage cards: 1 Basic Energy + Guaranteed Firework Reverse Holo + 1-in-3 Holo Rare',
      slotsDescription: [
        'Card 1: Basic Energy',
        'Cards 2–4: 3 × Uncommons (3-from-back vintage trick)',
        'Cards 5–9: 5 × Commons',
        'Card 10 (Signature Slot): 100% Guaranteed Firework Reverse Holo (any card in the set!)',
        'Card 11 (Rare Slot): Authentic 33.3% (1-in-3) Classic Holo Rare or 66.7% Non-Holo Rare',
      ],
    }
  }

  // 9. Wizards of the Coast Classic Vintage (Base, Jungle, Fossil, Base 2, Team Rocket, Gym, Neo)
  if (seriesId === 'base' || seriesId === 'gym' || seriesId === 'neo') {
    const hasShining = setId === 'neo3' || setId === 'neo4'
    return {
      kind: 'wotc-vintage-11',
      title: 'Wizards of the Coast Vintage Pack (11 Cards • No Reverse Holo)',
      shortBadge: hasShining
        ? '11 Cards • No Reverse • Shining Chase'
        : '11 Cards • No Reverse • 1-in-3 Holo',
      cardCount: 11,
      hasBasicEnergy: true,
      isAllFoil: false,
      trickMoveCount: 3,
      hasCodeCard: false,
      guaranteedHoloRare: false,
      summaryLine: hasShining
        ? 'Authentic WotC pack: 1 Basic Energy, 6 Commons, 3 Uncommons, NO Reverse Holo, 1-in-3 Holo + Shining Rare chance'
        : 'Authentic WotC pack: 1 Basic Energy, 6 Commons, 3 Uncommons, NO Reverse Holo, authentic 1-in-3 Holo Rare',
      slotsDescription: [
        'Card 1: Basic Energy (strictly 1 Energy card)',
        'Cards 2–4: 3 × Uncommon cards (3-from-back vintage trick)',
        'Cards 5–10: 6 × Common cards (Reverse Holos did not exist in the WotC Base–Neo era)',
        hasShining
          ? 'Card 11 (Rare Slot): Authentic 33.3% Holo Rare, ~3% Secret Shining Pokémon, or 63.7% Non-Holo Rare'
          : 'Card 11 (Rare Slot): Authentic 33.3% (1-in-3) Vintage Holo Rare or 66.7% Non-Holo Rare',
      ],
    }
  }

  // 10. e-Card & EX Series (2002–2007) — Authentic 9-Card Booster Packs
  if (seriesId === 'ecard' || seriesId === 'ex') {
    const isEcard = seriesId === 'ecard'
    return {
      kind: 'ex-ecard-9',
      title: isEcard
        ? 'e-Card Series Booster Pack (Authentic 9 Cards)'
        : 'EX Series Booster Pack (Authentic 9 Cards)',
      shortBadge: isEcard
        ? '9-Card e-Card Pack • Crystal Chase'
        : '9-Card EX Pack • Gold Star & ex',
      cardCount: 9,
      hasBasicEnergy: false,
      isAllFoil: false,
      trickMoveCount: 2,
      hasCodeCard: false,
      guaranteedHoloRare: false,
      summaryLine: isEcard
        ? 'Authentic 9-card e-Card pack (no Energy): 5 Commons, 2 Uncommons, 1 Reverse Holo, 1 Rare/Holo/Crystal'
        : 'Authentic 9-card EX Series pack (no Energy): 5 Commons, 2 Uncommons, 1 Stamped Reverse Holo, 1 Rare/ex/Gold Star',
      slotsDescription: [
        'Cards 1–2: 2 × Uncommon cards (2-from-back EX/e-Card trick)',
        'Cards 3–7: 5 × Common cards',
        isEcard
          ? 'Card 8: e-Card Reverse Holo'
          : 'Card 8: Stamped EX-Era Reverse Holo',
        isEcard
          ? 'Card 9 (Rare Slot): Non-Holo Rare (~58%), Holo Rare (~36%), or Crystal Secret Rare (~6%)'
          : 'Card 9 (Rare Slot): Non-Holo Rare (~56%), Holo Rare (~24%), Silver-Border Pokémon-ex (~17%), or Gold Star ☆ / Secret Rare (~3%)',
      ],
    }
  }

  // 11. DP, Platinum, HGSS, Call of Legends, Black & White, XY (2007–2016) — Authentic 10-Card Packs
  if (
    seriesId === 'dp' ||
    seriesId === 'pl' ||
    seriesId === 'hgss' ||
    seriesId === 'col' ||
    seriesId === 'bw' ||
    seriesId === 'xy'
  ) {
    const isCol = setId === 'col1'
    const isBreakSet = ['xy8', 'xy9', 'xy10', 'xy11'].includes(setId)
    const eraHitName =
      seriesId === 'dp' || seriesId === 'pl'
        ? 'LV.X / Secret Rare'
        : seriesId === 'hgss'
          ? 'Prime / LEGEND'
          : isCol
            ? 'Holo Rare / Shiny SL'
            : seriesId === 'bw'
              ? 'Pokémon-EX / Full Art / Secret'
              : 'Pokémon-EX / Mega-EX / Full Art'

    return {
      kind: 'classic-10',
      title: isCol
        ? 'Call of Legends (10-Card Pack • Shiny Legendaries SL1–SL11)'
        : 'Classic 10-Card Booster Pack (DP / PL / HGSS / BW / XY)',
      shortBadge: isCol
        ? '10 Cards • 9% Shiny SL1–SL11'
        : isBreakSet
          ? '10 Cards • 3-Back • BREAK Slot'
          : '10 Cards • 3-Back (No Energy)',
      cardCount: 10,
      hasBasicEnergy: false,
      isAllFoil: false,
      trickMoveCount: 3,
      hasCodeCard: seriesId === 'bw' || seriesId === 'xy',
      guaranteedHoloRare: false,
      summaryLine:
        'Authentic 10-card pack (prior to Sun & Moon adding an 11th Energy card): 5 Commons, 3 Uncommons, 1 Reverse Holo, 1 Rare Slot',
      slotsDescription: [
        'Cards 1–3: 3 × Uncommon cards (classic 3-from-back pack trick)',
        'Cards 4–8: 5 × Common cards',
        isCol
          ? 'Card 9 (Reverse Slot): Reverse Holo — upgrades to Shiny Legendary SL1–SL11 (9%)!'
          : isBreakSet
            ? 'Card 9 (Reverse Slot): Reverse Holo — upgrades to Gold Pokémon BREAK (8%)!'
            : 'Card 9 (Reverse Slot): Reverse Holo (with set secret/shiny bonus chance)',
        `Card 10 (Rare Slot): Non-Holo Rare (~60%), Holo Rare (~21%), or ${eraHitName} (~19%)`,
      ],
    }
  }

  // 12. Sun & Moon / Sword & Shield Special Holiday Sets (11 Cards, 100% Guaranteed Holo+, Elevated Subset Rates)
  if (SM_SWSH_HOLIDAY_SETS.has(setId)) {
    const subsetText =
      setId === 'swsh12.5'
        ? '36% Galarian Gallery (GG01–GG70) hit rate!'
        : setId === 'sm115' || setId === 'swsh4.5'
          ? '26% Shiny Vault hit rate!'
          : setId === 'swsh10.5'
            ? '10% Radiant Rare (Charizard/Venusaur/Blastoise) hit rate!'
            : 'Special Holiday Reverse Holo!'

    return {
      kind: 'sm-swsh-holiday-11',
      title: 'Special Holiday Set (11 Cards • 100% Guaranteed Holo+)',
      shortBadge:
        setId === 'swsh12.5'
          ? '11 Cards • 36% Galarian Gallery'
          : setId === 'sm115' || setId === 'swsh4.5'
            ? '11 Cards • 26% Shiny Vault'
            : '11 Cards • 100% Holo Rare+',
      cardCount: 11,
      hasBasicEnergy: true,
      isAllFoil: false,
      trickMoveCount: 4,
      hasCodeCard: true,
      guaranteedHoloRare: true,
      summaryLine: `Holiday set collation (4-Back): 100% Guaranteed Holo Rare+ in Card 11 + ${subsetText}`,
      slotsDescription: [
        'Card 1: Basic Energy (4-from-back pack trick)',
        'Cards 2–4: 3 × Uncommon cards',
        'Cards 5–9: 5 × Common cards',
        `Card 10 (Bonus Reverse Slot): Reverse Holo — upgrades with ${subsetText}`,
        'Card 11 (Main Hit Slot): 100% Guaranteed Holo Rare+ — upgrades to V/GX/VMAX/VSTAR, Ultra Rare, or Chase Secret Rare',
      ],
    }
  }

  // 13. Sun & Moon & Sword & Shield Standard Sets (11 Cards, 4-Back, Authentic Non-Holo Rare vs Holo/V/GX odds)
  if (seriesId === 'sm' || seriesId === 'swsh') {
    const isTG = TRAINER_GALLERY_SETS.has(setId)
    const isVivid = setId === 'swsh4'
    const isCosmic = setId === 'sm12'
    const bonusNote = isTG
      ? '13.5% Trainer Gallery (TG01–TG30) + Radiant Rare chance'
      : isVivid
        ? '8% Amazing Rare hit chance'
        : isCosmic
          ? '12% Character Rare hit chance'
          : 'Reverse Holo (with set bonus subset chance)'

    return {
      kind: 'sm-swsh-standard-11',
      title:
        seriesId === 'sm'
          ? 'Sun & Moon Standard Pack (11 Cards • 4-Back)'
          : 'Sword & Shield Standard Pack (11 Cards • 4-Back)',
      shortBadge: isTG
        ? '11 Cards • 4-Back • 13.5% Trainer Gallery'
        : isVivid
          ? '11 Cards • 4-Back • Amazing Rares'
          : '11 Cards • 4-Back • Authentic Rare Odds',
      cardCount: 11,
      hasBasicEnergy: true,
      isAllFoil: false,
      trickMoveCount: 4,
      hasCodeCard: true,
      guaranteedHoloRare: false,
      summaryLine: `Authentic ${seriesId === 'sm' ? 'Sun & Moon' : 'Sword & Shield'} 4-Back pack: Non-Holo Rare (~56%), Holo (~20%), or V/GX/Alt/Secret (~24%)`,
      slotsDescription: [
        'Card 1: Basic Energy (4-from-back pack trick)',
        'Cards 2–4: 3 × Uncommon cards',
        'Cards 5–9: 5 × Common cards',
        `Card 10 (Reverse Slot): ${bonusNote}`,
        seriesId === 'sm'
          ? 'Card 11 (Rare Slot): Non-Holo Rare (~56%), Holo Rare (~20%), Pokémon-GX (~15%), Full Art / Tag Team / Rainbow Secret (~9%)'
          : 'Card 11 (Rare Slot): Non-Holo Rare (~56%), Holo Rare (~20%), Pokémon V (~14%), VMAX / VSTAR / Full Art / Alt Art / Secret (~10%)',
      ],
    }
  }

  // 14. Scarlet & Violet & Mega Evolution Sets (11 Cards, 1-Back, Guaranteed Holo Rare+ + Special Set Mechanics)
  if (setId === 'sv03.5') {
    return {
      kind: 'sv-mega-modern-11',
      title: 'Scarlet & Violet — 151 (11 Cards • Kanto Demi-God Packs)',
      shortBadge: '11 Cards • 1-Back • Starter Demi-God Packs',
      cardCount: 11,
      hasBasicEnergy: true,
      isAllFoil: false,
      trickMoveCount: 1,
      hasCodeCard: true,
      guaranteedHoloRare: true,
      summaryLine:
        '11-card S&V pack with 100% Holo Rare+ AND authentic Kanto Starter Evolution Demi-God Pack chance!',
      slotsDescription: [
        'Card 1 (1-Back trick): Basic Energy',
        'Cards 2–5: 4 × Common cards • Cards 6–8: 3 × Uncommon cards',
        'Card 9: Reverse Holo #1',
        'Card 10: Reverse Holo #2 — upgrades to Illustration Rare (~8.5%), SIR (~3.2%), or Hyper Rare (~1.5%)',
        'Card 11: Guaranteed Holo Rare+ — upgrades to Double Rare ex (~14%) or Ultra Rare (~6.5%)',
        'Special Rule: ~0.25% Kanto Starter Demi-God Pack replaces Cards 9–11 with a complete starter line (Bulbasaur→Venusaur, Charmander→Charizard, or Squirtle→Blastoise)!',
      ],
    }
  }

  if (setId === 'sv04.5') {
    return {
      kind: 'sv-mega-modern-11',
      title: 'Paldean Fates (11 Cards • 26% Shiny Vault Slot)',
      shortBadge: '11 Cards • 1-Back • 26% Shiny Vault',
      cardCount: 11,
      hasBasicEnergy: true,
      isAllFoil: false,
      trickMoveCount: 1,
      hasCodeCard: true,
      guaranteedHoloRare: true,
      summaryLine:
        '11-card S&V holiday pack featuring a ~26% Baby Shiny / Shiny Full Art hit rate in Reverse Slot #1',
      slotsDescription: [
        'Card 1 (1-Back trick): Basic Energy',
        'Cards 2–5: 4 × Common cards • Cards 6–8: 3 × Uncommon cards',
        'Card 9 (Shiny Vault Slot): Reverse Holo — upgrades to Baby Shiny (26%) or Shiny Ultra Rare!',
        'Card 10: Reverse Holo #2 — upgrades to Illustration Rare, SIR, or Hyper Rare',
        'Card 11: Guaranteed Holo Rare+ — upgrades to Double Rare ex, Shiny Full Art, or SIR',
      ],
    }
  }

  if (setId === 'sv08.5') {
    return {
      kind: 'sv-mega-modern-11',
      title: 'Prismatic Evolutions (11 Cards • Poké/Master Ball + God Packs)',
      shortBadge: '11 Cards • Poké/Master Ball • God Packs',
      cardCount: 11,
      hasBasicEnergy: true,
      isAllFoil: false,
      trickMoveCount: 1,
      hasCodeCard: true,
      guaranteedHoloRare: true,
      summaryLine:
        '11-card S&V pack with Poké Ball (33%) & Master Ball (5%) Holos, Demi-God Packs (3 SIRs), & 9-Eeveelution God Packs!',
      slotsDescription: [
        'Card 1 (1-Back trick): Basic Energy',
        'Cards 2–5: 4 × Common cards • Cards 6–8: 3 × Uncommon cards',
        'Card 9: Reverse Holo — upgrades to Poké Ball Holo (33%), Master Ball Holo (5%), or ACE SPEC (5%)',
        'Card 10: Reverse Holo #2 — upgrades to SIR (~2.2%) or Hyper Rare (~1.1%)',
        'Card 11: Guaranteed Holo Rare+ — upgrades to Double Rare Tera ex (~15%) or Ultra Rare',
        'Special Rule: ~0.4% Demi-God Pack (3 SIRs) & ~0.08% Eeveelution God Pack (all 9 Eeveelution SIRs + Master Ball)!',
      ],
    }
  }

  if (setId === 'sv10.5b' || setId === 'sv10.5w') {
    const titleName = setId === 'sv10.5b' ? 'Black Bolt' : 'White Flare'
    return {
      kind: 'sv-mega-modern-11',
      title: `${titleName} (11 Cards • 22% Unova IR + Black White Rare)`,
      shortBadge: '11 Cards • 22% Unova IR • BWR Chase',
      cardCount: 11,
      hasBasicEnergy: true,
      isAllFoil: false,
      trickMoveCount: 1,
      hasCodeCard: true,
      guaranteedHoloRare: true,
      summaryLine:
        '11-card S&V special pack: elevated 22% Illustration Rare rate, Poké/Master Ball Holos & ultra-scarce Black White Rare (BWR)!',
      slotsDescription: [
        'Card 1 (1-Back trick): Basic Energy',
        'Cards 2–5: 4 × Common cards • Cards 6–8: 3 × Uncommon cards',
        'Card 9: Reverse Holo — upgrades to Poké Ball Holo (30%) or Master Ball Holo (5%)',
        'Card 10: Reverse Holo #2 — elevated 22% Unova Illustration Rare, 2.5% SIR, or 0.6% Monochrome Black White Rare (BWR)!',
        'Card 11: Guaranteed Holo Rare+ — upgrades to Double Rare ex or Ultra Rare',
      ],
    }
  }

  // Standard Scarlet & Violet / Mega Evolution (11 Cards, 1-Back, Guaranteed Holo Rare+)
  const isMega = seriesId === 'me'
  return {
    kind: 'sv-mega-modern-11',
    title: isMega
      ? 'Mega Evolution Standard Pack (11 Cards • 1-Back)'
      : 'Scarlet & Violet Standard Pack (11 Cards • 1-Back)',
    shortBadge: isMega
      ? '11 Cards • 1-Back • Mega ex & MAR'
      : '11 Cards • 1-Back • Guaranteed Holo+',
    cardCount: 11,
    hasBasicEnergy: true,
    isAllFoil: false,
    trickMoveCount: 1,
    hasCodeCard: true,
    guaranteedHoloRare: true,
    summaryLine: isMega
      ? '1 Basic Energy + 10 Game Cards (2 Reverse Holos, Guaranteed Holo Rare+, Mega Attack & Mega Hyper Rares)'
      : '1 Basic Energy + 10 Game Cards (2 Reverse Holos, Guaranteed Holo Rare+, IR / SIR / Hyper Rares)',
    slotsDescription: [
      'Card 1 (1-Back trick): Basic Energy',
      'Cards 2–5: 4 × Common cards',
      'Cards 6–8: 3 × Uncommon cards',
      'Card 9: Reverse Holo #1 (with ACE SPEC / Shiny / set bonus chance)',
      'Card 10: Reverse Holo #2 — upgrades to Illustration Rare (~8%), SIR (~3%), or Hyper / Mega Hyper Rare (~1.2%)',
      isMega
        ? 'Card 11: Guaranteed Holo Rare — upgrades to Double Rare Mega ex, Ultra Rare, Mega Attack Rare, or Chase Secret Rare'
        : 'Card 11: Guaranteed Holo Rare — upgrades to Double Rare ex, Ultra Rare, or Chase Secret Rare',
    ],
  }
}
