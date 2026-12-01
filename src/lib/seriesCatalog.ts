import type { PackTrickMode } from '../types'

export type SeriesId = string

export type EraGroup = 'featured' | 'modern' | 'mid' | 'classic' | 'vintage' | 'promo'

export interface BoosterSeriesConfig {
  id: SeriesId
  name: string
  shortName: string
  years: string
  era: EraGroup
  tagline: string
  defaultTrickMode: PackTrickMode
  packArtworkUrl?: string
  logoUrl?: string
  accentPrimary: string
  accentSecondary: string
  foilBg: string
}

export interface BoosterSetOption {
  /** 'stewling' for the all-era signature pack, or a real TCGdex set id like 'sv08', 'base1', 'swsh7' */
  id: string
  name: string
  seriesId: SeriesId
  seriesName: string
  era: EraGroup
  years: string
  cardCount: number
  logoUrl?: string
  symbolUrl?: string
  /** Official booster pack scan if available */
  officialPackArtUrl?: string
  /** Locally cached official Elite Trainer Box photo (only set for sets that actually released an ETB) */
  etbArtUrl?: string
  /** True only for sets that actually released a 36-pack Booster Box */
  hasBoosterBox?: boolean
  /** Signature high-res card artwork from this set for dynamic foil pack cover */
  featuredCardImageUrl?: string
  defaultTrickMode: PackTrickMode
  accentPrimary: string
  accentSecondary: string
  foilBg: string
  /** Optional official gallery/vault subsets folded into this pack's bonus hit slots */
  bonusSubsetIds?: string[]
  /** Highlighted when discovered by the weekly Sunday midnight set sync */
  isNew?: boolean
}

export const STEWLING_SERIES: BoosterSeriesConfig = {
  id: 'stewling',
  name: 'Stewling Pokemon Card Booster Pack',
  shortName: 'Stewling All-Era',
  years: '1999–2026 • All Sets',
  era: 'featured',
  tagline: 'Randomly draws from every released English Pokémon TCG set!',
  defaultTrickMode: 'modern',
  accentPrimary: '#facc15',
  accentSecondary: '#38bdf8',
  foilBg:
    'linear-gradient(165deg, #172554 0%, #1e3a8a 26%, #312e81 52%, #1e1b4b 78%, #090d1f 100%)',
}

export const STEWLING_SET_OPTION: BoosterSetOption = {
  id: 'stewling',
  name: STEWLING_SERIES.name,
  seriesId: 'stewling',
  seriesName: 'Signature Collector Pack',
  era: 'featured',
  years: STEWLING_SERIES.years,
  cardCount: 0,
  defaultTrickMode: 'modern',
  accentPrimary: STEWLING_SERIES.accentPrimary,
  accentSecondary: STEWLING_SERIES.accentSecondary,
  foilBg: STEWLING_SERIES.foilBg,
}

export const STEWLING_GOD_SERIES: BoosterSeriesConfig = {
  id: 'stewling-god',
  name: 'Stewling God Pack',
  shortName: 'Stewling God Pack',
  years: '1999–2026 • All-Era Hits',
  era: 'featured',
  tagline:
    '10 guaranteed high-value hits from across every set — zero commons or energy, stacked with IRs, Ultra Rares, SIRs, Hyper Rares & iconic chase grails!',
  defaultTrickMode: 'modern',
  accentPrimary: '#fde047',
  accentSecondary: '#f472b6',
  foilBg:
    'linear-gradient(155deg, #1c1002 0%, #451a03 24%, #78350f 48%, #581c87 74%, #09050f 100%)',
}

export const STEWLING_GOD_SET_OPTION: BoosterSetOption = {
  id: 'stewling-god',
  name: STEWLING_GOD_SERIES.name,
  seriesId: 'stewling-god',
  seriesName: 'All-Era High-Value God Pack',
  era: 'featured',
  years: STEWLING_GOD_SERIES.years,
  cardCount: 0,
  defaultTrickMode: 'modern',
  accentPrimary: STEWLING_GOD_SERIES.accentPrimary,
  accentSecondary: STEWLING_GOD_SERIES.accentSecondary,
  foilBg: STEWLING_GOD_SERIES.foilBg,
}

export const OFFICIAL_BOOSTER_SERIES: BoosterSeriesConfig[] = [
  {
    id: 'me',
    name: 'Mega Evolution',
    shortName: 'Mega Evolution',
    years: '2025–2026',
    era: 'modern',
    tagline: 'Mega Pokémon ex, Mega Attack Rares & Ascended Heroes',
    defaultTrickMode: 'modern',
    packArtworkUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/644352_in_600x600.jpg',
    logoUrl: '/assets-cache/series-logos/me.webp',
    accentPrimary: '#38bdf8',
    accentSecondary: '#f472b6',
    foilBg: 'linear-gradient(165deg, #0c1f3d 0%, #1d4ed8 45%, #581c87 100%)',
  },
  {
    id: 'sv',
    name: 'Scarlet & Violet',
    shortName: 'Scarlet & Violet',
    years: '2023–2025',
    era: 'modern',
    tagline: 'Illustration Rares, SIRs, Tera ex & ACE SPEC cards',
    defaultTrickMode: 'modern',
    packArtworkUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/476451_in_600x600.jpg',
    logoUrl: '/assets-cache/series-logos/sv.webp',
    accentPrimary: '#fb7185',
    accentSecondary: '#a855f7',
    foilBg: 'linear-gradient(165deg, #4c0519 0%, #7e22ce 52%, #1e1b4b 100%)',
  },
  {
    id: 'swsh',
    name: 'Sword & Shield',
    shortName: 'Sword & Shield',
    years: '2020–2023',
    era: 'modern',
    tagline: 'Pokémon V, VMAX, VSTAR & Galarian Trainer Gallery',
    defaultTrickMode: 'classic',
    packArtworkUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/206028_in_600x600.jpg',
    logoUrl: '/assets-cache/series-logos/swsh.webp',
    accentPrimary: '#38bdf8',
    accentSecondary: '#fb7185',
    foilBg: 'linear-gradient(165deg, #082f49 0%, #0369a1 45%, #881337 100%)',
  },
  {
    id: 'sm',
    name: 'Sun & Moon',
    shortName: 'Sun & Moon',
    years: '2017–2019',
    era: 'mid',
    tagline: 'Alola Pokémon-GX, Tag Team GX & Rainbow Secret Rares',
    defaultTrickMode: 'classic',
    packArtworkUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/129385_in_600x600.jpg',
    logoUrl: '/assets-cache/series-logos/sm.webp',
    accentPrimary: '#f59e0b',
    accentSecondary: '#38bdf8',
    foilBg: 'linear-gradient(165deg, #451a03 0%, #b45309 42%, #1e3a8a 100%)',
  },
  {
    id: 'xy',
    name: 'XY',
    shortName: 'XY Series',
    years: '2014–2016',
    era: 'mid',
    tagline: 'Kalos Pokémon-EX, Mega-EX, BREAK & Evolutions',
    defaultTrickMode: 'classic',
    packArtworkUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/91602_in_600x600.jpg',
    logoUrl: '/assets-cache/series-logos/xy.webp',
    accentPrimary: '#60a5fa',
    accentSecondary: '#f43f5e',
    foilBg: 'linear-gradient(165deg, #172554 0%, #1d4ed8 46%, #9f1239 100%)',
  },
  {
    id: 'bw',
    name: 'Black & White',
    shortName: 'Black & White',
    years: '2011–2013',
    era: 'mid',
    tagline: 'Unova Full Arts, Pokémon-EX & Plasma era hits',
    defaultTrickMode: 'classic',
    packArtworkUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/98553_in_600x600.jpg',
    logoUrl: '/assets-cache/series-logos/bw.webp',
    accentPrimary: '#e2e8f0',
    accentSecondary: '#38bdf8',
    foilBg: 'linear-gradient(165deg, #09090b 0%, #27272a 50%, #1e293b 100%)',
  },
  {
    id: 'col',
    name: 'Call of Legends',
    shortName: 'Call of Legends',
    years: '2011',
    era: 'classic',
    tagline: 'Iconic Shiny Legendaries SL1–SL11 & classic holos',
    defaultTrickMode: 'classic',
    packArtworkUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/98515_in_600x600.jpg',
    logoUrl: '/assets-cache/series-logos/col.webp',
    accentPrimary: '#fbbf24',
    accentSecondary: '#c084fc',
    foilBg: 'linear-gradient(165deg, #2e1065 0%, #4c1d95 48%, #78350f 100%)',
  },
  {
    id: 'hgss',
    name: 'HeartGold & SoulSilver',
    shortName: 'HGSS',
    years: '2010',
    era: 'classic',
    tagline: 'Johto Pokémon Prime, dual-card LEGENDs & Alph Lithographs',
    defaultTrickMode: 'classic',
    packArtworkUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/98530_in_600x600.jpg',
    logoUrl: '/assets-cache/series-logos/hgss.webp',
    accentPrimary: '#facc15',
    accentSecondary: '#cbd5e1',
    foilBg: 'linear-gradient(165deg, #451a03 0%, #92400e 45%, #334155 100%)',
  },
  {
    id: 'pl',
    name: 'Platinum',
    shortName: 'Platinum',
    years: '2009',
    era: 'classic',
    tagline: 'Distortion World Giratina, Pokémon SP & LV.X cards',
    defaultTrickMode: 'classic',
    packArtworkUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/98591_in_600x600.jpg',
    logoUrl: '/assets-cache/series-logos/pl.webp',
    accentPrimary: '#cbd5e1',
    accentSecondary: '#ef4444',
    foilBg: 'linear-gradient(165deg, #1e293b 0%, #475569 48%, #450a0a 100%)',
  },
  {
    id: 'dp',
    name: 'Diamond & Pearl',
    shortName: 'Diamond & Pearl',
    years: '2007–2008',
    era: 'classic',
    tagline: 'Sinnoh starters, Dialga, Palkia & Rare Holo LV.X',
    defaultTrickMode: 'classic',
    packArtworkUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/98525_in_600x600.jpg',
    logoUrl: '/assets-cache/series-logos/dp.webp',
    accentPrimary: '#60a5fa',
    accentSecondary: '#f472b6',
    foilBg: 'linear-gradient(165deg, #0f172a 0%, #1d4ed8 46%, #831843 100%)',
  },
  {
    id: 'ex',
    name: 'EX Series',
    shortName: 'EX Series',
    years: '2003–2007',
    era: 'classic',
    tagline: 'Hoenn silver-border Pokémon-ex, Gold Stars & Delta Species',
    defaultTrickMode: 'classic',
    packArtworkUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/98558_in_600x600.jpg',
    logoUrl: '/assets-cache/series-logos/ex.webp',
    accentPrimary: '#34d399',
    accentSecondary: '#facc15',
    foilBg: 'linear-gradient(165deg, #064e3b 0%, #047857 45%, #1e3a8a 100%)',
  },
  {
    id: 'ecard',
    name: 'E-Card',
    shortName: 'E-Card',
    years: '2002–2003',
    era: 'vintage',
    tagline: 'Expedition, Aquapolis & Skyridge Crystal Holos',
    defaultTrickMode: 'classic',
    packArtworkUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/138151_in_600x600.jpg',
    logoUrl: '/assets-cache/series-logos/ecard.webp',
    accentPrimary: '#22d3ee',
    accentSecondary: '#facc15',
    foilBg: 'linear-gradient(165deg, #083344 0%, #0e7490 48%, #1e1b4b 100%)',
  },
  {
    id: 'lc',
    name: 'Legendary Collection',
    shortName: 'Legendary Collection',
    years: '2002',
    era: 'vintage',
    tagline: 'Famous firework Reverse Holos & Kanto reprints',
    defaultTrickMode: 'classic',
    packArtworkUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/138150_in_600x600.jpg',
    logoUrl: '/assets-cache/series-logos/lc.webp',
    accentPrimary: '#fde047',
    accentSecondary: '#fb923c',
    foilBg: 'linear-gradient(165deg, #3b0764 0%, #6b21a8 46%, #9a3412 100%)',
  },
  {
    id: 'neo',
    name: 'Neo',
    shortName: 'Neo Series',
    years: '2000–2002',
    era: 'vintage',
    tagline: 'Neo Genesis Lugia, Shining Pokémon & classic Johto holos',
    defaultTrickMode: 'classic',
    packArtworkUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/138142_in_600x600.jpg',
    logoUrl: '/assets-cache/series-logos/neo.webp',
    accentPrimary: '#fbbf24',
    accentSecondary: '#38bdf8',
    foilBg: 'linear-gradient(165deg, #0f172a 0%, #1e40af 48%, #854d0e 100%)',
  },
  {
    id: 'gym',
    name: 'Gym',
    shortName: 'Gym Series',
    years: '2000',
    era: 'vintage',
    tagline: 'Gym Heroes & Gym Challenge — Kanto Gym Leaders’ Pokémon',
    defaultTrickMode: 'classic',
    packArtworkUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/138138_in_600x600.jpg',
    logoUrl: '/assets-cache/series-logos/gym.webp',
    accentPrimary: '#f43f5e',
    accentSecondary: '#facc15',
    foilBg: 'linear-gradient(165deg, #4c0519 0%, #9f1239 48%, #1e293b 100%)',
  },
  {
    id: 'base',
    name: 'Base',
    shortName: 'Base Series',
    years: '1999–2000',
    era: 'vintage',
    tagline: 'Original Base Set, Jungle, Fossil & Team Rocket classics',
    defaultTrickMode: 'classic',
    packArtworkUrl: 'https://tcgplayer-cdn.tcgplayer.com/product/138130_in_600x600.jpg',
    logoUrl: '/assets-cache/series-logos/base.webp',
    accentPrimary: '#facc15',
    accentSecondary: '#ef4444',
    foilBg: 'linear-gradient(165deg, #172554 0%, #1d4ed8 44%, #991b1b 100%)',
  },
]

/** Official booster pack scans for flagship sets (all other sets dynamically use their set's featured card + official logo & symbol!) */
export const OFFICIAL_SET_PACK_ART: Record<string, string> = {
  me01: 'https://tcgplayer-cdn.tcgplayer.com/product/644352_in_600x600.jpg',
  sv01: 'https://tcgplayer-cdn.tcgplayer.com/product/476451_in_600x600.jpg',
  swsh1: 'https://tcgplayer-cdn.tcgplayer.com/product/206028_in_600x600.jpg',
  sm1: 'https://tcgplayer-cdn.tcgplayer.com/product/129385_in_600x600.jpg',
  xy1: 'https://tcgplayer-cdn.tcgplayer.com/product/91602_in_600x600.jpg',
  bw1: 'https://tcgplayer-cdn.tcgplayer.com/product/98553_in_600x600.jpg',
  col1: 'https://tcgplayer-cdn.tcgplayer.com/product/98515_in_600x600.jpg',
  hgss1: 'https://tcgplayer-cdn.tcgplayer.com/product/98530_in_600x600.jpg',
  pl1: 'https://tcgplayer-cdn.tcgplayer.com/product/98591_in_600x600.jpg',
  dp1: 'https://tcgplayer-cdn.tcgplayer.com/product/98525_in_600x600.jpg',
  ex1: 'https://tcgplayer-cdn.tcgplayer.com/product/98558_in_600x600.jpg',
  ecard1: 'https://tcgplayer-cdn.tcgplayer.com/product/138151_in_600x600.jpg',
  lc: 'https://tcgplayer-cdn.tcgplayer.com/product/138150_in_600x600.jpg',
  neo1: 'https://tcgplayer-cdn.tcgplayer.com/product/138142_in_600x600.jpg',
  gym1: 'https://tcgplayer-cdn.tcgplayer.com/product/138138_in_600x600.jpg',
  base1: 'https://tcgplayer-cdn.tcgplayer.com/product/138130_in_600x600.jpg',
}

/** Non-booster promo / energy / starter-kit entries excluded from booster pack shelf */
export const EXCLUDED_NON_BOOSTER_SET_IDS = new Set<string>([
  'mep',
  'mee',
  'svp',
  'sve',
  'mfb',
  'swshp',
  'fut2020',
  'smp',
  'xyp',
  'xy0',
  'xya',
  'bwp',
  'hgssp',
  'ru1',
  'dpp',
  'ex5.5',
  'exu',
  'sp',
  'bog',
  'si1',
  'basep',
  'wp',
])

/** Subsets (Trainer Gallery, Galarian Gallery, Shiny Vault, Classic Collection) folded into their parent booster pack */
export const PARENT_TO_BONUS_SUBSETS: Record<string, string[]> = {
  '30th': ['30th-c'],
  swsh4_5: [],
  'swsh4.5': ['swsh4.5sv'],
  cel25: ['cel25cc'],
  swsh9: ['swsh9tg'],
  swsh10: ['swsh10tg'],
  swsh11: ['swsh11tg'],
  swsh12: ['swsh12tg'],
  'swsh12.5': ['swsh12.5gg'],
  sm115: ['sma'],
}

export const BONUS_SUBSET_IDS = new Set<string>(
  Object.values(PARENT_TO_BONUS_SUBSETS).flat(),
)

export const EXCLUDED_SERIES_IDS = new Set<string>([
  'misc',
  'pop',
  'tk',
  'mc',
  'tcgp',
])

/** Dedicated Limited & Promo Mini-Pack Series (Halloween, McDonald's, First Partner Illustration, General Mills, POP Series) */
export const PROMO_MINI_SERIES: BoosterSeriesConfig[] = [
  {
    id: 'firstpartner',
    name: 'First Partner Illustration & Packs',
    shortName: 'First Partner',
    years: '2021–2026',
    era: 'promo',
    tagline: '3-Card Starter Illustration Rare & 25th Anniversary First Partner Promo Packs',
    defaultTrickMode: 'modern',
    accentPrimary: '#34d399',
    accentSecondary: '#facc15',
    foilBg: 'linear-gradient(165deg, #064e3b 0%, #0f766e 48%, #1e3a8a 100%)',
  },
  {
    id: 'trickortrade',
    name: 'Halloween — Trick or Trade BOOster',
    shortName: 'Trick or Trade',
    years: '2022–2024',
    era: 'promo',
    tagline: '3-Card Halloween BOOster Packs with Guaranteed Pumpkin-Stamped Holo',
    defaultTrickMode: 'modern',
    accentPrimary: '#fb923c',
    accentSecondary: '#a855f7',
    foilBg: 'linear-gradient(165deg, #2e1065 0%, #581c87 48%, #9a3412 100%)',
  },
  {
    id: 'mcdonalds',
    name: "McDonald's Collection Happy Meal",
    shortName: "McDonald's",
    years: '2021–2024',
    era: 'promo',
    tagline: '4-Card Happy Meal Promo Packs with Guaranteed Confetti Holo',
    defaultTrickMode: 'modern',
    accentPrimary: '#facc15',
    accentSecondary: '#ef4444',
    foilBg: 'linear-gradient(165deg, #7f1d1d 0%, #b91c1c 48%, #a16207 100%)',
  },
  {
    id: 'generalmills',
    name: 'General Mills Cereal Promos',
    shortName: 'General Mills',
    years: '2019–2021',
    era: 'promo',
    tagline: '3-Card Cereal Box Mini Packs with Guaranteed Sequins Holo Pikachu',
    defaultTrickMode: 'modern',
    accentPrimary: '#fde047',
    accentSecondary: '#38bdf8',
    foilBg: 'linear-gradient(165deg, #1e3a8a 0%, #0369a1 48%, #ca8a04 100%)',
  },
  {
    id: 'pop',
    name: 'POP Series (Organized Play)',
    shortName: 'POP Series',
    years: '2004–2009',
    era: 'promo',
    tagline: '2-Card League Promo Packs — Pokémon-ex & Legendary Umbreon ☆ / Espeon ☆',
    defaultTrickMode: 'classic',
    accentPrimary: '#38bdf8',
    accentSecondary: '#f472b6',
    foilBg: 'linear-gradient(165deg, #0f172a 0%, #1d4ed8 46%, #7e22ce 100%)',
  },
]

const promoSeriesById = new Map(PROMO_MINI_SERIES.map((s) => [s.id, s]))

function makePromoSet(
  id: string,
  name: string,
  seriesId: string,
  years: string,
  cardCount: number,
  opts?: { chaseExt?: 'jpg' | 'webp'; hasLogo?: boolean },
): BoosterSetOption {
  const s = promoSeriesById.get(seriesId)!
  const chaseExt = opts?.chaseExt ?? 'jpg'
  return {
    id,
    name,
    seriesId: s.id,
    seriesName: s.name,
    era: 'promo',
    years,
    cardCount,
    logoUrl: opts?.hasLogo ? `/assets-cache/logos/${id}.webp` : undefined,
    officialPackArtUrl: `/assets-cache/packs/${id}.jpg`,
    featuredCardImageUrl: `/assets-cache/chase/${id}.${chaseExt}`,
    defaultTrickMode: s.defaultTrickMode,
    accentPrimary: s.accentPrimary,
    accentSecondary: s.accentSecondary,
    foilBg: s.foilBg,
  }
}

export const PROMO_MINI_SETS: BoosterSetOption[] = [
  // First Partner Illustration Collection (2026) & First Partner Pack (2021)
  makePromoSet('fpi3', 'First Partner Illustration Series 3', 'firstpartner', '2026', 9),
  makePromoSet('fpi2', 'First Partner Illustration Series 2', 'firstpartner', '2026', 9),
  makePromoSet('fpi1', 'First Partner Illustration Series 1', 'firstpartner', '2026', 9),
  makePromoSet('fpp21', 'First Partner Pack (25th Anniv.)', 'firstpartner', '2021', 24),

  // Halloween — Trick or Trade BOOster Packs (2022–2024)
  makePromoSet('tt24', 'Trick or Trade 2024', 'trickortrade', '2024', 30),
  makePromoSet('tt23', 'Trick or Trade 2023', 'trickortrade', '2023', 30),
  makePromoSet('tt22', 'Trick or Trade 2022', 'trickortrade', '2022', 30),

  // McDonald's Collection Happy Meal 4-Card Packs (2021–2024)
  makePromoSet('mc24', "McDonald's Dragon Discovery 2024", 'mcdonalds', '2024', 15, { hasLogo: true }),
  makePromoSet('mc23', "McDonald's Match Battle 2023", 'mcdonalds', '2023', 15, { hasLogo: true }),
  makePromoSet('mc22', "McDonald's Match Battle 2022", 'mcdonalds', '2022', 15, { hasLogo: true }),
  makePromoSet('mc21', "McDonald's 25th Anniversary 2021", 'mcdonalds', '2021', 25, { hasLogo: true }),

  // General Mills Cereal 3-Card Promo Packs (2019 & 2021)
  makePromoSet('gm21', 'General Mills 25th Anniversary', 'generalmills', '2021', 6),
  makePromoSet('gm19', 'General Mills Kanto Promo', 'generalmills', '2019', 5),

  // POP Series 1–9 (2004–2009 — 2-Card Organized Play Packs)
  makePromoSet('pop9', 'POP Series 9', 'pop', '2009', 17, { chaseExt: 'webp', hasLogo: true }),
  makePromoSet('pop8', 'POP Series 8', 'pop', '2008', 17, { chaseExt: 'webp', hasLogo: true }),
  makePromoSet('pop7', 'POP Series 7', 'pop', '2008', 17, { chaseExt: 'webp', hasLogo: true }),
  makePromoSet('pop6', 'POP Series 6', 'pop', '2007', 17, { chaseExt: 'webp', hasLogo: true }),
  makePromoSet('pop5', 'POP Series 5', 'pop', '2007', 17, { chaseExt: 'webp', hasLogo: true }),
  makePromoSet('pop4', 'POP Series 4', 'pop', '2006', 17, { chaseExt: 'webp', hasLogo: true }),
  makePromoSet('pop3', 'POP Series 3', 'pop', '2006', 17, { chaseExt: 'webp', hasLogo: true }),
  makePromoSet('pop2', 'POP Series 2', 'pop', '2005', 17, { chaseExt: 'webp', hasLogo: true }),
  makePromoSet('pop1', 'POP Series 1', 'pop', '2004', 17, { chaseExt: 'webp', hasLogo: true }),
]

export function buildDynamicSeriesConfig(
  id: string,
  name: string,
  logoUrl?: string,
): BoosterSeriesConfig {
  const year = new Date().getFullYear()
  return {
    id,
    name,
    shortName: name,
    years: `${year}+`,
    era: 'modern',
    tagline: `Newly released ${name} Pokémon TCG booster expansions`,
    defaultTrickMode: 'modern',
    logoUrl,
    accentPrimary: '#34d399',
    accentSecondary: '#38bdf8',
    foilBg: 'linear-gradient(165deg, #064e3b 0%, #0f766e 45%, #1e3a8a 100%)',
  }
}

export const ALL_BOOSTER_SERIES: BoosterSeriesConfig[] = [
  STEWLING_SERIES,
  ...OFFICIAL_BOOSTER_SERIES,
]

export function getSeriesById(id: SeriesId): BoosterSeriesConfig {
  return ALL_BOOSTER_SERIES.find((s) => s.id === id) ?? STEWLING_SERIES
}
