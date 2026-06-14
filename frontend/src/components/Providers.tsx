'use client';

import { CartProvider } from '@/context/CartContext';
import { SearchProvider } from '@/context/SearchContext';
import { SmartCartStoreProvider } from '@/context/SmartCartStore';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <CartProvider>
      <SearchProvider>
        <SmartCartStoreProvider>
          {children}
        </SmartCartStoreProvider>
      </SearchProvider>
    </CartProvider>
  );
}
