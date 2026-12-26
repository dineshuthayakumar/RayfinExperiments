//-----------------------------------------------------------------------
// <copyright company="Microsoft Corporation">
//        Copyright (c) Microsoft Corporation.  All rights reserved.
//        Licensed under the MIT license. See LICENSE file in the project root for full license information.
// </copyright>
//-----------------------------------------------------------------------

import { useState } from 'react';
import { Package, Ticket } from 'lucide-react';

import { CouponsList } from './CouponsList';
import { ProductDashboard } from './ProductDashboard';
import { cn } from './lib/utils';

const screens = [
  { id: 'products', label: 'Products', icon: Package },
  { id: 'coupons', label: 'Coupons', icon: Ticket },
] as const;

type ScreenId = (typeof screens)[number]['id'];

function App() {
  const [screen, setScreen] = useState<ScreenId>('products');

  return (
    <div className="flex min-h-full flex-col">
      <nav
        role="tablist"
        aria-label="App sections"
        className="flex items-center gap-2 border-b border-border bg-card px-6 py-3 lg:px-8"
      >
        {screens.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={screen === id}
            onClick={() => setScreen(id)}
            className={cn(
              'flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
              screen === id
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {label}
          </button>
        ))}
      </nav>

      <div className="flex-1">
        {screen === 'products' ? <ProductDashboard /> : <CouponsList />}
      </div>
    </div>
  );
}

export default App;
