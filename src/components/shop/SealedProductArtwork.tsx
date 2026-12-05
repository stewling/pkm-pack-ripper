import { useMemo } from 'react'
import { getStaticFactoryFoilUrls, hashStringToSeed } from '../../lib/foilNormalMap'
import type { SealedProductFormat } from '../../types/shop'

interface SealedProductArtworkProps {
  format?: SealedProductFormat
  packArtUrl?: string
  etbArtUrl?: string
  alt: string
  size?: 'xs' | 'sm' | 'md' | 'lg'
  showBadge?: boolean
}

export function SealedProductArtwork({
  format = 'pack',
  packArtUrl,
  etbArtUrl,
  alt,
  size = 'md',
  showBadge = false,
}: SealedProductArtworkProps) {
  if (format === 'etb') {
    const src = etbArtUrl || packArtUrl
    return (
      <div className={`sealed-art sealed-art-etb sealed-art-${size}`}>
        {src ? (
          <img src={src} alt={alt} className="sealed-etb-img" loading="lazy" />
        ) : (
          <div className="ace-slab-pack-placeholder">{alt}</div>
        )}
        {showBadge && <span className="sealed-bundle-badge is-etb">ETB · 9 PACKS</span>}
      </div>
    )
  }

  if (format === 'box') {
    return (
      <div className={`sealed-art sealed-art-box sealed-art-${size}`}>
        <div className="pack-stack-visual" aria-label={alt}>
          {packArtUrl ? (
            <>
              <img
                src={packArtUrl}
                alt=""
                aria-hidden="true"
                className="pack-stack-layer layer-back2"
                loading="lazy"
              />
              <img
                src={packArtUrl}
                alt=""
                aria-hidden="true"
                className="pack-stack-layer layer-back1"
                loading="lazy"
              />
              <img
                src={packArtUrl}
                alt={alt}
                className="pack-stack-layer layer-front"
                loading="lazy"
              />
            </>
          ) : (
            <div className="ace-slab-pack-placeholder">{alt}</div>
          )}
        </div>
        {showBadge && <span className="sealed-bundle-badge is-box">BOOSTER BOX · 36</span>}
      </div>
    )
  }

  const staticFoil = useMemo(
    () => getStaticFactoryFoilUrls(hashStringToSeed(alt || 'pack')),
    [alt],
  )

  return (
    <div className={`sealed-art sealed-art-pack sealed-art-${size}`}>
      {packArtUrl ? (
        <div className="sealed-single-pack-frame">
          <img src={packArtUrl} alt={alt} className="sealed-single-pack-img" loading="lazy" />
          {staticFoil && (
            <>
              <img
                src={staticFoil.bumpUrl}
                alt=""
                aria-hidden="true"
                className="factory-foil-static-bump is-shelf"
              />
              <img
                src={staticFoil.specUrl}
                alt=""
                aria-hidden="true"
                className="factory-foil-static-spec is-shelf"
              />
            </>
          )}
        </div>
      ) : (
        <div className="ace-slab-pack-placeholder">{alt}</div>
      )}
    </div>
  )
}
