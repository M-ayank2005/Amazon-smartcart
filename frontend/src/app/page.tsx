'use client';

import { Sparkles, Camera, Users, Target, Loader2, ArrowRight } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useCart } from '@/context/CartContext';

export default function Home() {
  const [products, setProducts] = useState<any[]>([]);
  const [isBuilding, setIsBuilding] = useState(false);
  const { setCart, addToCart } = useCart();

  useEffect(() => {
    fetch('http://localhost:5000/api/products')
      .then(res => res.json())
      .then(data => setProducts(data.slice(0, 8)))
      .catch(err => console.error(err));
  }, []);

  const handleAutoBuild = async (prompt: string, budget: number) => {
    setIsBuilding(true);
    try {
      const response = await fetch('http://localhost:5000/api/ai/optimize-cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, budget })
      });
      const data = await response.json();
      if (data.items) {
        setCart(data.items.map((item: any) => ({ ...item, quantity: 1 })));
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsBuilding(false);
    }
  };

  return (
    <div className="max-w-[1500px] mx-auto p-4 space-y-6">
      
      {/* Hero Banner - AI Features */}
      <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-purple-900 rounded-xl p-8 text-white shadow-xl flex items-center justify-between">
        <div className="max-w-2xl">
          <h1 className="text-4xl font-extrabold mb-4 flex items-center">
            <Sparkles className="mr-3 h-8 w-8 text-orange-400" />
            Shop by Goal, Not by Product
          </h1>
          <p className="text-lg text-gray-200 mb-6">
            Tell us what you're trying to achieve. SmartCart AI builds your entire cart instantly, optimized for your budget.
          </p>
          <div className="flex space-x-4">
            <button 
              onClick={() => handleAutoBuild('Build a complete gaming setup', 50000)}
              disabled={isBuilding}
              className="bg-orange-500 hover:bg-orange-600 text-black font-bold py-3 px-6 rounded-md shadow-md transition-transform hover:scale-105 flex items-center"
            >
              {isBuilding ? <Loader2 className="animate-spin mr-2 h-5 w-5" /> : null}
              Try Auto Cart Builder
            </button>
            <button className="bg-white/10 hover:bg-white/20 border border-white/30 font-bold py-3 px-6 rounded-md shadow-md flex items-center transition-colors">
              <Camera className="mr-2 h-5 w-5" />
              Visual Search
            </button>
          </div>
        </div>
        <div className="hidden lg:block relative">
          <div className="absolute inset-0 bg-orange-500 blur-[80px] opacity-30 rounded-full"></div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?q=80&w=600&auto=format&fit=crop" alt="Shopping boxes" className="relative z-10 w-80 h-auto rounded-lg shadow-2xl" />
        </div>
      </div>

      {/* Occasion Based Templates */}
      <div>
        <h2 className="text-2xl font-bold mb-4 flex items-center">
          <Target className="mr-2 h-6 w-6 text-indigo-600" />
          One-Click Occasion Carts
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            { name: 'Moving to a Hostel', prompt: 'Hostel essentials kit', budget: 15000 },
            { name: 'New Baby Arrival', prompt: 'New baby starter kit', budget: 30000 },
            { name: 'PC Gaming Setup', prompt: 'Complete PC gaming setup', budget: 60000 }
          ].map((occasion, i) => (
            <div key={i} className="bg-white p-6 rounded-xl shadow-md hover:shadow-xl transition-shadow cursor-pointer border border-gray-100 group">
              <div className="h-32 bg-gray-100 rounded-lg mb-4 flex items-center justify-center overflow-hidden relative">
                 <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent z-10"></div>
                 <h3 className="relative z-20 text-white font-bold text-xl mt-16">{occasion.name}</h3>
              </div>
              <p className="text-gray-500 text-sm mb-4">Complete kits curated by AI to save you 45 minutes of searching.</p>
              <button 
                onClick={() => handleAutoBuild(occasion.prompt, occasion.budget)}
                className="w-full py-2 bg-gray-100 text-gray-800 font-semibold rounded-md group-hover:bg-indigo-50 group-hover:text-indigo-600 transition-colors"
              >
                View Template
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Featured Products */}
      <div>
        <h2 className="text-2xl font-bold mb-4">Trending Deals</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {products.length === 0 ? (
            // Skeleton loaders
            [1,2,3,4,5,6,7,8].map((i) => (
              <div key={i} className="bg-white p-4 rounded-lg shadow-sm border border-gray-100">
                <div className="aspect-square bg-gray-200 rounded-md mb-3 animate-pulse"></div>
                <div className="h-4 bg-gray-200 rounded w-3/4 mb-2 animate-pulse"></div>
                <div className="h-4 bg-gray-200 rounded w-1/2 animate-pulse"></div>
              </div>
            ))
          ) : (
            products.map((product) => (
              <div key={product.id} className="bg-white p-4 rounded-lg shadow-sm border border-gray-100 hover:shadow-md transition-shadow flex flex-col justify-between">
                <div>
                  <div className="aspect-square bg-gray-100 rounded-md mb-3 overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover mix-blend-multiply" />
                  </div>
                  <h3 className="font-semibold text-gray-800 line-clamp-2">{product.name}</h3>
                  <div className="flex items-center space-x-1 mt-1 mb-2">
                    <span className="text-yellow-500 text-sm">★</span>
                    <span className="text-sm font-bold text-orange-600">{product.rating}</span>
                    <span className="text-xs text-blue-500 hover:underline cursor-pointer">({product.numReviews})</span>
                  </div>
                </div>
                <div>
                  <div className="text-xl font-bold mb-2 text-black">₹{product.price.toLocaleString()}</div>
                  <button 
                    onClick={() => addToCart(product)}
                    className="w-full bg-[#FFD814] hover:bg-[#F7CA00] text-black text-sm font-semibold py-2 rounded-full shadow-sm transition-colors"
                  >
                    Add to Cart
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
