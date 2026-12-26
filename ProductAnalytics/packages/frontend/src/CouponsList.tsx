//-----------------------------------------------------------------------
// <copyright company="Microsoft Corporation">
//        Copyright (c) Microsoft Corporation.  All rights reserved.
//        Licensed under the MIT license. See LICENSE file in the project root for full license information.
// </copyright>
//-----------------------------------------------------------------------

import { useMemo, useState } from 'react';
import { AlertTriangle, RefreshCw, Search, Ticket } from 'lucide-react';

import { useCoupons } from '@/hooks/use-coupons';
import { cn } from '@/lib/utils';

const formatNumber = new Intl.NumberFormat('en-US');
const formatTime = new Intl.DateTimeFormat('en-US', { timeStyle: 'short' });
const formatDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' });

function formatValidOn(validOn: string | null) {
  if (!validOn) return '—';
  const parsed = new Date(validOn);
  return Number.isNaN(parsed.getTime()) ? validOn : formatDate.format(parsed);
}

export function CouponsList() {
  const { state, reload } = useCoupons();
  const coupons = useMemo(() => (state.status === 'ready' ? state.coupons : []), [state]);
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return coupons;
    return coupons.filter((c) => c.code.toLowerCase().includes(term));
  }, [coupons, search]);

  const isLoading = state.status === 'loading';

  return (
    <div className="min-h-full bg-background text-foreground">
      <div className="mx-auto max-w-7xl px-6 py-8 lg:px-8">
        <header className="mb-8 flex flex-col gap-4 border-b border-border pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="mb-2 text-sm font-medium uppercase tracking-[0.2em] text-muted-foreground">
              Dataverse
            </p>
            <h1 className="text-4xl font-bold tracking-tight text-foreground">Coupons</h1>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-3 rounded-full border border-border bg-muted px-3 py-2 text-sm text-muted-foreground">
              <span
                className={cn(
                  'inline-flex h-2.5 w-2.5 rounded-full',
                  state.status === 'ready' && 'bg-emerald-500',
                  state.status === 'loading' && 'animate-pulse bg-amber-500',
                  state.status === 'error' && 'bg-red-500'
                )}
                aria-hidden="true"
              />
              {state.status === 'ready'
                ? `duit_coupon · updated ${formatTime.format(state.loadedAt)}`
                : state.status === 'loading'
                  ? 'Connecting to Dataverse…'
                  : 'Dataverse unavailable'}
            </div>
            <button
              type="button"
              onClick={reload}
              disabled={isLoading}
              aria-label="Refresh coupons"
              className="rounded-full border border-border bg-secondary p-2 text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
            >
              <RefreshCw className={cn('h-4 w-4', isLoading && 'animate-spin')} aria-hidden="true" />
            </button>
          </div>
        </header>

        {state.status === 'error' ? (
          <section
            role="alert"
            className="flex flex-col items-center gap-4 rounded-2xl border border-border bg-card p-10 text-center shadow-sm"
          >
            <AlertTriangle className="h-8 w-8 text-amber-600" aria-hidden="true" />
            <div>
              <h2 className="text-xl font-semibold text-foreground">Couldn't load coupons</h2>
              <p className="mt-1 max-w-xl text-sm text-muted-foreground">{state.message}</p>
            </div>
            <button
              type="button"
              onClick={reload}
              className="rounded-full border border-border bg-secondary px-4 py-1.5 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Try again
            </button>
          </section>
        ) : (
          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Coupon catalog</p>
                <h2 className="text-xl font-semibold text-foreground">All coupons</h2>
              </div>
              <div className="flex items-center gap-3">
                <label className="relative">
                  <span className="sr-only">Search coupon code</span>
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search coupon code"
                    disabled={isLoading}
                    className="w-56 rounded-full border border-border bg-background py-1.5 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50"
                  />
                </label>
                <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
                  {isLoading
                    ? 'Loading…'
                    : `${formatNumber.format(filtered.length)} of ${formatNumber.format(coupons.length)}`}
                </span>
              </div>
            </div>

            <div className="max-h-[32rem] overflow-auto rounded-xl border border-border">
              <table className="min-w-full divide-y divide-border text-left text-sm">
                <thead className="sticky top-0 bg-muted text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">Coupon code</th>
                    <th className="px-4 py-3 font-medium">Valid on</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-card">
                  {isLoading ? (
                    <tr>
                      <td colSpan={2} className="px-4 py-3">
                        <SkeletonRows count={4} />
                      </td>
                    </tr>
                  ) : filtered.length === 0 ? (
                    <tr>
                      <td colSpan={2} className="px-4 py-10 text-center text-muted-foreground">
                        {coupons.length === 0 ? 'No coupons found.' : 'No coupons match your search.'}
                      </td>
                    </tr>
                  ) : (
                    filtered.map((coupon) => (
                      <tr key={coupon.id} className="hover:bg-muted/50">
                        <td className="px-4 py-3 font-medium text-foreground">
                          <span className="inline-flex items-center gap-2">
                            <Ticket className="h-4 w-4 text-primary" aria-hidden="true" />
                            {coupon.code}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">{formatValidOn(coupon.validOn)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function SkeletonRows({ count }: { count: number }) {
  return (
    <div className="space-y-4" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="h-8 animate-pulse rounded-lg bg-muted" />
      ))}
    </div>
  );
}
