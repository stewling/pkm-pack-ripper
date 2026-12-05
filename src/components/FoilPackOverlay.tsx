import React, { useEffect, useMemo, useRef } from 'react'
import {
  FRESH_FACTORY_FOIL_CONFIG,
  getFactoryFoilNormalMap,
  hashStringToSeed,
  renderFactoryFoilFrame,
} from '../lib/foilNormalMap'

interface FoilPackOverlayProps {
  /** Unique pack/set key used to generate deterministic organic Mylar tension creases */
  seedKey: string
  /** Normalized 0..1 pointer/light X */
  lightX: number
  /** Normalized 0..1 pointer/light Y */
  lightY: number
  /** True while user is actively hovering/tilting or dragging the pack */
  isPointerActive: boolean
  /** Disable subtle idle sweep once ripped open */
  paused?: boolean
  /** Show subtle vertical fluted crimp shimmer bars (top/bottom) */
  showCrimpBars?: boolean
  /** Extra prismatic shimmer strength for signature Stewling / God packs */
  holoBoost?: number
}

const CANVAS_W = 120
const CANVAS_H = 204

/**
 * Interactive 3D "Fresh Factory Foil" Mylar overlay for the large rip-stage booster pack.
 * Renders subtle procedural tension creases, crimp pleats, and razor-sharp chrome reflections
 * that track pointer tilt at 60fps (with a soft ambient light sweep when idle).
 */
export const FoilPackOverlay: React.FC<FoilPackOverlayProps> = ({
  seedKey,
  lightX,
  lightY,
  isPointerActive,
  paused = false,
  showCrimpBars = true,
  holoBoost = 1,
}) => {
  const bumpCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const specCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const imgBuffersRef = useRef<{ bump: ImageData; spec: ImageData } | null>(null)
  const pointerRef = useRef({ x: lightX, y: lightY, active: isPointerActive })

  pointerRef.current.x = lightX
  pointerRef.current.y = lightY
  pointerRef.current.active = isPointerActive

  const normalMap = useMemo(() => {
    const seed = hashStringToSeed(seedKey)
    return getFactoryFoilNormalMap(seed, CANVAS_W, CANVAS_H, FRESH_FACTORY_FOIL_CONFIG)
  }, [seedKey])

  // Render immediately whenever pointer light coordinates move
  useEffect(() => {
    const bumpCanvas = bumpCanvasRef.current
    const specCanvas = specCanvasRef.current
    if (!bumpCanvas || !specCanvas) return
    const bumpCtx = bumpCanvas.getContext('2d')
    const specCtx = specCanvas.getContext('2d')
    if (!bumpCtx || !specCtx) return

    if (!imgBuffersRef.current) {
      imgBuffersRef.current = {
        bump: bumpCtx.createImageData(CANVAS_W, CANVAS_H),
        spec: specCtx.createImageData(CANVAS_W, CANVAS_H),
      }
    }

    renderFactoryFoilFrame(
      bumpCtx,
      specCtx,
      imgBuffersRef.current.bump,
      imgBuffersRef.current.spec,
      normalMap,
      lightX,
      lightY,
      FRESH_FACTORY_FOIL_CONFIG,
    )
  }, [normalMap, lightX, lightY])

  // Gentle ambient studio light sweep while idle so the Fresh Factory Foil subtly breathes
  useEffect(() => {
    if (paused) return
    let rafId = 0
    let lastDraw = 0

    const loop = (t: number) => {
      if (!pointerRef.current.active && t - lastDraw > 48) {
        lastDraw = t
        const bumpCanvas = bumpCanvasRef.current
        const specCanvas = specCanvasRef.current
        if (bumpCanvas && specCanvas && imgBuffersRef.current) {
          const bumpCtx = bumpCanvas.getContext('2d')
          const specCtx = specCanvas.getContext('2d')
          if (bumpCtx && specCtx) {
            const phase = t * 0.00095
            const sx = 0.5 + Math.sin(phase) * 0.34
            const sy = 0.38 + Math.cos(phase * 0.7) * 0.18
            renderFactoryFoilFrame(
              bumpCtx,
              specCtx,
              imgBuffersRef.current.bump,
              imgBuffersRef.current.spec,
              normalMap,
              sx,
              sy,
              FRESH_FACTORY_FOIL_CONFIG,
            )
          }
        }
      }
      rafId = window.requestAnimationFrame(loop)
    }

    rafId = window.requestAnimationFrame(loop)
    return () => window.cancelAnimationFrame(rafId)
  }, [normalMap, paused])

  const holoOpacity = Math.min(0.32, 0.14 * holoBoost)

  return (
    <div className="factory-foil-overlay" aria-hidden="true">
      <canvas
        ref={bumpCanvasRef}
        width={CANVAS_W}
        height={CANVAS_H}
        className="factory-foil-bump-canvas"
      />
      <canvas
        ref={specCanvasRef}
        width={CANVAS_W}
        height={CANVAS_H}
        className="factory-foil-spec-canvas"
      />
      <div
        className="factory-foil-holo-sheen"
        style={{
          opacity: holoOpacity,
          backgroundPosition: `${(lightX * 100).toFixed(1)}% ${(lightY * 100).toFixed(1)}%`,
        }}
      />
      {showCrimpBars && (
        <>
          <div className="factory-foil-crimp-bar is-top" />
          <div className="factory-foil-crimp-bar is-bottom" />
        </>
      )}
    </div>
  )
}
