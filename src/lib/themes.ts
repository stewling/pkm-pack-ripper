export type ThemeId =
  | 'dark'
  | 'light'
  | 'oled'
  | 'dracula'
  | 'pikachu'
  | 'charizard'
  | 'umbreon'
  | 'gengar'
  | 'bulbasaur'
  | 'squirtle'
  | 'mewtwo'
  | 'rayquaza'

export interface ThemeDefinition {
  id: ThemeId
  name: string
  category: 'display' | 'pokemon'
  description: string
  swatches: [string, string, string]
  isLight?: boolean
}

export const THEMES: ThemeDefinition[] = [
  // Display & Editor Themes
  {
    id: 'dark',
    name: 'Midnight Dark',
    category: 'display',
    description: 'Deep navy collector playmat with gold & sky accents',
    swatches: ['#070b18', '#facc15', '#38bdf8'],
  },
  {
    id: 'light',
    name: 'Daylight Light',
    category: 'display',
    description: 'Clean bright collector gallery with crisp dark ink',
    swatches: ['#f4f6fb', '#2563eb', '#f59e0b'],
    isLight: true,
  },
  {
    id: 'oled',
    name: 'Pure OLED',
    category: 'display',
    description: 'True #000000 black background with vivid contrast',
    swatches: ['#000000', '#fde047', '#38bdf8'],
  },
  {
    id: 'dracula',
    name: 'Dracula',
    category: 'display',
    description: 'Classic Dracula purple, pink & neon green palette',
    swatches: ['#282a36', '#bd93f9', '#ff79c6'],
  },

  // Pokémon Colour Themes
  {
    id: 'pikachu',
    name: 'Pikachu Electric',
    category: 'pokemon',
    description: 'Thunderbolt yellow & crimson cheeks on storm charcoal',
    swatches: ['#181409', '#facc15', '#ef4444'],
  },
  {
    id: 'charizard',
    name: 'Charizard Flame',
    category: 'pokemon',
    description: 'Volcanic flame orange, blaze red & teal wing highlights',
    swatches: ['#1a0b07', '#f97316', '#14b8a6'],
  },
  {
    id: 'umbreon',
    name: 'Umbreon Moonlight',
    category: 'pokemon',
    description: 'Midnight black coat with glowing lunar gold rings',
    swatches: ['#090c14', '#fbbf24', '#60a5fa'],
  },
  {
    id: 'gengar',
    name: 'Gengar Shadow',
    category: 'pokemon',
    description: 'Phantom dark violet with glowing magenta shadow energy',
    swatches: ['#13091f', '#a855f7', '#ec4899'],
  },
  {
    id: 'bulbasaur',
    name: 'Bulbasaur Forest',
    category: 'pokemon',
    description: 'Emerald leaf green, teal bulb glow & petal rose',
    swatches: ['#061913', '#22c55e', '#2dd4bf'],
  },
  {
    id: 'squirtle',
    name: 'Squirtle Wave',
    category: 'pokemon',
    description: 'Ocean sapphire, aqua surge & warm shell amber',
    swatches: ['#061626', '#38bdf8', '#f59e0b'],
  },
  {
    id: 'mewtwo',
    name: 'Mewtwo Psychic',
    category: 'pokemon',
    description: 'Telekinetic lavender, psychic fuchsia & silver aura',
    swatches: ['#140c21', '#c084fc', '#e879f9'],
  },
  {
    id: 'rayquaza',
    name: 'Rayquaza Emerald',
    category: 'pokemon',
    description: 'Sky-pillar emerald scales with gold rings & ruby trim',
    swatches: ['#051510', '#10b981', '#facc15'],
  },
]

const THEME_COOKIE = 'stewling_theme'

export function getThemeById(id: string | null | undefined): ThemeDefinition {
  return THEMES.find((t) => t.id === id) ?? THEMES[0]
}

export function loadThemeFromCookie(): ThemeId {
  if (typeof document === 'undefined') return 'dark'
  const prefix = `${THEME_COOKIE}=`
  for (const part of document.cookie.split(';')) {
    const trimmed = part.trim()
    if (trimmed.startsWith(prefix)) {
      const val = decodeURIComponent(trimmed.slice(prefix.length))
      if (THEMES.some((t) => t.id === val)) {
        return val as ThemeId
      }
    }
  }
  return 'dark'
}

export function saveThemeToCookie(themeId: ThemeId) {
  if (typeof document === 'undefined') return
  const maxAge = 60 * 60 * 24 * 365
  document.cookie = `${THEME_COOKIE}=${encodeURIComponent(themeId)}; Max-Age=${maxAge}; Path=/; SameSite=Lax`
}

export function applyThemeToDocument(themeId: ThemeId) {
  if (typeof document === 'undefined') return
  const def = getThemeById(themeId)
  document.documentElement.setAttribute('data-theme', def.id)
  document.documentElement.style.colorScheme = def.isLight ? 'light' : 'dark'
}
