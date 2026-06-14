'use client';

import { useState } from 'react';
import { Camera, X, Loader2, Image as ImageIcon, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useCart } from '@/context/CartContext';
import { useSearch } from '@/context/SearchContext';

export default function VisualSearchModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [imageUrl, setImageUrl] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState('');
  const { setCart } = useCart();
  const { setSmartCartResponse, setSearchQuery } = useSearch();

  const handleSearch = async (urlToSearch: string) => {
    if (!urlToSearch) return;
    setIsSearching(true);
    setError('');
    try {
      const response = await fetch('http://localhost:5000/api/ai/visual-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageUrl: urlToSearch })
      });
      const data = await response.json();
      
      if (data.generatedCarts && data.generatedCarts.length > 0) {
        setSearchQuery('Visual Search');
        setSmartCartResponse(data);
        onClose();
      } else if (data.items && data.items.length > 0) {
        // Fallback for old API response (if ever needed)
        setCart(data.items.map((item: any) => ({ ...item, quantity: 1 })));
        onClose();
      } else {
        setError(data.error || 'No matching products found. Try a different image.');
      }
    } catch (err) {
      console.error(err);
      setError('Failed to process the image. Please try again.');
    } finally {
      setIsSearching(false);
    }
  };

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
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            className="bg-white rounded-lg shadow-2xl z-10 w-full max-w-lg overflow-hidden"
          >
            {/* Header */}
            <div className="bg-[#232F3E] text-white px-5 py-4 flex justify-between items-center">
              <h2 className="text-[17px] font-bold flex items-center gap-2">
                <Camera className="h-5 w-5 text-[#FF9900]" />
                Visual Search — Powered by AI
              </h2>
              <button onClick={onClose} aria-label="Close visual search" className="p-1 hover:bg-white/10 rounded transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 text-[#0F1111]">
              {/* URL input */}
              <div className="mb-5">
                <label className="block text-[13px] font-bold mb-1.5">Paste an image URL</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSearch(imageUrl)}
                    placeholder="https://example.com/product-image.jpg"
                    className="flex-1 text-[13px] px-3 py-2 border border-[#D5D9D9] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FF9900] focus:border-[#FF9900] shadow-sm"
                  />
                  <button
                    onClick={() => handleSearch(imageUrl)}
                    disabled={isSearching || !imageUrl}
                    className="bg-[#FFD814] hover:bg-[#F7CA00] disabled:opacity-50 text-[#0F1111] text-[13px] font-medium px-5 py-2 rounded-md border border-[#FCD200] shadow-sm transition-colors flex items-center gap-1"
                  >
                    {isSearching ? <Loader2 className="animate-spin h-4 w-4" /> : <><Sparkles className="h-4 w-4" /> Search</>}
                  </button>
                </div>
              </div>

              {/* Error message */}
              {error && (
                <div className="text-[13px] text-[#CC0C39] bg-red-50 border border-red-100 px-3 py-2 rounded mb-4">
                  {error}
                </div>
              )}

              {/* Divider */}
              <div className="relative my-5">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-gray-200"></div>
                </div>
                <div className="relative flex justify-center text-[12px]">
                  <span className="px-3 bg-white text-gray-500">or try a demo</span>
                </div>
              </div>

              {/* Demo images */}
              <div className="grid grid-cols-2 gap-4">
                {[
                  { title: 'Gaming Setup', url: 'https://images.unsplash.com/photo-1616588589676-62b3bd4ff6d2?w=500' },
                  { title: 'Study Desk', url: 'https://images.unsplash.com/photo-1497032628192-86f99bcd76bc?w=500' }
                ].map((demo, i) => (
                  <button
                    key={i}
                    onClick={() => handleSearch(demo.url)}
                    disabled={isSearching}
                    className="group relative rounded overflow-hidden border border-gray-200 aspect-video hover:border-[#FF9900] transition-colors disabled:opacity-50"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={demo.url} alt={demo.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                    <div className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <Camera className="text-white h-6 w-6 mb-1" />
                      <span className="text-white font-bold text-[13px]">{demo.title}</span>
                    </div>
                    {isSearching && (
                      <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                        <Loader2 className="h-8 w-8 text-white animate-spin" />
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
