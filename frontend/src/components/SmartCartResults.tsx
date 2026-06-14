'use client';

import { useState, useEffect } from 'react';
import {
  Sparkles, ArrowLeft, Star, ShoppingCart,
  AlertCircle, Info, CheckCircle2, Users, Wallet, Trophy,
  Repeat, Loader2, Save, Check,
} from 'lucide-react';
import Link from 'next/link';
import { useSearch } from '@/context/SearchContext';
import { useCart } from '@/context/CartContext';
import { useSmartCartStore } from '@/context/SmartCartStore';
import ProductImage from '@/components/ProductImage';
import ReplacementModal, { type ReplacementProduct } from '@/components/ReplacementModal';
import type { CartItemWithProduct, GeneratedCart } from '@/context/SearchContext';

// ─── Strategy meta ─────────────────────────────────────────────────────────────

const STRATEGY_META: Record<
  GeneratedCart['strategy'],
  { label: string; icon: React.ReactNode; badgeBg: string; badgeText: string; description: string }
> = {
  personalized: {
    label: 'Personalized',
    icon: <Users className="h-4 w-4" />,
    badgeBg: 'bg-[#E8F5E9]',
    badgeText: 'text-[#007600]',
    description: 'Tailored to your preferences and highly-rated picks',
  },
  best_reviewed: {
    label: 'Best Reviewed',
    icon: <Trophy className="h-4 w-4" />,
    badgeBg: 'bg-[#FFF8E1]',
    badgeText: 'text-[#C47D00]',
    description: "Amazon's top-rated picks — best quality and value",
  },
  budget_saver: {
    label: 'Budget Saver',
    icon: <Wallet className="h-4 w-4" />,
    badgeBg: 'bg-[#E3F2FD]',
    badgeText: 'text-[#1565C0]',
    description: 'Most affordable option covering all essentials',
  },
};

// ─── Star renderer ─────────────────────────────────────────────────────────────

function Stars({ rating }: { rating: number }) {
  const full = Math.floor(rating);
  const half = rating - full >= 0.5;
  return (
    <span className="flex items-center gap-[1px]">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          className={`h-3.5 w-3.5 ${
            i < full
              ? 'fill-[#FFA41C] text-[#FFA41C]'
              : i === full && half
              ? 'fill-[#FFA41C] text-[#FFA41C]'
              : 'fill-gray-200 text-gray-200'
          }`}
        />
      ))}
    </span>
  );
}

// ─── Recompute cart totals after an edit ────────────────────────────────────────

function recomputeCart(cart: GeneratedCart): GeneratedCart {
  const subtotal = cart.items.reduce((sum, it) => sum + it.price * (it.quantity ?? 1), 0);
  return {
    ...cart,
    subtotal,
    budgetRemaining: Math.max(0, cart.budget - subtotal),
  };
}

// ─── Cart option card ──────────────────────────────────────────────────────────

function CartOptionCard({
  cart,
  isSelected,
  onSelect,
}: {
  cart: GeneratedCart;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const meta = STRATEGY_META[cart.strategy];
  const isOverBudget = cart.subtotal > cart.budget;

  return (
    <button
      onClick={onSelect}
      className={`w-full text-left rounded-lg border-2 p-4 transition-all ${
        isSelected
          ? 'border-[#FF9900] bg-[#FFFDF5] shadow-md'
          : 'border-gray-200 bg-white hover:border-[#FF9900]/50 hover:shadow-sm'
      }`}
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="flex items-center gap-2">
          <span className={`flex items-center gap-1 text-[11px] font-bold px-2 py-1 rounded-full ${meta.badgeBg} ${meta.badgeText}`}>
            {meta.icon}
            {meta.label}
          </span>
          {isSelected && <span className="text-[11px] font-bold text-[#FF9900]">Selected ✓</span>}
        </div>
        {isOverBudget && (
          <span className="text-[10px] font-bold text-[#CC0C39] bg-[#FFEBEE] px-2 py-0.5 rounded-full whitespace-nowrap">
            Over budget
          </span>
        )}
      </div>

      <p className="text-[12px] text-[#565959] mb-3 leading-snug">{meta.description}</p>

      <div className="grid grid-cols-3 gap-2 text-center">
        <div>
          <div className="text-[16px] font-bold text-[#0F1111]">₹{cart.subtotal.toLocaleString()}</div>
          <div className="text-[10px] text-[#565959]">Total</div>
        </div>
        <div>
          <div className="text-[16px] font-bold text-[#0F1111]">{cart.items.length}</div>
          <div className="text-[10px] text-[#565959]">Items</div>
        </div>
        <div>
          <div className={`text-[16px] font-bold ${cart.confidenceScore >= 0.8 ? 'text-[#007600]' : cart.confidenceScore >= 0.5 ? 'text-[#C47D00]' : 'text-[#CC0C39]'}`}>
            {Math.round(cart.confidenceScore * 100)}%
          </div>
          <div className="text-[10px] text-[#565959]">Confidence</div>
        </div>
      </div>

      {!isOverBudget && cart.budgetRemaining > 0 && (
        <div className="mt-2 flex items-center gap-1 text-[11px] text-[#007600]">
          <CheckCircle2 className="h-3 w-3" />
          ₹{cart.budgetRemaining.toLocaleString()} remaining
        </div>
      )}

      {cart.missingImportantItems.length > 0 && (
        <div className="mt-2 text-[11px] text-[#CC0C39]">
          ⚠ Missing: {cart.missingImportantItems.slice(0, 2).join(', ')}
          {cart.missingImportantItems.length > 2 && ` +${cart.missingImportantItems.length - 2} more`}
        </div>
      )}
    </button>
  );
}

// ─── Main component ─────────────────────────────────────────────────────────────

export default function SmartCartResults() {
  const { smartCartResponse, searchQuery, clearSearch } = useSearch();
  const { cart, setCart } = useCart();
  const { saveCart } = useSmartCartStore();

  const [selectedCartIndex, setSelectedCartIndex] = useState(0);

  // Editable local copies of the generated carts (Phase 4)
  const [editableCarts, setEditableCarts] = useState<GeneratedCart[]>([]);

  // Save-to-My-SmartCarts state
  const [saveName, setSaveName] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);

  // Replacement modal state (data fetching now lives in ReplacementModal)
  const [replaceTarget, setReplaceTarget] = useState<CartItemWithProduct | null>(null);

  // Initialize / refresh editable carts whenever a new SmartCart response arrives
  useEffect(() => {
    if (smartCartResponse?.generatedCarts) {
      setEditableCarts(
        smartCartResponse.generatedCarts.map((c) => ({
          ...c,
          items: c.items.map((it) => ({ ...it })),
          coveredGroups: [...c.coveredGroups],
          missingImportantItems: [...c.missingImportantItems],
        }))
      );
      setSelectedCartIndex(0);
    }
  }, [smartCartResponse]);

  // Reset the default save name + saved flag when the selected cart changes
  useEffect(() => {
    const list = smartCartResponse?.generatedCarts;
    if (!list || list.length === 0) return;
    const c = list[Math.min(selectedCartIndex, list.length - 1)];
    const strat = STRATEGY_META[c.strategy]?.label ?? c.strategy;
    setSaveName(`${smartCartResponse?.detectedGoal ?? 'SmartCart'} - ${strat}`);
    setSavedOk(false);
  }, [selectedCartIndex, smartCartResponse]);

  if (!smartCartResponse) return null;

  const {
    shoppingPlan, detectedGoal, budget, budgetType, budgetMode,
    reasoningSummary, warnings, missingCatalogNeeds,
  } = smartCartResponse;

  const carts = editableCarts.length ? editableCarts : smartCartResponse.generatedCarts;
  if (!carts || carts.length === 0) return null;

  const activeIndex = Math.min(selectedCartIndex, carts.length - 1);
  const activeCart = carts[activeIndex];
  const activeOverBudget = activeCart.subtotal > activeCart.budget;
  const allCartsEmpty = carts.every((c) => c.items.length === 0);

  // ── Replacement actions ─────────────────────────────────────────────────────

  function openReplace(item: CartItemWithProduct) {
    setReplaceTarget(item);
  }

  function closeReplace() {
    setReplaceTarget(null);
  }

  function applyReplacement(product: ReplacementProduct) {
    if (!replaceTarget) return;
    const targetId = replaceTarget.id;

    setEditableCarts((prev) => {
      const next = [...prev];
      const cart = next[activeIndex];
      if (!cart) return prev;

      const newItems = cart.items
        .map((it) => {
          if (it.id !== targetId) return it;
          const prevQty = it.quantity ?? 1;
          return {
            id: product.id,
            name: product.name,
            description: product.description,
            price: product.price,
            imageUrl: product.imageUrl,
            rating: product.rating,
            numReviews: product.numReviews,
            categoryId: product.categoryId,
            quantity: prevQty,
          } as CartItemWithProduct;
        })
        // If the replacement duplicates an existing different item, drop the duplicate
        .filter((it, idx, arr) => arr.findIndex((x) => x.id === it.id) === idx);

      next[activeIndex] = recomputeCart({ ...cart, items: newItems });
      return next;
    });

    closeReplace();
  }

  function handleUseThisCart() {
    const newItemsMap = new Map(cart.map(item => [item.id, item]));
    activeCart.items.forEach(item => {
      const qty = item.quantity ?? 1;
      if (newItemsMap.has(item.id)) {
        const existing = newItemsMap.get(item.id)!;
        newItemsMap.set(item.id, { ...existing, quantity: existing.quantity + qty });
      } else {
        newItemsMap.set(item.id, { ...item, quantity: qty });
      }
    });
    setCart(Array.from(newItemsMap.values()));
  }

  async function handleSaveSmartCart() {
    if (activeCart.items.length === 0) return;
    setSaving(true);
    setSavedOk(false);
    const saved = await saveCart({
      name: saveName.trim() || `${detectedGoal}`,
      sourcePrompt: searchQuery,
      detectedGoal,
      strategy: activeCart.strategy,
      budget,
      items: activeCart.items.map((i) => ({ id: i.id, quantity: i.quantity ?? 1 })),
    });
    setSaving(false);
    if (saved) setSavedOk(true);
  }

  return (
    <div className="max-w-[1400px] mx-auto px-4 py-6 text-[#0F1111]">

      {/* ── Back button ── */}
      <button
        onClick={clearSearch}
        className="flex items-center gap-1.5 text-[#007185] hover:text-[#C7511F] text-[13px] mb-4"
      >
        <ArrowLeft className="h-4 w-4" /> Back to browsing
      </button>

      {/* ── Goal / budget header ── */}
      <div className="bg-white p-5 mb-4 border border-gray-200 rounded-sm">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-3">
          <div>
            <h1 className="text-[21px] font-bold flex items-center gap-2 mb-1">
              <Sparkles className="h-5 w-5 text-[#FF9900]" />
              {detectedGoal}
            </h1>
            <p className="text-[13px] text-[#565959]">Based on: &quot;{searchQuery}&quot;</p>
          </div>
          <div className="flex gap-4 text-[13px] flex-shrink-0">
            <div className="text-center">
              <div className="text-[18px] font-bold text-[#0F1111]">₹{budget.toLocaleString()}</div>
              <div className="text-[#565959]">{budgetType === 'inferred' ? 'Inferred budget' : 'Your budget'}</div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 mb-3">
          <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
            budgetMode === 'hard_cap'     ? 'bg-[#FFEBEE] text-[#CC0C39]' :
            budgetMode === 'exact_target' ? 'bg-[#E3F2FD] text-[#1565C0]' :
                                           'bg-[#E8F5E9] text-[#007600]'
          }`}>
            {budgetMode === 'hard_cap' ? '🔒 Hard Cap' :
             budgetMode === 'exact_target' ? '🎯 Exact Target' :
             '💡 Flexible Budget'}
          </span>
        </div>

        {shoppingPlan?.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-3">
            {shoppingPlan.map((group, i) => (
              <span
                key={i}
                className={`text-[11px] px-2 py-1 rounded-full border ${
                  group.priority === 'must_have'
                    ? 'border-[#FF9900] bg-[#FFF8E1] text-[#C47D00]'
                    : 'border-gray-300 bg-[#F0F2F2] text-[#565959]'
                }`}
              >
                {group.priority === 'must_have' ? '★ ' : '◦ '}{group.group}
              </span>
            ))}
          </div>
        )}

        <div className="bg-[#F0F2F2] rounded p-3">
          <p className="text-[13px] text-[#565959]">{reasoningSummary}</p>
        </div>
      </div>

      {/* ── Warnings ── */}
      {warnings?.length > 0 && (
        <div className="bg-[#FFF8E1] border border-[#FFE082] rounded p-3 mb-4 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 text-[#FF9900] flex-shrink-0 mt-0.5" />
          <div>
            {warnings.map((w, i) => (
              <p key={i} className="text-[13px] text-[#0F1111]">{w}</p>
            ))}
          </div>
        </div>
      )}

      {/* ── Missing catalog needs ── */}
      {missingCatalogNeeds?.length > 0 && (
        <div className="bg-[#E3F2FD] border border-[#90CAF9] rounded p-3 mb-4 flex items-start gap-2">
          <Info className="h-4 w-4 text-[#1565C0] flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-[13px] font-bold text-[#1565C0] mb-1">Items not available in catalog:</p>
            <p className="text-[13px] text-[#0F1111]">{missingCatalogNeeds.join(', ')}</p>
          </div>
        </div>
      )}

      {/* ── All carts empty: actionable message ── */}
      {allCartsEmpty && (
        <div className="bg-white border border-[#FFE082] rounded p-5 mb-4 text-center">
          <AlertCircle className="h-8 w-8 text-[#FF9900] mx-auto mb-2" />
          <p className="text-[15px] font-bold text-[#0F1111] mb-1">No matching products found</p>
          <p className="text-[13px] text-[#565959] max-w-xl mx-auto">
            The agent could not find catalog products for this request within budget.
            Try broadening your query, raising the budget, or running the seed data
            (<code className="bg-[#F0F2F2] px-1 rounded">npm run seed</code> /{' '}
            <code className="bg-[#F0F2F2] px-1 rounded">npm run seed:more</code>) to add more products.
          </p>
        </div>
      )}

      {/* ── Cart option selector ── */}
      <div className="mb-4">
        <h2 className="text-[17px] font-bold mb-3">
          Choose a cart option
          <span className="text-[13px] font-normal text-[#565959] ml-2">
            — {carts.length} options generated
          </span>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {carts.map((cart, i) => (
            <CartOptionCard
              key={cart.id}
              cart={cart}
              isSelected={i === activeIndex}
              onSelect={() => setSelectedCartIndex(i)}
            />
          ))}
        </div>
      </div>

      {/* ── Selected cart items ── */}
      <div className="bg-white p-5 border border-gray-200 rounded-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-[21px] font-bold flex items-center gap-2">
              {STRATEGY_META[activeCart.strategy].icon}
              {activeCart.name}
              <span className="text-[15px] font-normal text-[#565959]">
                ({activeCart.items.length} items)
              </span>
            </h2>
            <p className="text-[12px] text-[#565959] mt-0.5">{activeCart.explanation}</p>
          </div>
          <div className="flex items-center gap-3 flex-shrink-0">
            <span className="text-[15px] text-[#0F1111]">
              Total: <b className="text-[18px]">₹{activeCart.subtotal.toLocaleString()}</b>
            </span>
            <button
              onClick={handleUseThisCart}
              disabled={activeCart.items.length === 0}
              className="flex items-center gap-2 bg-[#FFD814] hover:bg-[#F7CA00] disabled:opacity-50 text-[#0F1111] text-[13px] font-bold py-2.5 px-5 rounded-full border border-[#FCD200] shadow-sm transition-colors"
            >
              <ShoppingCart className="h-4 w-4" />
              Use this cart
            </button>
          </div>
        </div>

        {/* Over-budget banner */}
        {activeOverBudget && (
          <div className="mb-4 bg-[#FFEBEE] border border-[#FFCDD2] rounded p-3 flex items-start gap-2">
            <AlertCircle className="h-4 w-4 text-[#CC0C39] flex-shrink-0 mt-0.5" />
            <p className="text-[13px] text-[#CC0C39]">
              This cart is over budget by ₹{(activeCart.subtotal - activeCart.budget).toLocaleString()}.
              You can still use it, or replace items with cheaper options.
            </p>
          </div>
        )}

        {/* Save to My SmartCarts */}
        {activeCart.items.length > 0 && (
          <div className="mb-4 bg-[#F7FAFA] border border-gray-200 rounded p-3 flex flex-wrap items-center gap-2">
            <span className="text-[13px] font-medium text-[#0F1111]">Cart name:</span>
            <input
              type="text"
              value={saveName}
              onChange={(e) => { setSaveName(e.target.value); setSavedOk(false); }}
              className="flex-1 min-w-[180px] text-[13px] px-3 py-1.5 border border-[#D5D9D9] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FF9900]"
              placeholder="Name this SmartCart"
            />
            <button
              onClick={handleSaveSmartCart}
              disabled={saving || savedOk}
              className="flex items-center gap-1.5 bg-[#232F3E] hover:bg-[#37475A] disabled:opacity-60 text-white text-[13px] font-medium py-1.5 px-4 rounded-full transition-colors"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : savedOk ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
              {saving ? 'Saving…' : savedOk ? 'Saved to My SmartCarts' : 'Save SmartCart'}
            </button>
            {savedOk && (
              <Link href="/my-carts" className="text-[13px] text-[#007185] hover:text-[#C7511F] hover:underline">
                View My SmartCarts →
              </Link>
            )}
          </div>
        )}

        {/* Product grid */}
        {activeCart.items.length > 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {activeCart.items.map((item) => (
              <div
                key={item.id}
                className="border border-gray-200 rounded-sm p-3 bg-white hover:shadow-md transition-shadow group/card flex flex-col"
              >
                <div className="relative aspect-square bg-white flex items-center justify-center p-2 mb-2">
                  <ProductImage
                    src={item.imageUrl}
                    alt={item.name}
                    className="max-w-full max-h-full object-contain group-hover/card:scale-105 transition-transform duration-200"
                  />
                </div>

                <div className="flex-1 flex flex-col">
                  <h3 className="text-[13px] text-[#0F1111] line-clamp-2 leading-snug mb-1">{item.name}</h3>
                  <p className="text-[12px] text-gray-500 line-clamp-1 mb-1">{item.description}</p>
                  <div className="flex items-center gap-1 mb-1">
                    <Stars rating={item.rating} />
                    <span className="text-[12px] text-[#007185]">{item.numReviews?.toLocaleString()}</span>
                  </div>
                  <div className="flex items-baseline gap-1 mb-1">
                    <span className="text-[21px] font-medium text-[#0F1111]">₹{item.price.toLocaleString()}</span>
                  </div>
                  <div className="text-[12px] text-gray-600 mb-3">FREE Delivery by <b>Tomorrow</b></div>
                </div>

                {/* Replace / Edit action */}
                <button
                  onClick={() => openReplace(item)}
                  className="w-full flex items-center justify-center gap-1.5 bg-white hover:bg-[#F7FAFA] text-[#0F1111] text-[13px] font-medium py-2 rounded-full border border-[#D5D9D9] shadow-sm transition-colors"
                >
                  <Repeat className="h-3.5 w-3.5" /> Replace
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-10 text-center">
            <p className="text-[15px] font-bold mb-1">No items in this cart option</p>
            <p className="text-[13px] text-[#565959]">Try a different option or broaden your query.</p>
          </div>
        )}

        {!activeOverBudget && activeCart.budgetRemaining > 0 && (
          <div className="mt-4 flex items-center gap-2 text-[13px] text-[#007600]">
            <CheckCircle2 className="h-4 w-4" />
            ₹{activeCart.budgetRemaining.toLocaleString()} remaining from your budget
          </div>
        )}
      </div>

      {/* ── Replacement modal (reusable) ── */}
      <ReplacementModal
        isOpen={!!replaceTarget}
        targetProduct={replaceTarget ? { id: replaceTarget.id, name: replaceTarget.name } : null}
        cartProductIds={activeCart.items.map((i) => i.id)}
        budgetRemaining={Math.max(0, activeCart.budget - activeCart.subtotal)}
        onClose={closeReplace}
        onReplace={applyReplacement}
      />
    </div>
  );
}
