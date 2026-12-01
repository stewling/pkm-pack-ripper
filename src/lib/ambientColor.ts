import type { BoosterSetOption } from './seriesCatalog'
import type { PackCard } from '../types'

export interface AmbientPalette {
  primary: string
  secondary: string
  opacity: number
}

export type CardHoloStyle = 'cosmos' | 'etched-sir' | 'gold-hyper' | 'standard'

const imagePaletteCache = new Map<string, AmbientPalette>()

function rgbToRgba(r: number, g: number, b: number, alpha: number): string {
  return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${alpha})`
}

function rgbSaturation(r: number, g: number, b: number): number {
  const max = Math.max(r, g, b) / 255
  const min = Math.min(r, g, b) / 255
  if (max === min) return 0
  const l = (max + min) / 2
  const d = max - min
  return l > 0.5 ? d / (2 - max - min) : d / (max + min)
}

function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.replace('#', '').trim()
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ]
  }
  if (clean.length === 6) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ]
  }
  return null
}

/**
 * Extracts two vivid accent colors from a same-origin cached pack artwork image.
 */
export async function extractPackArtworkAmbient(src?: string): Promise<AmbientPalette | null> {
  if (!src || !src.startsWith('/')) return null
  const cached = imagePaletteCache.get(src)
  if (cached) return cached

  return new Promise((resolve) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => {
      try {
        const size = 24
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        if (!ctx) {
          resolve(null)
          return
        }
        ctx.drawImage(img, 0, 0, size, size)
        const data = ctx.getImageData(0, 0, size, size).data

        const buckets = new Map<
          string,
          { r: number; g: number; b: number; weight: number }
        >()

        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3]
          if (a < 180) continue
          const r = data[i]
          const g = data[i + 1]
          const b = data[i + 2]
          const lum = 0.299 * r + 0.587 * g + 0.114 * b
          if (lum < 36 || lum > 236) continue
          const sat = rgbSaturation(r, g, b)
          if (sat < 0.24) continue

          // Quantize to 32-step color bins to cluster dominant hues cleanly
          const key = `${r >> 5}-${g >> 5}-${b >> 5}`
          const weight = 0.5 + sat * 2.2
          const prev = buckets.get(key)
          if (prev) {
            prev.r += r * weight
            prev.g += g * weight
            prev.b += b * weight
            prev.weight += weight
          } else {
            buckets.set(key, { r: r * weight, g: g * weight, b: b * weight, weight })
          }
        }

        const sorted = Array.from(buckets.values()).sort((a, b) => b.weight - a.weight)
        if (sorted.length === 0) {
          resolve(null)
          return
        }

        const first = sorted[0]
        const r1 = first.r / first.weight
        const g1 = first.g / first.weight
        const b1 = first.b / first.weight

        // Pick a second color visually distinct from the first
        let second = sorted[1] ?? first
        for (let i = 1; i < sorted.length; i++) {
          const cand = sorted[i]
          const cr = cand.r / cand.weight
          const cg = cand.g / cand.weight
          const cb = cand.b / cand.weight
          const dist = Math.hypot(cr - r1, cg - g1, cb - b1)
          if (dist > 75) {
            second = cand
            break
          }
        }

        const r2 = second.r / second.weight
        const g2 = second.g / second.weight
        const b2 = second.b / second.weight

        const palette: AmbientPalette = {
          primary: rgbToRgba(r1, g1, b1, 0.54),
          secondary: rgbToRgba(r2, g2, b2, 0.36),
          opacity: 1,
        }
        imagePaletteCache.set(src, palette)
        resolve(palette)
      } catch {
        resolve(null)
      }
    }
    img.onerror = () => resolve(null)
    img.src = src
  })
}

export function getPackFallbackAmbient(setOption: BoosterSetOption): AmbientPalette {
  if (setOption.id === 'stewling-god') {
    return {
      primary: 'rgba(245, 158, 11, 0.56)',
      secondary: 'rgba(168, 85, 247, 0.42)',
      opacity: 1,
    }
  }
  if (setOption.id === 'stewling') {
    return {
      primary: 'rgba(56, 189, 248, 0.50)',
      secondary: 'rgba(250, 204, 21, 0.34)',
      opacity: 1,
    }
  }
  const rgb1 = setOption.accentPrimary ? hexToRgb(setOption.accentPrimary) : null
  const rgb2 = setOption.accentSecondary ? hexToRgb(setOption.accentSecondary) : null
  if (rgb1) {
    return {
      primary: rgbToRgba(rgb1[0], rgb1[1], rgb1[2], 0.48),
      secondary: rgb2 ? rgbToRgba(rgb2[0], rgb2[1], rgb2[2], 0.34) : 'rgba(99, 102, 241, 0.30)',
      opacity: 1,
    }
  }
  return {
    primary: 'rgba(56, 189, 248, 0.42)',
    secondary: 'rgba(139, 92, 246, 0.30)',
    opacity: 1,
  }
}

const TYPE_RGB: Record<string, [number, number, number]> = {
  fire: [249, 115, 22],
  water: [56, 189, 248],
  grass: [34, 197, 94],
  lightning: [250, 204, 21],
  psychic: [192, 132, 252],
  fighting: [234, 88, 12],
  darkness: [99, 102, 241],
  metal: [148, 163, 184],
  dragon: [234, 179, 8],
  fairy: [244, 114, 182],
  colorless: [186, 230, 253],
}

export function getCardAmbientPalette(card: PackCard, isRevealed: boolean): AmbientPalette {
  const primaryType = card.types?.[0]?.toLowerCase() ?? ''
  let rgb = TYPE_RGB[primaryType]

  // Fallback smart tinting from card name / rarity if type is absent (e.g. Trainer/Energy)
  if (!rgb) {
    const lower = `${card.name} ${card.displayRarity}`.toLowerCase()
    if (lower.includes('fire') || lower.includes('charizard')) rgb = TYPE_RGB.fire
    else if (lower.includes('water') || lower.includes('blastoise')) rgb = TYPE_RGB.water
    else if (lower.includes('grass') || lower.includes('venusaur')) rgb = TYPE_RGB.grass
    else if (lower.includes('lightning') || lower.includes('pikachu')) rgb = TYPE_RGB.lightning
    else if (lower.includes('psychic') || lower.includes('mew')) rgb = TYPE_RGB.psychic
    else if (lower.includes('dark') || lower.includes('umbreon')) rgb = TYPE_RGB.darkness
    else if (card.hitTier >= 4) rgb = [250, 204, 21]
    else if (card.hitTier === 3) rgb = [217, 70, 239]
    else rgb = [56, 189, 248]
  }

  const baseAlpha = !isRevealed
    ? 0.26
    : card.hitTier === 4
      ? 0.62
      : card.hitTier === 3
        ? 0.50
        : card.hitTier === 2
          ? 0.38
          : 0.26

  const secondary =
    card.hitTier >= 4
      ? 'rgba(250, 204, 21, 0.46)'
      : card.hitTier === 3
        ? 'rgba(232, 121, 249, 0.38)'
        : card.hitTier === 2
          ? 'rgba(56, 189, 248, 0.30)'
          : 'rgba(56, 189, 248, 0.16)'

  return {
    primary: rgbToRgba(rgb[0], rgb[1], rgb[2], baseAlpha),
    secondary,
    opacity: 1,
  }
}

const COSMOS_SET_PREFIXES = [
  'base',
  'gym',
  'neo',
  'lc',
  'ecard',
  'ex',
  'dp',
  'pl',
  'hgss',
  'col',
  'pop',
  'mc',
  'tt',
  'gm',
  'cel25',
  '30th',
  'fp',
]

export function getCardHoloStyle(card: PackCard): CardHoloStyle {
  if (card.finish === 'normal') return 'standard'

  const lowerRarity = `${card.displayRarity} ${card.rarity}`.toLowerCase()
  if (
    card.finish === 'hyper-rare' ||
    lowerRarity.includes('hyper') ||
    lowerRarity.includes('gold') ||
    lowerRarity.includes('secret') ||
    lowerRarity.includes('star') ||
    lowerRarity.includes('shining')
  ) {
    return 'gold-hyper'
  }

  if (
    card.finish === 'special-illustration-rare' ||
    card.finish === 'illustration-rare' ||
    card.finish === 'ultra-rare' ||
    lowerRarity.includes('illustration') ||
    lowerRarity.includes('full art') ||
    lowerRarity.includes('alt') ||
    lowerRarity.includes('sir')
  ) {
    return 'etched-sir'
  }

  const sid = card.setId.toLowerCase()
  if (
    (card.finish === 'holo' || card.finish === 'double-rare') &&
    (COSMOS_SET_PREFIXES.some((p) => sid.startsWith(p)) ||
      lowerRarity.includes('cosmos') ||
      lowerRarity.includes('confetti') ||
      lowerRarity.includes('sequins') ||
      lowerRarity.includes('pumpkin'))
  ) {
    return 'cosmos'
  }

  return 'standard'
}
