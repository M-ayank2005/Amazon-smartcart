'use client';

import { CartProvider } from '@/context/CartContext';
import { SearchProvider } from '@/context/SearchContext';
import { SmartCartStoreProvider } from '@/context/SmartCartStore';
import { AuthProvider } from '@/context/AuthContext';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <CartProvider>
        <SearchProvider>
          <SmartCartStoreProvider>
            {children}
          </SmartCartStoreProvider>
        </SearchProvider>
      </CartProvider>
    </AuthProvider>
  );
}
