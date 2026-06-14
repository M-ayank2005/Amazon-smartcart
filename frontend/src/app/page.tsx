'use client';

import { Sparkles, Camera, ChevronLeft, ChevronRight, Loader2, Star } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useCart } from '@/context/CartContext';
import { useSearch } from '@/context/SearchContext';
import { getOwnerSessionId } from '@/types/smartcart';
import SmartCartResults from '@/components/SmartCartResults';
import VisualSearchModal from '@/components/VisualSearchModal';
import ComparisonModal from '@/components/ComparisonModal';
import ProductImage from '@/components/ProductImage';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';

/* ─── Hero Slides ─── */
const heroSlides = [
  {
    bg: 'linear-gradient(135deg, #0F1B4C 0%, #1A237E 50%, #283593 100%)',
    title: 'Shop by Goal, Not by Product',
    subtitle: 'SmartCart AI builds your entire cart instantly — powered by Gemini AI',
    cta: 'Try Auto Cart Builder',
    img: 'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=600&auto=format&fit=crop'
  },
  {
    bg: 'linear-gradient(135deg, #1B5E20 0%, #2E7D32 50%, #388E3C 100%)',
    title: 'Visual Shopping',
    subtitle: 'Upload any image and find matching products instantly using AI vision',
    cta: 'Try Visual Search',
    img: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=600&auto=format&fit=crop'
  },
  {
    bg: 'linear-gradient(135deg, #B71C1C 0%, #C62828 50%, #D32F2F 100%)',
    title: 'Squad Shopping',
    subtitle: 'Build carts together with friends — vote, discuss, then checkout',
    cta: 'Create Squad Cart',
    img: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=600&auto=format&fit=crop'
  }
];

/* ─── Category Panels ─── */
const categoryPanels = [
  { title: 'Gaming Accessories', img: 'https://images.unsplash.com/photo-1612287230202-1ff1d85d1bdf?w=400&auto=format', link: 'See more' },
  { title: 'Home Essentials', img: 'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=400&auto=format', link: 'See more' },
  { title: 'Electronics', img: 'https://images.unsplash.com/photo-1498049794561-7780e7231661?w=400&auto=format', link: 'See more' },
  { title: 'Study & Office', img: 'https://images.unsplash.com/photo-1497032628192-86f99bcd76bc?w=400&auto=format', link: 'See more' },
];

/* ─── Occasion Templates ─── */
const occasions = [
  { name: '🎓 Moving to Hostel', prompt: 'Hostel essentials kit', budget: 15000, color: '#232F3E' },
  { name: '👶 New Baby Arrival', prompt: 'New baby starter kit', budget: 30000, color: '#232F3E' },
  { name: '🎮 PC Gaming Setup', prompt: 'Complete PC gaming setup', budget: 60000, color: '#232F3E' },
  { name: '🏠 New Apartment', prompt: 'New apartment essentials', budget: 50000, color: '#232F3E' },
  { name: '💼 Work From Home', prompt: 'WFH desk setup', budget: 25000, color: '#232F3E' },
];

export default function Home() {
  const [products, setProducts] = useState<any[]>([]);
  const [isBuilding, setIsBuilding] = useState(false);
  const [activeOccasion, setActiveOccasion] = useState<string | null>(null);
  const { addToCart } = useCart();
  const { searchResults, smartCartResponse, searchQuery, clearSearch, setSmartCartResponse, setSearchQuery } = useSearch();
  const router = useRouter();
  const [isVisualSearchOpen, setIsVisualSearchOpen] = useState(false);
  const [compareData, setCompareData] = useState<{isOpen: boolean, p1?: number, p2?: number}>({ isOpen: false });
  const [currentSlide, setCurrentSlide] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch('http://localhost:5000/api/products')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          setProducts(data);
        } else {
          console.error('Expected array from /api/products, got:', data);
          setProducts([]);
        }
      })
      .catch(err => {
        console.error('Failed to fetch products:', err);
        setProducts([]);
      });
  }, []);

  // Auto-rotate hero
  useEffect(() => {
    const timer = setInterval(() => setCurrentSlide(s => (s + 1) % heroSlides.length), 5000);
    return () => clearInterval(timer);
  }, []);

  const handleAutoBuild = async (prompt: string, budget: number, occasionName?: string) => {
    setIsBuilding(true);
    if (occasionName) setActiveOccasion(occasionName);
    try {
      // Use the SmartCart agent so occasion templates show the same generated-cart UI
      const response = await fetch('http://localhost:5000/api/ai/smart-carts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, budget, ownerSessionId: getOwnerSessionId() })
      });
      const data = await response.json();
      setSmartCartResponse(data);
      setSearchQuery(prompt);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      console.error(error);
    } finally {
      setIsBuilding(false);
      setActiveOccasion(null);
    }
  };

  const scrollProducts = (dir: 'left' | 'right') => {
    if (scrollRef.current) {
      const amount = dir === 'left' ? -320 : 320;
      scrollRef.current.scrollBy({ left: amount, behavior: 'smooth' });
    }
  };

  const renderStars = (rating: number) => {
    const full = Math.floor(rating);
    const half = rating - full >= 0.5;
    return (
      <span className="flex items-center gap-[1px]">
        {Array.from({ length: 5 }).map((_, i) => (
          <Star
            key={i}
            className={`h-3.5 w-3.5 ${i < full ? 'fill-[#FFA41C] text-[#FFA41C]' : i === full && half ? 'fill-[#FFA41C] text-[#FFA41C]' : 'fill-gray-200 text-gray-200'}`}
          />
        ))}
      </span>
    );
  };

  return (
    <div className="text-[#0F1111]">

      {/* ═══ Conditional: SmartCart AI results ═══ */}
      {smartCartResponse && <SmartCartResults />}

      {/* ═══ Conditional: Normal search results ═══ */}
      {!smartCartResponse && searchResults !== null && (
        <div className="max-w-[1400px] mx-auto px-4 py-6 text-[#0F1111]">
          <button
            onClick={clearSearch}
            className="flex items-center gap-1.5 text-[#007185] hover:text-[#C7511F] text-[13px] mb-4"
          >
            <span>←</span> Back to browsing
          </button>
          <div className="bg-white p-5 border border-gray-200 rounded-sm">
            <h2 className="text-[21px] font-bold mb-4">
              Search results for &quot;{searchQuery}&quot;
              <span className="text-[16px] font-normal text-[#565959] ml-2">({searchResults.length} items)</span>
            </h2>
            {searchResults.length === 0 ? (
              <p className="text-[13px] text-[#565959]">No products found. Try a different search term.</p>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
                {searchResults.map((product) => (
                  <div key={product.id} className="border border-gray-200 rounded-sm p-3 bg-white hover:shadow-md transition-shadow group/card flex flex-col">
                    {/* Image */}
                    <div className="relative aspect-square bg-white flex items-center justify-center p-2 mb-2">
                      <ProductImage
                        src={product.imageUrl}
                        alt={product.name}
                        className="max-w-full max-h-full object-contain group-hover/card:scale-105 transition-transform duration-200"
                      />
                    </div>

                    {/* Info */}
                    <div className="flex-1 flex flex-col">
                      <h3 className="text-[13px] text-[#0F1111] line-clamp-2 hover:text-[#C7511F] cursor-pointer leading-snug mb-1">{product.name}</h3>
                      <p className="text-[12px] text-gray-500 line-clamp-1 mb-1">{product.description}</p>

                      {/* Stars */}
                      <div className="flex items-center gap-1 mb-1">
                        {renderStars(product.rating)}
                        <span className="text-[12px] text-[#007185] cursor-pointer hover:underline">{product.numReviews.toLocaleString()}</span>
                      </div>

                      {/* Price */}
                      <div className="flex items-baseline gap-1 mb-1">
                        <span className="text-[21px] font-medium text-[#0F1111]">₹{product.price.toLocaleString()}</span>
                        <span className="text-[13px] text-gray-500 line-through">₹{Math.floor(product.price * 1.35).toLocaleString()}</span>
                        <span className="text-[12px] text-[#CC0C39] font-medium">({((product.id * 7 + 13) % 25 + 10)}% off)</span>
                      </div>

                      <div className="text-[12px] text-gray-600 mb-3">FREE Delivery by <b>Tomorrow</b></div>
                    </div>

                    {/* Action Buttons */}
                    <div className="space-y-2 mt-auto">
                      <button
                        onClick={() => addToCart(product)}
                        className="w-full bg-[#FFD814] hover:bg-[#F7CA00] text-[#0F1111] text-[13px] font-medium py-2 rounded-full border border-[#FCD200] shadow-sm transition-colors"
                      >
                        Add to Cart
                      </button>
                      <button
                        onClick={() => setCompareData({ isOpen: true, p1: product.id, p2: products[(products.indexOf(product) + 1) % Math.max(products.length, 1)].id })}
                        className="w-full bg-[#FFA41C] hover:bg-[#FA8900] text-[#0F1111] text-[13px] font-medium py-2 rounded-full border border-[#FF8F00] shadow-sm transition-colors flex items-center justify-center gap-1"
                      >
                        <Sparkles className="h-3.5 w-3.5" /> AI Compare
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ═══ Normal homepage — shown only when no search is active ═══ */}
      {!smartCartResponse && searchResults === null && (
      <>

      {/* ═══ HERO CAROUSEL ═══ */}
      <div className="relative w-full h-[320px] md:h-[420px] overflow-hidden">
        {heroSlides.map((slide, i) => (
          <div
            key={i}
            className={`absolute inset-0 transition-opacity duration-700 ${i === currentSlide ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
            style={{ background: slide.bg }}
          >
            <div className="max-w-[1400px] mx-auto h-full flex items-center px-8 md:px-16">
              <div className="flex-1 text-white z-10">
                <h1 className="text-3xl md:text-5xl font-extrabold mb-3 leading-tight">{slide.title}</h1>
                <p className="text-base md:text-lg text-white/80 mb-6 max-w-xl">{slide.subtitle}</p>
                <button
                  onClick={() => {
                    if (i === 0) handleAutoBuild('Build a complete gaming setup', 50000);
                    else if (i === 1) setIsVisualSearchOpen(true);
                    else router.push('/squad-cart');
                  }}
                  disabled={isBuilding && i === 0}
                  className="bg-[#FFD814] hover:bg-[#F7CA00] text-[#0F1111] font-bold text-sm py-2.5 px-8 rounded-full shadow-md transition-all hover:shadow-lg flex items-center"
                >
                  {isBuilding && i === 0 ? <Loader2 className="animate-spin mr-2 h-4 w-4" /> : null}
                  {slide.cta}
                </button>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={slide.img} alt="" className="hidden md:block w-[300px] h-[280px] object-cover rounded-xl opacity-40 absolute right-16" />
            </div>
          </div>
        ))}

        {/* Carousel arrows */}
        <button onClick={() => setCurrentSlide(s => (s - 1 + heroSlides.length) % heroSlides.length)} className="absolute left-0 top-0 bottom-0 w-16 flex items-center justify-center bg-transparent hover:bg-black/10 transition-colors z-20">
          <ChevronLeft className="h-10 w-10 text-white/80" />
        </button>
        <button onClick={() => setCurrentSlide(s => (s + 1) % heroSlides.length)} className="absolute right-0 top-0 bottom-0 w-16 flex items-center justify-center bg-transparent hover:bg-black/10 transition-colors z-20">
          <ChevronRight className="h-10 w-10 text-white/80" />
        </button>

        {/* Fade at bottom */}
        <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-[#EAEDED] to-transparent z-10"></div>
      </div>

      {/* ═══ CATEGORY PANELS (overlapping hero) ═══ */}
      <div className="max-w-[1400px] mx-auto px-4 -mt-24 relative z-20">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {categoryPanels.map((panel, i) => (
            <div key={i} className="bg-white p-5 flex flex-col">
              <h3 className="text-[17px] font-bold mb-3">{panel.title}</h3>
              <div className="flex-1 overflow-hidden rounded-sm mb-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={panel.img} alt={panel.title} className="w-full h-[180px] object-cover" />
              </div>
              <a href="/" className="text-[13px] text-[#007185] hover:text-[#C7511F] hover:underline">{panel.link}</a>
            </div>
          ))}
        </div>
      </div>

      {/* ═══ AI SMARTCART FEATURE BANNER ═══ */}
      <div className="max-w-[1400px] mx-auto px-4 mt-6">
        <div className="bg-white p-5">
          <h2 className="text-[21px] font-bold mb-4 flex items-center">
            <Sparkles className="h-5 w-5 mr-2 text-[#FF9900]" />
            SmartCart AI — One-Click Occasion Carts
          </h2>
          <p className="text-[13px] text-gray-600 mb-4">Let AI build a complete cart for your occasion. Save 45+ minutes of searching.</p>
          <div className="flex gap-3 overflow-x-auto pb-2">
            {occasions.map((o, i) => (
              <button
                key={i}
                onClick={() => handleAutoBuild(o.prompt, o.budget, o.name)}
                disabled={isBuilding}
                className="flex-shrink-0 bg-[#232F3E] hover:bg-[#37475A] text-white text-[13px] font-medium py-2.5 px-5 rounded-full transition-colors flex items-center gap-2 shadow-sm"
              >
                {isBuilding && activeOccasion === o.name ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : null}
                {o.name}
              </button>
            ))}
            <button
              onClick={() => setIsVisualSearchOpen(true)}
              className="flex-shrink-0 bg-gradient-to-r from-[#FF9900] to-[#FF6600] hover:from-[#E88B00] hover:to-[#E05500] text-white text-[13px] font-medium py-2.5 px-5 rounded-full transition-colors flex items-center gap-2 shadow-sm"
            >
              <Camera className="h-4 w-4" />
              Visual Search
            </button>
          </div>
        </div>
      </div>

      {/* ═══ PRODUCTS SCROLLABLE ROW ═══ */}
      <div className="max-w-[1400px] mx-auto px-4 mt-6">
        <div className="bg-white p-5">
          <h2 className="text-[21px] font-bold mb-4">Today&apos;s Deals</h2>
          <div className="relative group">
            {/* Scroll left */}
            <button onClick={() => scrollProducts('left')} className="absolute -left-2 top-1/2 -translate-y-1/2 z-10 bg-white border border-gray-300 shadow-md rounded-sm p-2 opacity-0 group-hover:opacity-100 transition-opacity">
              <ChevronLeft className="h-6 w-6 text-gray-700" />
            </button>
            {/* Scroll right */}
            <button onClick={() => scrollProducts('right')} className="absolute -right-2 top-1/2 -translate-y-1/2 z-10 bg-white border border-gray-300 shadow-md rounded-sm p-2 opacity-0 group-hover:opacity-100 transition-opacity">
              <ChevronRight className="h-6 w-6 text-gray-700" />
            </button>

            <div ref={scrollRef} className="flex overflow-x-auto gap-4 scrollbar-hide pb-2" style={{ scrollbarWidth: 'none' }}>
              {products.length === 0 ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="flex-shrink-0 w-[200px]">
                    <div className="w-full h-[200px] bg-gray-200 rounded animate-pulse"></div>
                    <div className="h-3 bg-gray-200 rounded mt-2 animate-pulse"></div>
                    <div className="h-3 bg-gray-200 rounded w-2/3 mt-1 animate-pulse"></div>
                  </div>
                ))
              ) : (
                products.map((product) => (
                  <div key={product.id} className="flex-shrink-0 w-[200px] group/card">
                    <Link href={`/product/${product.id}`} className="relative w-full h-[200px] bg-white border border-gray-200 rounded-sm p-2 flex items-center justify-center overflow-hidden block">
                      {/* Deal badge */}
                      <div className="absolute top-0 left-0 bg-[#CC0C39] text-white text-[12px] font-bold px-2 py-0.5 z-10">
                        {((product.id * 7 + 13) % 25 + 10)}% off
                      </div>
                      <ProductImage
                        src={product.imageUrl}
                        alt={product.name}
                        className="max-w-full max-h-full object-contain group-hover/card:scale-105 transition-transform duration-200"
                      />
                    </Link>
                    <div className="mt-2">
                      <Link href={`/product/${product.id}`}>
                        <h3 className="text-[13px] line-clamp-2 hover:text-[#C7511F] cursor-pointer leading-tight">{product.name}</h3>
                      </Link>
                      <div className="flex items-center gap-1 mt-1">
                        {renderStars(product.rating)}
                        <span className="text-[12px] text-[#007185]">{product.numReviews.toLocaleString()}</span>
                      </div>
                      <div className="mt-1">
                        <span className="text-[12px] text-[#CC0C39] font-medium">Limited time deal</span>
                      </div>
                      <div className="flex items-baseline gap-1">
                        <span className="text-[20px] font-medium">₹{product.price.toLocaleString()}</span>
                        <span className="text-[13px] text-gray-500 line-through">₹{Math.floor(product.price * 1.35).toLocaleString()}</span>
                      </div>
                      <span className="text-[12px] text-gray-600">FREE Delivery by Amazon</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ═══ PRODUCT GRID ═══ */}
      <div className="max-w-[1400px] mx-auto px-4 mt-6">
        <div className="bg-white p-5">
          <h2 className="text-[21px] font-bold mb-4">Trending Products</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {products.length === 0 ? (
              Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="border border-gray-200 rounded-sm p-3">
                  <div className="aspect-square bg-gray-200 rounded animate-pulse mb-3"></div>
                  <div className="h-3 bg-gray-200 rounded animate-pulse mb-2"></div>
                  <div className="h-3 bg-gray-200 rounded w-2/3 animate-pulse"></div>
                </div>
              ))
            ) : (
              products.map((product) => (
                <div 
                  key={product.id} 
                  className="border border-gray-200 rounded-sm p-3 bg-white hover:shadow-md transition-shadow group/card flex flex-col relative"
                >
                  {/* Image */}
                  <Link href={`/product/${product.id}`} className="relative aspect-square bg-white flex items-center justify-center p-2 mb-2 block">
                    <ProductImage
                      src={product.imageUrl}
                      alt={product.name}
                      className="max-w-full max-h-full object-contain group-hover/card:scale-105 transition-transform duration-200"
                    />
                  </Link>

                  {/* Info */}
                  <div className="flex-1 flex flex-col z-10 bg-white">
                    <Link href={`/product/${product.id}`}>
                      <h3 className="text-[13px] text-[#0F1111] line-clamp-2 hover:text-[#C7511F] cursor-pointer leading-snug mb-1">{product.name}</h3>
                    </Link>
                    <p className="text-[12px] text-gray-500 line-clamp-1 mb-1">{product.description}</p>

                    {/* Stars */}
                    <div className="flex items-center gap-1 mb-1">
                      {renderStars(product.rating)}
                      <span className="text-[12px] text-[#007185] cursor-pointer hover:underline">{product.numReviews.toLocaleString()}</span>
                    </div>

                    {/* Price */}
                    <div className="flex items-baseline gap-1 mb-1">
                      <span className="text-[21px] font-medium text-[#0F1111]">₹{product.price.toLocaleString()}</span>
                      <span className="text-[13px] text-gray-500 line-through">₹{Math.floor(product.price * 1.35).toLocaleString()}</span>
                      <span className="text-[12px] text-[#CC0C39] font-medium">({((product.id * 7 + 13) % 25 + 10)}% off)</span>
                    </div>

                    <div className="text-[12px] text-gray-600 mb-3">FREE Delivery by <b>Tomorrow</b></div>
                  </div>

                  {/* Action Buttons */}
                  <div className="space-y-2 mt-auto">
                    <button
                      onClick={() => addToCart(product)}
                      className="w-full bg-[#FFD814] hover:bg-[#F7CA00] text-[#0F1111] text-[13px] font-medium py-2 rounded-full border border-[#FCD200] shadow-sm transition-colors"
                    >
                      Add to Cart
                    </button>
                    <button
                      onClick={() => setCompareData({ isOpen: true, p1: product.id, p2: products[(products.indexOf(product) + 1) % products.length].id })}
                      className="w-full bg-[#FFA41C] hover:bg-[#FA8900] text-[#0F1111] text-[13px] font-medium py-2 rounded-full border border-[#FF8F00] shadow-sm transition-colors flex items-center justify-center gap-1"
                    >
                      <Sparkles className="h-3.5 w-3.5" /> AI Compare
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* ═══ BOTTOM SPACER ═══ */}
      <div className="h-8"></div>

      </>
      )}

      {/* Modals — always rendered (overlays) */}
      <VisualSearchModal isOpen={isVisualSearchOpen} onClose={() => setIsVisualSearchOpen(false)} />
      <ComparisonModal
        isOpen={compareData.isOpen}
        onClose={() => setCompareData({ isOpen: false })}
        product1Id={compareData.p1}
        product2Id={compareData.p2}
      />
    </div>
  );
}
