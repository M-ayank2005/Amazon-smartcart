'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { useAuth } from '@/context/AuthContext';
import type { SquadCart, MoveToMainResult } from '@/types/squadcart';

const API = `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}`;

type SquadCartStoreType = {
  ownedSquadCarts: SquadCart[];
  loading: boolean;
  error: string;
  refreshSquadCarts: () => Promise<void>;
  createSquadCart: (name: string, description?: string, items?: { productId: number; quantity: number }[]) => Promise<SquadCart | null>;
  createFromSmartCart: (smartCartId: number, ownerSessionId: string, name?: string) => Promise<SquadCart | null>;
  getSquadCart: (shareCode: string) => Promise<{ cart: SquadCart | null; moved: boolean; error: string }>;
  addItem: (shareCode: string, productId: number, quantity?: number) => Promise<SquadCart | null>;
  updateItem: (shareCode: string, itemId: number, quantity: number) => Promise<SquadCart | null>;
  removeItem: (shareCode: string, itemId: number) => Promise<SquadCart | null>;
  replaceItem: (shareCode: string, itemId: number, productId: number) => Promise<SquadCart | null>;
  vote: (shareCode: string, itemId: number, vote: 'LIKE' | 'DISLIKE' | null) => Promise<SquadCart | null>;
  moveToMainCart: (shareCode: string) => Promise<MoveToMainResult | null>;
  deleteSquadCart: (shareCode: string) => Promise<boolean>;
};

const SquadCartStore = createContext<SquadCartStoreType | undefined>(undefined);

export function SquadCartStoreProvider({ children }: { children: ReactNode }) {
  const { token } = useAuth();
  const [ownedSquadCarts, setOwnedSquadCarts] = useState<SquadCart[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const authHeaders = useCallback(
    (json = true): Record<string, string> => {
      const h: Record<string, string> = {};
      if (json) h['Content-Type'] = 'application/json';
      if (token) h['Authorization'] = `Bearer ${token}`;
      return h;
    },
    [token]
  );

  const refreshSquadCarts = useCallback(async () => {
    if (!token) {
      setOwnedSquadCarts([]);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API}/api/squad-carts`, { headers: authHeaders(false) });
      if (!res.ok) throw new Error('Failed to load SquadCarts');
      const data = await res.json();
      setOwnedSquadCarts(Array.isArray(data) ? data : []);
    } catch (e: any) {
      setError(e?.message || 'Failed to load SquadCarts');
      setOwnedSquadCarts([]);
    } finally {
      setLoading(false);
    }
  }, [token, authHeaders]);

  // Load whenever auth token becomes available / changes.
  useEffect(() => {
    if (token) refreshSquadCarts();
    else setOwnedSquadCarts([]);
  }, [token, refreshSquadCarts]);

  const createSquadCart = useCallback(
    async (name: string, description?: string, items?: { productId: number; quantity: number }[]) => {
      setError('');
      try {
        const res = await fetch(`${API}/api/squad-carts`, {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({ name, description, items }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || 'Failed to create SquadCart');
        }
        const cart: SquadCart = await res.json();
        setOwnedSquadCarts((prev) => [cart, ...prev]);
        return cart;
      } catch (e: any) {
        setError(e?.message || 'Failed to create SquadCart');
        return null;
      }
    },
    [authHeaders]
  );

  const createFromSmartCart = useCallback(
    async (smartCartId: number, ownerSessionId: string, name?: string) => {
      setError('');
      try {
        const res = await fetch(`${API}/api/squad-carts/from-smart-cart/${smartCartId}`, {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({ ownerSessionId, name }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || 'Failed to convert SmartCart');
        }
        const cart: SquadCart = await res.json();
        setOwnedSquadCarts((prev) => [cart, ...prev]);
        return cart;
      } catch (e: any) {
        setError(e?.message || 'Failed to convert SmartCart');
        return null;
      }
    },
    [authHeaders]
  );

  const getSquadCart = useCallback(
    async (shareCode: string): Promise<{ cart: SquadCart | null; moved: boolean; error: string }> => {
      try {
        const res = await fetch(`${API}/api/squad-carts/${shareCode}`, { headers: authHeaders(false) });
        if (res.status === 410) {
          const body = await res.json().catch(() => ({}));
          return { cart: null, moved: true, error: body.error || 'This SquadCart has already been moved to Main Cart.' };
        }
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          return { cart: null, moved: false, error: body.error || 'SquadCart not found' };
        }
        return { cart: await res.json(), moved: false, error: '' };
      } catch (e: any) {
        return { cart: null, moved: false, error: e?.message || 'Failed to load SquadCart' };
      }
    },
    [authHeaders]
  );

  const mutate = useCallback(
    async (url: string, method: string, body?: any): Promise<SquadCart | null> => {
      setError('');
      try {
        const res = await fetch(url, {
          method,
          headers: authHeaders(),
          body: body !== undefined ? JSON.stringify(body) : undefined,
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || 'Request failed');
        }
        return await res.json();
      } catch (e: any) {
        setError(e?.message || 'Request failed');
        return null;
      }
    },
    [authHeaders]
  );

  const addItem = useCallback(
    (shareCode: string, productId: number, quantity = 1) =>
      mutate(`${API}/api/squad-carts/${shareCode}/items`, 'POST', { productId, quantity }),
    [mutate]
  );

  const updateItem = useCallback(
    (shareCode: string, itemId: number, quantity: number) =>
      mutate(`${API}/api/squad-carts/${shareCode}/items/${itemId}`, 'PATCH', { quantity }),
    [mutate]
  );

  const removeItem = useCallback(
    (shareCode: string, itemId: number) =>
      mutate(`${API}/api/squad-carts/${shareCode}/items/${itemId}`, 'DELETE'),
    [mutate]
  );

  const replaceItem = useCallback(
    (shareCode: string, itemId: number, productId: number) =>
      mutate(`${API}/api/squad-carts/${shareCode}/items/${itemId}/replace`, 'PATCH', { productId }),
    [mutate]
  );

  const vote = useCallback(
    (shareCode: string, itemId: number, v: 'LIKE' | 'DISLIKE' | null) =>
      mutate(`${API}/api/squad-carts/${shareCode}/items/${itemId}/vote`, 'POST', { vote: v }),
    [mutate]
  );

  const moveToMainCart = useCallback(
    async (shareCode: string): Promise<MoveToMainResult | null> => {
      setError('');
      try {
        const res = await fetch(`${API}/api/squad-carts/${shareCode}/move-to-main`, {
          method: 'POST',
          headers: authHeaders(),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || 'Failed to move to Main Cart');
        }
        const result: MoveToMainResult = await res.json();
        setOwnedSquadCarts((prev) => prev.filter((c) => c.shareCode !== shareCode));
        return result;
      } catch (e: any) {
        setError(e?.message || 'Failed to move to Main Cart');
        return null;
      }
    },
    [authHeaders]
  );

  const deleteSquadCart = useCallback(
    async (shareCode: string): Promise<boolean> => {
      setError('');
      try {
        const res = await fetch(`${API}/api/squad-carts/${shareCode}`, { method: 'DELETE', headers: authHeaders(false) });
        if (!res.ok) throw new Error('Delete failed');
        setOwnedSquadCarts((prev) => prev.filter((c) => c.shareCode !== shareCode));
        return true;
      } catch (e: any) {
        setError(e?.message || 'Delete failed');
        return false;
      }
    },
    [authHeaders]
  );

  return (
    <SquadCartStore.Provider
      value={{
        ownedSquadCarts,
        loading,
        error,
        refreshSquadCarts,
        createSquadCart,
        createFromSmartCart,
        getSquadCart,
        addItem,
        updateItem,
        removeItem,
        replaceItem,
        vote,
        moveToMainCart,
        deleteSquadCart,
      }}
    >
      {children}
    </SquadCartStore.Provider>
  );
}

export function useSquadCartStore() {
  const ctx = useContext(SquadCartStore);
  if (ctx === undefined) {
    throw new Error('useSquadCartStore must be used within a SquadCartStoreProvider');
  }
  return ctx;
}
