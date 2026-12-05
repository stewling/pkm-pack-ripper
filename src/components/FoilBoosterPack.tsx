import React, { useRef, useState } from 'react'
import { ArrowLeft, Sparkles } from 'lucide-react'
import { soundEngine } from '../lib/sound'
import { getPackRuleProfile } from '../lib/packRules'
import type { BoosterSetOption } from '../lib/seriesCatalog'
import type { PackTrickMode } from '../types'
import { FoilPackOverlay } from './FoilPackOverlay'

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
  rot: number
  size: number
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
  const [isTearHover, setIsTearHover] = useState(false)
  const [isRipped, setIsRipped] = useState(false)
  const [sparks, setSparks] = useState<TearSpark[]>([])
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, px: 50, py: 40 })
  const [isHovering, setIsHovering] = useState(false)
  const [hintShake, setHintShake] = useState(false)

  const isStewlingGod = setOption.id === 'stewling-god'
  const isStewling = setOption.id === 'stewling' || isStewlingGod

  const spawnSparks = (normX: number) => {
    const created: TearSpark[] = Array.from({ length: 4 }, () => {
      sparkIdRef.current += 1
      return {
        id: sparkIdRef.current,
        x: normX * 100,
        y: 50 + (Math.random() - 0.5) * 18,
        dx: (Math.random() - 0.5) * 56,
        dy: -18 - Math.random() * 42,
        rot: Math.round((Math.random() - 0.5) * 260),
        size: 4 + Math.random() * 5,
      }
    })
    setSparks((prev) => [...prev.slice(-18), ...created])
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
    setIsHovering(true)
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
    setIsHovering(false)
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
    soundEngine.playFoilCrinkle(0.45)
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
      rawProgress = Math.max(distFromStart / travelWidth, posProgress - 0.06)
    } else {
      const distFromStart = startXRef.current - e.clientX
      const posProgress = (rect.right - e.clientX) / rect.width
      rawProgress = Math.max(distFromStart / travelWidth, posProgress - 0.06)
    }

    const clamped = Math.max(0, Math.min(1, rawProgress))
    setRipProgress((prev) => {
      const next = Math.max(prev * 0.94, clamped)
      if (Math.abs(next - lastSparkProgressRef.current) > 0.045) {
        lastSparkProgressRef.current = next
        const normX = startSideRef.current === 'left' ? next : 1 - next
        spawnSparks(normX)
        soundEngine.playFoilCrinkle(0.48 + next * 0.52)
      }
      return next
    })

    if (clamped >= 0.84) {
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
    if (!isRipped && ripProgress < 0.84) {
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

  // Realistic hinge peel: top strip anchors at the untorn side and curls up from the torn side!
  const topPeelAngle =
    tearDirection === 'ltr' ? ripProgress * 18 : -(ripProgress * 18)
  const topPeelLift = -(ripProgress * 20)
  const topPeelShiftX =
    tearDirection === 'ltr' ? ripProgress * 10 : -(ripProgress * 10)
  const topPeelSkew =
    tearDirection === 'ltr' ? -(ripProgress * 7) : ripProgress * 7

  // Subtle physical tension tilt on the pack body while pulling
  const tensionRot = isDragging
    ? (tearDirection === 'ltr' ? -1 : 1) * (0.8 + ripProgress * 1.8)
    : 0

  const packStyle = {
    '--pack-rx': `${tilt.rx}deg`,
    '--pack-ry': `${tilt.ry}deg`,
    '--pack-px': `${tilt.px}%`,
    '--pack-py': `${tilt.py}%`,
    '--rip': ripProgress,
    '--top-peel-rot': `${topPeelAngle}deg`,
    '--top-peel-y': `${topPeelLift}px`,
    '--top-peel-x': `${topPeelShiftX}px`,
    '--top-peel-skew': `${topPeelSkew}deg`,
    '--tension-rot': `${tensionRot}deg`,
    '--series-foil-bg': setOption.foilBg,
    '--series-accent': setOption.accentPrimary,
  } as React.CSSProperties

  const tearHeadPercent =
    tearDirection === 'ltr'
      ? Math.max(0, Math.min(100, ripProgress * 100))
      : Math.max(0, Math.min(100, (1 - ripProgress) * 100))

  const tearGapPx = Math.round(ripProgress * 22)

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

      {/* Official Set Logo Positioned Above the Pack Front */}
      {!isStewling && (
        <div className="full-pack-above-logo">
          {setOption.logoUrl ? (
            <img
              src={setOption.logoUrl}
              alt={`${setOption.name} official logo`}
              className="full-pack-above-logo-img"
              draggable={false}
            />
          ) : (
            <div className="full-pack-above-text-logo">{setOption.name}</div>
          )}
        </div>
      )}

      <div
        ref={packRef}
        className={`foil-pack ${isStewling ? 'foil-pack-stewling' : 'foil-pack-official'} ${isStewlingGod ? 'foil-pack-stewling-god' : ''} ${isDragging ? 'is-dragging' : ''} ${isTearHover ? 'is-tear-hover' : ''} ${isRipped ? 'is-ripped' : ''} ${!ready ? 'is-loading' : ''} ${hintShake ? 'hint-shake' : ''}`}
        style={packStyle}
        onPointerMove={handlePackPointerMove}
        onPointerLeave={handlePackPointerLeave}
      >
        {/* Inner cards peeking out as the foil tears open */}
        <div className="foil-pack-inner-peek" aria-hidden="true">
          <div className="peek-card peek-card-3" />
          <div className="peek-card peek-card-2" />
          <div className="peek-card peek-card-1">
            <span className="peek-card-edge-mark">POKÉMON TCG</span>
          </div>
        </div>

        {/* Removable Top Foil Strip (hinges & peels from the torn side!) */}
        <div
          className={`foil-pack-top-strip peel-dir-${tearDirection} ${!isStewling ? 'foil-pack-top-strip-real' : ''} ${ripProgress > 0.02 ? 'is-peeling' : ''} ${isRipped ? `fly-away-${tearDirection}` : ''}`}
        >
          {isStewling ? (
            <>
              <div className="foil-crimp foil-crimp-top" />
              <div className="foil-top-band">
                <span className="foil-top-micro">
                  {isStewlingGod ? 'ULTRA GOD PACK' : 'AUTHENTIC COLLECTOR FOIL'}
                </span>
                <span className="foil-top-series">{isStewlingGod ? 'ULTRA ★' : 'SERIES Ω'}</span>
              </div>
              <div className="foil-sheen-layer" />
            </>
          ) : (
            <div className="real-pack-top-slice" aria-hidden="true">
              {(setOption.officialPackArtUrl || setOption.featuredCardImageUrl) && (
                <img
                  src={setOption.officialPackArtUrl || setOption.featuredCardImageUrl}
                  alt=""
                  className="real-pack-top-slice-img"
                  draggable={false}
                />
              )}
              <div className="real-pack-3d-pillow" />
              <div className="real-pack-foil-sheen" />
              <div className="factory-foil-crimp-bar is-top" />
            </div>
          )}
          {/* Silver torn foil underside revealed along bottom of top strip as it peels */}
          {ripProgress > 0.02 && (
            <div
              className={`torn-foil-lip torn-foil-lip-top dir-${tearDirection}`}
              style={{ width: `${ripProgress * 100}%` }}
              aria-hidden="true"
            />
          )}
        </div>

        {/* Interactive Swipe-to-Rip Tear Seam (Highlighted Tear Line — no scissors icon) */}
        <div
          ref={tearZoneRef}
          className={`foil-tear-zone ${!ready ? 'disabled' : ''} ${isDragging ? 'active' : ''}`}
          role="slider"
          aria-label={`Swipe across the top of the ${setOption.name} booster pack to rip it open`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(ripProgress * 100)}
          tabIndex={ready ? 0 : -1}
          onPointerEnter={() => setIsTearHover(true)}
          onPointerLeave={() => setIsTearHover(false)}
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
          {/* Authentic Left & Right Foil Tear Notches */}
          {!isRipped && (
            <>
              <span className="foil-tear-notch notch-left" aria-hidden="true" />
              <span className="foil-tear-notch notch-right" aria-hidden="true" />
            </>
          )}

          {/* Luminous Highlighted Tear Line with animated shimmer sweep */}
          {!isRipped && ready && (
            <div className="foil-tear-line-highlight" aria-hidden="true">
              <div className="foil-tear-line-sweep" />
            </div>
          )}

          {/* Dynamic Jagged Torn Foil Gap that widens as you rip across */}
          {ripProgress > 0.01 && (
            <div
              className={`foil-tear-gash dir-${tearDirection}`}
              style={{
                width: `${ripProgress * 100}%`,
                height: `${Math.max(8, tearGapPx)}px`,
              }}
              aria-hidden="true"
            >
              <div className="foil-tear-inner-foil" />
              <div className="foil-tear-jagged-top" />
              <div className="foil-tear-jagged-bottom" />
            </div>
          )}

          {/* Glowing Tear-Point Flare tracking exact finger/cursor tear head */}
          {!isRipped && ripProgress > 0.02 && (
            <span
              className="foil-tear-flare"
              style={{ left: `calc(14px + (100% - 28px) * ${tearHeadPercent / 100})` }}
              aria-hidden="true"
            />
          )}

          {/* Foil Sparks & Flakes popping off the tear seam */}
          {sparks.map((s) => (
            <span
              key={s.id}
              className="tear-spark"
              style={
                {
                  left: `${s.x}%`,
                  top: `${s.y}%`,
                  width: `${s.size}px`,
                  height: `${s.size}px`,
                  '--dx': `${s.dx}px`,
                  '--dy': `${s.dy}px`,
                  '--rot': `${s.rot}deg`,
                } as React.CSSProperties
              }
            />
          ))}

          {/* Clean text prompt centered on the highlighted tear line (disappears while ripping) */}
          {!isRipped && ready && ripProgress < 0.06 && (
            <div className="foil-swipe-pill foil-swipe-pill-clean">
              <span>SWIPE TO RIP</span>
              <span className="swipe-chevrons">»</span>
            </div>
          )}
        </div>

        {/* Main Foil Booster Body */}
        <div
          className={`foil-pack-body ${!isStewling ? 'foil-pack-body-real' : ''}`}
          onClick={handleBodyClick}
        >
          {/* Torn silver foil lip along top edge of lower pack body */}
          {ripProgress > 0.02 && (
            <div
              className={`torn-foil-lip torn-foil-lip-bottom dir-${tearDirection}`}
              style={{ width: `${ripProgress * 100}%` }}
              aria-hidden="true"
            />
          )}

          {isStewling && (
            <>
              <div className="foil-pattern-layer" aria-hidden="true" />
              <div className="foil-holo-layer" aria-hidden="true" />
              <div className="foil-pillow-highlights" aria-hidden="true" />
            </>
          )}

          {isStewling ? (
            <>
              <div className="pack-art-header">
                <span className="pack-edition-pill">
                  <Sparkles size={11} />
                  {isStewlingGod ? 'ALL-ERA ULTRA GOD PACK' : 'ALL-ERA LIVE POOL'}
                </span>
              </div>

              <div className="pack-art-emblem" aria-hidden="true">
                <svg viewBox="0 0 220 220" className="pack-emblem-svg">
                  <defs>
                    <radialGradient id="stewlingGlow" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#fff7b0" stopOpacity="0.95" />
                      <stop offset="40%" stopColor="#fbbf24" stopOpacity={isStewlingGod ? '0.68' : '0.45'} />
                      <stop offset="75%" stopColor={isStewlingGod ? '#ec4899' : '#38bdf8'} stopOpacity={isStewlingGod ? '0.28' : '0.18'} />
                      <stop offset="100%" stopColor={isStewlingGod ? '#1c1002' : '#1e1b4b'} stopOpacity="0" />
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
                    fill={isStewlingGod ? '#fde047' : '#38bdf8'}
                    opacity="0.9"
                  />
                  <polygon
                    points="204,110 174,122 174,112 152,120 178,98 178,108"
                    fill={isStewlingGod ? '#fde047' : '#38bdf8'}
                    opacity="0.9"
                  />

                  <circle cx="110" cy="110" r="52" fill={isStewlingGod ? '#1c1002' : '#0f172a'} stroke="url(#goldFoil)" strokeWidth="4" />
                  <path d="M 60 110 A 50 50 0 0 1 160 110 Z" fill={isStewlingGod ? 'url(#goldFoil)' : 'url(#crimsonFoil)'} />
                  <path d="M 60 110 A 50 50 0 0 0 160 110 Z" fill="url(#silverFoil)" />
                  <rect x="58" y="103" width="104" height="14" fill={isStewlingGod ? '#1c1002' : '#0f172a'} />
                  <circle cx="110" cy="110" r="18" fill={isStewlingGod ? '#1c1002' : '#0f172a'} stroke="url(#goldFoil)" strokeWidth="3" />
                  <circle cx="110" cy="110" r="10" fill="#fef08a" />
                  <circle cx="106" cy="106" r="3.5" fill="#ffffff" opacity="0.9" />
                </svg>
              </div>

              <div className="pack-title-block">
                <div className="pack-brand-stewling">STEWLING</div>
                <div className="pack-brand-sub-ribbon">
                  <span>{isStewlingGod ? 'ALL-ERA' : 'POKEMON CARD'}</span>
                  <span>{isStewlingGod ? 'ULTRA GOD PACK' : 'BOOSTER PACK'}</span>
                </div>
              </div>

              <div className="pack-art-footer">
                <div className="pack-spec-tag">
                  {isStewlingGod ? (
                    <>
                      <strong>10</strong> GUARANTEED HIGH-VALUE HITS • <strong>ALL SETS</strong>
                    </>
                  ) : (
                    <>
                      <strong>10</strong> ADDITIONAL GAME CARDS + <strong>1</strong> BASIC ENERGY
                    </>
                  )}
                </div>
                <div className="pack-footer-meta">
                  <span>{isStewlingGod ? 'ULTRA GOD PACK' : 'STANDARD BOOSTER'}</span>
                  <span className="pack-dot">•</span>
                  <span>{isStewlingGod ? 'ZERO COMMONS' : 'ALL ERAS'}</span>
                </div>
              </div>

              <div className="foil-crimp foil-crimp-bottom" />
            </>
          ) : (
            <div className="real-pack-body-slice">
              {(setOption.officialPackArtUrl || setOption.featuredCardImageUrl) && (
                <img
                  src={setOption.officialPackArtUrl || setOption.featuredCardImageUrl}
                  alt={`${setOption.name} official booster pack front`}
                  className="real-pack-body-slice-img"
                  draggable={false}
                />
              )}

              {/* Realistic 3D cylindrical foil wrap shading + metallic specular sheen */}
              <div className="real-pack-3d-pillow" aria-hidden="true" />
              <div className="real-pack-foil-sheen" aria-hidden="true" />
              <div className="real-pack-edge-bevel" aria-hidden="true" />
            </div>
          )}
          <FoilPackOverlay
            seedKey={setOption.id}
            lightX={tilt.px / 100}
            lightY={tilt.py / 100}
            isPointerActive={isHovering || isDragging}
            paused={isRipped}
            showCrimpBars={!isStewling}
            holoBoost={isStewlingGod ? 1.5 : isStewling ? 1.2 : 0.85}
          />
          <div className="foil-idle-sheen" aria-hidden="true" />
        </div>
      </div>
      <div className="foil-pack-floor-shadow" aria-hidden="true" />

      <div className="booster-stage-caption">
        {!ready ? (
          <div className="pack-loading-pill">
            <span className="spinner-dot" />
            <span>{loadingText || `Sealing ${setOption.name} booster pack…`}</span>
          </div>
        ) : isRipped ? (
          <div className="pack-status-pill success">
            {getPackRuleProfile(setOption.id, setOption.seriesId, trickMode).trickMoveCount > 0
              ? 'Ripped open! Performing the Pokémon Card Pack Trick…'
              : 'Ripped open! Revealing your cards…'}
          </div>
        ) : (
          <div className="pack-status-pill">
            <span>
              {getPackRuleProfile(setOption.id, setOption.seriesId, trickMode).shortBadge}
            </span>
            <span style={{ opacity: 0.45, margin: '0 8px' }}>•</span>
            <span>Drag or swipe across the highlighted tear line to rip open</span>
          </div>
        )}
      </div>
    </div>
  )
}
