'use client';

import { CartProvider } from '@/context/CartContext';
import { SearchProvider } from '@/context/SearchContext';
import { SmartCartStoreProvider } from '@/context/SmartCartStore';
import { SquadCartStoreProvider } from '@/context/SquadCartStore';
import { AuthProvider } from '@/context/AuthContext';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <CartProvider>
        <SearchProvider>
          <SmartCartStoreProvider>
            <SquadCartStoreProvider>
              {children}
            </SquadCartStoreProvider>
          </SmartCartStoreProvider>
        </SearchProvider>
      </CartProvider>
    </AuthProvider>
  );
}
