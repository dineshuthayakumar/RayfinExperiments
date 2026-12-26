import {
  UserDataFunctions,
  type RayfinContext,
} from '@microsoft/fabric-user-data-functions';

/**
 * Dataverse "App User" (service principal) connection details.
 * Only the client secret is sensitive; it is never stored here — it is read
 * from `ctx.Secrets.DATAVERSE_CLIENT_SECRET`, which is declared in
 * `rayfin/rayfin.yml` and set with `npx rayfin secret set`.
 */
const DATAVERSE_ENVIRONMENT_URL =
  'https://duitconsultingbootcampdev.crm8.dynamics.com';
const DATAVERSE_CLIENT_ID = '63e3e744-f583-4f10-a8f4-6749b7ccb31d';
const DATAVERSE_TENANT_ID = '8835b11f-cd84-424d-8517-4fd6758fdde3';
const DATAVERSE_API_VERSION = 'v9.2';
const DATAVERSE_COUPON_ENTITY_SET = 'duit_coupons';

const TOKEN_REQUEST_TIMEOUT_MS = 10_000;
const DATAVERSE_REQUEST_TIMEOUT_MS = 15_000;

export type Coupon = {
  id: string;
  code: string;
  validOn: string | null;
};

export type ListCouponsResult =
  | { ok: true; coupons: Coupon[] }
  | {
      ok: false;
      code:
        | 'SECRET_NOT_CONFIGURED'
        | 'AUTHENTICATION_FAILED'
        | 'PROVIDER_REJECTED'
        | 'PROVIDER_TIMEOUT';
      message: string;
    };

const udf = new UserDataFunctions();

async function fetchWithTimeout(
  input: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function isTimeout(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

/** Client-credentials (App User) token acquisition against Entra ID. */
async function getDataverseAccessToken(clientSecret: string): Promise<string> {
  const tokenUrl = `https://login.microsoftonline.com/${DATAVERSE_TENANT_ID}/oauth2/v2.0/token`;
  const body = new URLSearchParams({
    client_id: DATAVERSE_CLIENT_ID,
    client_secret: clientSecret,
    scope: `${DATAVERSE_ENVIRONMENT_URL}/.default`,
    grant_type: 'client_credentials',
  });

  const response = await fetchWithTimeout(
    tokenUrl,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    },
    TOKEN_REQUEST_TIMEOUT_MS
  );

  if (!response.ok) {
    throw new Error(`Dataverse token request failed with status ${response.status}`);
  }

  const payload = (await response.json()) as { access_token?: string };
  if (!payload.access_token) {
    throw new Error('Dataverse token response did not include an access token');
  }
  return payload.access_token;
}

type DataverseCouponRow = {
  duit_couponid: string;
  duit_couponcode: string;
  duit_validon?: string | null;
};

udf.func(
  'listCoupons',
  async (ctx: RayfinContext): Promise<ListCouponsResult> => {
    let clientSecret: string;
    try {
      clientSecret = ctx.Secrets.DATAVERSE_CLIENT_SECRET;
    } catch {
      return {
        ok: false,
        code: 'SECRET_NOT_CONFIGURED',
        message: 'The Dataverse application credential is not configured.',
      };
    }

    let accessToken: string;
    try {
      accessToken = await getDataverseAccessToken(clientSecret);
    } catch (error) {
      return {
        ok: false,
        code: isTimeout(error) ? 'PROVIDER_TIMEOUT' : 'AUTHENTICATION_FAILED',
        message: isTimeout(error)
          ? 'Authenticating with Dataverse timed out.'
          : 'Authenticating with Dataverse failed.',
      };
    }

    const query = new URLSearchParams({
      $select: 'duit_couponid,duit_couponcode,duit_validon',
      $orderby: 'duit_couponcode asc',
    });
    const listUrl = `${DATAVERSE_ENVIRONMENT_URL}/api/data/${DATAVERSE_API_VERSION}/${DATAVERSE_COUPON_ENTITY_SET}?${query.toString()}`;

    let response: Response;
    try {
      response = await fetchWithTimeout(
        listUrl,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: 'application/json',
            'OData-MaxVersion': '4.0',
            'OData-Version': '4.0',
          },
        },
        DATAVERSE_REQUEST_TIMEOUT_MS
      );
    } catch (error) {
      return {
        ok: false,
        code: isTimeout(error) ? 'PROVIDER_TIMEOUT' : 'PROVIDER_REJECTED',
        message: isTimeout(error)
          ? 'Reading coupons from Dataverse timed out.'
          : 'Reading coupons from Dataverse failed.',
      };
    }

    if (!response.ok) {
      return {
        ok: false,
        code: 'PROVIDER_REJECTED',
        message: `Dataverse rejected the coupon list request (status ${response.status}).`,
      };
    }

    const payload = (await response.json()) as { value?: DataverseCouponRow[] };
    const coupons: Coupon[] = (payload.value ?? []).map((row) => ({
      id: row.duit_couponid,
      code: row.duit_couponcode,
      validOn: row.duit_validon ?? null,
    }));

    return { ok: true, coupons };
  },
  []
);
