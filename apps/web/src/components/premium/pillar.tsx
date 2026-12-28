import type { CSSProperties } from 'react';

export type PillarTone = 'fire' | 'sand' | 'stone';

/** Rank decides the material: first is fired, the next two are sand, the rest stone. */
export const rankTone = (index: number): PillarTone => (index === 0 ? 'fire' : index < 3 ? 'sand' : 'stone');

/** A fluted column. `fade` lets it sink into the background instead of standing on a base. */
export function Pillar({
  height,
  tone = 'stone',
  fade = false,
  pitch = 14,
}: {
  height: number;
  tone?: PillarTone;
  fade?: boolean;
  pitch?: number;
}) {
  return (
    <span
      aria-hidden="true"
      className="vp-pillar"
      data-tone={tone}
      data-fade={fade || undefined}
      style={{ height, '--h': `${height}px`, '--pitch': `${pitch}px` } as CSSProperties}
    >
      <i className="cap" />
      <i className="neck" />
      <b />
      {!fade && (
        <>
          <i className="foot-neck" />
          <i className="foot" />
        </>
      )}
    </span>
  );
}
