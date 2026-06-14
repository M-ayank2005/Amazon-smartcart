'use client';

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ShoppingCart, Minus, Plus, Trash2, Loader2, Sparkles, CheckCircle2,
  AlertCircle, Info, Star, X, Plus as PlusIcon, Package,
} from 'lucide-react';
import { useSmartCartStore } from '@/context/SmartCartStore';
import ProductImage from '@/components/ProductImage';
import type { CartHealthResponse, CartHealthSuggestion, CartHealthProduct } from '@/types/smartcart';

const API = 'http://localhost:5000';

type CheckoutProduct = CartHealthProduct;

type CheckoutItem = {
  product: CheckoutProduct;
  quantity: number;
  sources: string[];
};

function Stars({ rating }: { rating: number }) {
  const full = Math.floor(rating);
  const half = rating - full >= 0.5;
  return (
    <span className="flex items-center gap-[1px]">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          className={`h-3.5 w-3.5 ${
            i < full || (i === full && half) ? 'fill-[#FFA41C] text-[#FFA41C]' : 'fill-gray-200 text-gray-200'
          }`}
        />
      ))}
    </span>
  );
}

function CheckoutInner() {
  const searchParams = useSearchParams();
  const { carts, loading, deleteCart } = useSmartCartStore();

  // Parse cartIds from the URL (?cartIds=1,2,3)
  const cartIds = useMemo(() => {
    const raw = searchParams.get('cartIds') || '';
    return raw.split(',').map((s) => parseInt(s.trim())).filter((n) => !isNaN(n));
  }, [searchParams]);

  // Only the current session's carts that match the requested ids
  const selectedCarts = useMemo(
    () => carts.filter((c) => cartIds.includes(c.id)),
    [carts, cartIds]
  );

  // Editable checkout cart (local only — never mutates saved carts)
  const [items, setItems] = useState<CheckoutItem[]>([]);
  const initialized = useRef(false);

  // Build the merged Main Checkout Cart once carts are available
  useEffect(() => {
    if (initialized.current) return;
    if (loading) return;
    if (selectedCarts.length === 0) return;

    const map = new Map<number, CheckoutItem>();
    for (const cart of selectedCarts) {
      for (const it of cart.items) {
        const existing = map.get(it.productId);
        if (existing) {
          existing.quantity += it.quantity;
          if (!existing.sources.includes(cart.name)) existing.sources.push(cart.name);
        } else {
          map.set(it.productId, {
            product: it.product as CheckoutProduct,
            quantity: it.quantity,
            sources: [cart.name],
          });
        }
      }
    }
    setItems([...map.values()]);
    initialized.current = true;
  }, [selectedCarts, loading]);

  // ── AI cart-health ───────────────────────────────────────────────────────────
  const [health, setHealth] = useState<CartHealthResponse | null>(null);
  const [healthLoading, setHealthLoading] = useState(false);
  const [healthError, setHealthError] = useState('');
  const [ignoredIds, setIgnoredIds] = useState<number[]>([]);
  const healthRequested = useRef(false);

  useEffect(() => {
    if (healthRequested.current) return;
    if (!initialized.current || items.length === 0) return;
    healthRequested.current = true;

    (async () => {
      setHealthLoading(true);
      setHealthError('');
      try {
        const res = await fetch(`${API}/api/ai/cart-health`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items: items.map((it) => ({ id: it.product.id, quantity: it.quantity })) }),
        });
        if (!res.ok) throw new Error('Cart-health request failed');
        const data: CartHealthResponse = await res.json();
        setHealth(data);
      } catch (e: any) {
        // Never block checkout — show a soft warning
        setHealthError('SmartCart AI health check is unavailable right now.');
      } finally {
        setHealthLoading(false);
      }
    })();
  }, [items]);

  // ── Checkout-only edits ──────────────────────────────────────────────────────
  function incQty(pid: number) {
    setItems((prev) => prev.map((it) => (it.product.id === pid ? { ...it, quantity: it.quantity + 1 } : it)));
  }
  function decQty(pid: number) {
    setItems((prev) =>
      prev
        .map((it) => (it.product.id === pid ? { ...it, quantity: it.quantity - 1 } : it))
        .filter((it) => it.quantity > 0)
    );
  }
  function removeItem(pid: number) {
    setItems((prev) => prev.filter((it) => it.product.id !== pid));
  }

  function addSuggestion(s: CartHealthSuggestion) {
    setItems((prev) => {
      const existing = prev.find((it) => it.product.id === s.product.id);
      if (existing) {
        return prev.map((it) => (it.product.id === s.product.id ? { ...it, quantity: it.quantity + 1 } : it));
      }
      return [...prev, { product: s.product, quantity: 1, sources: ['SmartCart AI suggestion'] }];
    });
    setIgnoredIds((prev) => [...prev, s.product.id]); // hide from suggestions list
  }
  function ignoreSuggestion(pid: number) {
    setIgnoredIds((prev) => [...prev, pid]);
  }

  // ── Totals ───────────────────────────────────────────────────────────────────
  const totalQty = items.reduce((a, it) => a + it.quantity, 0);
  const subtotal = items.reduce((a, it) => a + it.product.price * it.quantity, 0);

  // ── Place order (demo) ─────────────────────────────────────────────────────────
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [placing, setPlacing] = useState(false);

  // Placing the order "resolves" (removes) the checked-out saved carts.
  // Unselected carts are never touched and remain in My SmartCarts.
  async function handlePlaceOrder() {
    if (items.length === 0 || placing) return;
    setPlacing(true);
    // Delete only the carts that were selected for this checkout
    const idsToResolve = selectedCarts.map((c) => c.id);
    for (const id of idsToResolve) {
      // eslint-disable-next-line no-await-in-loop
      await deleteCart(id);
    }
    setPlacing(false);
    setOrderPlaced(true);
  }

  // Visible (non-ignored, not-yet-in-cart) suggestions
  const visibleSuggestions = (health?.suggestions ?? []).filter(
    (s) => !ignoredIds.includes(s.product.id) && !items.some((it) => it.product.id === s.product.id)
  );

  // ── Loading / empty states ─────────────────────────────────────────────────────
  if (loading && !initialized.current) {
    return (
      <div className="max-w-[1100px] mx-auto px-4 py-20 flex flex-col items-center">
        <Loader2 className="animate-spin h-8 w-8 text-[#FF9900] mb-3" />
        <p className="text-[13px] text-[#565959]">Loading your checkout…</p>
      </div>
    );
  }

  if (!loading && selectedCarts.length === 0 && !initialized.current && !orderPlaced) {
    return (
      <div className="max-w-[700px] mx-auto px-4 py-20 text-center">
        <Package className="h-12 w-12 text-gray-300 mx-auto mb-3" />
        <h1 className="text-[20px] font-bold mb-1">No carts selected for checkout</h1>
        <p className="text-[13px] text-[#565959] mb-4">
          Pick one or more saved SmartCarts to combine them into a single checkout.
        </p>
        <Link href="/my-carts" className="text-[13px] text-[#007185] hover:text-[#C7511F] hover:underline">
          ← Go to My SmartCarts
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-[1400px] mx-auto px-4 py-6 text-[#0F1111]">
      {/* Breadcrumb */}
      <div className="text-[12px] text-[#565959] mb-4">
        <Link href="/" className="text-[#007185] hover:text-[#C7511F] hover:underline">Home</Link>
        <span className="mx-1">›</span>
        <Link href="/my-carts" className="text-[#007185] hover:text-[#C7511F] hover:underline">My SmartCarts</Link>
        <span className="mx-1">›</span>
        <span>Checkout</span>
      </div>

      <h1 className="text-[24px] font-bold flex items-center gap-2 mb-1">
        <ShoppingCart className="h-6 w-6 text-[#232F3E]" />
        Main Checkout Cart
      </h1>
      <p className="text-[13px] text-[#565959] mb-5">
        Combined from {selectedCarts.length} saved cart{selectedCarts.length !== 1 ? 's' : ''}:{' '}
        {selectedCarts.map((c) => c.name).join(', ')}
      </p>

      <div className="grid lg:grid-cols-3 gap-6 items-start">
        {/* ── Left: health + items ── */}
        <div className="lg:col-span-2 space-y-4">

          {/* SmartCart AI Health */}
          <div className="bg-white border border-gray-200 rounded-lg p-5">
            <h2 className="text-[16px] font-bold flex items-center gap-2 mb-3">
              <Sparkles className="h-5 w-5 text-[#FF9900]" />
              SmartCart AI — Cart Health Check
            </h2>

            {healthLoading && (
              <div className="flex items-center gap-2 text-[13px] text-[#565959] py-4">
                <Loader2 className="animate-spin h-4 w-4" /> Analyzing your checkout cart…
              </div>
            )}

            {!healthLoading && healthError && (
              <div className="bg-[#FFF8E1] border border-[#FFE082] rounded p-3 text-[13px] text-[#0F1111] flex items-start gap-2">
                <AlertCircle className="h-4 w-4 text-[#FF9900] flex-shrink-0 mt-0.5" />
                {healthError} You can still place your order.
              </div>
            )}

            {!healthLoading && !healthError && health && (
              <>
                {/* Score + summary */}
                <div className="flex items-center gap-4 mb-3">
                  <div className={`text-[28px] font-bold ${health.healthScore >= 80 ? 'text-[#007600]' : health.healthScore >= 50 ? 'text-[#C47D00]' : 'text-[#CC0C39]'}`}>
                    {health.healthScore}%
                  </div>
                  <p className="text-[13px] text-[#565959] flex-1">{health.summary}</p>
                </div>

                {/* Backend warnings */}
                {health.warnings?.length > 0 && (
                  <div className="bg-[#FFF8E1] border border-[#FFE082] rounded p-2.5 mb-3 text-[12px] text-[#0F1111]">
                    {health.warnings.map((w, i) => <p key={i}>{w}</p>)}
                  </div>
                )}

                {/* Suggestions */}
                {visibleSuggestions.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-[13px] font-bold text-[#0F1111]">Frequently bought together — you might be missing:</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {visibleSuggestions.map((s) => (
                        <div key={s.product.id} className="border border-gray-200 rounded-lg p-3 flex gap-3">
                          <div className="w-[64px] h-[64px] flex-shrink-0 border border-gray-200 rounded p-1 flex items-center justify-center bg-white">
                            <ProductImage src={s.product.imageUrl} alt={s.product.name} className="max-w-full max-h-full object-contain" />
                          </div>
                          <div className="flex-1 min-w-0 flex flex-col">
                            <h4 className="text-[13px] font-medium text-[#0F1111] line-clamp-2 leading-snug">{s.product.name}</h4>
                            <div className="flex items-center gap-1 mt-0.5">
                              <Stars rating={s.product.rating} />
                              <span className="text-[11px] text-[#007185]">{s.product.numReviews?.toLocaleString()}</span>
                            </div>
                            <div className="text-[15px] font-bold text-[#0F1111] mt-0.5">₹{s.product.price.toLocaleString()}</div>
                            <p className="text-[11px] text-[#565959] mt-0.5 line-clamp-2">{s.reason}</p>
                            <div className="flex items-center gap-2 mt-2">
                              <button
                                onClick={() => addSuggestion(s)}
                                className="flex items-center gap-1 text-[12px] font-medium bg-[#FFD814] hover:bg-[#F7CA00] text-[#0F1111] border border-[#FCD200] rounded-full py-1 px-3 transition-colors"
                              >
                                <PlusIcon className="h-3.5 w-3.5" /> Add to checkout
                              </button>
                              <button
                                onClick={() => ignoreSuggestion(s.product.id)}
                                className="flex items-center gap-1 text-[12px] text-[#565959] hover:text-[#CC0C39] rounded-full py-1 px-2 transition-colors"
                              >
                                <X className="h-3.5 w-3.5" /> Ignore
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-[13px] text-[#007600] flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4" /> Your checkout cart looks complete.
                  </p>
                )}

                {/* Missing catalog needs */}
                {health.missingCatalogNeeds?.length > 0 && (
                  <div className="mt-3 bg-[#E3F2FD] border border-[#90CAF9] rounded p-2.5 flex items-start gap-2">
                    <Info className="h-4 w-4 text-[#1565C0] flex-shrink-0 mt-0.5" />
                    <p className="text-[12px] text-[#0F1111]">
                      <span className="font-bold text-[#1565C0]">Not in our catalog yet: </span>
                      {health.missingCatalogNeeds.join(', ')}
                    </p>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Checkout items */}
          <div className="bg-white border border-gray-200 rounded-lg p-5">
            <h2 className="text-[16px] font-bold mb-4">Items ({totalQty})</h2>
            {items.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-[15px] font-bold mb-1">Your checkout cart is empty</p>
                <Link href="/my-carts" className="text-[13px] text-[#007185] hover:underline">← Back to My SmartCarts</Link>
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {items.map((it) => (
                  <div key={it.product.id} className="flex flex-col sm:flex-row sm:items-center gap-3 py-3">
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div className="w-[64px] h-[64px] flex-shrink-0 border border-gray-200 rounded p-1 flex items-center justify-center bg-white">
                        <ProductImage src={it.product.imageUrl} alt={it.product.name} className="max-w-full max-h-full object-contain" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[13px] text-[#0F1111] line-clamp-2 leading-snug">{it.product.name}</p>
                        <p className="text-[12px] text-[#565959]">₹{it.product.price.toLocaleString()} each</p>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {it.sources.map((src, i) => (
                            <span key={i} className="text-[10px] bg-[#F0F2F2] text-[#565959] rounded-full px-2 py-0.5">{src}</span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="flex items-center border border-[#D5D9D9] rounded-lg overflow-hidden bg-[#F0F2F2]">
                        <button onClick={() => decQty(it.product.id)} className="px-2.5 py-1 hover:bg-[#D5D9D9] text-[#0F1111] transition-colors" aria-label="Decrease quantity">
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="px-3 py-1 text-[13px] font-medium bg-white border-x border-[#D5D9D9] min-w-[36px] text-center">{it.quantity}</span>
                        <button onClick={() => incQty(it.product.id)} className="px-2.5 py-1 hover:bg-[#D5D9D9] text-[#0F1111] transition-colors" aria-label="Increase quantity">
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="text-[14px] font-bold text-[#0F1111] min-w-[80px] text-right">
                        ₹{(it.product.price * it.quantity).toLocaleString()}
                      </div>
                      <button onClick={() => removeItem(it.product.id)} className="flex items-center gap-1 text-[12px] text-[#CC0C39] hover:bg-[#FFF8F8] border border-[#FFCDD2] rounded-full py-1.5 px-3 transition-colors">
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ── Right: order summary ── */}
        <div className="lg:sticky lg:top-4">
          <div className="bg-white border border-gray-200 rounded-lg p-5">
            <h3 className="text-[15px] font-bold mb-4">Order Summary</h3>
            <div className="space-y-2 text-[13px]">
              <div className="flex justify-between text-[#565959]">
                <span>Selected carts</span>
                <span className="text-[#0F1111] font-medium">{selectedCarts.length}</span>
              </div>
              <div className="flex justify-between text-[#565959]">
                <span>Items</span>
                <span className="text-[#0F1111] font-medium">{totalQty}</span>
              </div>
              <div className="flex justify-between text-[#565959]">
                <span>Items subtotal</span>
                <span className="text-[#0F1111] font-medium">₹{subtotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-[#565959]">
                <span>Delivery</span>
                <span className="text-[#007600] font-medium">FREE</span>
              </div>
              <div className="pt-3 mt-3 border-t border-gray-200 flex justify-between">
                <span className="text-[15px] font-bold">Order Total</span>
                <span className="text-[21px] font-bold text-[#0F1111]">₹{subtotal.toLocaleString()}</span>
              </div>
            </div>

            <button
              onClick={handlePlaceOrder}
              disabled={items.length === 0 || placing}
              className="w-full mt-4 bg-[#FFD814] hover:bg-[#F7CA00] disabled:opacity-50 text-[#0F1111] text-[14px] font-bold py-2.5 rounded-full border border-[#FCD200] shadow-sm transition-colors flex items-center justify-center gap-2"
            >
              {placing ? <><Loader2 className="h-4 w-4 animate-spin" /> Placing order…</> : 'Place Order'}
            </button>
            <p className="text-[11px] text-[#565959] text-center mt-2">Demo checkout — no real payment is taken.</p>
          </div>
        </div>
      </div>

      {/* ── Order placed modal ── */}
      {orderPlaced && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60" onClick={() => setOrderPlaced(false)} />
          <div className="relative bg-white rounded-lg shadow-2xl z-10 w-full max-w-md p-6 text-center">
            <CheckCircle2 className="h-14 w-14 text-[#007600] mx-auto mb-3" />
            <h2 className="text-[20px] font-bold mb-1">Order placed successfully</h2>
            <p className="text-[13px] text-[#565959] mb-1">Demo checkout complete.</p>
            <p className="text-[13px] text-[#565959] mb-1">
              {totalQty} item{totalQty !== 1 ? 's' : ''} · ₹{subtotal.toLocaleString()}
            </p>
            <p className="text-[12px] text-[#565959] mb-5">
              The checked-out SmartCart{selectedCarts.length !== 1 ? 's were' : ' was'} cleared from My SmartCarts. Your other saved carts remain.
            </p>
            <div className="flex flex-col gap-2">
              <Link href="/my-carts" className="bg-[#FFD814] hover:bg-[#F7CA00] text-[#0F1111] text-[13px] font-bold py-2.5 rounded-full border border-[#FCD200] transition-colors">
                Back to My SmartCarts
              </Link>
              <Link href="/" className="text-[13px] text-[#007185] hover:text-[#C7511F] hover:underline py-1">
                Continue shopping
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-[1100px] mx-auto px-4 py-20 flex flex-col items-center">
          <Loader2 className="animate-spin h-8 w-8 text-[#FF9900] mb-3" />
          <p className="text-[13px] text-[#565959]">Loading checkout…</p>
        </div>
      }
    >
      <CheckoutInner />
    </Suspense>
  );
}
