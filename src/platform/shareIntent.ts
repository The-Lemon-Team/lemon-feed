import {
  SHARE_INTENT_EVENT,
  buildShareFallbackTitle,
  consumeNativePendingShare,
  consumeQuerySharedUrl,
  extractSharedUrl,
  normalizeIncomingShare,
  subscribeIncomingShares,
  type IncomingSharePayload,
} from '@lemon/mobile-shell';

export {
  SHARE_INTENT_EVENT,
  buildShareFallbackTitle,
  consumeNativePendingShare,
  consumeQuerySharedUrl,
  extractSharedUrl,
  normalizeIncomingShare,
  subscribeIncomingShares,
  type IncomingSharePayload,
};

export interface ShareTargetConfig {
  streamSlug: string;
  streamTitle?: string;
  feedId: string | null;
  feedSlug?: string | null;
  feedTitle?: string | null;
  autoSave: boolean;
  attachCover: boolean;
  defaultHashtags: string[];
}

export interface PendingShareQueueItem {
  payload: IncomingSharePayload;
  attempts: number;
  lastError?: string;
}

const SHARE_TARGET_CONFIG_KEY = 'lemon_feed_share_target_v1';
const SHARE_PENDING_QUEUE_KEY = 'lemon_feed_share_pending_queue_v1';

export const DEFAULT_SHARE_TARGET_CONFIG: ShareTargetConfig = {
  streamSlug: 'it_dev',
  streamTitle: 'IT & Dev',
  feedId: null,
  feedSlug: null,
  feedTitle: null,
  autoSave: true,
  attachCover: true,
  defaultHashtags: ['#shared'],
};

export function loadShareTargetConfig(): ShareTargetConfig {
  if (typeof window === 'undefined') return DEFAULT_SHARE_TARGET_CONFIG;
  try {
    const raw = window.localStorage.getItem(SHARE_TARGET_CONFIG_KEY);
    if (!raw) return DEFAULT_SHARE_TARGET_CONFIG;
    const parsed = JSON.parse(raw) as Partial<ShareTargetConfig>;
    return {
      ...DEFAULT_SHARE_TARGET_CONFIG,
      ...parsed,
      defaultHashtags: Array.isArray(parsed.defaultHashtags)
        ? parsed.defaultHashtags.map((t) => String(t).trim()).filter(Boolean)
        : DEFAULT_SHARE_TARGET_CONFIG.defaultHashtags,
    };
  } catch {
    return DEFAULT_SHARE_TARGET_CONFIG;
  }
}

export function saveShareTargetConfig(config: ShareTargetConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SHARE_TARGET_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // ignore storage errors
  }
}

export function loadPendingShareQueue(): PendingShareQueueItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SHARE_PENDING_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function savePendingShareQueue(items: PendingShareQueueItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SHARE_PENDING_QUEUE_KEY, JSON.stringify(items.slice(0, 25)));
  } catch {
    // ignore storage errors
  }
}
