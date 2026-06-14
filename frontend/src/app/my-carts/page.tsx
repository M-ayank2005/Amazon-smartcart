'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ShoppingCart, Share2, Trash2, Pencil, Check, X, Loader2,
  ChevronDown, ChevronUp, Sparkles, Package, Copy, Repeat, Minus, Plus,
  AlertCircle, CheckCircle2, CreditCard,
} from 'lucide-react';
import { useSmartCartStore } from '@/context/SmartCartStore';
import { useCart } from '@/context/CartContext';
import ProductImage from '@/components/ProductImage';
import ReplacementModal, { type ReplacementProduct } from '@/components/ReplacementModal';
import type { SavedSmartCart, SavedSmartCartItem } from '@/types/smartcart';

const STRATEGY_LABEL: Record<string, string> = {
  personalized: 'Personalized',
  best_reviewed: 'Best Reviewed',
  budget_saver: 'Budget Saver',
};

// Build a clean { id, quantity } payload, deduping by product id (summing qty).
function toPayload(items: { productId: number; quantity: number }[]): { id: number; quantity: number }[] {
  const m = new Map<number, number>();
  for (const it of items) m.set(it.productId, (m.get(it.productId) || 0) + it.quantity);
  return [...m.entries()].map(([id, quantity]) => ({ id, quantity }));
}

function SavedCartCard({
  cart,
  expanded,
  onToggle,
  selected,
  onToggleSelect,
}: {
  cart: SavedSmartCart;
  expanded: boolean;
  onToggle: () => void;
  selected: boolean;
  onToggleSelect: () => void;
}) {
  const { renameCart, deleteCart, shareCart, updateCartItems } = useSmartCartStore();
  const { setCart } = useCart();

  const [editing, setEditing] = useState(false);
  const [nameDraft, setNameDraft] = useState(cart.name);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shareCode, setShareCode] = useState<string | null>(cart.shareCode);
  const [isShared, setIsShared] = useState(cart.isShared);

  // Item-editing state
  const [updating, setUpdating] = useState(false);
  const [editErr, setEditErr] = useState('');
  const [replaceTarget, setReplaceTarget] = useState<SavedSmartCartItem | null>(null);

  const itemCount = cart.items.reduce((a, b) => a + b.quantity, 0);
  const createdDate = new Date(cart.createdAt).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
  });

  const hasBudget = cart.budget !== null && cart.budget !== undefined;
  const overBudget = hasBudget && cart.subtotal > (cart.budget as number);
  const budgetRemaining = hasBudget ? Math.max(0, (cart.budget as number) - cart.subtotal) : null;

  // ── Persistence helper: always sends the FULL item list (backend replaces atomically) ──
  async function persist(items: { productId: number; quantity: number }[]): Promise<boolean> {
    setUpdating(true);
    setEditErr('');
    const ok = await updateCartItems(cart.id, toPayload(items));
    setUpdating(false);
    if (!ok) setEditErr('Could not save changes. Please try again.');
    return ok;
  }

  async function handleRename() {
    if (!nameDraft.trim()) return;
    setBusy(true);
    await renameCart(cart.id, nameDraft.trim());
    setBusy(false);
    setEditing(false);
  }

  async function handleDelete() {
    if (!confirm(`Delete "${cart.name}"? This cannot be undone.`)) return;
    setBusy(true);
    await deleteCart(cart.id);
    setBusy(false);
  }

  function handleUseInSidebar() {
    setCart(cart.items.map((it) => ({ ...it.product, quantity: it.quantity })));
  }

  async function handleShare() {
    setBusy(true);
    const result = await shareCart(cart.id);
    setBusy(false);
    if (result) {
      setShareCode(result.shareCode);
      setIsShared(true);
      const url = `${window.location.origin}/shared-cart/${result.shareCode}`;
      try {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      } catch { /* clipboard may be unavailable */ }
    }
  }

  async function copyShareLink() {
    if (!shareCode) return;
    const url = `${window.location.origin}/shared-cart/${shareCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch { /* ignore */ }
  }

  // ── Item editing actions (reconstruct full item array, then persist) ─────────
  async function incQty(it: SavedSmartCartItem) {
    const items = cart.items.map((x) => ({
      productId: x.productId,
      quantity: x.productId === it.productId ? x.quantity + 1 : x.quantity,
    }));
    await persist(items);
  }

  async function decQty(it: SavedSmartCartItem) {
    if (it.quantity > 1) {
      const items = cart.items.map((x) => ({
        productId: x.productId,
        quantity: x.productId === it.productId ? x.quantity - 1 : x.quantity,
      }));
      await persist(items);
    } else {
      // quantity is 1 → treat as removal
      await removeItem(it);
    }
  }

  async function removeItem(it: SavedSmartCartItem) {
    if (cart.items.length <= 1) {
      setEditErr('A saved cart must contain at least one item.');
      return;
    }
    const items = cart.items
      .filter((x) => x.productId !== it.productId)
      .map((x) => ({ productId: x.productId, quantity: x.quantity }));
    await persist(items);
  }

  async function handleReplace(product: ReplacementProduct) {
    if (!replaceTarget) return;
    const targetPid = replaceTarget.productId;
    const items = cart.items.map((x) =>
      x.productId === targetPid
        ? { productId: product.id, quantity: x.quantity }
        : { productId: x.productId, quantity: x.quantity }
    );
    const ok = await persist(items); // toPayload dedupes if replacement already existed
    if (ok) setReplaceTarget(null);
  }

  return (
    <div className={`bg-white border rounded-lg overflow-hidden ${selected ? 'border-[#FF9900] ring-1 ring-[#FF9900]' : 'border-gray-200'}`}>
      {/* Header */}
      <div className="p-4">
        <div className="flex items-start justify-between gap-3 mb-2">
          <div className="flex items-start gap-2.5 flex-1 min-w-0">
            {/* Selection checkbox for checkout */}
            <input
              type="checkbox"
              checked={selected}
              onChange={onToggleSelect}
              aria-label={`Select ${cart.name} for checkout`}
              className="mt-1 h-4 w-4 accent-[#FF9900] cursor-pointer flex-shrink-0"
            />
            <div className="flex-1 min-w-0">
            {editing ? (
              <div className="flex items-center gap-2">
                <input
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  className="flex-1 text-[15px] font-bold px-2 py-1 border border-[#D5D9D9] rounded focus:outline-none focus:ring-2 focus:ring-[#FF9900]"
                />
                <button onClick={handleRename} disabled={busy} className="p-1.5 text-[#007600] hover:bg-[#E8F5E9] rounded">
                  <Check className="h-4 w-4" />
                </button>
                <button onClick={() => { setEditing(false); setNameDraft(cart.name); }} className="p-1.5 text-[#565959] hover:bg-gray-100 rounded">
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <h3 className="text-[16px] font-bold text-[#0F1111] truncate flex items-center gap-2">
                {cart.name}
                <button onClick={() => setEditing(true)} className="text-[#565959] hover:text-[#C7511F]">
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </h3>
            )}
            {cart.detectedGoal && (
              <p className="text-[12px] text-[#565959] mt-0.5 truncate">
                {cart.detectedGoal}{cart.sourcePrompt ? ` · "${cart.sourcePrompt}"` : ''}
              </p>
            )}
            </div>
          </div>
          {isShared && (
            <span className="flex-shrink-0 text-[10px] font-bold text-[#007600] bg-[#E8F5E9] px-2 py-0.5 rounded-full flex items-center gap-1">
              <Share2 className="h-3 w-3" /> Shared
            </span>
          )}
        </div>

        {/* Meta row */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[#565959] mb-3">
          {cart.strategy && (
            <span className="font-medium text-[#0F1111]">{STRATEGY_LABEL[cart.strategy] ?? cart.strategy}</span>
          )}
          <span>{itemCount} item{itemCount !== 1 ? 's' : ''}</span>
          <span className="font-bold text-[#0F1111] text-[14px]">₹{cart.subtotal.toLocaleString()}</span>
          {hasBudget && <span>Budget ₹{(cart.budget as number).toLocaleString()}</span>}
          <span>Saved {createdDate}</span>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleUseInSidebar}
            className="flex items-center gap-1.5 bg-[#FFD814] hover:bg-[#F7CA00] text-[#0F1111] text-[12px] font-medium py-1.5 px-3 rounded-full border border-[#FCD200] transition-colors"
          >
            <ShoppingCart className="h-3.5 w-3.5" /> Use in cart
          </button>
          <button
            onClick={handleShare}
            disabled={busy}
            className="flex items-center gap-1.5 bg-[#232F3E] hover:bg-[#37475A] text-white text-[12px] font-medium py-1.5 px-3 rounded-full transition-colors"
          >
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Share2 className="h-3.5 w-3.5" />}
            {isShared ? 'Re-share' : 'Share'}
          </button>
          <button
            onClick={onToggle}
            className="flex items-center gap-1.5 bg-white hover:bg-[#F7FAFA] text-[#0F1111] text-[12px] font-medium py-1.5 px-3 rounded-full border border-[#D5D9D9] transition-colors"
          >
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            {expanded ? 'Done editing' : 'Edit items'}
          </button>
          <button
            onClick={handleDelete}
            disabled={busy}
            className="flex items-center gap-1.5 bg-white hover:bg-[#FFF8F8] text-[#CC0C39] text-[12px] font-medium py-1.5 px-3 rounded-full border border-[#FFCDD2] transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" /> Delete
          </button>
        </div>

        {/* Share link row */}
        {isShared && shareCode && (
          <div className="mt-3 flex items-center gap-2 bg-[#F0F2F2] rounded p-2">
            <span className="text-[12px] text-[#565959] truncate flex-1">/shared-cart/{shareCode}</span>
            <button onClick={copyShareLink} className="flex items-center gap-1 text-[12px] text-[#007185] hover:text-[#C7511F] font-medium">
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied!' : 'Copy link'}
            </button>
          </div>
        )}
      </div>

      {/* ── Expanded full-width editor ── */}
      {expanded && (
        <div className="border-t border-gray-200">
          {/* Editor toolbar */}
          <div className="flex items-center justify-between px-4 py-2 bg-[#F7FAFA] border-b border-gray-200">
            <span className="text-[13px] font-bold text-[#0F1111]">Edit items</span>
            <div className="flex items-center gap-3 text-[12px]">
              {updating && (
                <span className="flex items-center gap-1 text-[#565959]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Saving…
                </span>
              )}
              <span className="text-[#0F1111]">Subtotal: <b>₹{cart.subtotal.toLocaleString()}</b></span>
            </div>
          </div>

          {/* Budget status */}
          {hasBudget && (
            overBudget ? (
              <div className="mx-4 mt-3 bg-[#FFEBEE] border border-[#FFCDD2] rounded p-2 flex items-start gap-2">
                <AlertCircle className="h-4 w-4 text-[#CC0C39] flex-shrink-0 mt-0.5" />
                <p className="text-[12px] text-[#CC0C39]">
                  Over budget by ₹{(cart.subtotal - (cart.budget as number)).toLocaleString()}. You can still keep these items.
                </p>
              </div>
            ) : (
              <div className="mx-4 mt-3 flex items-center gap-1.5 text-[12px] text-[#007600]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                ₹{budgetRemaining?.toLocaleString()} remaining from budget
              </div>
            )
          )}

          {/* Error */}
          {editErr && (
            <div className="mx-4 mt-3 text-[12px] text-[#CC0C39] bg-[#FFEBEE] border border-[#FFCDD2] px-3 py-2 rounded">
              {editErr}
            </div>
          )}

          {/* Item rows */}
          <div className="divide-y divide-gray-100 p-2">
            {cart.items.map((it) => (
              <div key={it.id} className="flex flex-col sm:flex-row sm:items-center gap-3 p-2">
                {/* Image + name */}
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="w-[56px] h-[56px] flex-shrink-0 border border-gray-200 rounded p-1 flex items-center justify-center bg-white">
                    <ProductImage src={it.product.imageUrl} alt={it.product.name} className="max-w-full max-h-full object-contain" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13px] text-[#0F1111] line-clamp-2 leading-snug">{it.product.name}</p>
                    <p className="text-[12px] text-[#565959]">₹{it.product.price.toLocaleString()} each</p>
                  </div>
                </div>

                {/* Quantity controls */}
                <div className="flex items-center gap-3">
                  <div className="flex items-center border border-[#D5D9D9] rounded-lg overflow-hidden bg-[#F0F2F2]">
                    <button
                      onClick={() => decQty(it)}
                      disabled={updating}
                      className="px-2.5 py-1 hover:bg-[#D5D9D9] disabled:opacity-50 text-[#0F1111] transition-colors"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="px-3 py-1 text-[13px] font-medium bg-white border-x border-[#D5D9D9] min-w-[36px] text-center">
                      {it.quantity}
                    </span>
                    <button
                      onClick={() => incQty(it)}
                      disabled={updating}
                      className="px-2.5 py-1 hover:bg-[#D5D9D9] disabled:opacity-50 text-[#0F1111] transition-colors"
                      aria-label="Increase quantity"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Item total */}
                  <div className="text-[14px] font-bold text-[#0F1111] min-w-[80px] text-right">
                    ₹{(it.product.price * it.quantity).toLocaleString()}
                  </div>

                  {/* Replace / Remove */}
                  <button
                    onClick={() => setReplaceTarget(it)}
                    disabled={updating}
                    className="flex items-center gap-1 text-[12px] text-[#0F1111] hover:bg-[#F7FAFA] disabled:opacity-50 border border-[#D5D9D9] rounded-full py-1.5 px-3 transition-colors"
                  >
                    <Repeat className="h-3.5 w-3.5" /> Replace
                  </button>
                  <button
                    onClick={() => removeItem(it)}
                    disabled={updating}
                    className="flex items-center gap-1 text-[12px] text-[#CC0C39] hover:bg-[#FFF8F8] disabled:opacity-50 border border-[#FFCDD2] rounded-full py-1.5 px-3 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Replacement modal for this cart */}
      <ReplacementModal
        isOpen={!!replaceTarget}
        targetProduct={replaceTarget ? { id: replaceTarget.productId, name: replaceTarget.product.name } : null}
        cartProductIds={cart.items.map((it) => it.productId)}
        budgetRemaining={budgetRemaining}
        onClose={() => setReplaceTarget(null)}
        onReplace={handleReplace}
      />
    </div>
  );
}

export default function MyCartsPage() {
  const { carts, loading, error, refresh } = useSmartCartStore();
  const router = useRouter();
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  function toggleSelect(id: number) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  // Selected carts that still exist; merged estimate for the floating bar
  const selectedCarts = carts.filter((c) => selectedIds.includes(c.id));
  const merged = new Map<number, { price: number; qty: number }>();
  for (const c of selectedCarts) {
    for (const it of c.items) {
      const e = merged.get(it.productId);
      merged.set(it.productId, { price: it.product.price, qty: (e?.qty || 0) + it.quantity });
    }
  }
  const uniqueCount = merged.size;
  let totalQty = 0;
  let combinedSubtotal = 0;
  merged.forEach((v) => { totalQty += v.qty; combinedSubtotal += v.price * v.qty; });

  function proceedToCheckout() {
    const ids = selectedCarts.map((c) => c.id);
    if (ids.length === 0) return;
    router.push(`/checkout?cartIds=${ids.join(',')}`);
  }

  return (
    <div className="max-w-[1400px] mx-auto px-4 py-6 text-[#0F1111] pb-28">
      {/* Breadcrumb */}
      <div className="text-[12px] text-[#565959] mb-4">
        <Link href="/" className="text-[#007185] hover:text-[#C7511F] hover:underline">Home</Link>
        <span className="mx-1">›</span>
        <span>My SmartCarts</span>
      </div>

      <div className="flex items-center justify-between mb-5">
        <h1 className="text-[24px] font-bold flex items-center gap-2">
          <Sparkles className="h-6 w-6 text-[#FF9900]" />
          My SmartCarts
          <span className="text-[15px] font-normal text-[#565959]">({carts.length})</span>
        </h1>
        <button
          onClick={() => refresh()}
          className="text-[13px] text-[#007185] hover:text-[#C7511F] hover:underline"
        >
          Refresh
        </button>
      </div>

      {!loading && carts.length > 0 && (
        <p className="text-[13px] text-[#565959] mb-3">
          Tick one or more carts to combine them into a single checkout.
        </p>
      )}

      {loading && (
        <div className="flex flex-col items-center justify-center py-20">
          <Loader2 className="animate-spin h-8 w-8 text-[#FF9900] mb-3" />
          <p className="text-[13px] text-[#565959]">Loading your saved carts…</p>
        </div>
      )}

      {!loading && error && (
        <div className="bg-[#FFEBEE] border border-[#FFCDD2] rounded p-3 text-[13px] text-[#CC0C39] mb-4">
          {error}
        </div>
      )}

      {!loading && !error && carts.length === 0 && (
        <div className="bg-white border border-gray-200 rounded-lg p-10 text-center">
          <Package className="h-12 w-12 text-gray-300 mx-auto mb-3" />
          <p className="text-[16px] font-bold text-[#0F1111] mb-1">No saved SmartCarts yet</p>
          <p className="text-[13px] text-[#565959] mb-4">
            Use SmartCart AI to generate a cart, then click <b>Save SmartCart</b> to keep it here.
          </p>
          <Link href="/" className="text-[13px] text-[#007185] hover:text-[#C7511F] hover:underline">
            ← Go to SmartCart AI
          </Link>
        </div>
      )}

      {!loading && carts.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
          {carts.map((cart) => (
            <div
              key={cart.id}
              className={expandedId === cart.id ? 'md:col-span-2 lg:col-span-3' : ''}
            >
              <SavedCartCard
                cart={cart}
                expanded={expandedId === cart.id}
                onToggle={() => setExpandedId(expandedId === cart.id ? null : cart.id)}
                selected={selectedIds.includes(cart.id)}
                onToggleSelect={() => toggleSelect(cart.id)}
              />
            </div>
          ))}
        </div>
      )}

      {/* ── Floating checkout bar ── */}
      {selectedCarts.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-gray-300 shadow-[0_-2px_10px_rgba(0,0,0,0.08)]">
          <div className="max-w-[1400px] mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[13px]">
              <span className="font-bold text-[#0F1111]">
                {selectedCarts.length} cart{selectedCarts.length !== 1 ? 's' : ''} selected
              </span>
              <span className="text-[#565959]">{uniqueCount} unique product{uniqueCount !== 1 ? 's' : ''}</span>
              <span className="text-[#565959]">{totalQty} item{totalQty !== 1 ? 's' : ''}</span>
              <span className="text-[#0F1111]">Estimated subtotal: <b className="text-[16px]">₹{combinedSubtotal.toLocaleString()}</b></span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setSelectedIds([])}
                className="text-[13px] text-[#007185] hover:text-[#C7511F] hover:underline"
              >
                Clear
              </button>
              <button
                onClick={proceedToCheckout}
                className="flex items-center gap-2 bg-[#FFD814] hover:bg-[#F7CA00] text-[#0F1111] text-[13px] font-bold py-2.5 px-5 rounded-full border border-[#FCD200] shadow-sm transition-colors"
              >
                <CreditCard className="h-4 w-4" /> Proceed to Checkout
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
