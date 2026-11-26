import { SETSIG_CLIENT_HEADER } from './config.js';
import type { KioskEmbedDescriptor, KioskEmbedOptions } from './types/index.js';

export function assertPublishableKey(key: string): void {
  if (!key.startsWith('pk_')) {
    throw new Error('ikas Admin Kiosk requires a publishable key (pk_live_ / pk_test_)');
  }
}

/**
 * Produces client-safe embedded Kiosk descriptors for ikas Admin screens.
 * Uses only publishable keys (`pk_live_`) — never exposes secret keys to the browser.
 */
export function createIkasAdminKioskEmbed(options: KioskEmbedOptions): KioskEmbedDescriptor {
  assertPublishableKey(options.publishableKey);

  const cleanApiBase = options.apiBaseUrl.replace(/\/+$/, '');
  const cleanMarketingBase = options.marketingBaseUrl.replace(/\/+$/, '');
  const refreshSeconds = options.refreshSeconds ?? 30;
  const locale = options.locale ?? 'tr';

  const params = new URLSearchParams({
    venue_id: options.venueId,
    pk: options.publishableKey,
    refresh: String(refreshSeconds),
    client: SETSIG_CLIENT_HEADER,
  });

  return {
    iframeUrl: `${cleanMarketingBase}/${locale}/kiosk?${params.toString()}`,
    qrEndpoint: `${cleanApiBase}/v1/venues/${encodeURIComponent(options.venueId)}/qr`,
    headers: {
      Authorization: `Bearer ${options.publishableKey}`,
      'X-Setsig-Client': SETSIG_CLIENT_HEADER,
      Accept: 'application/json',
    },
    refreshSeconds,
  };
}
