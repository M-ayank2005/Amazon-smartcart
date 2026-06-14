'use client';

import { useEffect, useState } from 'react';
import { Repeat, X, Loader2, Info, Star } from 'lucide-react';
import ProductImage from '@/components/ProductImage';
import type { Product } from '@/context/CartContext';

const API = `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}`;

// A catalog product returned by the replacement endpoint (may include category).
export type ReplacementProduct = Product & { category?: { id: number; name: string } };

export type ReplacementCandidate = {
  product: ReplacementProduct;
  score: number;
  priceDelta: number;
  withinBudget: boolean;
  replacementReason: string;
};

interface ReplacementModalProps {
  isOpen: boolean;
  targetProduct: { id: number; name: string } | null;
  cartProductIds: number[];
  budgetRemaining?: number | null;
  onClose: () => void;
  /** Caller owns persistence. Receives the chosen replacement product. */
  onReplace: (product: ReplacementProduct) => void;
}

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

/**
 * Reusable replacement picker. Self-contained data fetching against
 * GET /api/products/replacements. Used by both generated carts (SmartCartResults)
 * and saved carts (/my-carts). The parent owns persistence via onReplace.
 */
export default function ReplacementModal({
  isOpen,
  targetProduct,
  cartProductIds,
  budgetRemaining,
  onClose,
  onReplace,
}: ReplacementModalProps) {
  const [replacements, setReplacements] = useState<ReplacementCandidate[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const hasBudget = budgetRemaining !== null && budgetRemaining !== undefined;

  useEffect(() => {
    if (!isOpen || !targetProduct) return;

    let active = true;
    setReplacements([]);
    setError('');
    setLoading(true);

    (async () => {
      try {
        const cartIds = cartProductIds.join(',');
        let url =
          `${API}/api/products/replacements?productId=${targetProduct.id}` +
          `&cartProductIds=${encodeURIComponent(cartIds)}` +
          `&limit=6`;
        if (hasBudget) {
          url += `&budgetRemaining=${Math.max(0, budgetRemaining as number)}`;
        }
        const res = await fetch(url);
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || 'Failed to load replacements');
        }
        const data = await res.json();
        if (active) setReplacements(Array.isArray(data.replacements) ? data.replacements : []);
      } catch (e: any) {
        if (active) setError(e?.message || 'Failed to load replacements');
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, targetProduct?.id, budgetRemaining]);

  if (!isOpen || !targetProduct) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative bg-white rounded-lg shadow-2xl z-10 w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="bg-[#232F3E] text-white px-5 py-4 flex justify-between items-center">
          <h2 className="text-[16px] font-bold flex items-center gap-2">
            <Repeat className="h-5 w-5 text-[#FF9900]" />
            Replace &quot;{targetProduct.name}&quot;
          </h2>
          <button onClick={onClose} aria-label="Close replacement picker" className="p-1 hover:bg-white/10 rounded transition-colors">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto">
          {loading && (
            <div className="flex flex-col items-center justify-center py-16">
              <Loader2 className="animate-spin h-8 w-8 text-[#FF9900] mb-3" />
              <p className="text-[13px] text-[#565959]">Finding similar products…</p>
            </div>
          )}

          {!loading && error && (
            <div className="text-[13px] text-[#CC0C39] bg-[#FFEBEE] border border-[#FFCDD2] px-3 py-2 rounded">
              {error}
            </div>
          )}

          {!loading && !error && replacements.length === 0 && (
            <div className="py-12 text-center">
              <Info className="h-8 w-8 text-[#1565C0] mx-auto mb-2" />
              <p className="text-[15px] font-bold mb-1">No similar products found</p>
              <p className="text-[13px] text-[#565959]">
                The catalog has no comparable alternatives for this item right now.
              </p>
            </div>
          )}

          {!loading && replacements.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {replacements.map((rep) => (
                <div
                  key={rep.product.id}
                  className="border border-gray-200 rounded-lg p-3 flex gap-3 hover:shadow-md transition-shadow"
                >
                  <div className="w-[80px] h-[80px] flex-shrink-0 border border-gray-200 rounded p-1 flex items-center justify-center bg-white">
                    <ProductImage src={rep.product.imageUrl} alt={rep.product.name} className="max-w-full max-h-full object-contain" />
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col">
                    <h4 className="text-[13px] font-medium text-[#0F1111] line-clamp-2 leading-snug">{rep.product.name}</h4>
                    <div className="flex items-center gap-1 mt-0.5">
                      <Stars rating={rep.product.rating} />
                      <span className="text-[11px] text-[#007185]">{rep.product.numReviews?.toLocaleString()}</span>
                    </div>
                    <div className="flex items-baseline gap-2 mt-0.5">
                      <span className="text-[16px] font-bold text-[#0F1111]">₹{rep.product.price.toLocaleString()}</span>
                      <span className={`text-[11px] font-medium ${rep.priceDelta < 0 ? 'text-[#007600]' : rep.priceDelta > 0 ? 'text-[#CC0C39]' : 'text-[#565959]'}`}>
                        {rep.priceDelta === 0
                          ? 'Same price'
                          : rep.priceDelta > 0
                          ? `+₹${rep.priceDelta.toLocaleString()}`
                          : `−₹${Math.abs(rep.priceDelta).toLocaleString()}`}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#565959] mt-0.5 line-clamp-1">{rep.replacementReason}</p>

                    {hasBudget && !rep.withinBudget && (
                      <p className="text-[11px] text-[#CC0C39] mt-0.5">⚠ Exceeds remaining budget</p>
                    )}

                    <button
                      onClick={() => onReplace(rep.product)}
                      className={`mt-2 self-start text-[12px] font-medium py-1.5 px-4 rounded-full border shadow-sm transition-colors ${
                        !hasBudget || rep.withinBudget
                          ? 'bg-[#FFD814] hover:bg-[#F7CA00] text-[#0F1111] border-[#FCD200]'
                          : 'bg-white hover:bg-[#FFF8F8] text-[#CC0C39] border-[#FFCDD2]'
                      }`}
                    >
                      {!hasBudget || rep.withinBudget ? 'Replace' : 'Replace anyway'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
