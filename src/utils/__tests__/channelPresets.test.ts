import { describe, it, expect, beforeEach } from 'vitest';
import {
  createChannelPresetItem,
  findMatchingChannelPreset,
  loadActivePresetId,
  loadChannelPresets,
  normalizeFeedSlugList,
  sameFeedSlugSet,
  saveActivePresetId,
  saveChannelPresets,
  updateChannelPresetItem,
} from '../channelPresets';

describe('channelPresets utils', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('normalizes and deduplicates feed slugs while ignoring all/general/empty', () => {
    expect(
      normalizeFeedSlugList(['  spark-ai ', '', 'all', 'general', 'spark-habr', 'SPARK-AI'])
    ).toEqual(['spark-ai', 'spark-habr']);
  });

  it('compares slug sets regardless of order and hyphen/underscore variants', () => {
    expect(sameFeedSlugSet(['spark-ai', 'spark-habr'], ['spark-habr', 'spark_ai'])).toBe(true);
    expect(sameFeedSlugSet(['spark-ai'], ['spark-ai', 'spark-habr'])).toBe(false);
    expect(sameFeedSlugSet([], [])).toBe(true);
  });

  it('creates and updates (re-saves) a channel preset folder', () => {
    const preset = createChannelPresetItem({
      name: '  Утренний IT  ',
      emoji: '💻',
      feedSlugs: ['spark-ai', 'spark-habr'],
      streamSource: 'it_dev',
    });
    expect(preset).not.toBeNull();
    expect(preset!.name).toBe('Утренний IT');
    expect(preset!.emoji).toBe('💻');
    expect(preset!.feedSlugs).toEqual(['spark-ai', 'spark-habr']);
    expect(preset!.streamSource).toBe('it_dev');

    const updated = updateChannelPresetItem(preset!, {
      feedSlugs: ['spark-ai', 'spark-changelogsfeed', 'spark-xakep'],
    });
    expect(updated.id).toBe(preset!.id);
    expect(updated.feedSlugs).toEqual(['spark-ai', 'spark-changelogsfeed', 'spark-xakep']);
  });

  it('returns null when creating preset with empty name or empty slugs', () => {
    expect(createChannelPresetItem({ name: '   ', feedSlugs: ['spark-ai'] })).toBeNull();
    expect(createChannelPresetItem({ name: 'Test', feedSlugs: ['all', ''] })).toBeNull();
  });

  it('persists and loads presets and active preset id via localStorage', () => {
    const p1 = createChannelPresetItem({
      name: 'AI Stack',
      emoji: '🤖',
      feedSlugs: ['spark-ai', 'spark-notebooklmai'],
    })!;
    saveChannelPresets([p1]);
    saveActivePresetId(p1.id);

    const loaded = loadChannelPresets();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].name).toBe('AI Stack');
    expect(loaded[0].feedSlugs).toEqual(['spark-ai', 'spark-notebooklmai']);
    expect(loadActivePresetId()).toBe(p1.id);

    const matched = findMatchingChannelPreset(['spark-notebooklmai', 'spark-ai'], loaded);
    expect(matched?.id).toBe(p1.id);
  });
});
