// Shared frontend types for the DB-backed saved SmartCart system (Phase 4).

export type SavedSmartCartItem = {
  id: number;
  smartCartId: number;
  productId: number;
  quantity: number;
  product: {
    id: number;
    name: string;
    description: string;
    price: number;
    imageUrl: string | null;
    rating: number;
    numReviews: number;
    categoryId: number;
    category?: { id: number; name: string } | null;
  };
};

export type SavedSmartCart = {
  id: number;
  name: string;
  sourcePrompt: string | null;
  detectedGoal: string | null;
  strategy: string | null;
  budget: number | null;
  subtotal: number;
  ownerSessionId: string | null;
  isShared: boolean;
  shareCode: string | null;
  createdAt: string;
  updatedAt: string;
  items: SavedSmartCartItem[];
};

// Payload sent when saving a cart to the backend.
export type SaveSmartCartInput = {
  name: string;
  sourcePrompt?: string;
  detectedGoal?: string;
  strategy?: string;
  budget?: number;
  ownerSessionId: string;
  items: { id: number; quantity: number }[];
};

// ─── Phase 6: cart-health (checkout) types ─────────────────────────────────────

export type CartHealthProduct = {
  id: number;
  name: string;
  description: string;
  price: number;
  imageUrl: string | null;
  rating: number;
  numReviews: number;
  categoryId: number;
  category?: { id: number; name: string } | null;
};

export type CartHealthSuggestion = {
  product: CartHealthProduct;
  reason: string;
  source: 'gemini';
  relatedToProductIds: number[];
};

export type CartHealthResponse = {
  healthScore: number;
  summary: string;
  suggestions: CartHealthSuggestion[];
  missingCatalogNeeds: string[];
  warnings: string[];
  degraded?: boolean;
};

const SESSION_KEY = 'smartcart_owner_session_id';

/**
 * Returns a stable per-browser demo session id, generating one on first use.
 * Not real auth — just lets carts be owned/separated per browser while still
 * supporting real backend sharing.
 */
export function getOwnerSessionId(): string {
  if (typeof window === 'undefined') return '';
  try {
    let id = localStorage.getItem(SESSION_KEY);
    if (!id) {
      id =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    // localStorage unavailable — fall back to an ephemeral id
    return `sess_${Math.random().toString(36).slice(2, 10)}`;
  }
}
