'use client';

import Link from 'next/link';
import { ShoppingCart, Search, Sparkles, Loader2, MapPin, ChevronDown, Menu, Users } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { useCart } from '@/context/CartContext';
import { useSearch } from '@/context/SearchContext';
import { useSmartCartStore } from '@/context/SmartCartStore';
import { useAuth } from '@/context/AuthContext';
import { getOwnerSessionId } from '@/types/smartcart';

const CATEGORIES = ['All', '✨ AI Smart', 'Electronics', 'Gaming', 'Home & Kitchen', 'Books', 'Fashion'];

export default function Navbar() {
  const [prompt, setPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('✨ AI Smart');
  const [showCatDropdown, setShowCatDropdown] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const { setCart, cart, setSidebarOpen } = useCart();
  const { setSearchResults, setSmartCartResponse, setSearchQuery, clearSearch } = useSearch();
  const { carts: savedCarts } = useSmartCartStore();
  const { user, logout } = useAuth();
  const dropdownRef = useRef<HTMLDivElement>(null);

  // ── Account & Lists dropdown (controlled, hover + click + keyboard) ──
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);
  const accountCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const openAccountMenu = () => {
    if (accountCloseTimer.current) {
      clearTimeout(accountCloseTimer.current);
      accountCloseTimer.current = null;
    }
    setShowAccountMenu(true);
  };
  const scheduleCloseAccountMenu = () => {
    if (accountCloseTimer.current) clearTimeout(accountCloseTimer.current);
    accountCloseTimer.current = setTimeout(() => setShowAccountMenu(false), 200);
  };
  const closeAccountMenu = () => {
    if (accountCloseTimer.current) clearTimeout(accountCloseTimer.current);
    setShowAccountMenu(false);
  };

  // Derive search mode from selected category
  const searchMode: 'ai' | 'normal' = selectedCategory === '✨ AI Smart' ? 'ai' : 'normal';
  const isAI = searchMode === 'ai';

  // Clear search results when category changes
  useEffect(() => {
    clearSearch();
  }, [selectedCategory]);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowCatDropdown(false);
      }
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setShowAccountMenu(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Close Account menu on Escape; clean up pending timer on unmount
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowAccountMenu(false);
        setShowCatDropdown(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (accountCloseTimer.current) clearTimeout(accountCloseTimer.current);
    };
  }, []);

  const handleSearch = async () => {
    if (!prompt.trim()) return;
    setIsLoading(true);

    if (searchMode === 'normal') {
      // Normal search — call products API, never /api/ai/*
      try {
        let url = `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/products?search=${encodeURIComponent(prompt)}`;
        const response = await fetch(url);
        const data = await response.json();
        setSearchResults(Array.isArray(data) ? data : []);
        setSearchQuery(prompt);
      } catch (err) {
        console.error('Normal search error:', err);
        setSearchResults([]);
      } finally {
        setIsLoading(false);
      }
      return;
    }

    // AI mode
    try {
      let budget: number | undefined;
      const budgetMatch = prompt.match(/(?:under|below|within|budget|max|upto|up to|for)\s*₹?\s*(\d+[\.,]?\d*)\s*(k|K|lakh|lac)?/i)
        || prompt.match(/₹\s*(\d+[\.,]?\d*)\s*(k|K|lakh|lac)?/i)
        || prompt.match(/(\d+[\.,]?\d*)\s*(k|K|lakh|lac)/i);

      if (budgetMatch) {
        let amount = parseFloat(budgetMatch[1].replace(',', ''));
        const unit = budgetMatch[2]?.toLowerCase();
        if (unit === 'k') amount *= 1000;
        else if (unit === 'lakh' || unit === 'lac') amount *= 100000;
        budget = amount;
      }

      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/api/ai/smart-carts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, budget, ownerSessionId: getOwnerSessionId() })
      });
      const data = await response.json();
      setSmartCartResponse(data);
      setSearchQuery(prompt);
      setPrompt('');
    } catch (error) {
      console.error('SmartCart AI error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const totalItems = cart.reduce((acc, item) => acc + item.quantity, 0);

  return (
    <header className="sticky top-0 z-50">
      {/* ── Main Nav Bar ── */}
      <nav className="bg-[#131921] text-white flex items-center px-3 lg:px-4 h-[60px] gap-2 lg:gap-4">
        
        {/* Logo */}
        <Link href="/" className="flex items-center px-2 py-2 border border-transparent hover:border-white rounded-sm flex-shrink-0">
          <span className="text-[22px] font-extrabold tracking-tight leading-none">
            amazon<span className="text-[#FF9900] text-[10px] align-top">.in</span>
          </span>
        </Link>

        {/* Deliver to */}
        <div className="hidden lg:flex items-center text-white px-2 py-1 border border-transparent hover:border-white rounded-sm cursor-pointer flex-shrink-0">
          <MapPin className="h-[18px] w-[18px] text-white mr-1" />
          <div className="flex flex-col leading-tight">
            <span className="text-[11px] text-[#CCCCCC]">Deliver to</span>
            <span className="text-[14px] font-bold">India</span>
          </div>
        </div>

        {/* ── SEARCH BAR (Amazon-exact) ── */}
        <div className="flex-1 flex items-center h-[44px] relative" ref={dropdownRef}>
          {/* Focus ring */}
          <div className={`absolute -inset-[2px] rounded-md transition-all pointer-events-none ${isFocused ? 'ring-[3px] ring-[#F90]' : ''}`}></div>
          
          {/* Category Selector */}
          <button
            onClick={() => setShowCatDropdown(!showCatDropdown)}
            aria-label="Select search category"
            aria-expanded={showCatDropdown}
            className="relative z-10 h-full bg-[#E6E6E6] hover:bg-[#D4D4D4] text-[#555] text-[12px] pl-3 pr-1 rounded-l-md flex items-center gap-0.5 border-r border-[#CDCDCD] flex-shrink-0 min-w-[55px]"
          >
            <span className={`font-medium truncate max-w-[80px] ${isAI ? 'text-[#C45500] font-semibold' : ''}`}>{selectedCategory}</span>
            <ChevronDown className="h-3.5 w-3.5 text-[#555] flex-shrink-0" />
          </button>

          {/* Dropdown */}
          {showCatDropdown && (
            <div className="absolute top-full left-0 mt-1 bg-white border border-gray-300 rounded-md shadow-xl z-50 min-w-[200px] py-1">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => { setSelectedCategory(cat); setShowCatDropdown(false); }}
                  className={`w-full text-left px-4 py-2 text-[13px] hover:bg-[#EAEDED] transition-colors ${cat === selectedCategory ? 'bg-[#EAEDED] font-bold text-[#C7511F]' : 'text-[#0F1111]'}`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}

          {/* Input */}
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            placeholder={isAI
              ? "Tell SmartCart AI your goal, e.g. 'gaming setup under 30k'"
              : "Search Amazon.in"
            }
            className="relative z-10 flex-1 h-full px-3 text-[15px] text-black bg-white focus:outline-none border-none placeholder:text-gray-400"
          />

          {/* Search Button */}
          <button
            onClick={handleSearch}
            disabled={isLoading}
            aria-label="Search"
            className="relative z-10 h-full bg-[#FEBD69] hover:bg-[#F3A847] px-3 rounded-r-md flex items-center justify-center flex-shrink-0 min-w-[46px] transition-colors"
          >
            {isLoading ? (
              <Loader2 className="h-[22px] w-[22px] animate-spin text-[#131921]" />
            ) : (
              <Search className="h-[22px] w-[22px] text-[#131921]" />
            )}
          </button>
        </div>

        {/* ── Right Nav ── */}
        <div className="flex items-center flex-shrink-0">
          {/* Language */}
          <div className="hidden xl:flex items-center px-2 py-1.5 border border-transparent hover:border-white rounded-sm cursor-pointer">
            <span className="text-[14px]">🇮🇳</span>
            <span className="text-[13px] font-bold ml-1">EN</span>
            <ChevronDown className="h-3 w-3 ml-0.5 text-[#999]" />
          </div>

          {/* Account & Orders */}
          <div className="flex items-center gap-1 xl:gap-2 h-full">
            {user ? (
              <div
                ref={accountRef}
                className="relative hidden sm:flex flex-col justify-center h-full"
                onMouseEnter={openAccountMenu}
                onMouseLeave={scheduleCloseAccountMenu}
              >
                <button
                  type="button"
                  onClick={() => (showAccountMenu ? closeAccountMenu() : openAccountMenu())}
                  aria-haspopup="menu"
                  aria-expanded={showAccountMenu}
                  className="flex flex-col justify-center h-full px-2 text-left border border-transparent hover:border-white cursor-pointer -m-[1px] p-[1px] focus:outline-none focus-visible:border-[#FF9900]"
                >
                  <span className="text-[12px] leading-3">Hello, {user.name || user.email.split('@')[0]}</span>
                  <span className="text-[14px] font-bold leading-4 flex items-center">
                    Account &amp; Lists
                    <ChevronDown className="h-4 w-4 ml-1 text-gray-400" />
                  </span>
                </button>

                {/* Controlled dropdown */}
                {showAccountMenu && (
                  <div
                    role="menu"
                    aria-label="Your Account"
                    onMouseEnter={openAccountMenu}
                    onMouseLeave={scheduleCloseAccountMenu}
                    className="absolute top-full right-0 w-[240px] bg-white text-[#0F1111] shadow-lg rounded-sm border border-gray-200 z-[60] p-4"
                  >
                    <div className="font-bold mb-2">Your Account</div>
                    <ul className="space-y-2 text-[13px]">
                      <li><Link href="/orders" onClick={closeAccountMenu} className="hover:text-[#C7511F] hover:underline block">Your Orders</Link></li>
                      <li><Link href="/my-carts" onClick={closeAccountMenu} className="hover:text-[#C7511F] hover:underline block">Your SmartCarts</Link></li>
                      <li><Link href="/squad-carts" onClick={closeAccountMenu} className="hover:text-[#C7511F] hover:underline block">Your SquadCarts</Link></li>
                      <li><Link href="/addresses" onClick={closeAccountMenu} className="hover:text-[#C7511F] hover:underline block">Your Addresses</Link></li>
                      <li className="pt-2 mt-2 border-t border-gray-100">
                        <button
                          onClick={() => { closeAccountMenu(); logout(); }}
                          className="text-[#007185] hover:text-[#C7511F] hover:underline w-full text-left"
                        >
                          Sign Out
                        </button>
                      </li>
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <Link href="/login" className="hidden sm:flex flex-col justify-center h-full px-2 hover:border hover:border-white cursor-pointer -m-[1px] p-[1px]">
                <div className="text-[12px] leading-3">Hello, sign in</div>
                <div className="text-[14px] font-bold leading-4 flex items-center">
                  Account & Lists
                  <ChevronDown className="h-4 w-4 ml-1 text-gray-400" />
                </div>
              </Link>
            )}

            <Link href={user ? "/orders" : "/login"} className="hidden md:flex flex-col justify-center h-full px-2 hover:border hover:border-white cursor-pointer -m-[1px] p-[1px]">
              <div className="text-[12px] leading-3">Returns</div>
              <div className="text-[14px] font-bold leading-4">& Orders</div>
            </Link>
          </div>

          {/* My SmartCarts */}
          <Link href="/my-carts" className="hidden sm:flex flex-col justify-center px-2 py-1 border border-transparent hover:border-white rounded-sm cursor-pointer">
            <div className="text-[11px] text-[#CCC] leading-none">Saved</div>
            <div className="text-[13px] font-bold leading-tight flex items-center">
              SmartCarts
              {savedCarts.length > 0 && (
                <span className="ml-1.5 bg-[#FF9900] text-[#0F1111] text-[10px] font-bold rounded-full px-1.5 py-[1px] leading-none">
                  {savedCarts.length}
                </span>
              )}
            </div>
          </Link>

          {/* Cart */}
          <div
            onClick={() => setSidebarOpen(true)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSidebarOpen(true); } }}
            role="button"
            tabIndex={0}
            aria-label={`Open cart, ${totalItems} item${totalItems !== 1 ? 's' : ''}`}
            className="flex items-end px-2 py-1 border border-transparent hover:border-white rounded-sm cursor-pointer ml-1"
          >
            <div className="relative">
              <svg viewBox="0 0 40 35" className="h-[32px] w-[40px]" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M5 8h30l-3 16H10L5 8z" stroke="white" strokeWidth="1.8" fill="none" />
                <circle cx="14" cy="30" r="2.5" fill="white" />
                <circle cx="28" cy="30" r="2.5" fill="white" />
                <path d="M2 3h5l2 5" stroke="white" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
              <span className="absolute top-0 left-1/2 -translate-x-1/2 text-[#F08804] font-extrabold text-[17px] leading-none">
                {totalItems}
              </span>
            </div>
            <span className="text-[14px] font-bold -ml-0.5 pb-1">Cart</span>
          </div>
        </div>
      </nav>

      {/* ── Sub-nav Bar ── */}
      <div className="bg-[#232F3E] text-white flex items-center px-2 lg:px-4 py-[6px] text-[14px] gap-0 overflow-x-auto">
        <Link href="/" className="flex items-center px-[9px] py-[5px] border border-transparent hover:border-white rounded-sm font-bold whitespace-nowrap">
          <Menu className="h-[18px] w-[18px] mr-1.5" />
          All
        </Link>
        <Link href="/" className="flex items-center px-[9px] py-[5px] border border-transparent hover:border-white rounded-sm font-bold whitespace-nowrap text-[#FF9900]">
          <Sparkles className="h-3.5 w-3.5 mr-1" />
          SmartCart AI
        </Link>
        <Link href="/squad-carts" className="flex items-center px-[9px] py-[5px] border border-transparent hover:border-white rounded-sm font-bold whitespace-nowrap">
          <Users className="h-3.5 w-3.5 mr-1" />
          SquadCarts
        </Link>

        {["Today's Deals", 'Electronics', 'Gaming', 'Home & Kitchen', 'Mobiles', 'New Releases', 'Customer Service'].map((item, i) => (
          <Link
            key={i}
            href="/"
            className="px-[9px] py-[5px] border border-transparent hover:border-white rounded-sm whitespace-nowrap"
          >
            {item}
          </Link>
        ))}
      </div>
    </header>
  );
}
