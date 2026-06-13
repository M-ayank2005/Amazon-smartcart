'use client';

import Link from 'next/link';
import { ShoppingCart, Search, Sparkles, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useCart } from '@/context/CartContext';

export default function Navbar() {
  const [prompt, setPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { setCart, cart, setSidebarOpen } = useCart();

  const handleSmartSearch = async () => {
    if (!prompt.trim()) return;
    
    setIsLoading(true);
    try {
      // For demo, we assume a budget constraint might be typed in, or we just extract it. 
      // The backend actually wants { prompt, budget }
      // We can just pass the whole prompt and let Gemini figure it out, or pass a default budget
      const response = await fetch('http://localhost:5000/api/ai/optimize-cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, budget: 40000 }) // Hackathon default budget for now
      });
      
      const data = await response.json();
      if (data.items) {
        // AI returns products, we add quantity 1 to each
        const newCart = data.items.map((item: any) => ({ ...item, quantity: 1 }));
        setCart(newCart);
      }
    } catch (error) {
      console.error('Error fetching AI cart:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const totalItems = cart.reduce((acc, item) => acc + item.quantity, 0);

  return (
    <nav className="sticky top-0 z-50 bg-[#131921] text-white p-3 flex items-center justify-between shadow-md">
      {/* Logo */}
      <Link href="/" className="flex items-center space-x-2 mr-4 ml-2">
        <span className="text-xl font-bold">SmartCart<span className="text-orange-500">AI</span></span>
      </Link>

      {/* Smart Search Bar */}
      <div className="flex-1 max-w-4xl flex items-center relative mx-4">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <Sparkles className="h-5 w-5 text-orange-400" />
        </div>
        <input 
          type="text" 
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSmartSearch()}
          placeholder="What's your goal? e.g., 'Build me a PC gaming setup for ₹40,000'"
          className="w-full p-2.5 pl-10 rounded-md text-black focus:outline-none focus:ring-2 focus:ring-orange-500 transition-all shadow-sm"
        />
        <button 
          onClick={handleSmartSearch}
          disabled={isLoading}
          className="absolute right-0 top-0 bottom-0 bg-orange-500 hover:bg-orange-600 text-black font-semibold px-6 rounded-r-md transition-colors flex items-center justify-center min-w-[64px]"
        >
          {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Search className="h-5 w-5" />}
        </button>
      </div>

      {/* Right Actions */}
      <div className="flex items-center space-x-6 mr-2">
        <div className="flex flex-col cursor-pointer hover:underline">
          <span className="text-xs text-gray-300">Hello, sign in</span>
          <span className="font-bold text-sm">Account & Lists</span>
        </div>
        
        <div className="flex items-center cursor-pointer hover:text-orange-400 transition-colors" onClick={() => setSidebarOpen(true)}>
          <div className="relative">
            <ShoppingCart className="h-8 w-8" />
            <span className="absolute -top-1 -right-2 bg-orange-500 text-black rounded-full h-5 w-5 flex items-center justify-center text-xs font-bold">
              {totalItems}
            </span>
          </div>
          <span className="font-bold ml-1 mt-3">Cart</span>
        </div>
      </div>
    </nav>
  );
}
