import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import type { CheckInTokenPayload, WebhookVerificationResult } from './types/index.js';

const REPLAY_WINDOW_SECONDS = 300;

function constantTimeCompareStrings(expected: string, actual: string): boolean {
  const expectedBuf = Buffer.from(expected, 'utf8');
  const actualBuf = Buffer.from(actual, 'utf8');
  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return timingSafeEqual(expectedBuf, actualBuf);
}

/**
 * Verifies ikas webhook HMAC-SHA256 signature with constant-time comparison
 * and 300-second replay protection.
 */
export function verifyIkasWebhookSignature(
  rawBody: string,
  signatureHeader: string | undefined,
  timestampHeader: string | undefined,
  webhookSecret: string,
  nowMs: number = Date.now(),
): WebhookVerificationResult {
  if (!signatureHeader || signatureHeader.trim().length === 0) {
    return { valid: false, reason: 'missing_ikas_signature' };
  }

  const nowSeconds = Math.floor(nowMs / 1000);
  let timestamp = nowSeconds;

  if (timestampHeader && timestampHeader.trim().length > 0) {
    const parsed = Number.parseInt(timestampHeader.trim(), 10);
    if (!Number.isFinite(parsed)) {
      return { valid: false, reason: 'invalid_ikas_timestamp' };
    }
    if (Math.abs(nowSeconds - parsed) > REPLAY_WINDOW_SECONDS) {
      return { valid: false, reason: 'replay_window_exceeded' };
    }
    timestamp = parsed;
  }

  const expectedHex = createHmac('sha256', webhookSecret).update(rawBody, 'utf8').digest('hex');
  const valid = constantTimeCompareStrings(expectedHex, signatureHeader.trim().toLowerCase());
  return valid ? { valid: true, timestamp } : { valid: false, reason: 'signature_mismatch' };
}

/**
 * Verifies setsig's `X-Setsig-Signature` (`t=<unix>,v1=<hex>`) header using
 * `crypto.timingSafeEqual` and a strict 300-second replay window.
 */
export function verifySetsigWebhookSignature(
  rawBody: string,
  signatureHeader: string | undefined,
  webhookSecret: string,
  nowMs: number = Date.now(),
): WebhookVerificationResult {
  if (!signatureHeader || signatureHeader.trim().length === 0) {
    return { valid: false, reason: 'missing_setsig_signature' };
  }

  const parts = signatureHeader.split(',').reduce<Record<string, string>>((acc, segment) => {
    const [key, value] = segment.trim().split('=');
    if (key && value) {
      acc[key] = value;
    }
    return acc;
  }, {});

  const timestampRaw = parts.t;
  const providedSig = parts.v1;
  if (!timestampRaw || !providedSig) {
    return { valid: false, reason: 'malformed_setsig_signature' };
  }

  const timestamp = Number.parseInt(timestampRaw, 10);
  if (!Number.isFinite(timestamp)) {
    return { valid: false, reason: 'invalid_timestamp' };
  }

  const nowSeconds = Math.floor(nowMs / 1000);
  if (Math.abs(nowSeconds - timestamp) > REPLAY_WINDOW_SECONDS) {
    return { valid: false, reason: 'replay_window_exceeded' };
  }

  const signedPayload = `t=${timestamp}.${rawBody}`;
  const expectedHex = createHmac('sha256', webhookSecret).update(signedPayload, 'utf8').digest('hex');

  const valid = constantTimeCompareStrings(expectedHex, providedSig.toLowerCase());
  return valid ? { valid: true, timestamp } : { valid: false, reason: 'signature_mismatch' };
}

export function hashCustomerEmail(email: string): string {
  return createHash('sha256').update(email.trim().toLowerCase(), 'utf8').digest('hex');
}

export function signCheckInToken(payload: CheckInTokenPayload, secret: string): string {
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = createHmac('sha256', secret).update(encodedPayload, 'utf8').digest('base64url');
  return `${encodedPayload}.${signature}`;
}

export function buildCheckInVerificationUrl(marketingBaseUrl: string, token: string): string {
  const cleanBase = marketingBaseUrl.replace(/\/+$/, '');
  return `${cleanBase}/verify/${encodeURIComponent(token)}`;
}
