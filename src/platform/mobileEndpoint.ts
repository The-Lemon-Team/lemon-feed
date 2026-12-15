import {
  buildStandardLemonPresets,
  createNetworkEnvManager,
  isMobileShellRuntime as sharedIsMobileShellRuntime,
  normalizeApiUrl,
  type CustomUrlsMap,
  type EndpointProbeResult,
  type LemonNetworkMode,
  type NetworkPreset,
} from '@lemon/mobile-shell';
import { isTauriRuntime } from './native';

export type FeedNetworkMode = LemonNetworkMode;
export type FeedNetworkPreset = NetworkPreset;
export type FeedCustomUrlsMap = CustomUrlsMap;
export type FeedEndpointProbeResult = EndpointProbeResult;

export const FEED_NETWORK_PRESETS: Record<FeedNetworkMode, FeedNetworkPreset> =
  buildStandardLemonPresets({
    port: 3001,
    serviceLabel: 'lemon-seasons',
  });

const feedNetworkManager = createNetworkEnvManager({
  storagePrefix: 'lemon_feed_mobile',
  modeStorageKey: 'lemon_feed_mobile_network_mode',
  customUrlsStorageKey: 'lemon_feed_mobile_custom_urls',
  presets: FEED_NETWORK_PRESETS,
  healthPath: '/health',
});

export function normalizeFeedApiUrl(url: string): string {
  return normalizeApiUrl(url);
}

export function isMobileShellRuntime(): boolean {
  const envFlag = String(import.meta.env.VITE_MOBILE_APP || '').toLowerCase() === 'true';
  return isTauriRuntime() || sharedIsMobileShellRuntime(envFlag);
}

export function loadFeedNetworkMode(): FeedNetworkMode {
  return feedNetworkManager.loadMode();
}

export function saveFeedNetworkMode(mode: FeedNetworkMode): void {
  feedNetworkManager.saveMode(mode);
}

export function loadFeedCustomUrls(): FeedCustomUrlsMap {
  return feedNetworkManager.loadCustomUrls();
}

export function saveFeedCustomUrls(urls: FeedCustomUrlsMap): void {
  feedNetworkManager.saveCustomUrls(urls);
}

export function resolveMobileApiBaseUrl(
  mode: FeedNetworkMode = loadFeedNetworkMode(),
  customUrls: FeedCustomUrlsMap = loadFeedCustomUrls(),
): string {
  return feedNetworkManager.resolveBaseUrl(mode, customUrls);
}

export function notifyEndpointChanged(baseUrl: string, mode: FeedNetworkMode): void {
  feedNetworkManager.notify(baseUrl, mode);
}

export function subscribeEndpointChange(
  cb: (baseUrl: string, mode: FeedNetworkMode) => void,
): () => void {
  return feedNetworkManager.subscribe(cb);
}

export async function probeFeedEndpoint(
  mode: FeedNetworkMode,
  url: string,
  timeoutMs = 3500,
): Promise<FeedEndpointProbeResult> {
  return feedNetworkManager.probe(mode, url, timeoutMs);
}

/**
 * Probes preferred mode first (or Tailscale first when on cellular); falls back to the alternate mode.
 */
export async function autoSelectReachableMode(
  preferredMode: FeedNetworkMode = loadFeedNetworkMode(),
  customUrls: FeedCustomUrlsMap = loadFeedCustomUrls(),
): Promise<{ mode: FeedNetworkMode; url: string; probe: FeedEndpointProbeResult }> {
  return feedNetworkManager.autoSelectReachableMode(preferredMode, customUrls);
}
