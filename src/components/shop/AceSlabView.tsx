import type { CSSProperties } from 'react'
import { PokemonCardView } from '../PokemonCardView'
import { SealedProductArtwork } from './SealedProductArtwork'
import type { PackCard } from '../../types'
import type { AceGradeInfo, SealedProductFormat } from '../../types/shop'

interface AceSlabViewProps {
  grade: AceGradeInfo
  itemType: 'graded_card' | 'graded_pack'
  title: string
  setName: string
  card?: PackCard
  packArtUrl?: string
  etbArtUrl?: string
  sealedFormat?: SealedProductFormat
  size?: 'sm' | 'md' | 'lg'
  interactive?: boolean
  onClick?: () => void
}

export function formatSlabSerial(certNumber: string): string {
  return certNumber.replace(/^(ACE|STW)-/i, 'ST-')
}

export function getAceGradeLabelText(score: number): string {
  if (score >= 10) return 'GEM MINT'
  if (score === 9) return 'MINT'
  if (score === 8) return 'NM-MT'
  if (score === 7) return 'NEAR MINT'
  if (score === 6) return 'EX-MT'
  return 'GRADED'
}

/** Picks a vibrant third prismatic highlight color harmonizing with the card/pack art */
function pickThirdArtAccent(seedStr: string): string {
  const palette = ['#22d3ee', '#facc15', '#f472b6', '#34d399', '#fb923c', '#a78bfa']
  let hash = 0
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) | 0
  }
  return palette[Math.abs(hash) % palette.length]
}

export function AceSlabView({
  grade,
  itemType,
  title,
  setName,
  card,
  packArtUrl,
  etbArtUrl,
  sealedFormat,
  size = 'sm',
  interactive = false,
  onClick,
}: AceSlabViewProps) {
  const isArt = grade.labelStyle === 'ace_art'
  const isGem10 = grade.score >= 10
  const c1 = grade.artAccentPrimary || '#6366f1'
  const c2 = grade.artAccentSecondary || '#ec4899'
  const c3 = pickThirdArtAccent(`${title}-${setName}-${grade.certNumber}`)

  const slabStyle = {
    '--slab-art-1': c1,
    '--slab-art-2': c2,
    '--slab-art-3': c3,
  } as CSSProperties

  return (
    <div
      className={`ace-slab ace-slab-${size} ${isArt ? 'is-art-label' : 'is-std-label'} ${isGem10 ? 'is-gem-10' : ''} ${itemType === 'graded_pack' ? 'is-pack-slab' : 'is-card-slab'} ${onClick ? 'is-clickable' : ''}`}
      style={slabStyle}
      onClick={onClick}
    >
      <div className="ace-slab-label">
        <div className="ace-slab-label-mid">
          <span className="ace-brand-micro">
            STEWLING · {formatSlabSerial(grade.certNumber)}
          </span>
          <strong className="ace-slab-title" title={title}>
            {title}
          </strong>
          <span className="ace-slab-sub" title={setName}>
            {setName}
          </span>
        </div>
        <div className={`ace-slab-score-box ${isGem10 ? 'gem10' : ''}`}>
          <strong className="tabular-nums">{grade.score}</strong>
          <span>{getAceGradeLabelText(grade.score)}</span>
        </div>
      </div>

      {size !== 'sm' && (
        <div className="ace-slab-subgrades tabular-nums">
          <span>CTR {grade.subgrades.centering}</span>
          <span>CRN {grade.subgrades.corners}</span>
          <span>EDG {grade.subgrades.edges}</span>
          <span>SRF {grade.subgrades.surface}</span>
        </div>
      )}

      <div className="ace-slab-window">
        {itemType === 'graded_card' && card ? (
          <PokemonCardView
            card={card}
            size={size === 'lg' ? 'lg' : size === 'md' ? 'md' : 'sm'}
            interactive={interactive}
          />
        ) : (
          <div className="ace-slab-pack-frame">
            <SealedProductArtwork
              format={sealedFormat || 'pack'}
              packArtUrl={packArtUrl}
              etbArtUrl={etbArtUrl}
              alt={title}
              size={size === 'lg' ? 'lg' : 'sm'}
            />
            <span className="ace-slab-pack-seal-pill">
              {sealedFormat === 'box'
                ? 'SEALED BOX (36)'
                : sealedFormat === 'etb'
                  ? 'SEALED ETB (9)'
                  : 'SEALED PACK'}
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
