import React, { useRef, useState } from 'react'
import { ArrowLeft, Scissors, Sparkles } from 'lucide-react'
import { soundEngine } from '../lib/sound'
import type { BoosterSetOption } from '../lib/seriesCatalog'
import type { PackTrickMode } from '../types'

interface FoilBoosterPackProps {
  setOption: BoosterSetOption
  ready: boolean
  loadingText?: string
  trickMode: PackTrickMode
  onRipComplete: () => void
  onBackToSelector: () => void
}

interface TearSpark {
  id: number
  x: number
  y: number
  dx: number
  dy: number
}

export const FoilBoosterPack: React.FC<FoilBoosterPackProps> = ({
  setOption,
  ready,
  loadingText,
  trickMode,
  onRipComplete,
  onBackToSelector,
}) => {
  const packRef = useRef<HTMLDivElement>(null)
  const tearZoneRef = useRef<HTMLDivElement>(null)
  const draggingRef = useRef(false)
  const startSideRef = useRef<'left' | 'right'>('left')
  const startXRef = useRef(0)
  const sparkIdRef = useRef(0)
  const lastSparkProgressRef = useRef(0)

  const [ripProgress, setRipProgress] = useState(0)
  const [tearDirection, setTearDirection] = useState<'ltr' | 'rtl'>('ltr')
  const [isDragging, setIsDragging] = useState(false)
  const [isRipped, setIsRipped] = useState(false)
  const [sparks, setSparks] = useState<TearSpark[]>([])
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, px: 50, py: 40 })
  const [hintShake, setHintShake] = useState(false)

  const isStewling = setOption.id === 'stewling'

  const spawnSparks = (normX: number) => {
    const created: TearSpark[] = Array.from({ length: 3 }, () => {
      sparkIdRef.current += 1
      return {
        id: sparkIdRef.current,
        x: normX * 100,
        y: 50 + (Math.random() - 0.5) * 24,
        dx: (Math.random() - 0.5) * 44,
        dy: -16 - Math.random() * 34,
      }
    })
    setSparks((prev) => [...prev.slice(-14), ...created])
  }

  const triggerCompleteRip = () => {
    if (isRipped) return
    draggingRef.current = false
    setIsDragging(false)
    setRipProgress(1)
    setIsRipped(true)
    soundEngine.playRipSnap()
    window.setTimeout(() => {
      onRipComplete()
    }, 680)
  }

  const handlePackPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDragging || isRipped || !packRef.current) return
    const rect = packRef.current.getBoundingClientRect()
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
    setTilt({
      rx: (0.5 - y) * 14,
      ry: (x - 0.5) * 18,
      px: x * 100,
      py: y * 100,
    })
  }

  const handlePackPointerLeave = () => {
    if (isDragging) return
    setTilt({ rx: 0, ry: 0, px: 50, py: 40 })
  }

  const handleTearPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!ready || isRipped || !tearZoneRef.current) return
    e.stopPropagation()
    const rect = tearZoneRef.current.getBoundingClientRect()
    const relX = (e.clientX - rect.left) / rect.width
    const fromRight = relX > 0.62

    draggingRef.current = true
    startSideRef.current = fromRight ? 'right' : 'left'
    startXRef.current = e.clientX
    setTearDirection(fromRight ? 'rtl' : 'ltr')
    setIsDragging(true)
    setTilt({ rx: 0, ry: 0, px: relX * 100, py: 18 })
    e.currentTarget.setPointerCapture(e.pointerId)
    soundEngine.playFoilCrinkle(0.4)
  }

  const handleTearPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || isRipped || !tearZoneRef.current) return
    e.stopPropagation()
    const rect = tearZoneRef.current.getBoundingClientRect()
    const travelWidth = rect.width * 0.82

    let rawProgress: number
    if (startSideRef.current === 'left') {
      const distFromStart = e.clientX - startXRef.current
      const posProgress = (e.clientX - rect.left) / rect.width
      rawProgress = Math.max(distFromStart / travelWidth, posProgress - 0.08)
    } else {
      const distFromStart = startXRef.current - e.clientX
      const posProgress = (rect.right - e.clientX) / rect.width
      rawProgress = Math.max(distFromStart / travelWidth, posProgress - 0.08)
    }

    const clamped = Math.max(0, Math.min(1, rawProgress))
    setRipProgress((prev) => {
      const next = Math.max(prev * 0.92, clamped)
      if (Math.abs(next - lastSparkProgressRef.current) > 0.06) {
        lastSparkProgressRef.current = next
        const normX = startSideRef.current === 'left' ? next : 1 - next
        spawnSparks(normX)
        soundEngine.playFoilCrinkle(0.45 + next * 0.55)
      }
      return next
    })

    if (clamped >= 0.82) {
      triggerCompleteRip()
    }
  }

  const handleTearPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return
    draggingRef.current = false
    setIsDragging(false)
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    if (!isRipped && ripProgress < 0.82) {
      setRipProgress(0)
      lastSparkProgressRef.current = 0
      setHintShake(true)
      window.setTimeout(() => setHintShake(false), 500)
    }
  }

  const handleBodyClick = () => {
    if (!ready || isRipped) return
    setHintShake(true)
    soundEngine.playFoilCrinkle(0.25)
    window.setTimeout(() => setHintShake(false), 520)
  }

  const topPeelAngle =
    tearDirection === 'ltr' ? -(ripProgress * 22) : ripProgress * 22
  const topPeelLift = -(ripProgress * 18)
  const topPeelShiftX =
    tearDirection === 'ltr' ? ripProgress * 14 : -(ripProgress * 14)

  const packStyle = {
    '--pack-rx': `${tilt.rx}deg`,
    '--pack-ry': `${tilt.ry}deg`,
    '--pack-px': `${tilt.px}%`,
    '--pack-py': `${tilt.py}%`,
    '--rip': ripProgress,
    '--top-peel-rot': `${topPeelAngle}deg`,
    '--top-peel-y': `${topPeelLift}px`,
    '--top-peel-x': `${topPeelShiftX}px`,
    '--series-foil-bg': setOption.foilBg,
    '--series-accent': setOption.accentPrimary,
  } as React.CSSProperties

  const handleLeftPercent =
    tearDirection === 'ltr'
      ? Math.max(4, Math.min(96, ripProgress * 92 + 4))
      : Math.max(4, Math.min(96, (1 - ripProgress) * 92 + 4))

  return (
    <div className="booster-stage">
      {/* Top context bar with Back to All Sets button */}
      <div className="booster-context-bar">
        <button
          type="button"
          className="btn-ghost back-series-btn"
          onClick={onBackToSelector}
          disabled={isRipped}
        >
          <ArrowLeft size={15} />
          All Booster Sets
        </button>

        <div className="active-series-pill">
          {setOption.symbolUrl ? (
            <img src={setOption.symbolUrl} alt="" className="active-set-sym" />
          ) : (
            <Sparkles size={13} />
          )}
          <span>{setOption.name}</span>
          <small>
            {isStewling
              ? setOption.years
              : `${setOption.seriesName} • ${setOption.cardCount} cards`}
          </small>
        </div>
      </div>

      <div
        ref={packRef}
        className={`foil-pack ${isStewling ? 'foil-pack-stewling' : 'foil-pack-official'} ${isDragging ? 'is-dragging' : ''} ${isRipped ? 'is-ripped' : ''} ${!ready ? 'is-loading' : ''} ${hintShake ? 'hint-shake' : ''}`}
        style={packStyle}
        onPointerMove={handlePackPointerMove}
        onPointerLeave={handlePackPointerLeave}
      >
        {/* Inner cards peeking out as the foil rips open */}
        <div className="foil-pack-inner-peek" aria-hidden="true">
          <div className="peek-card peek-card-3" />
          <div className="peek-card peek-card-2" />
          <div className="peek-card peek-card-1">
            <span className="peek-card-edge-mark">POKÉMON TCG</span>
          </div>
        </div>

        {/* Removable Top Foil Strip (Crimped Metallic Header) */}
        <div
          className={`foil-pack-top-strip ${isRipped ? `fly-away-${tearDirection}` : ''}`}
        >
          <div className="foil-crimp foil-crimp-top" />
          <div className="foil-top-band">
            <span className="foil-top-micro">
              {isStewling ? 'AUTHENTIC COLLECTOR FOIL' : setOption.seriesName.toUpperCase()}
            </span>
            <span className="foil-top-series">
              {isStewling ? 'SERIES Ω' : setOption.id.toUpperCase()}
            </span>
          </div>
          <div className="foil-sheen-layer" />
        </div>

        {/* Interactive Swipe-to-Rip Tear Seam */}
        <div
          ref={tearZoneRef}
          className={`foil-tear-zone ${!ready ? 'disabled' : ''}`}
          role="slider"
          aria-label={`Swipe across the top of the ${setOption.name} booster pack to rip it open`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(ripProgress * 100)}
          tabIndex={ready ? 0 : -1}
          onPointerDown={handleTearPointerDown}
          onPointerMove={handleTearPointerMove}
          onPointerUp={handleTearPointerUp}
          onPointerCancel={handleTearPointerUp}
          onKeyDown={(e) => {
            if (!ready || isRipped) return
            if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
              e.preventDefault()
              triggerCompleteRip()
            }
          }}
        >
          <div className="foil-perforation" />

          <div
            className={`foil-tear-slit dir-${tearDirection}`}
            style={{ width: `${ripProgress * 100}%` }}
          />

          {sparks.map((s) => (
            <span
              key={s.id}
              className="tear-spark"
              style={
                {
                  left: `${s.x}%`,
                  top: `${s.y}%`,
                  '--dx': `${s.dx}px`,
                  '--dy': `${s.dy}px`,
                } as React.CSSProperties
              }
            />
          ))}

          {!isRipped && ready && (
            <div
              className={`foil-tear-handle ${isDragging ? 'active' : ''}`}
              style={{ left: `${handleLeftPercent}%` }}
            >
              <Scissors size={14} />
            </div>
          )}

          {!isRipped && ready && ripProgress < 0.12 && (
            <div className="foil-swipe-pill">
              <span>SWIPE ACROSS TO RIP</span>
              <span className="swipe-chevrons">»</span>
            </div>
          )}
        </div>

        {/* Main Foil Booster Body */}
        <div className="foil-pack-body" onClick={handleBodyClick}>
          <div className="foil-pattern-layer" aria-hidden="true" />
          <div className="foil-holo-layer" aria-hidden="true" />
          <div className="foil-pillow-highlights" aria-hidden="true" />

          {isStewling ? (
            <>
              <div className="pack-art-header">
                <span className="pack-edition-pill">
                  <Sparkles size={11} />
                  ALL-ERA LIVE POOL
                </span>
              </div>

              <div className="pack-art-emblem" aria-hidden="true">
                <svg viewBox="0 0 220 220" className="pack-emblem-svg">
                  <defs>
                    <radialGradient id="stewlingGlow" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#fff7b0" stopOpacity="0.95" />
                      <stop offset="40%" stopColor="#fbbf24" stopOpacity="0.45" />
                      <stop offset="75%" stopColor="#38bdf8" stopOpacity="0.18" />
                      <stop offset="100%" stopColor="#1e1b4b" stopOpacity="0" />
                    </radialGradient>
                    <linearGradient id="goldFoil" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#fef08a" />
                      <stop offset="35%" stopColor="#f59e0b" />
                      <stop offset="70%" stopColor="#fde047" />
                      <stop offset="100%" stopColor="#b45309" />
                    </linearGradient>
                    <linearGradient id="crimsonFoil" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#fb7185" />
                      <stop offset="50%" stopColor="#dc2626" />
                      <stop offset="100%" stopColor="#7f1d1d" />
                    </linearGradient>
                    <linearGradient id="silverFoil" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#ffffff" />
                      <stop offset="50%" stopColor="#cbd5e1" />
                      <stop offset="100%" stopColor="#64748b" />
                    </linearGradient>
                  </defs>

                  <circle cx="110" cy="110" r="102" fill="url(#stewlingGlow)" />
                  <g stroke="url(#goldFoil)" strokeWidth="1.5" opacity="0.55">
                    <circle cx="110" cy="110" r="84" fill="none" strokeDasharray="6 6" />
                    <circle cx="110" cy="110" r="68" fill="none" opacity="0.7" />
                  </g>

                  <polygon
                    points="110,12 122,42 112,42 120,64 98,38 108,38"
                    fill="url(#goldFoil)"
                    opacity="0.9"
                  />
                  <polygon
                    points="110,208 98,178 108,178 100,156 122,182 112,182"
                    fill="url(#goldFoil)"
                    opacity="0.9"
                  />
                  <polygon
                    points="16,110 46,98 46,108 68,100 42,122 42,112"
                    fill="#38bdf8"
                    opacity="0.85"
                  />
                  <polygon
                    points="204,110 174,122 174,112 152,120 178,98 178,108"
                    fill="#38bdf8"
                    opacity="0.85"
                  />

                  <circle cx="110" cy="110" r="52" fill="#0f172a" stroke="url(#goldFoil)" strokeWidth="4" />
                  <path d="M 60 110 A 50 50 0 0 1 160 110 Z" fill="url(#crimsonFoil)" />
                  <path d="M 60 110 A 50 50 0 0 0 160 110 Z" fill="url(#silverFoil)" />
                  <rect x="58" y="103" width="104" height="14" fill="#0f172a" />
                  <circle cx="110" cy="110" r="18" fill="#0f172a" stroke="url(#goldFoil)" strokeWidth="3" />
                  <circle cx="110" cy="110" r="10" fill="#fef08a" />
                  <circle cx="106" cy="106" r="3.5" fill="#ffffff" opacity="0.9" />
                </svg>
              </div>

              <div className="pack-title-block">
                <div className="pack-brand-stewling">STEWLING</div>
                <div className="pack-brand-sub-ribbon">
                  <span>POKEMON CARD</span>
                  <span>BOOSTER PACK</span>
                </div>
              </div>
            </>
          ) : (
            <div className="dynamic-set-pack-face">
              {/* Top chase card from this exact set as full-bleed foil background */}
              {setOption.featuredCardImageUrl && (
                <div className="dynamic-set-art-backdrop" aria-hidden="true">
                  <img
                    src={setOption.featuredCardImageUrl}
                    alt=""
                    className="dynamic-set-art-bg-img"
                    draggable={false}
                  />
                  <div className="dynamic-set-art-vignette" />
                </div>
              )}

              <div className="dynamic-set-pack-header">
                <span className="pack-edition-pill">
                  {setOption.symbolUrl && (
                    <img src={setOption.symbolUrl} alt="" className="pack-pill-sym" />
                  )}
                  {setOption.seriesName.toUpperCase()}
                </span>
              </div>

              <div className="dynamic-set-logo-center">
                {setOption.logoUrl ? (
                  <img
                    src={setOption.logoUrl}
                    alt={`${setOption.name} official logo`}
                    className="dynamic-set-logo-img"
                    draggable={false}
                  />
                ) : (
                  <div className="dynamic-set-embossed-title">{setOption.name}</div>
                )}
              </div>

              {setOption.officialPackArtUrl && (
                <div
                  className="full-pack-real-foil-badge"
                  title={`Official ${setOption.name} booster pack front`}
                >
                  <div className="real-pack-mini-crimp" />
                  <img
                    src={setOption.officialPackArtUrl}
                    alt={`${setOption.name} actual booster pack front`}
                    draggable={false}
                  />
                  <div className="real-pack-mini-crimp" />
                </div>
              )}

              <div className="dynamic-set-name-ribbon">
                <span>{setOption.name.toUpperCase()}</span>
                <small>BOOSTER PACK • SET ONLY</small>
              </div>
            </div>
          )}

          <div className="pack-art-footer">
            <div className="pack-spec-tag">
              <strong>10</strong> ADDITIONAL GAME CARDS + <strong>1</strong> BASIC ENERGY
            </div>
            <div className="pack-footer-meta">
              <span>{isStewling ? 'STANDARD BOOSTER' : setOption.name.toUpperCase()}</span>
              <span className="pack-dot">•</span>
              <span>{trickMode === 'modern' ? '1-FROM-BACK TRICK' : '4-FROM-BACK TRICK'}</span>
            </div>
          </div>

          <div className="foil-crimp foil-crimp-bottom" />
        </div>
      </div>

      <div className="booster-stage-caption">
        {!ready ? (
          <div className="pack-loading-pill">
            <span className="spinner-dot" />
            <span>{loadingText || `Sealing ${setOption.name} booster pack…`}</span>
          </div>
        ) : isRipped ? (
          <div className="pack-status-pill success">
            Ripped open! Performing the Pokémon Card Pack Trick…
          </div>
        ) : (
          <div className="pack-status-pill">
            Drag or swipe across the top tear seam to rip open your {setOption.name} pack
          </div>
        )}
      </div>
    </div>
  )
}
