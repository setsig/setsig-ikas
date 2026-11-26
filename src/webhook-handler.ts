import { submitPreFilledAvciConsent } from './avci-consent.js';
import { filterIkasOrderItems } from './filters.js';
import {
  buildCheckInVerificationUrl,
  hashCustomerEmail,
  signCheckInToken,
  verifyIkasWebhookSignature,
  verifySetsigWebhookSignature,
} from './hmac.js';
import { requestIkasOAuthToken, syncCheckInStatusToIkasOrder } from './ikas-graphql.js';
import type {
  IkasIntegrationConfig,
  IkasOrderCreatedEvent,
  OrderCreatedHandlerResult,
  SessionVerifiedHandlerResult,
  SetsigSessionVerifiedEvent,
} from './types/index.js';

const DEFAULT_TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7;

export async function handleIkasOrderCreatedWebhook(params: {
  readonly rawBody: string;
  readonly signatureHeader: string | undefined;
  readonly timestampHeader: string | undefined;
  readonly config: IkasIntegrationConfig;
}): Promise<OrderCreatedHandlerResult> {
  const verification = verifyIkasWebhookSignature(
    params.rawBody,
    params.signatureHeader,
    params.timestampHeader,
    params.config.ikasWebhookSecret,
  );
  if (!verification.valid) {
    throw new Error(`Invalid ikas webhook signature: ${verification.reason ?? 'unknown'}`);
  }

  const event = JSON.parse(params.rawBody) as IkasOrderCreatedEvent;
  const evaluation = filterIkasOrderItems(event.lineItems, params.config.filter);

  if (!evaluation.eligible) {
    return {
      handled: true,
      eligible: false,
      orderId: event.orderId,
      skippedReason: 'no_eligible_category_or_tag',
    };
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  const checkInToken = signCheckInToken(
    {
      orderId: event.orderId,
      merchantId: event.merchantId,
      venueId: event.venueId ?? params.config.defaultVenueId,
      customerEmailHash: hashCustomerEmail(event.customerEmail),
      issuedAt: nowSeconds,
      expiresAt: nowSeconds + DEFAULT_TOKEN_TTL_SECONDS,
    },
    params.config.checkInTokenSecret,
  );

  const checkInUrl = buildCheckInVerificationUrl(params.config.setsigMarketingBaseUrl, checkInToken);

  let consentReceiptId: string | undefined;
  if (event.termsAcceptedAtIso) {
    const consent = await submitPreFilledAvciConsent(params.config.avciCms, {
      subjectId: hashCustomerEmail(event.customerEmail),
      email: event.customerEmail,
      fullName: event.customerFullName,
      termsCode: 'SETSIG_PHYSICAL_CHECKIN',
      orderReference: event.orderId,
      language: event.locale,
      acceptedAtIso: event.termsAcceptedAtIso,
    });
    consentReceiptId = consent.consentReceiptId;
  }

  return {
    handled: true,
    eligible: true,
    orderId: event.orderId,
    checkInToken,
    checkInUrl,
    consentReceiptId,
  };
}

export async function handleSetsigSessionVerifiedWebhook(params: {
  readonly rawBody: string;
  readonly signatureHeader: string | undefined;
  readonly config: IkasIntegrationConfig;
}): Promise<SessionVerifiedHandlerResult> {
  const verification = verifySetsigWebhookSignature(
    params.rawBody,
    params.signatureHeader,
    params.config.setsigWebhookSecret,
  );
  if (!verification.valid) {
    throw new Error(`Invalid setsig webhook signature: ${verification.reason ?? 'unknown'}`);
  }

  const event = JSON.parse(params.rawBody) as SetsigSessionVerifiedEvent;
  if (event.event !== 'session.verified' || event.data.status !== 'VERIFIED') {
    return {
      synced: false,
      orderId: event.data.external_reference,
      sessionId: event.data.session_id,
      tagApplied: false,
    };
  }

  const token = await requestIkasOAuthToken(params.config);
  const synced = await syncCheckInStatusToIkasOrder({
    ikasApiBaseUrl: params.config.ikasApiBaseUrl,
    accessToken: token.accessToken,
    orderId: event.data.external_reference,
    sessionId: event.data.session_id,
    proofSignature: event.data.proof_signature,
    verifiedAt: event.data.verified_at,
  });

  return {
    synced,
    orderId: event.data.external_reference,
    sessionId: event.data.session_id,
    tagApplied: synced,
  };
}
