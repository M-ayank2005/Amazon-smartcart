'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ShoppingCart, Copy, Sparkles, Loader2, AlertCircle, Check, Star,
} from 'lucide-react';
import { useSmartCartStore } from '@/context/SmartCartStore';
import { useCart } from '@/context/CartContext';
import ProductImage from '@/components/ProductImage';
import type { SavedSmartCart } from '@/types/smartcart';

const STRATEGY_LABEL: Record<string, string> = {
  personalized: 'Personalized',
  best_reviewed: 'Best Reviewed',
  budget_saver: 'Budget Saver',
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

export default function SharedCartPage() {
  const params = useParams();
  const shareCode = Array.isArray(params?.shareCode) ? params.shareCode[0] : (params?.shareCode as string);

  const { getSharedCart, saveCart } = useSmartCartStore();
  const { cart: mainCart, setCart } = useCart();

  const [cart, setCart_] = useState<SavedSmartCart | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [copying, setCopying] = useState(false);
  const [savedCopy, setSavedCopy] = useState(false);
  const [savingCopy, setSavingCopy] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      const data = await getSharedCart(shareCode);
      if (!active) return;
      if (!data) {
        setNotFound(true);
      } else {
        setCart_(data);
      }
      setLoading(false);
    })();
    return () => { active = false; };
  }, [shareCode, getSharedCart]);

  function handleUseThisCart() {
    if (!cart) return;
    const newItemsMap = new Map(mainCart.map(item => [item.id, item]));
    cart.items.forEach(it => {
      const qty = it.quantity ?? 1;
      if (newItemsMap.has(it.product.id)) {
        const existing = newItemsMap.get(it.product.id)!;
        newItemsMap.set(it.product.id, { ...existing, quantity: existing.quantity + qty });
      } else {
        newItemsMap.set(it.product.id, { ...it.product, quantity: qty });
      }
    });
    setCart(Array.from(newItemsMap.values()));
  }

  async function handleSaveCopy() {
    if (!cart) return;
    setSavingCopy(true);
    const saved = await saveCart({
      name: `${cart.name} (copy)`,
      sourcePrompt: cart.sourcePrompt ?? undefined,
      detectedGoal: cart.detectedGoal ?? undefined,
      strategy: cart.strategy ?? undefined,
      budget: cart.budget ?? undefined,
      items: cart.items.map((it) => ({ id: it.productId, quantity: it.quantity })),
    });
    setSavingCopy(false);
    if (saved) setSavedCopy(true);
  }

  async function copyLink() {
    setCopying(true);
    try {
      await navigator.clipboard.writeText(window.location.href);
      setTimeout(() => setCopying(false), 2000);
    } catch {
      setCopying(false);
    }
  }

  if (loading) {
    return (
      <div className="max-w-[1000px] mx-auto px-4 py-20 flex flex-col items-center">
        <Loader2 className="animate-spin h-8 w-8 text-[#FF9900] mb-3" />
        <p className="text-[13px] text-[#565959]">Loading shared cart…</p>
      </div>
    );
  }

  if (notFound || !cart) {
    return (
      <div className="max-w-[700px] mx-auto px-4 py-20 text-center">
        <AlertCircle className="h-12 w-12 text-[#FF9900] mx-auto mb-3" />
        <h1 className="text-[20px] font-bold mb-1">Shared cart not found</h1>
        <p className="text-[13px] text-[#565959] mb-4">
          This share link is invalid or sharing has been disabled for this cart.
        </p>
        <Link href="/" className="text-[13px] text-[#007185] hover:text-[#C7511F] hover:underline">
          ← Back to SmartCart AI
        </Link>
      </div>
    );
  }

  const itemCount = cart.items.reduce((a, b) => a + b.quantity, 0);

  return (
    <div className="max-w-[1100px] mx-auto px-4 py-6 text-[#0F1111]">
      {/* Breadcrumb */}
      <div className="text-[12px] text-[#565959] mb-4">
        <Link href="/" className="text-[#007185] hover:text-[#C7511F] hover:underline">Home</Link>
        <span className="mx-1">›</span>
        <span>Shared Cart</span>
      </div>

      {/* Header */}
      <div className="bg-white border border-gray-200 rounded-lg p-5 mb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-[22px] font-bold flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[#FF9900]" />
              {cart.name}
            </h1>
            <p className="text-[13px] text-[#565959] mt-1">
              {cart.detectedGoal && <span>{cart.detectedGoal} · </span>}
              Shared SmartCart · read-only
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[#565959] mt-2">
              {cart.strategy && <span className="font-medium text-[#0F1111]">{STRATEGY_LABEL[cart.strategy] ?? cart.strategy}</span>}
              <span>{itemCount} item{itemCount !== 1 ? 's' : ''}</span>
              <span className="font-bold text-[#0F1111] text-[14px]">₹{cart.subtotal.toLocaleString()}</span>
            </div>
          </div>
          <button onClick={copyLink} className="flex items-center gap-1.5 text-[13px] text-[#007185] hover:text-[#C7511F] font-medium">
            {copying ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copying ? 'Copied!' : 'Copy link'}
          </button>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap gap-2 mt-4">
          <button
            onClick={handleUseThisCart}
            className="flex items-center gap-2 bg-[#FFD814] hover:bg-[#F7CA00] text-[#0F1111] text-[13px] font-bold py-2.5 px-5 rounded-full border border-[#FCD200] shadow-sm transition-colors"
          >
            <ShoppingCart className="h-4 w-4" /> Use this cart
          </button>
          <button
            onClick={handleSaveCopy}
            disabled={savingCopy || savedCopy}
            className="flex items-center gap-2 bg-[#232F3E] hover:bg-[#37475A] disabled:opacity-60 text-white text-[13px] font-medium py-2.5 px-5 rounded-full transition-colors"
          >
            {savingCopy ? <Loader2 className="h-4 w-4 animate-spin" /> : savedCopy ? <Check className="h-4 w-4" /> : null}
            {savingCopy ? 'Saving…' : savedCopy ? 'Saved to your SmartCarts' : 'Save a copy'}
          </button>
          {savedCopy && (
            <Link href="/my-carts" className="self-center text-[13px] text-[#007185] hover:text-[#C7511F] hover:underline">
              View My SmartCarts →
            </Link>
          )}
        </div>
      </div>

      {/* Items */}
      <div className="bg-white border border-gray-200 rounded-lg p-5">
        <h2 className="text-[17px] font-bold mb-4">Items in this cart</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
          {cart.items.map((it) => (
            <div key={it.id} className="border border-gray-200 rounded-sm p-3 bg-white flex flex-col">
              <div className="relative aspect-square bg-white flex items-center justify-center p-2 mb-2">
                <ProductImage src={it.product.imageUrl} alt={it.product.name} className="max-w-full max-h-full object-contain" />
              </div>
              <h3 className="text-[13px] text-[#0F1111] line-clamp-2 leading-snug mb-1">{it.product.name}</h3>
              <div className="flex items-center gap-1 mb-1">
                <Stars rating={it.product.rating} />
                <span className="text-[12px] text-[#007185]">{it.product.numReviews?.toLocaleString()}</span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-[18px] font-medium text-[#0F1111]">₹{it.product.price.toLocaleString()}</span>
                {it.quantity > 1 && <span className="text-[12px] text-[#565959]">× {it.quantity}</span>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
