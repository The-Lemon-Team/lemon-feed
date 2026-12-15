import { slugsMatch } from '@lenta/shared';
import { isCapacitorNative } from '@lemon/mobile-shell';

export interface ChannelPreset {
  id: string;
  name: string;
  emoji: string;
  feedSlugs: string[];
  streamSource?: string;
  createdAt: string;
  updatedAt: string;
}

export const CHANNEL_PRESET_EMOJIS = [
  '📁',
  '📂',
  '⭐',
  '🔥',
  '💻',
  '🤖',
  '📰',
  '🍿',
  '🎮',
  '🎧',
  '⚡',
  '🧠',
  '📌',
  '🔬',
  '🚀',
  '🔮',
] as const;

const CHANNEL_PRESETS_STORAGE_KEY = 'lenta_feed_channel_presets_v1';
const ACTIVE_PRESET_ID_STORAGE_KEY = 'lenta_feed_active_preset_id_v1';

export function normalizeFeedSlugList(slugs: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of slugs) {
    const clean = typeof raw === 'string' ? raw.trim() : '';
    if (!clean || clean === 'all' || clean === 'general') continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(clean);
    }
  }
  return result;
}

export function sameFeedSlugSet(a: readonly string[], b: readonly string[]): boolean {
  const normA = normalizeFeedSlugList(a);
  const normB = normalizeFeedSlugList(b);
  if (normA.length !== normB.length) return false;
  return normA.every((slugA) =>
    normB.some((slugB) => slugA === slugB || slugsMatch(slugA, slugB))
  );
}

export function findMatchingChannelPreset(
  selectedSlugs: readonly string[],
  presets: readonly ChannelPreset[]
): ChannelPreset | undefined {
  const normalized = normalizeFeedSlugList(selectedSlugs);
  if (normalized.length === 0) return undefined;
  return presets.find((preset) => sameFeedSlugSet(preset.feedSlugs, normalized));
}

export function generateChannelPresetId(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9а-яё]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
  const rand = Math.random().toString(36).slice(2, 7);
  return `preset-${base || 'list'}-${Date.now().toString(36)}-${rand}`;
}

export function createChannelPresetItem(input: {
  name: string;
  emoji?: string;
  feedSlugs: readonly string[];
  streamSource?: string;
}): ChannelPreset | null {
  const trimmedName = input.name.trim();
  const normalizedSlugs = normalizeFeedSlugList(input.feedSlugs);
  if (!trimmedName || normalizedSlugs.length === 0) return null;
  const now = new Date().toISOString();
  return {
    id: generateChannelPresetId(trimmedName),
    name: trimmedName,
    emoji: (input.emoji || '📁').trim() || '📁',
    feedSlugs: normalizedSlugs,
    streamSource:
      input.streamSource && input.streamSource !== 'telegram' && input.streamSource !== 'watchers'
        ? input.streamSource
        : 'all',
    createdAt: now,
    updatedAt: now,
  };
}

export function updateChannelPresetItem(
  preset: ChannelPreset,
  patch: {
    name?: string;
    emoji?: string;
    feedSlugs?: readonly string[];
    streamSource?: string;
  }
): ChannelPreset {
  const nextSlugs =
    patch.feedSlugs !== undefined ? normalizeFeedSlugList(patch.feedSlugs) : preset.feedSlugs;
  const nextName = patch.name !== undefined ? patch.name.trim() || preset.name : preset.name;
  const nextEmoji =
    patch.emoji !== undefined ? patch.emoji.trim() || preset.emoji || '📁' : preset.emoji;
  return {
    ...preset,
    name: nextName,
    emoji: nextEmoji,
    feedSlugs: nextSlugs.length > 0 ? nextSlugs : preset.feedSlugs,
    streamSource:
      patch.streamSource !== undefined
        ? patch.streamSource &&
          patch.streamSource !== 'telegram' &&
          patch.streamSource !== 'watchers'
          ? patch.streamSource
          : 'all'
        : preset.streamSource,
    updatedAt: new Date().toISOString(),
  };
}

function parsePresetsPayload(raw: string | null): ChannelPreset[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is ChannelPreset =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          typeof item.name === 'string' &&
          Array.isArray(item.feedSlugs) &&
          item.feedSlugs.length > 0
      )
      .map((item) => ({
        id: item.id,
        name: item.name.trim(),
        emoji: typeof item.emoji === 'string' && item.emoji.trim() ? item.emoji.trim() : '📁',
        feedSlugs: normalizeFeedSlugList(item.feedSlugs),
        streamSource: typeof item.streamSource === 'string' ? item.streamSource : 'all',
        createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
        updatedAt:
          typeof item.updatedAt === 'string'
            ? item.updatedAt
            : typeof item.createdAt === 'string'
            ? item.createdAt
            : new Date().toISOString(),
      }))
      .filter((item) => item.name.length > 0 && item.feedSlugs.length > 0);
  } catch {
    return [];
  }
}

export function loadChannelPresets(): ChannelPreset[] {
  if (typeof window === 'undefined') return [];
  try {
    return parsePresetsPayload(window.localStorage.getItem(CHANNEL_PRESETS_STORAGE_KEY));
  } catch {
    return [];
  }
}

async function mirrorToCapacitorPreferences(key: string, value: string | null): Promise<void> {
  if (!isCapacitorNative()) return;
  try {
    const { Preferences } = await import('@capacitor/preferences');
    if (value === null) {
      await Preferences.remove({ key });
    } else {
      await Preferences.set({ key, value });
    }
  } catch {
    // Graceful no-op when Preferences plugin is unavailable
  }
}

export function saveChannelPresets(presets: readonly ChannelPreset[]): void {
  const serialized = JSON.stringify(presets);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CHANNEL_PRESETS_STORAGE_KEY, serialized);
    } catch {
      // ignore storage errors
    }
  }
  void mirrorToCapacitorPreferences(CHANNEL_PRESETS_STORAGE_KEY, serialized);
}

export async function hydrateChannelPresetsFromNative(): Promise<ChannelPreset[] | null> {
  if (!isCapacitorNative()) return null;
  try {
    const { Preferences } = await import('@capacitor/preferences');
    const { value } = await Preferences.get({ key: CHANNEL_PRESETS_STORAGE_KEY });
    if (!value) return null;
    const parsed = parsePresetsPayload(value);
    if (parsed.length > 0 && typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(CHANNEL_PRESETS_STORAGE_KEY, JSON.stringify(parsed));
      } catch {
        // ignore
      }
    }
    return parsed;
  } catch {
    return null;
  }
}

export function loadActivePresetId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ACTIVE_PRESET_ID_STORAGE_KEY);
    return raw && raw.trim() ? raw.trim() : null;
  } catch {
    return null;
  }
}

export function saveActivePresetId(presetId: string | null): void {
  if (typeof window !== 'undefined') {
    try {
      if (presetId) {
        window.localStorage.setItem(ACTIVE_PRESET_ID_STORAGE_KEY, presetId);
      } else {
        window.localStorage.removeItem(ACTIVE_PRESET_ID_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }
  void mirrorToCapacitorPreferences(ACTIVE_PRESET_ID_STORAGE_KEY, presetId);
}
