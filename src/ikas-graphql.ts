import { buildSetsigRequestHeaders } from './config.js';
import type {
  IkasIntegrationConfig,
  IkasOAuthToken,
  IkasStockLocation,
  SetsigVenueCreatePayload,
  SetsigVenueSyncReport,
} from './types/index.js';

const LIST_STOCK_LOCATIONS_QUERY = `
  query ListStockLocations {
    listStockLocation {
      id
      name
      type
      address {
        addressLine1
        city
        country
        latitude
        longitude
      }
    }
  }
`;

const UPDATE_ORDER_CHECKIN_MUTATION = `
  mutation MarkOrderCheckedIn($orderId: String!, $note: String!, $tags: [String!]!) {
    updateOrderNoteAndTags(input: { orderId: $orderId, note: $note, tags: $tags }) {
      id
      note
      tags
    }
  }
`;

interface OAuthTokenResponse {
  readonly access_token: string;
  readonly token_type: string;
  readonly expires_in: number;
}

interface StockLocationsResponse {
  readonly data?: {
    readonly listStockLocation?: readonly IkasStockLocation[];
  };
  readonly errors?: readonly { readonly message: string }[];
}

interface SetsigVenueResponse {
  readonly status: 'success' | 'error';
  readonly data?: {
    readonly id: string;
  };
  readonly error?: {
    readonly message: string;
  };
}

export async function requestIkasOAuthToken(config: IkasIntegrationConfig): Promise<IkasOAuthToken> {
  const form = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: config.ikasClientId,
    client_secret: config.ikasClientSecret,
  });

  const response = await fetch(config.ikasOAuthTokenUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: form.toString(),
  });

  if (!response.ok) {
    throw new Error(`ikas OAuth 2.0 token request failed with status ${response.status}`);
  }

  const parsed = (await response.json()) as OAuthTokenResponse;
  return {
    accessToken: parsed.access_token,
    tokenType: parsed.token_type,
    expiresIn: parsed.expires_in,
  };
}

export async function listIkasStockLocations(
  ikasApiBaseUrl: string,
  accessToken: string,
): Promise<readonly IkasStockLocation[]> {
  const response = await fetch(`${ikasApiBaseUrl}/api/v1/admin/graphql`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      query: LIST_STOCK_LOCATIONS_QUERY,
    }),
  });

  if (!response.ok) {
    throw new Error(`ikas GraphQL listStockLocations failed with status ${response.status}`);
  }

  const parsed = (await response.json()) as StockLocationsResponse;
  if (parsed.errors && parsed.errors.length > 0) {
    throw new Error(`ikas GraphQL error: ${parsed.errors.map((e) => e.message).join('; ')}`);
  }

  return parsed.data?.listStockLocation ?? [];
}

export function mapStockLocationToSetsigVenue(
  location: IkasStockLocation,
  defaultGeofenceMeters: number = 150,
): SetsigVenueCreatePayload | null {
  const lat = location.address?.latitude;
  const lng = location.address?.longitude;
  if (typeof lat !== 'number' || typeof lng !== 'number') {
    return null;
  }

  return {
    name: location.name,
    external_id: `ikas_stock_location:${location.id}`,
    latitude: lat,
    longitude: lng,
    geofence_radius_meters: defaultGeofenceMeters,
    metadata: {
      source: 'ikas',
      stock_location_id: location.id,
      stock_location_type: location.type,
      city: location.address?.city ?? '',
      country: location.address?.country ?? '',
    },
  };
}

export async function syncStockLocationsToSetsigVenues(
  config: IkasIntegrationConfig,
  accessToken: string,
): Promise<SetsigVenueSyncReport> {
  const locations = await listIkasStockLocations(config.ikasApiBaseUrl, accessToken);
  const results: Array<{
    readonly stockLocationId: string;
    readonly venueId?: string;
    readonly status: 'synced' | 'skipped' | 'failed';
    readonly reason?: string;
  }> = [];

  let synced = 0;
  let skipped = 0;

  for (const location of locations) {
    const venuePayload = mapStockLocationToSetsigVenue(location);
    if (!venuePayload) {
      skipped += 1;
      results.push({
        stockLocationId: location.id,
        status: 'skipped',
        reason: 'missing_coordinates',
      });
      continue;
    }

    const response = await fetch(`${config.setsigApiBaseUrl}/v1/venues`, {
      method: 'POST',
      headers: buildSetsigRequestHeaders(config.setsigSecretKey),
      body: JSON.stringify(venuePayload),
    });

    if (!response.ok) {
      results.push({
        stockLocationId: location.id,
        status: 'failed',
        reason: `http_${response.status}`,
      });
      continue;
    }

    const body = (await response.json()) as SetsigVenueResponse;
    if (body.status === 'success' && body.data?.id) {
      synced += 1;
      results.push({
        stockLocationId: location.id,
        venueId: body.data.id,
        status: 'synced',
      });
    } else {
      results.push({
        stockLocationId: location.id,
        status: 'failed',
        reason: body.error?.message ?? 'unknown_error',
      });
    }
  }

  return { synced, skipped, results };
}

export async function syncCheckInStatusToIkasOrder(params: {
  readonly ikasApiBaseUrl: string;
  readonly accessToken: string;
  readonly orderId: string;
  readonly sessionId: string;
  readonly proofSignature: string;
  readonly verifiedAt: string;
}): Promise<boolean> {
  const note = `setsig CHECKED_IN | session=${params.sessionId} | verified_at=${params.verifiedAt} | sig=${params.proofSignature.slice(0, 24)}...`;

  const response = await fetch(`${params.ikasApiBaseUrl}/api/v1/admin/graphql`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.accessToken}`,
    },
    body: JSON.stringify({
      query: UPDATE_ORDER_CHECKIN_MUTATION,
      variables: {
        orderId: params.orderId,
        note,
        tags: ['CHECKED_IN'],
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`ikas order CHECKED_IN sync failed with status ${response.status}`);
  }

  return true;
}
