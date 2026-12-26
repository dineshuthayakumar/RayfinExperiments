//-----------------------------------------------------------------------
// <copyright company="Microsoft Corporation">
//        Copyright (c) Microsoft Corporation.  All rights reserved.
//        Licensed under the MIT license. See LICENSE file in the project root for full license information.
// </copyright>
//-----------------------------------------------------------------------

import { useCallback, useEffect, useState } from 'react';

import { getRayfinClient } from '@/lib/rayfin-client';
import type { AppFunctionsSchema } from '@rayfin-app/functions/types';

type ListCouponsOutput = AppFunctionsSchema['listCoupons']['output'];
export type CouponRecord = Extract<ListCouponsOutput, { ok: true }>['coupons'][number];

export type CouponsState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; coupons: CouponRecord[]; loadedAt: Date };

const errorMessageByCode: Record<
  Extract<ListCouponsOutput, { ok: false }>['code'],
  string
> = {
  SECRET_NOT_CONFIGURED: "The Dataverse connection isn't configured yet.",
  AUTHENTICATION_FAILED: 'Could not authenticate with Dataverse.',
  PROVIDER_REJECTED: 'Dataverse rejected the coupon request.',
  PROVIDER_TIMEOUT: 'The request to Dataverse timed out.',
};

function toMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return 'Unable to load coupons from Dataverse.';
}

/** Lists all duit_coupon rows from Dataverse via the server-side listCoupons function. */
async function fetchCoupons(): Promise<CouponRecord[]> {
  const client = await getRayfinClient();
  const result = await client.functions.listCoupons.invoke();
  if (!result.ok) {
    throw new Error(errorMessageByCode[result.code]);
  }
  return result.coupons;
}

export function useCoupons() {
  const [state, setState] = useState<CouponsState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchCoupons().then(
      (coupons) => {
        if (!cancelled) setState({ status: 'ready', coupons, loadedAt: new Date() });
      },
      (error: unknown) => {
        if (!cancelled) setState({ status: 'error', message: toMessage(error) });
      }
    );
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const reload = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((n) => n + 1);
  }, []);

  return { state, reload };
}
