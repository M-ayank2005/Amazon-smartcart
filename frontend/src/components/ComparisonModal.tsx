'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Sparkles, Loader2, CheckCircle2, Star, Trophy } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import ProductImage from '@/components/ProductImage';

export default function ComparisonModal({
  isOpen,
  onClose,
  product1Id,
  product2Id
}: {
  isOpen: boolean;
  onClose: () => void;
  product1Id?: number;
  product2Id?: number;
}) {
  const [comparisonData, setComparisonData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const { addToCart } = useCart();

  useEffect(() => {
    const runComparison = async () => {
      if (!product1Id || !product2Id || !isOpen) return;
      setIsLoading(true);
      setComparisonData(null);
      try {
        const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/ai/compare`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ product1Id, product2Id })
        });
        const data = await response.json();
        setComparisonData(data);
      } catch (error) {
        console.error(error);
      } finally {
        setIsLoading(false);
      }
    };
    runComparison();
  }, [isOpen, product1Id, product2Id]);

  const renderStars = (rating: number) => {
    const full = Math.floor(rating);
    return (
      <span className="flex items-center gap-[1px]">
        {Array.from({ length: 5 }).map((_, i) => (
          <Star key={i} className={`h-3.5 w-3.5 ${i < full ? 'fill-[#FFA41C] text-[#FFA41C]' : 'fill-gray-200 text-gray-200'}`} />
        ))}
      </span>
    );
  };

  const renderProduct = (product: any, highlights: string[], isWinner: boolean) => (
    <div className={`border rounded-lg p-5 flex flex-col ${isWinner ? 'border-[#FF9900] bg-[#FFF8E1]' : 'border-gray-200 bg-white'}`}>
      {isWinner && (
        <div className="flex items-center gap-1.5 bg-[#232F3E] text-white text-[11px] font-bold uppercase tracking-wider py-1.5 px-3 rounded-full self-start mb-3">
          <Trophy className="h-3 w-3" /> Amazon&apos;s Choice
        </div>
      )}

      <div className="w-full h-[160px] flex items-center justify-center mb-4 bg-white rounded p-2">
        <ProductImage src={product.imageUrl} alt={product.name} className="max-w-full max-h-full object-contain" />
      </div>

      <h4 className="text-[14px] text-[#0F1111] font-medium line-clamp-2 hover:text-[#C7511F] cursor-pointer mb-1">{product.name}</h4>
      <div className="flex items-center gap-1 mb-1">{renderStars(product.rating)} <span className="text-[12px] text-[#007185]">{product.rating}</span></div>
      <div className="text-[21px] font-medium text-[#0F1111] mb-3">₹{product.price?.toLocaleString()}</div>

      {/* Highlights */}
      <div className="space-y-2 mb-4 flex-1">
        {highlights?.map((hl: string, i: number) => (
          <div key={i} className="flex items-start gap-1.5 text-[13px] text-[#0F1111]">
            <CheckCircle2 className="h-4 w-4 text-[#007600] flex-shrink-0 mt-0.5" />
            <span>{hl}</span>
          </div>
        ))}
      </div>

      <button
        onClick={() => { addToCart(product); onClose(); }}
        className="w-full bg-[#FFD814] hover:bg-[#F7CA00] text-[#0F1111] text-[13px] font-medium py-2 rounded-full border border-[#FCD200] shadow-sm transition-colors"
      >
        Add to Cart
      </button>
    </div>
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/60"
          />
          <motion.div
            initial={{ scale: 0.95, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 20 }}
            className="bg-white rounded-lg shadow-2xl z-10 w-full max-w-4xl overflow-hidden max-h-[90vh] overflow-y-auto"
          >
            {/* Header */}
            <div className="bg-[#232F3E] text-white px-5 py-4 flex justify-between items-center sticky top-0 z-10">
              <h2 className="text-[17px] font-bold flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-[#FF9900]" />
                Smart Compare — AI Product Analysis
              </h2>
              <button onClick={onClose} aria-label="Close comparison" className="p-1 hover:bg-white/10 rounded transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 text-[#0F1111]">
              {isLoading && (
                <div className="flex flex-col items-center justify-center py-20">
                  <Loader2 className="animate-spin h-10 w-10 text-[#FF9900] mb-3" />
                  <p className="text-[15px] font-bold">AI is analyzing both products...</p>
                  <p className="text-[13px] text-gray-500 mt-1">Comparing specs, reviews, and value for money</p>
                </div>
              )}

              {comparisonData && comparisonData.product1 && (
                <div className="space-y-6">
                  {/* AI Verdict */}
                  <div className="bg-[#F0F2F2] border border-[#D5D9D9] p-4 rounded-lg flex items-start gap-3">
                    <Sparkles className="h-6 w-6 text-[#FF9900] flex-shrink-0" />
                    <div>
                      <h3 className="text-[14px] font-bold text-[#0F1111] mb-0.5">AI Verdict</h3>
                      <p className="text-[13px] text-[#565959]">{comparisonData.comparison?.verdict}</p>
                    </div>
                  </div>

                  {/* Product comparison grid */}
                  <div className="grid grid-cols-2 gap-6">
                    {renderProduct(
                      comparisonData.product1,
                      comparisonData.comparison?.product1Highlights,
                      comparisonData.comparison?.winnerId === comparisonData.product1.id
                    )}
                    {renderProduct(
                      comparisonData.product2,
                      comparisonData.comparison?.product2Highlights,
                      comparisonData.comparison?.winnerId === comparisonData.product2.id
                    )}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
