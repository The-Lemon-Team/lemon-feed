import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { FeedChannelPresetsSheet } from '../FeedChannelPresetsSheet';
import { ChannelPreset } from '../../../utils/channelPresets';
import { UnifiedFeedTab } from '../../../adapters/feeds/types';

describe('FeedChannelPresetsSheet', () => {
  const mockTabs: UnifiedFeedTab[] = [
    {
      id: 'f-ai',
      slug: 'spark-ai',
      title: 'AI News',
      shortTitle: 'AI',
      emoji: '🤖',
      category: 'IT',
      count: 18,
    },
    {
      id: 'f-habr',
      slug: 'spark-habr',
      title: 'Habr',
      shortTitle: 'Habr',
      emoji: '💻',
      category: 'IT',
      count: 12,
    },
    {
      id: 'f-marvel',
      slug: 'marvel',
      title: 'Marvel',
      shortTitle: 'Marvel',
      emoji: '🍿',
      category: 'Media',
      count: 9,
    },
  ];

  const existingPreset: ChannelPreset = {
    id: 'preset-morning',
    name: 'Утренний IT',
    emoji: '📁',
    feedSlugs: ['spark-ai', 'spark-habr'],
    streamSource: 'all',
    createdAt: '2026-12-15T10:00:00.000Z',
    updatedAt: '2026-12-15T10:00:00.000Z',
  };

  it('closes on Escape key and backdrop click (AGENTS.md §7)', () => {
    const onClose = vi.fn();
    render(
      <FeedChannelPresetsSheet
        isOpen={true}
        onClose={onClose}
        presets={[existingPreset]}
        activePreset={null}
        selectedFeedSlugs={[]}
        activeTabs={mockTabs}
        allAvailableFeeds={[]}
        onApplySlugs={vi.fn()}
        onCreatePreset={vi.fn(() => null)}
        onResavePreset={vi.fn(() => null)}
        onDeletePreset={vi.fn()}
      />
    );

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);

    const dialog = screen.getByRole('dialog');
    fireEvent.mouseDown(dialog);
    fireEvent.click(dialog);
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('creates a new preset folder from multi-selected channels', () => {
    const onCreatePreset = vi.fn(() => ({
      id: 'preset-new',
      name: 'Мой микс',
      emoji: '📁',
      feedSlugs: ['spark-ai', 'marvel'],
      createdAt: '2026-12-15T12:00:00.000Z',
      updatedAt: '2026-12-15T12:00:00.000Z',
    }));

    render(
      <FeedChannelPresetsSheet
        isOpen={true}
        onClose={vi.fn()}
        presets={[]}
        activePreset={null}
        selectedFeedSlugs={[]}
        activeTabs={mockTabs}
        allAvailableFeeds={[]}
        onApplySlugs={vi.fn()}
        onCreatePreset={onCreatePreset}
        onResavePreset={vi.fn(() => null)}
        onDeletePreset={vi.fn()}
      />
    );

    fireEvent.click(screen.getByText('AI News'));
    fireEvent.click(screen.getByText('Marvel'));

    fireEvent.click(screen.getByRole('button', { name: /сохранить список/i }));
    const input = screen.getByPlaceholderText(/название папки-пресета/i);
    fireEvent.change(input, { target: { value: 'Мой микс' } });
    fireEvent.click(screen.getByRole('button', { name: /^сохранить$/i }));

    expect(onCreatePreset).toHaveBeenCalledWith({
      name: 'Мой микс',
      emoji: '📁',
      feedSlugs: ['spark-ai', 'marvel'],
    });
  });

  it('shows re-save CTA when active preset channels are changed and re-saves it', () => {
    const onResavePreset = vi.fn(() => ({
      ...existingPreset,
      feedSlugs: ['spark-ai', 'spark-habr', 'marvel'],
    }));

    render(
      <FeedChannelPresetsSheet
        isOpen={true}
        onClose={vi.fn()}
        presets={[existingPreset]}
        activePreset={existingPreset}
        selectedFeedSlugs={['spark-ai', 'spark-habr']}
        activeTabs={mockTabs}
        allAvailableFeeds={[]}
        onApplySlugs={vi.fn()}
        onCreatePreset={vi.fn(() => null)}
        onResavePreset={onResavePreset}
        onDeletePreset={vi.fn()}
      />
    );

    // Add Marvel to the active preset selection
    fireEvent.click(screen.getByText('Marvel'));

    // Re-save button appears
    const resaveButtons = screen.getAllByRole('button', { name: /пересохранить/i });
    expect(resaveButtons.length).toBeGreaterThan(0);
    fireEvent.click(resaveButtons[0]);

    expect(onResavePreset).toHaveBeenCalledWith('preset-morning', [
      'spark-ai',
      'spark-habr',
      'marvel',
    ]);
  });
});
