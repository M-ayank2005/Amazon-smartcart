'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useCart } from '@/context/CartContext';
import { Star, ChevronLeft, Sparkles, Loader2, ShieldCheck, Truck, RotateCcw } from 'lucide-react';
import ProductImage from '@/components/ProductImage';
import { motion } from 'framer-motion';

export default function ProductDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const { addToCart } = useCart();
  
  const [product, setProduct] = useState<any>(null);
  const [similarProducts, setSimilarProducts] = useState<any[]>([]);
  const [insights, setInsights] = useState<{pros?: string[], cons?: string[], verdict?: string} | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isInsightsLoading, setIsInsightsLoading] = useState(true);
  const [alternativeData, setAlternativeData] = useState<{alternative?: any, pitch?: string} | null>(null);
  const [isAlternativeLoading, setIsAlternativeLoading] = useState(true);

  useEffect(() => {
    if (!params.id) return;
    
    // Fetch product details
    fetch(`http://localhost:5000/api/products/${params.id}`)
      .then(res => res.json())
      .then(data => {
        setProduct(data);
        setIsLoading(false);
      })
      .catch(err => {
        console.error(err);
        setIsLoading(false);
      });

    // Fetch similar products
    fetch(`http://localhost:5000/api/products/${params.id}/similar`)
      .then(res => res.json())
      .then(data => setSimilarProducts(data))
      .catch(err => console.error(err));

    // Fetch AI insights
    fetch(`http://localhost:5000/api/ai/product-insights`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: parseInt(params.id as string) })
    })
      .then(res => res.json())
      .then(data => {
        setInsights(data);
        setIsInsightsLoading(false);
      })
      .catch(err => {
        console.error(err);
        setIsInsightsLoading(false);
      });

    // Fetch AI alternative suggestion
    fetch(`http://localhost:5000/api/ai/alternative-suggestion`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId: parseInt(params.id as string) })
    })
      .then(res => res.json())
      .then(data => {
        setAlternativeData(data);
        setIsAlternativeLoading(false);
      })
      .catch(err => {
        console.error(err);
        setIsAlternativeLoading(false);
      });
  }, [params.id]);

  const renderStars = (rating: number) => {
    const full = Math.floor(rating);
    const half = rating - full >= 0.5;
    return (
      <span className="flex items-center gap-[1px]">
        {Array.from({ length: 5 }).map((_, i) => (
          <Star
            key={i}
            className={`h-4 w-4 ${i < full ? 'fill-[#FFA41C] text-[#FFA41C]' : i === full && half ? 'fill-[#FFA41C] text-[#FFA41C]' : 'fill-gray-200 text-gray-200'}`}
          />
        ))}
      </span>
    );
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-[#007185]" />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <h2 className="text-2xl font-bold mb-4">Product not found</h2>
        <button onClick={() => router.push('/')} className="text-[#007185] hover:underline">Return to home</button>
      </div>
    );
  }

  return (
    <div className="max-w-[1500px] mx-auto px-4 py-6 bg-white min-h-screen">
      <button 
        onClick={() => router.back()}
        className="flex items-center text-[13px] text-[#007185] hover:text-[#C7511F] hover:underline mb-6"
      >
        <ChevronLeft className="h-4 w-4 mr-1" />
        Back to results
      </button>

      <div className="flex flex-col lg:flex-row gap-8 mb-12">
        {/* Left: Image */}
        <div className="w-full lg:w-2/5 flex flex-col items-center">
          <div className="relative w-full max-w-[500px] aspect-square flex items-center justify-center p-4">
            <ProductImage 
              src={product.imageUrl} 
              alt={product.name} 
              className="max-w-full max-h-full object-contain" 
            />
          </div>
        </div>

        {/* Middle: Details */}
        <div className="w-full lg:w-2/5 flex flex-col">
          <h1 className="text-[24px] leading-tight text-[#0F1111] font-medium mb-2">{product.name}</h1>
          <a href="#" className="text-[#007185] hover:text-[#C7511F] hover:underline text-[14px] mb-2">Visit the {product.category?.name || 'Brand'} Store</a>
          
          <div className="flex items-center gap-4 mb-3 border-b border-gray-200 pb-3">
            <div className="flex items-center gap-1 cursor-pointer group">
              <span className="text-[14px] font-medium text-[#0F1111] group-hover:text-[#C7511F]">{product.rating}</span>
              {renderStars(product.rating)}
              <span className="text-[14px] text-[#007185] group-hover:text-[#C7511F] group-hover:underline ml-1">{product.numReviews} ratings</span>
            </div>
          </div>

          {/* AI Insights Section */}
          <div className="mb-6 rounded-lg border border-purple-200 overflow-hidden bg-gradient-to-br from-purple-50 to-white shadow-sm relative">
            <div className="bg-gradient-to-r from-purple-600 to-indigo-600 px-4 py-2 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-white" />
              <span className="text-[14px] font-bold text-white">SmartCart AI Insights</span>
            </div>
            <div className="p-4">
              {isInsightsLoading ? (
                <div className="flex items-center gap-2 text-gray-500">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span className="text-[13px]">Analyzing product reviews and details...</span>
                </div>
              ) : insights ? (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <p className="text-[14px] font-medium text-gray-900 mb-3">{insights.verdict}</p>
                  <div className="grid grid-cols-2 gap-4 text-[13px]">
                    <div>
                      <h4 className="font-semibold text-green-700 mb-1 flex items-center gap-1">Pros</h4>
                      <ul className="list-disc pl-4 text-gray-700 space-y-1">
                        {insights.pros?.map((pro, i) => <li key={i}>{pro}</li>)}
                      </ul>
                    </div>
                    <div>
                      <h4 className="font-semibold text-red-700 mb-1 flex items-center gap-1">Cons</h4>
                      <ul className="list-disc pl-4 text-gray-700 space-y-1">
                        {insights.cons?.map((con, i) => <li key={i}>{con}</li>)}
                      </ul>
                    </div>
                  </div>
                </motion.div>
              ) : (
                <span className="text-[13px] text-gray-500">Insights unavailable.</span>
              )}
            </div>
          </div>

          {/* AI Alternative Suggestion */}
          {!isAlternativeLoading && alternativeData?.alternative && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-6 rounded-lg border border-orange-200 overflow-hidden bg-gradient-to-br from-orange-50 to-white shadow-sm relative cursor-pointer" onClick={() => router.push(`/product/${alternativeData.alternative.id}`)}>
              <div className="bg-gradient-to-r from-orange-500 to-amber-500 px-4 py-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-white" />
                  <span className="text-[14px] font-bold text-white">SmartCart Suggests</span>
                </div>
                <span className="text-[12px] text-white/90 bg-white/20 px-2 py-0.5 rounded-full font-medium">Better Alternative</span>
              </div>
              <div className="p-4 flex items-center gap-4">
                <div className="w-16 h-16 flex-shrink-0 bg-white border border-gray-100 rounded-md p-1 flex items-center justify-center">
                  <ProductImage src={alternativeData.alternative.imageUrl} alt={alternativeData.alternative.name} className="max-w-full max-h-full object-contain mix-blend-multiply" />
                </div>
                <div className="flex-1">
                  <p className="text-[14px] text-gray-900 font-medium italic mb-1">"{alternativeData.pitch}"</p>
                  <p className="text-[13px] text-[#007185] hover:underline hover:text-[#C7511F] line-clamp-1">{alternativeData.alternative.name}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[14px] font-bold text-[#CC0C39]">₹{alternativeData.alternative.price.toLocaleString()}</span>
                    <div className="flex items-center gap-0.5">
                      <Star className="h-3 w-3 fill-[#FFA41C] text-[#FFA41C]" />
                      <span className="text-[12px] text-gray-600">{alternativeData.alternative.rating}</span>
                    </div>
                  </div>
                </div>
                <ChevronLeft className="h-5 w-5 text-gray-400 rotate-180" />
              </div>
            </motion.div>
          )}

          <div className="flex items-baseline gap-2 mb-2">
            <span className="text-[13px] text-[#CC0C39] font-medium">-{(product.id * 7 + 13) % 25 + 10}%</span>
            <span className="text-[28px] font-medium text-[#0F1111]">
              <span className="text-[14px] align-top">₹</span>
              {product.price.toLocaleString()}
            </span>
          </div>
          <p className="text-[13px] text-gray-500 mb-4">M.R.P.: <span className="line-through">₹{Math.floor(product.price * 1.35).toLocaleString()}</span></p>

          <p className="text-[14px] text-[#0F1111] mb-4"><b>Description:</b> <br/>{product.description}</p>
          
          <div className="flex items-center justify-between py-3 border-y border-gray-200 mt-4">
            <div className="flex flex-col items-center w-1/3">
              <RotateCcw className="h-8 w-8 text-[#007185] mb-1" />
              <span className="text-[12px] text-[#007185] text-center leading-tight">7 days Replacement</span>
            </div>
            <div className="flex flex-col items-center w-1/3 border-x border-gray-200">
              <Truck className="h-8 w-8 text-[#007185] mb-1" />
              <span className="text-[12px] text-[#007185] text-center leading-tight">Free Delivery</span>
            </div>
            <div className="flex flex-col items-center w-1/3">
              <ShieldCheck className="h-8 w-8 text-[#007185] mb-1" />
              <span className="text-[12px] text-[#007185] text-center leading-tight">1 Year Warranty</span>
            </div>
          </div>
        </div>

        {/* Right: Buy Box */}
        <div className="w-full lg:w-1/5">
          <div className="border border-gray-200 rounded-lg p-4 shadow-sm bg-white">
            <span className="text-[24px] font-medium text-[#0F1111] block mb-2">
              <span className="text-[14px] align-top">₹</span>
              {product.price.toLocaleString()}
            </span>
            <div className="text-[14px] text-gray-600 mb-4">
              <span className="text-[#007185] font-medium">FREE delivery</span> <b>Tomorrow</b>. Order within 5 hrs 30 mins.
            </div>
            <h4 className="text-[18px] text-[#007600] font-medium mb-4">In stock</h4>
            
            <button 
              onClick={() => addToCart(product)}
              className="w-full bg-[#FFD814] hover:bg-[#F7CA00] text-[#0F1111] text-[14px] font-medium py-2.5 rounded-full border border-[#FCD200] shadow-sm transition-colors mb-3"
            >
              Add to Cart
            </button>
            <button 
              className="w-full bg-[#FFA41C] hover:bg-[#FA8900] text-[#0F1111] text-[14px] font-medium py-2.5 rounded-full border border-[#FF8F00] shadow-sm transition-colors"
            >
              Buy Now
            </button>

            <div className="mt-4 pt-4 border-t border-gray-200 flex flex-col gap-2 text-[13px] text-gray-600">
              <div className="flex justify-between">
                <span>Ships from</span>
                <span className="text-[#0F1111]">Amazon</span>
              </div>
              <div className="flex justify-between">
                <span>Sold by</span>
                <span className="text-[#007185] hover:underline cursor-pointer">SmartRetail</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Customer Reviews Section */}
      <div className="border-t border-gray-200 pt-8 mt-8 grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="md:col-span-1">
          <h2 className="text-[21px] font-bold text-[#0F1111] mb-4">Customer reviews</h2>
          <div className="flex items-center gap-2 mb-2">
            {renderStars(product.rating)}
            <span className="text-[18px] font-medium text-[#0F1111]">{product.rating} out of 5</span>
          </div>
          <span className="text-[14px] text-gray-500 block mb-6">{product.numReviews} global ratings</span>
          <div className="w-full h-[1px] bg-gray-200 my-6"></div>
          <h3 className="text-[16px] font-bold text-[#0F1111] mb-2">Review this product</h3>
          <p className="text-[13px] text-[#0F1111] mb-4">Share your thoughts with other customers</p>
          <button className="w-full bg-white border border-gray-300 hover:bg-gray-50 text-[13px] font-medium py-1.5 rounded-full shadow-sm text-[#0F1111]">
            Write a product review
          </button>
        </div>
        
        <div className="md:col-span-2">
          <h3 className="text-[18px] font-bold text-[#0F1111] mb-6">Top reviews</h3>
          {product.reviews && product.reviews.length > 0 ? (
            <div className="space-y-6">
              {product.reviews.map((review: any) => (
                <div key={review.id} className="border-b border-gray-200 pb-6 last:border-0">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-gray-500 font-bold">
                      {review.userName.charAt(0)}
                    </div>
                    <span className="text-[13px] font-medium text-[#0F1111]">{review.userName}</span>
                  </div>
                  <div className="flex items-center gap-2 mb-1">
                    {renderStars(review.rating)}
                    <span className="text-[13px] font-bold text-[#0F1111]">Verified Purchase</span>
                  </div>
                  <span className="text-[13px] text-gray-500 block mb-2">
                    Reviewed in India on {new Date(review.createdAt).toLocaleDateString()}
                  </span>
                  <p className="text-[14px] text-[#0F1111]">{review.comment}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[14px] text-gray-500">No reviews yet. Be the first to review this product!</p>
          )}
        </div>
      </div>

      {/* Similar Products */}
      {similarProducts.length > 0 && (
        <div className="border-t border-gray-200 pt-8 mt-8">
          <h2 className="text-[21px] font-bold text-[#0F1111] mb-4">Products related to this item</h2>
          <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-hide">
            {similarProducts.map((sim: any) => (
              <div 
                key={sim.id} 
                onClick={() => router.push(`/product/${sim.id}`)}
                className="flex-shrink-0 w-[200px] cursor-pointer group/card border border-transparent hover:border-gray-200 p-2 rounded-lg transition-colors"
              >
                <div className="relative w-full h-[160px] bg-white flex items-center justify-center p-2 mb-2">
                  <ProductImage src={sim.imageUrl} alt={sim.name} className="max-w-full max-h-full object-contain mix-blend-multiply" />
                </div>
                <h3 className="text-[13px] text-[#007185] group-hover/card:text-[#C7511F] group-hover/card:underline line-clamp-2 leading-snug mb-1">{sim.name}</h3>
                <div className="flex items-center gap-1 mb-1">
                  {renderStars(sim.rating)}
                  <span className="text-[12px] text-[#007185]">{sim.numReviews}</span>
                </div>
                <span className="text-[17px] font-medium text-[#CC0C39]">₹{sim.price.toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
