/**
 * Procedural "Fresh Factory Foil" Mylar normal-map & specular lighting engine.
 * Generates crisp factory-sealed tension creases, subtle corner crinkles,
 * top/bottom crimp pleats, and studio metallic highlights at 60fps with zero
 * external texture downloads.
 */

export interface FoilNormalMap {
  w: number
  h: number
  normals: Float32Array
}

export interface FactoryFoilConfig {
  /** 0..100 — Fresh Factory Foil = 28 */
  crinkle: number
  /** 0..100 — Fresh Factory Foil = 58 */
  shine: number
  /** 0..100 — Fresh Factory Foil = 52 */
  crimp: number
  /** Noise spatial frequency — Fresh Factory Foil = 0.9 */
  freq: number
}

export const FRESH_FACTORY_FOIL_CONFIG: FactoryFoilConfig = {
  crinkle: 28,
  shine: 58,
  crimp: 52,
  freq: 0.9,
}

export function hashStringToSeed(input: string): number {
  let h = 2166136261 >>> 0
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619) >>> 0
  }
  return (h % 9973) + 101
}

function hash2(x: number, y: number, seed: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041)
  n = (n ^ (n >>> 13)) >>> 0
  n = Math.imul(n, 1274126177) >>> 0
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295
}

function valueNoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const xf = x - xi
  const yf = y - yi
  const u = xf * xf * (3 - 2 * xf)
  const v = yf * yf * (3 - 2 * yf)
  const a = hash2(xi, yi, seed)
  const b = hash2(xi + 1, yi, seed)
  const c = hash2(xi, yi + 1, seed)
  const d = hash2(xi + 1, yi + 1, seed)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

function ridgedNoise(x: number, y: number, seed: number): number {
  const n = valueNoise(x, y, seed) * 2 - 1
  const r = 1 - Math.abs(n)
  return r * r
}

const normalMapCache = new Map<string, FoilNormalMap>()

export function getFactoryFoilNormalMap(
  seed: number,
  w = 120,
  h = 204,
  config: FactoryFoilConfig = FRESH_FACTORY_FOIL_CONFIG,
): FoilNormalMap {
  const key = `${seed}:${w}x${h}:${config.freq}:${config.crimp}`
  const existing = normalMapCache.get(key)
  if (existing) return existing

  const heights = new Float32Array(w * h)
  const freqScale = config.freq
  const crimpStrength = config.crimp / 100

  // 7 deterministic organic Mylar tension fold lines
  const creases: Array<{
    cx: number
    cy: number
    ca: number
    sa: number
    width: number
    len: number
    amp: number
  }> = []
  for (let i = 0; i < 7; i++) {
    const angle = (hash2(i, 1, seed) - 0.5) * 1.45 + (i % 2 === 0 ? 0.42 : -0.42)
    const cx = 0.08 + hash2(i, 2, seed) * 0.84
    const cy = 0.06 + hash2(i, 3, seed) * 0.88
    const width = 0.022 + hash2(i, 4, seed) * 0.032
    const len = 0.24 + hash2(i, 5, seed) * 0.42
    const amp = (hash2(i, 6, seed) > 0.45 ? 1 : -1) * (0.28 + hash2(i, 7, seed) * 0.34)
    creases.push({
      cx,
      cy,
      ca: Math.cos(angle),
      sa: Math.sin(angle),
      width,
      len,
      amp,
    })
  }

  for (let y = 0; y < h; y++) {
    const ny = y / (h - 1)
    const topPull = Math.max(0, 1 - ny / 0.2)
    const botPull = Math.max(0, 1 - (1 - ny) / 0.2)
    const endPull = Math.max(topPull, botPull)
    const edgeY = Math.pow(Math.abs(ny - 0.5) * 2, 1.8)

    for (let x = 0; x < w; x++) {
      const nx = x / (w - 1)
      const sideDist = Math.min(nx, 1 - nx)
      const sideCrinkleMask = Math.max(0, 1 - sideDist / 0.24)
      const centerCalm = 0.42 + 0.58 * Math.max(sideCrinkleMask, edgeY)

      // Smooth cylindrical card-stack pillow dome + subtle side card-edge bevels
      const cyl = Math.sin(nx * Math.PI) * 0.55
      const cardEdgeL = Math.exp(-Math.pow((nx - 0.09) / 0.024, 2)) * 0.14
      const cardEdgeR = Math.exp(-Math.pow((nx - 0.91) / 0.024, 2)) * 0.14

      // Long organic Mylar fold lines
      let creaseSum = 0
      for (let i = 0; i < creases.length; i++) {
        const c = creases[i]
        const dx = nx - c.cx
        const dy = ny - c.cy
        const wobble = (valueNoise(nx * 5 + i * 3, ny * 5, seed + 11) - 0.5) * 0.035
        const along = dx * c.ca + dy * c.sa
        const across = -dx * c.sa + dy * c.ca + wobble
        const alongMask = Math.exp(-Math.pow(along / c.len, 2))
        const acrossRidge = Math.exp(-Math.pow(across / c.width, 2))
        creaseSum += acrossRidge * alongMask * c.amp
      }

      // Broad reflective foil planes
      const broadWave =
        (valueNoise(nx * 2.6 * freqScale, ny * 3.4 * freqScale, seed + 53) - 0.5) * 0.48

      // Subtle crumpled edge facets
      const fineCrinkle =
        (ridgedNoise(
          (nx * 6.5 + ny * 2.0) * freqScale,
          (ny * 8.0 - nx * 1.8) * freqScale,
          seed + 89,
        ) -
          0.35) *
        0.36 *
        centerCalm

      // Heat-seal vertical tension pleats fanning inward from top/bottom crimps
      const pleatNoise = valueNoise(nx * 14, ny * 2.5, seed + 29) * 1.5
      const pleats = Math.sin(nx * 44 + pleatNoise) * Math.pow(endPull, 1.8) * 0.24 * crimpStrength

      heights[y * w + x] = cyl + cardEdgeL + cardEdgeR + creaseSum + broadWave + fineCrinkle + pleats
    }
  }

  const normals = new Float32Array(w * h * 2)
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - 1)
    const y1 = Math.min(h - 1, y + 1)
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - 1)
      const x1 = Math.min(w - 1, x + 1)
      const dx = (heights[y * w + x1] - heights[y * w + x0]) * 6.5
      const dy = (heights[y1 * w + x] - heights[y0 * w + x]) * 6.5
      const idx = (y * w + x) * 2
      normals[idx] = dx
      normals[idx + 1] = dy
    }
  }

  const built: FoilNormalMap = { w, h, normals }
  if (normalMapCache.size > 24) {
    const firstKey = normalMapCache.keys().next().value
    if (firstKey) normalMapCache.delete(firstKey)
  }
  normalMapCache.set(key, built)
  return built
}

export function renderFactoryFoilFrame(
  bumpCtx: CanvasRenderingContext2D,
  specCtx: CanvasRenderingContext2D,
  bumpImg: ImageData,
  specImg: ImageData,
  map: FoilNormalMap,
  lx: number,
  ly: number,
  config: FactoryFoilConfig = FRESH_FACTORY_FOIL_CONFIG,
): void {
  const { w, h, normals } = map
  const crinkleNorm = config.crinkle / 100
  const shineNorm = config.shine / 100
  const normalStrength = 0.28 + crinkleNorm * 1.15
  const bumpOpacity = Math.round((0.28 + crinkleNorm * 0.44) * 255)

  const bData = bumpImg.data
  const sData = specImg.data

  const lightX = (lx - 0.5) * 2.1
  const lightY = (ly - 0.5) * 2.1
  const lightZ = 1.25

  const stripX = (lx - 0.5) * 1.4 - 0.25
  const stripY = -0.35
  const stripZ = 1.35

  for (let y = 0; y < h; y++) {
    const py = (y / (h - 1) - 0.5) * 1.6
    for (let x = 0; x < w; x++) {
      const px = (x / (w - 1) - 0.5) * 1.05
      const pIdx = y * w + x
      const nIdx = pIdx * 2

      const nx = -normals[nIdx] * normalStrength
      const ny = -normals[nIdx + 1] * normalStrength
      const nz = 1.0
      const invLen = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz)
      const N_x = nx * invLen
      const N_y = ny * invLen
      const N_z = nz * invLen

      let Lx = lightX - px
      let Ly = lightY - py
      let Lz = lightZ
      const invL = 1 / Math.sqrt(Lx * Lx + Ly * Ly + Lz * Lz)
      Lx *= invL
      Ly *= invL
      Lz *= invL

      let Hx = Lx
      let Hy = Ly
      let Hz = Lz + 1.0
      const invH = 1 / Math.sqrt(Hx * Hx + Hy * Hy + Hz * Hz)
      Hx *= invH
      Hy *= invH
      Hz *= invH

      const ndotl = N_x * Lx + N_y * Ly + N_z * Lz
      const ndoth = Math.max(0, N_x * Hx + N_y * Hy + N_z * Hz)

      let Sx = stripX - px
      let Sy = (stripY - py) * 0.32
      let Sz = stripZ
      const invS = 1 / Math.sqrt(Sx * Sx + Sy * Sy + Sz * Sz)
      Sx *= invS
      Sy *= invS
      Sz *= invS
      const SHx = Sx
      const SHy = Sy
      const SHz = Sz + 1.0
      const invSH = 1 / Math.sqrt(SHx * SHx + SHy * SHy + SHz * SHz)
      const sndoth = Math.max(0, (N_x * SHx + N_y * SHy + N_z * SHz) * invSH)

      const creaseShade = (ndotl - 0.78) * (78 + crinkleNorm * 68)
      const sheenLift = Math.pow(sndoth, 14) * 58 * shineNorm
      const bumpVal = Math.max(66, Math.min(238, 128 + creaseShade + sheenLift))

      const o = pIdx * 4
      bData[o] = bumpVal
      bData[o + 1] = bumpVal
      bData[o + 2] = Math.min(248, bumpVal + 4)
      bData[o + 3] = bumpOpacity

      const crispStreak = Math.pow(sndoth, 28) * 0.52
      const razorGlint = Math.pow(ndoth, 38) * 0.68
      const softGlow = Math.pow(ndoth, 9) * 0.16
      const glint = Math.min(0.88, (crispStreak + razorGlint + softGlow) * shineNorm)
      const gVal = Math.round(glint * 255)
      sData[o] = gVal
      sData[o + 1] = gVal
      sData[o + 2] = Math.min(255, Math.round(gVal * 1.05))
      sData[o + 3] = Math.round(glint * 175)
    }
  }

  bumpCtx.putImageData(bumpImg, 0, 0)
  specCtx.putImageData(specImg, 0, 0)
}

export interface StaticFactoryFoilUrls {
  bumpUrl: string
  specUrl: string
}

const staticVariantCache = new Map<number, StaticFactoryFoilUrls>()

/**
 * Generates a lightweight cached PNG pair (overlay crease bump + screen specular sheen)
 * for shelf and shop packs so 150+ booster packs render with authentic Fresh Factory Foil
 * at zero per-frame JS cost.
 */
export function getStaticFactoryFoilUrls(variantIndex = 0): StaticFactoryFoilUrls | null {
  if (typeof document === 'undefined') return null
  const idx = ((variantIndex % 4) + 4) % 4
  const cached = staticVariantCache.get(idx)
  if (cached) return cached

  const w = 96
  const h = 160
  const seed = 202 + idx * 73
  const map = getFactoryFoilNormalMap(seed, w, h, FRESH_FACTORY_FOIL_CONFIG)

  const bumpCanvas = document.createElement('canvas')
  bumpCanvas.width = w
  bumpCanvas.height = h
  const specCanvas = document.createElement('canvas')
  specCanvas.width = w
  specCanvas.height = h

  const bumpCtx = bumpCanvas.getContext('2d')
  const specCtx = specCanvas.getContext('2d')
  if (!bumpCtx || !specCtx) return null

  const bumpImg = bumpCtx.createImageData(w, h)
  const specImg = specCtx.createImageData(w, h)
  const lx = 0.34 + idx * 0.09
  const ly = 0.28 + (idx % 2) * 0.1
  renderFactoryFoilFrame(bumpCtx, specCtx, bumpImg, specImg, map, lx, ly, FRESH_FACTORY_FOIL_CONFIG)

  const urls: StaticFactoryFoilUrls = {
    bumpUrl: bumpCanvas.toDataURL('image/png'),
    specUrl: specCanvas.toDataURL('image/png'),
  }
  staticVariantCache.set(idx, urls)
  return urls
}
