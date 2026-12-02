import React from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CoreCubesBackground } from '../components/CoreCubesBackground';
import {
  buildPixelSquareGeometry,
  ORTHOGONAL_BACKLINE_TRACKS,
  PIXEL_GRID_UNIT,
  PIXEL_SQUARE_NODES,
} from '../components/cubesBackground.utils';

describe('cubesBackground.utils & CoreCubesBackground', () => {
  it('builds pixel-grid-aligned 2D square geometry with offset backline and pixel accents', () => {
    const sq = buildPixelSquareGeometry({
      id: 'test-anchor',
      cx: 100,
      cy: 880,
      size: 96,
      elevation: 0.05,
      prominence: 'anchor',
      backlineDir: 1,
    });

    expect(sq.main.w).toBe(96);
    expect(sq.main.h).toBe(96);
    expect(sq.main.x % PIXEL_GRID_UNIT).toBe(0);
    expect(sq.main.y % PIXEL_GRID_UNIT).toBe(0);
    expect(sq.backline.x).toBeGreaterThan(sq.main.x);
    expect(sq.backline.y).toBeLessThan(sq.main.y);
    expect(sq.highlights.length).toBeGreaterThan(0);
    expect(sq.pixels.length).toBeGreaterThan(0);
  });

  it('orders 2D square sizes from large at bottom to small at top along orthogonal tracks', () => {
    const bottomNodes = PIXEL_SQUARE_NODES.filter((n) => n.elevation <= 0.15);
    const topNodes = PIXEL_SQUARE_NODES.filter((n) => n.elevation >= 0.85);
    expect(bottomNodes.length).toBeGreaterThan(0);
    expect(topNodes.length).toBeGreaterThan(0);

    const minBottomSize = Math.min(...bottomNodes.map((n) => n.size));
    const maxTopSize = Math.max(...topNodes.map((n) => n.size));
    expect(minBottomSize).toBeGreaterThan(maxTopSize);

    for (const track of ORTHOGONAL_BACKLINE_TRACKS) {
      expect(track.d.includes('1000')).toBe(true);
      expect(track.d.endsWith('V 0')).toBe(true);
      expect(track.d).not.toContain('L ');
    }
  });

  it('renders decorative non-interactive 2D pixel-art background with variant attribute', () => {
    render(<CoreCubesBackground variant="watchers" />);
    const el = screen.getByTestId('core-cubes-background');
    expect(el).toHaveAttribute('aria-hidden', 'true');
    expect(el).toHaveAttribute('data-variant', 'watchers');
    expect(el.className).toContain('pointer-events-none');
  });
});
