import React, { useMemo } from 'react';
import './cubesBackground.css';
import {
  buildPixelSquareGeometry,
  ComputedPixelSquare,
  ORTHOGONAL_BACKLINE_TRACKS,
  PIXEL_FOUNDATION_BLOCKS,
  PIXEL_SQUARE_NODES,
} from './cubesBackground.utils';

export interface CoreCubesBackgroundProps {
  /** Visual variant to subtly adapt highlight tone across feed-app & feed-watchers. */
  variant?: 'feed' | 'watchers' | 'bus';
  className?: string;
}

const PROMINENCE_OPACITY: Record<'anchor' | 'flank' | 'ambient', number> = {
  anchor: 0.78,
  flank: 0.64,
  ambient: 0.22,
};

function getGlintColor(variant: 'primary' | 'secondary' | 'amber'): string {
  if (variant === 'amber') return 'var(--cube-impulse-amber)';
  if (variant === 'primary') return 'var(--cube-impulse-primary)';
  return 'var(--cube-impulse-secondary)';
}

/**
 * Shared muted 2D pixel-art square background with orthogonal backline rails
 * and subtle, low-distraction upward impulse glints strictly on the outer flanks.
 */
export const CoreCubesBackground: React.FC<CoreCubesBackgroundProps> = ({
  variant = 'feed',
  className = '',
}) => {
  const squares = useMemo<ComputedPixelSquare[]>(
    () => PIXEL_SQUARE_NODES.map((node) => buildPixelSquareGeometry(node)),
    []
  );

  const isWatchers = variant === 'watchers';

  return (
    <div
      aria-hidden="true"
      data-testid="core-cubes-background"
      data-variant={variant}
      className={`cubes-bg-root fixed inset-0 z-0 pointer-events-none select-none overflow-hidden ${className}`}
    >
      {/* Subtle grounded bottom glow */}
      <div
        className="absolute inset-0"
        style={{
          background: isWatchers
            ? 'radial-gradient(ellipse 85% 40% at 50% 102%, var(--cube-base-glow-amber), transparent 68%), radial-gradient(ellipse 110% 48% at 50% 100%, var(--cube-base-glow), transparent 72%)'
            : 'radial-gradient(ellipse 105% 46% at 50% 100%, var(--cube-base-glow), transparent 72%), radial-gradient(ellipse 65% 30% at 15% 96%, var(--cube-base-glow-amber), transparent 70%)',
        }}
      />

      {/* 1. Static Raster-Once SVG: Muted 2D Pixel-Art Squares + Stepped Orthogonal Backline */}
      <svg
        viewBox="0 0 1600 1000"
        preserveAspectRatio="xMidYMid slice"
        shapeRendering="crispEdges"
        className="cubes-bg-static-svg w-full h-full block"
        fill="none"
      >
        <defs>
          <linearGradient id="pixel-backline-fade-up" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="white" stopOpacity="0.9" />
            <stop offset="55%" stopColor="white" stopOpacity="0.55" />
            <stop offset="100%" stopColor="white" stopOpacity="0.16" />
          </linearGradient>

          <mask id="pixel-backline-mask">
            <rect width="1600" height="1000" fill="url(#pixel-backline-fade-up)" />
          </mask>
        </defs>

        {/* Horizontal & Orthogonal Backline Datum Architecture */}
        <g mask="url(#pixel-backline-mask)">
          <line
            x1="0"
            y1="956"
            x2="1600"
            y2="956"
            stroke="var(--cube-rail-strong)"
            strokeWidth="1"
            strokeDasharray="8 8"
          />
          <line x1="0" y1="888" x2="1600" y2="888" stroke="var(--cube-rail)" strokeWidth="1" />
          <line
            x1="0"
            y1="704"
            x2="1600"
            y2="704"
            stroke="var(--cube-rail)"
            strokeWidth="1"
            strokeDasharray="4 12"
          />
          <line
            x1="0"
            y1="472"
            x2="1600"
            y2="472"
            stroke="var(--cube-rail)"
            strokeWidth="1"
            strokeDasharray="4 16"
          />

          {/* Pixel foundation blocks anchored at bottom corners */}
          {PIXEL_FOUNDATION_BLOCKS.map((blk, idx) => (
            <rect
              key={`fnd-${idx}`}
              x={blk.x}
              y={blk.y}
              width={blk.w}
              height={blk.h}
              fill="var(--cube-face-mid)"
              stroke="var(--cube-backline)"
              strokeWidth="1"
            />
          ))}

          {/* Orthogonal stepped backline rails & junction pixel nodes */}
          {ORTHOGONAL_BACKLINE_TRACKS.map((track) => (
            <g key={track.id} opacity={track.isAmbient ? 0.3 : 0.85}>
              <path
                d={track.d}
                stroke={
                  track.variant === 'primary' ? 'var(--cube-rail-strong)' : 'var(--cube-rail)'
                }
                strokeWidth={track.variant === 'primary' ? 1.25 : 1}
              />
              {track.nodes.map((node, idx) => (
                <rect
                  key={`${track.id}-n-${idx}`}
                  x={node.x}
                  y={node.y}
                  width={node.w}
                  height={node.h}
                  fill={
                    track.variant === 'amber'
                      ? 'var(--cube-impulse-amber)'
                      : 'var(--cube-node-dot)'
                  }
                />
              ))}
            </g>
          ))}
        </g>

        {/* Tiered 2D Pixel-Art Squares (Big at bottom -> Small at top) */}
        {squares.map((sq) => {
          const groupOpacity = PROMINENCE_OPACITY[sq.prominence];
          const edgeColor = sq.accented ? 'var(--cube-edge-accent)' : 'var(--cube-edge)';
          const fillColor = sq.accented ? 'var(--cube-face-amber-top)' : 'var(--cube-face-top)';
          const highlightColor = sq.accented
            ? 'var(--cube-impulse-amber)'
            : 'var(--cube-node-dot)';
          const strokeW = sq.main.w >= 64 ? 1.25 : 1;

          return (
            <g key={sq.id} opacity={groupOpacity}>
              {/* Offset 2D wireframe backline square */}
              <rect
                x={sq.backline.x}
                y={sq.backline.y}
                width={sq.backline.w}
                height={sq.backline.h}
                stroke="var(--cube-backline)"
                strokeWidth="1"
                strokeDasharray={sq.main.w >= 28 ? '4 4' : '2 2'}
              />

              {/* Backline corner pixel marker */}
              {sq.cornerTicks.map((tick, idx) => (
                <rect
                  key={`ct-${idx}`}
                  x={tick.x}
                  y={tick.y}
                  width={tick.w}
                  height={tick.h}
                  fill="var(--cube-backline)"
                />
              ))}

              {/* Primary 2D pixel-art square */}
              <rect
                x={sq.main.x}
                y={sq.main.y}
                width={sq.main.w}
                height={sq.main.h}
                fill={fillColor}
                stroke={edgeColor}
                strokeWidth={strokeW}
              />

              {/* Inner pixel-art L-highlight */}
              {sq.highlights.map((hl, idx) => (
                <rect
                  key={`hl-${idx}`}
                  x={hl.x}
                  y={hl.y}
                  width={hl.w}
                  height={hl.h}
                  fill={highlightColor}
                  opacity={0.28}
                />
              ))}

              {/* Pixel-art dither bits & ascending detached pixels */}
              {sq.pixels.map((px, idx) => (
                <rect
                  key={`px-${idx}`}
                  x={px.x}
                  y={px.y}
                  width={px.w}
                  height={px.h}
                  fill={sq.accented ? 'var(--cube-impulse-amber)' : 'var(--cube-node-dot)'}
                  opacity={0.45}
                />
              ))}
            </g>
          );
        })}
      </svg>

      {/* 2. Minimal, Soft Outer-Flank Upward Impulse Glints (4 elements, translate3d + opacity only) */}
      <div className="hidden lg:block absolute inset-0 overflow-hidden">
        {ORTHOGONAL_BACKLINE_TRACKS.filter((t) => t.hasImpulseGlint).map((track) => {
          const glintColor = getGlintColor(track.variant);
          return (
            <div
              key={`glint-${track.id}`}
              className="pixel-impulse-glint absolute bottom-0 w-px h-16"
              style={{
                left: `${track.xPercent}%`,
                animationDuration: `${track.durationSec}s`,
                animationDelay: `${track.delaySec}s`,
                background: `linear-gradient(to top, transparent 0%, ${glintColor} 55%, transparent 100%)`,
              }}
            />
          );
        })}
      </div>
    </div>
  );
};
