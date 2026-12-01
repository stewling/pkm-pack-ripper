import type { CSSProperties } from 'react'
import { PokemonCardView } from '../PokemonCardView'
import type { PackCard } from '../../types'
import type { AceGradeInfo } from '../../types/shop'

interface AceSlabViewProps {
  grade: AceGradeInfo
  itemType: 'graded_card' | 'graded_pack'
  title: string
  setName: string
  card?: PackCard
  packArtUrl?: string
  size?: 'sm' | 'md' | 'lg'
  interactive?: boolean
  onClick?: () => void
}

export function getAceGradeLabelText(score: number): string {
  if (score >= 10) return 'GEM MINT'
  if (score === 9) return 'MINT'
  if (score === 8) return 'NM-MT'
  if (score === 7) return 'NEAR MINT'
  if (score === 6) return 'EX-MT'
  return 'GRADED'
}

export function AceSlabView({
  grade,
  itemType,
  title,
  setName,
  card,
  packArtUrl,
  size = 'sm',
  interactive = false,
  onClick,
}: AceSlabViewProps) {
  const isArt = grade.labelStyle === 'ace_art'
  const isGem10 = grade.score >= 10
  const c1 = grade.artAccentPrimary || '#6366f1'
  const c2 = grade.artAccentSecondary || '#ec4899'

  const slabStyle = {
    '--slab-art-1': c1,
    '--slab-art-2': c2,
  } as CSSProperties

  return (
    <div
      className={`ace-slab ace-slab-${size} ${isArt ? 'is-art-label' : 'is-std-label'} ${isGem10 ? 'is-gem-10' : ''} ${itemType === 'graded_pack' ? 'is-pack-slab' : 'is-card-slab'} ${onClick ? 'is-clickable' : ''}`}
      style={slabStyle}
      onClick={onClick}
    >
      <div className="ace-slab-label">
        <div className="ace-slab-label-left">
          <span className="ace-brand-mark">ACE</span>
          {isArt && <span className="ace-art-tag">ART</span>}
        </div>
        <div className="ace-slab-label-mid">
          <strong className="ace-slab-title" title={title}>
            {title}
          </strong>
          <span className="ace-slab-sub">
            {setName} · {grade.certNumber}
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
            {packArtUrl ? (
              <img src={packArtUrl} alt={title} className="ace-slab-pack-img" loading="lazy" />
            ) : (
              <div className="ace-slab-pack-placeholder">{setName}</div>
            )}
            <span className="ace-slab-pack-seal-pill">SEALED PACK</span>
          </div>
        )}
      </div>
    </div>
  )
}
