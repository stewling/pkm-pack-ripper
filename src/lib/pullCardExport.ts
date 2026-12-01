import type { PackCard } from '../types'
import { formatUsdAsGbp } from './currency'
import { formatGbp } from './packPricing'

export interface PullCardReceiptData {
  title: string
  badgeText: string
  subtitle: string
  totalValueUsd: number
  hitsCount: number
  totalCards: number
  costTodayGbp?: number
  bestPull: PackCard
  runnerUps: PackCard[]
}

function loadCorsImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    if (!url.startsWith('/')) {
      img.crossOrigin = 'anonymous'
    }
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = url
  })
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

export async function renderPullCardCanvas(data: PullCardReceiptData): Promise<HTMLCanvasElement> {
  const W = 1080
  const H = 620
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!

  // Deep collector card background
  const bg = ctx.createLinearGradient(0, 0, W, H)
  bg.addColorStop(0, '#0f172a')
  bg.addColorStop(0.55, '#0b1024')
  bg.addColorStop(1, '#190f2e')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)

  // Warm gold & cyan ambient spotlights
  const glow1 = ctx.createRadialGradient(840, 120, 20, 840, 120, 420)
  glow1.addColorStop(0, 'rgba(250, 204, 21, 0.24)')
  glow1.addColorStop(1, 'transparent')
  ctx.fillStyle = glow1
  ctx.fillRect(0, 0, W, H)

  const glow2 = ctx.createRadialGradient(210, 480, 20, 210, 480, 380)
  glow2.addColorStop(0, 'rgba(56, 189, 248, 0.20)')
  glow2.addColorStop(1, 'transparent')
  ctx.fillStyle = glow2
  ctx.fillRect(0, 0, W, H)

  // Outer sleek border
  roundRectPath(ctx, 20, 20, W - 40, H - 40, 28)
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.42)'
  ctx.lineWidth = 2.5
  ctx.stroke()

  // Top branding row
  ctx.fillStyle = '#fde047'
  ctx.font = '800 22px system-ui, -apple-system, sans-serif'
  ctx.fillText('STEWLING PACK RIPPER', 56, 72)

  const dateStr = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
  ctx.fillStyle = '#94a3b8'
  ctx.font = '600 18px system-ui, -apple-system, sans-serif'
  ctx.textAlign = 'right'
  ctx.fillText(dateStr, W - 56, 72)
  ctx.textAlign = 'left'

  // Divider
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(56, 94)
  ctx.lineTo(W - 56, 94)
  ctx.stroke()

  // Left: Featured Best Pull Card Art
  const cardX = 56
  const cardY = 122
  const cardW = 285
  const cardH = 398

  ctx.save()
  roundRectPath(ctx, cardX, cardY, cardW, cardH, 20)
  ctx.clip()

  const cardImg =
    (await loadCorsImage(data.bestPull.imageUrl)) ||
    (await loadCorsImage(data.bestPull.lowImageUrl))

  if (cardImg) {
    ctx.drawImage(cardImg, cardX, cardY, cardW, cardH)
  } else {
    const fb = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH)
    fb.addColorStop(0, '#4c1d95')
    fb.addColorStop(0.6, '#b45309')
    fb.addColorStop(1, '#1e1b4b')
    ctx.fillStyle = fb
    ctx.fillRect(cardX, cardY, cardW, cardH)
    ctx.fillStyle = '#ffffff'
    ctx.font = '800 28px system-ui, sans-serif'
    ctx.fillText(data.bestPull.name.slice(0, 18), cardX + 22, cardY + 200)
    ctx.fillStyle = '#fde047'
    ctx.font = '600 18px system-ui, sans-serif'
    ctx.fillText(data.bestPull.displayRarity, cardX + 22, cardY + 236)
  }
  ctx.restore()

  // Gold card frame
  roundRectPath(ctx, cardX, cardY, cardW, cardH, 20)
  ctx.strokeStyle = data.bestPull.hitTier >= 4 ? '#facc15' : '#38bdf8'
  ctx.lineWidth = 3.5
  ctx.stroke()

  // Right column: Pack Badge, Title, Value & Top Pulls
  const rx = 380

  // Badge pill
  ctx.font = '800 15px system-ui, sans-serif'
  const badgeW = Math.min(620, ctx.measureText(data.badgeText.toUpperCase()).width + 32)
  roundRectPath(ctx, rx, 124, badgeW, 34, 17)
  ctx.fillStyle = 'rgba(250, 204, 21, 0.16)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)'
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.fillStyle = '#fde047'
  ctx.fillText(data.badgeText.toUpperCase(), rx + 16, 146)

  // Title
  ctx.fillStyle = '#f8fafc'
  ctx.font = '800 34px system-ui, sans-serif'
  ctx.fillText(data.title.slice(0, 32), rx, 204)

  ctx.fillStyle = '#94a3b8'
  ctx.font = '500 18px system-ui, sans-serif'
  ctx.fillText(data.subtitle.slice(0, 56), rx, 234)

  // Big Value Stat Card
  roundRectPath(ctx, rx, 258, 644, 114, 18)
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)'
  ctx.lineWidth = 1.5
  ctx.stroke()

  ctx.fillStyle = '#94a3b8'
  ctx.font = '600 15px system-ui, sans-serif'
  ctx.fillText('EST. PULLED VALUE', rx + 24, 290)

  ctx.fillStyle = '#4ade80'
  ctx.font = '900 44px system-ui, sans-serif'
  ctx.fillText(formatUsdAsGbp(data.totalValueUsd), rx + 24, 346)

  ctx.fillStyle = '#94a3b8'
  ctx.font = '600 15px system-ui, sans-serif'
  ctx.fillText('HOLO+ HITS', rx + 340, 290)
  ctx.fillStyle = '#f8fafc'
  ctx.font = '800 34px system-ui, sans-serif'
  ctx.fillText(`${data.hitsCount} / ${data.totalCards}`, rx + 340, 342)

  if (data.costTodayGbp !== undefined && data.costTodayGbp > 0) {
    ctx.fillStyle = '#94a3b8'
    ctx.font = '600 14px system-ui, sans-serif'
    ctx.fillText('PACK COST TODAY', rx + 492, 290)
    ctx.fillStyle = '#fde047'
    ctx.font = '800 24px system-ui, sans-serif'
    ctx.fillText(formatGbp(data.costTodayGbp), rx + 492, 336)
  }

  // Best Pull + Runner-Ups List
  ctx.fillStyle = '#cbd5e1'
  ctx.font = '700 15px system-ui, sans-serif'
  ctx.fillText('TOP PULLS', rx, 412)

  const featuredList = [data.bestPull, ...data.runnerUps.slice(0, 3)]
  featuredList.forEach((c, idx) => {
    const rowY = 442 + idx * 32
    ctx.fillStyle = idx === 0 ? '#fde047' : '#e2e8f0'
    ctx.font = idx === 0 ? '800 18px system-ui, sans-serif' : '600 17px system-ui, sans-serif'
    const label = `${idx + 1}. ${c.name} (${c.displayRarity})`
    ctx.fillText(label.slice(0, 44), rx, rowY)

    ctx.textAlign = 'right'
    ctx.fillStyle = '#4ade80'
    ctx.font = '700 18px system-ui, sans-serif'
    ctx.fillText(
      c.marketPriceUsd !== null ? formatUsdAsGbp(c.marketPriceUsd) : '—',
      W - 56,
      rowY,
    )
    ctx.textAlign = 'left'
  })

  // Footer watermark
  ctx.fillStyle = '#64748b'
  ctx.font = '600 15px system-ui, sans-serif'
  ctx.fillText('Live GBP Market Pricing • 150 Pokémon TCG Sets', 56, H - 42)
  ctx.textAlign = 'right'
  ctx.fillStyle = '#fde047'
  ctx.fillText('Stewling Pack Ripper', W - 56, H - 42)
  ctx.textAlign = 'left'

  return canvas
}

export async function downloadPullCardPng(
  data: PullCardReceiptData,
  filename = 'stewling-pull-card.png',
): Promise<void> {
  const canvas = await renderPullCardCanvas(data)
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png'),
  )
  if (!blob) return
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
}

export async function copyPullCardPng(data: PullCardReceiptData): Promise<boolean> {
  try {
    if (!navigator.clipboard || typeof ClipboardItem === 'undefined') return false
    const canvas = await renderPullCardCanvas(data)
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png'),
    )
    if (!blob) return false
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
    return true
  } catch {
    return false
  }
}
