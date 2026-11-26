export type SetsigClientHeader = 'ikas/1.0.0';

export interface AvciCmsConfig {
  readonly baseUrl: string;
  readonly client: string;
  readonly secret: string;
  readonly apiKey: string;
  readonly defaultLanguage: string;
}

export interface IkasFilterConfig {
  readonly eligibleCategories: readonly string[];
  readonly eligibleTags: readonly string[];
}

export interface IkasIntegrationConfig {
  readonly setsigApiBaseUrl: string;
  readonly setsigMarketingBaseUrl: string;
  readonly setsigSecretKey: string;
  readonly setsigPublishableKey: string;
  readonly setsigWebhookSecret: string;
  readonly checkInTokenSecret: string;
  readonly defaultVenueId: string;
  readonly ikasApiBaseUrl: string;
  readonly ikasOAuthTokenUrl: string;
  readonly ikasClientId: string;
  readonly ikasClientSecret: string;
  readonly ikasMerchantId: string;
  readonly ikasWebhookSecret: string;
  readonly filter: IkasFilterConfig;
  readonly avciCms: AvciCmsConfig;
}

export interface IkasOrderLineItem {
  readonly id: string;
  readonly productId: string;
  readonly name: string;
  readonly quantity: number;
  readonly categories: readonly string[];
  readonly tags: readonly string[];
}

export interface IkasFilterResult {
  readonly eligible: boolean;
  readonly matchedItems: readonly IkasOrderLineItem[];
  readonly skippedItems: readonly IkasOrderLineItem[];
  readonly matchedReasons: readonly string[];
}

export interface CheckInTokenPayload {
  readonly orderId: string;
  readonly merchantId: string;
  readonly venueId: string;
  readonly customerEmailHash: string;
  readonly issuedAt: number;
  readonly expiresAt: number;
}

export interface WebhookVerificationResult {
  readonly valid: boolean;
  readonly reason?: string;
  readonly timestamp?: number;
}

export interface IkasOAuthToken {
  readonly accessToken: string;
  readonly tokenType: string;
  readonly expiresIn: number;
}

export interface IkasStockLocation {
  readonly id: string;
  readonly name: string;
  readonly type: string;
  readonly address?: {
    readonly addressLine1?: string;
    readonly city?: string;
    readonly country?: string;
    readonly latitude?: number;
    readonly longitude?: number;
  };
}

export interface SetsigVenueCreatePayload {
  readonly name: string;
  readonly external_id: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly geofence_radius_meters: number;
  readonly metadata: Readonly<Record<string, string>>;
}

export interface SetsigVenueSyncReport {
  readonly synced: number;
  readonly skipped: number;
  readonly results: readonly {
    readonly stockLocationId: string;
    readonly venueId?: string;
    readonly status: 'synced' | 'skipped' | 'failed';
    readonly reason?: string;
  }[];
}

export interface IkasOrderCreatedEvent {
  readonly event: 'store/order/created';
  readonly merchantId: string;
  readonly orderId: string;
  readonly orderNumber: string;
  readonly customerEmail: string;
  readonly customerFullName?: string;
  readonly locale?: string;
  readonly lineItems: readonly IkasOrderLineItem[];
  readonly venueId?: string;
  readonly termsAcceptedAtIso?: string;
}

export interface SetsigSessionVerifiedEvent {
  readonly event: 'session.verified';
  readonly data: {
    readonly session_id: string;
    readonly venue_id: string;
    readonly status: 'VERIFIED' | 'REJECTED' | 'EXPIRED';
    readonly proof_signature: string;
    readonly verified_at: string;
    readonly external_reference: string;
  };
}

export interface OrderCreatedHandlerResult {
  readonly handled: boolean;
  readonly eligible: boolean;
  readonly orderId: string;
  readonly checkInToken?: string;
  readonly checkInUrl?: string;
  readonly consentReceiptId?: string;
  readonly skippedReason?: string;
}

export interface SessionVerifiedHandlerResult {
  readonly synced: boolean;
  readonly orderId: string;
  readonly sessionId: string;
  readonly tagApplied: boolean;
}

export interface AvciPreFilledConsentInput {
  readonly subjectId: string;
  readonly email: string;
  readonly fullName?: string;
  readonly termsCode: string;
  readonly orderReference: string;
  readonly language?: string;
  readonly acceptedAtIso: string;
  readonly ipAddress?: string;
}

export interface AvciTermsModuleResult {
  readonly accepted: boolean;
  readonly consentReceiptId: string;
  readonly termsVersion: string;
  readonly recordedAt: string;
}

export interface KioskEmbedOptions {
  readonly apiBaseUrl: string;
  readonly marketingBaseUrl: string;
  readonly publishableKey: string;
  readonly venueId: string;
  readonly locale?: 'en' | 'tr' | 'de' | 'ar';
  readonly refreshSeconds?: number;
}

export interface KioskEmbedDescriptor {
  readonly iframeUrl: string;
  readonly qrEndpoint: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly refreshSeconds: number;
}
