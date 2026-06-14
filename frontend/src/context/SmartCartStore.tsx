'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import {
  SavedSmartCart,
  SaveSmartCartInput,
  getOwnerSessionId,
} from '@/types/smartcart';

const API = `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}`;

type ShareResult = { shareCode: string; shareUrl: string; cart: SavedSmartCart };

type SmartCartStoreType = {
  ownerSessionId: string;
  carts: SavedSmartCart[];
  loading: boolean;
  error: string;
  refresh: () => Promise<void>;
  saveCart: (input: Omit<SaveSmartCartInput, 'ownerSessionId'>) => Promise<SavedSmartCart | null>;
  renameCart: (id: number, name: string) => Promise<boolean>;
  updateCartItems: (id: number, items: { id: number; quantity: number }[]) => Promise<boolean>;
  deleteCart: (id: number) => Promise<boolean>;
  shareCart: (id: number) => Promise<ShareResult | null>;
  getSharedCart: (shareCode: string) => Promise<SavedSmartCart | null>;
};

const SmartCartStore = createContext<SmartCartStoreType | undefined>(undefined);

export function SmartCartStoreProvider({ children }: { children: ReactNode }) {
  const [ownerSessionId, setOwnerSessionId] = useState('');
  const [carts, setCarts] = useState<SavedSmartCart[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Resolve the per-browser session id on mount
  useEffect(() => {
    setOwnerSessionId(getOwnerSessionId());
  }, []);

  const refresh = useCallback(async () => {
    const sid = ownerSessionId || getOwnerSessionId();
    if (!sid) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API}/api/smart-carts?ownerSessionId=${encodeURIComponent(sid)}`);
      if (!res.ok) throw new Error('Failed to load saved carts');
      const data = await res.json();
      setCarts(Array.isArray(data) ? data : []);
    } catch (e: any) {
      setError(e?.message || 'Failed to load saved carts');
      setCarts([]);
    } finally {
      setLoading(false);
    }
  }, [ownerSessionId]);

  // Initial load once we have a session id
  useEffect(() => {
    if (ownerSessionId) refresh();
  }, [ownerSessionId, refresh]);

  const saveCart = useCallback(
    async (input: Omit<SaveSmartCartInput, 'ownerSessionId'>): Promise<SavedSmartCart | null> => {
      const sid = ownerSessionId || getOwnerSessionId();
      setError('');
      try {
        const res = await fetch(`${API}/api/smart-carts`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...input, ownerSessionId: sid }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || 'Failed to save cart');
        }
        const saved = await res.json();
        setCarts((prev) => [saved, ...prev]);
        return saved;
      } catch (e: any) {
        setError(e?.message || 'Failed to save cart');
        return null;
      }
    },
    [ownerSessionId]
  );

  const renameCart = useCallback(
    async (id: number, name: string): Promise<boolean> => {
      const sid = ownerSessionId || getOwnerSessionId();
      try {
        const res = await fetch(`${API}/api/smart-carts/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, ownerSessionId: sid }),
        });
        if (!res.ok) throw new Error('Rename failed');
        const updated = await res.json();
        setCarts((prev) => prev.map((c) => (c.id === id ? updated : c)));
        return true;
      } catch (e: any) {
        setError(e?.message || 'Rename failed');
        return false;
      }
    },
    [ownerSessionId]
  );

  const updateCartItems = useCallback(
    async (id: number, items: { id: number; quantity: number }[]): Promise<boolean> => {
      const sid = ownerSessionId || getOwnerSessionId();
      try {
        const res = await fetch(`${API}/api/smart-carts/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items, ownerSessionId: sid }),
        });
        if (!res.ok) throw new Error('Update failed');
        const updated = await res.json();
        setCarts((prev) => prev.map((c) => (c.id === id ? updated : c)));
        return true;
      } catch (e: any) {
        setError(e?.message || 'Update failed');
        return false;
      }
    },
    [ownerSessionId]
  );

  const deleteCart = useCallback(
    async (id: number): Promise<boolean> => {
      const sid = ownerSessionId || getOwnerSessionId();
      try {
        const res = await fetch(`${API}/api/smart-carts/${id}`, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ownerSessionId: sid }),
        });
        if (!res.ok) throw new Error('Delete failed');
        setCarts((prev) => prev.filter((c) => c.id !== id));
        return true;
      } catch (e: any) {
        setError(e?.message || 'Delete failed');
        return false;
      }
    },
    [ownerSessionId]
  );

  const shareCart = useCallback(
    async (id: number): Promise<ShareResult | null> => {
      const sid = ownerSessionId || getOwnerSessionId();
      try {
        const res = await fetch(`${API}/api/smart-carts/${id}/share`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ownerSessionId: sid }),
        });
        if (!res.ok) throw new Error('Share failed');
        const result: ShareResult = await res.json();
        // Reflect the shared state locally
        setCarts((prev) => prev.map((c) => (c.id === id ? result.cart : c)));
        return result;
      } catch (e: any) {
        setError(e?.message || 'Share failed');
        return null;
      }
    },
    [ownerSessionId]
  );

  const getSharedCart = useCallback(async (shareCode: string): Promise<SavedSmartCart | null> => {
    try {
      const res = await fetch(`${API}/api/smart-carts/shared/${encodeURIComponent(shareCode)}`);
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }, []);

  return (
    <SmartCartStore.Provider
      value={{
        ownerSessionId,
        carts,
        loading,
        error,
        refresh,
        saveCart,
        renameCart,
        updateCartItems,
        deleteCart,
        shareCart,
        getSharedCart,
      }}
    >
      {children}
    </SmartCartStore.Provider>
  );
}

export function useSmartCartStore() {
  const ctx = useContext(SmartCartStore);
  if (ctx === undefined) {
    throw new Error('useSmartCartStore must be used within a SmartCartStoreProvider');
  }
  return ctx;
}
