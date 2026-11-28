import React from 'react'
import { Check, Palette, Sparkles, X } from 'lucide-react'
import { THEMES, type ThemeDefinition, type ThemeId } from '../lib/themes'

interface ThemeModalProps {
  activeTheme: ThemeId
  onSelectTheme: (themeId: ThemeId) => void
  onClose: () => void
}

export const ThemeModal: React.FC<ThemeModalProps> = ({
  activeTheme,
  onSelectTheme,
  onClose,
}) => {
  const displayThemes = THEMES.filter((t) => t.category === 'display')
  const pokemonThemes = THEMES.filter((t) => t.category === 'pokemon')

  const renderCard = (theme: ThemeDefinition) => {
    const isActive = theme.id === activeTheme
    return (
      <button
        key={theme.id}
        type="button"
        className={`theme-option-card ${isActive ? 'active' : ''}`}
        onClick={() => onSelectTheme(theme.id)}
      >
        <div className="theme-option-top">
          <div className="theme-swatches" aria-hidden="true">
            <span style={{ background: theme.swatches[0] }} />
            <span style={{ background: theme.swatches[1] }} />
            <span style={{ background: theme.swatches[2] }} />
          </div>
          {isActive && (
            <span className="theme-active-check" aria-label="Selected">
              <Check size={13} />
            </span>
          )}
        </div>
        <strong>{theme.name}</strong>
        <p>{theme.description}</p>
      </button>
    )
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel theme-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-row">
            <Palette size={20} />
            <div>
              <h2>Theme Selector</h2>
              <p>Saved per browser via cookie — pick a display style or Pokémon color palette</p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close themes">
            <X size={18} />
          </button>
        </div>

        <div className="theme-modal-body">
          <div className="theme-group">
            <h3>Display &amp; Editor Themes</h3>
            <div className="theme-grid">{displayThemes.map(renderCard)}</div>
          </div>

          <div className="theme-group">
            <h3>
              <Sparkles size={14} />
              Pokémon Colour Themes
            </h3>
            <div className="theme-grid">{pokemonThemes.map(renderCard)}</div>
          </div>
        </div>
      </div>
    </div>
  )
}
