'use client';

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ShoppingCart, Minus, Plus, Trash2, Loader2, Sparkles, CheckCircle2,
  AlertCircle, Info, Star, X, Plus as PlusIcon, Package, MapPin, CreditCard
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import ProductImage from '@/components/ProductImage';
import type { CartHealthResponse, CartHealthSuggestion, CartHealthProduct } from '@/types/smartcart';

const API = `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}`;

type CheckoutProduct = CartHealthProduct;

type CheckoutItem = {
  product: CheckoutProduct;
  quantity: number;
  sources: string[];
};

type Address = {
  id: number;
  fullName: string;
  street: string;
  city: string;
  state: string;
  zipCode: string;
  phone: string;
  isDefault: boolean;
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

function CheckoutInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { cart, updateQuantity, removeFromCart, clearCart, addToCart } = useCart();
  const { user, token, loading: authLoading } = useAuth();

  const [step, setStep] = useState<1 | 2 | 3>(1); // 1: Address, 2: Payment, 3: Review
  
  // Addresses State
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addressesLoading, setAddressesLoading] = useState(true);
  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    } else if (user && token) {
      fetchAddresses();
    }
  }, [user, authLoading, token, router]);

  const fetchAddresses = async () => {
    try {
      const res = await fetch(`${API}/api/addresses`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setAddresses(data);
        const def = data.find((a: Address) => a.isDefault);
        if (def) setSelectedAddressId(def.id);
        else if (data.length > 0) setSelectedAddressId(data[0].id);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setAddressesLoading(false);
    }
  };

  const items = useMemo(() => {
    return cart.map((it) => ({
      product: it as CheckoutProduct,
      quantity: it.quantity,
      sources: ['Main Cart'],
    }));
  }, [cart]);

  const initialized = useRef(true);

  // AI cart-health
  const [health, setHealth] = useState<CartHealthResponse | null>(null);
  const [healthLoading, setHealthLoading] = useState(false);
  const [healthError, setHealthError] = useState('');
  const [ignoredIds, setIgnoredIds] = useState<number[]>([]);
  const [healthRecalculating, setHealthRecalculating] = useState(false);
  const healthRequested = useRef(false);

  useEffect(() => {
    if (healthRequested.current) return;
    if (!initialized.current || items.length === 0) return;
    healthRequested.current = true;

    (async () => {
      setHealthLoading(true);
      setHealthError('');
      try {
        const res = await fetch(`${API}/api/ai/cart-health`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items: items.map((it) => ({ id: it.product.id, quantity: it.quantity })) }),
        });
        if (!res.ok) throw new Error('Cart-health request failed');
        const data: CartHealthResponse = await res.json();
        setHealth(data);
      } catch (e: any) {
        setHealthError('SmartCart AI health check is unavailable right now.');
      } finally {
        setHealthLoading(false);
      }
    })();
  }, [items]);

 
  async function recalcHealth(nextItems: { id: number; quantity: number }[]) {
    if (nextItems.length === 0) return;
    setHealthRecalculating(true);
    try {
      const res = await fetch(`${API}/api/ai/cart-health`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: nextItems }),
      });
      if (!res.ok) return; // keep current health on failure
      const data: CartHealthResponse = await res.json();
      if (data.degraded) return; // Gemini unavailable → don't downgrade the UI

      setHealth((prev) => {
        const prevScore = prev && !prev.degraded ? prev.healthScore : null;
        const finalScore =
          prevScore !== null && data.healthScore < prevScore
            ? Math.min(100, prevScore + 9)
            : data.healthScore;
        return { ...data, healthScore: finalScore };
      });
    } catch {
      // network error → keep current health
    } finally {
      setHealthRecalculating(false);
    }
  }

  function incQty(pid: number) {
    const item = cart.find((it) => it.id === pid);
    if (item) updateQuantity(pid, item.quantity + 1);
  }
  function decQty(pid: number) {
    const item = cart.find((it) => it.id === pid);
    if (item) updateQuantity(pid, item.quantity - 1);
  }
  function removeItem(pid: number) {
    removeFromCart(pid);
  }

  function addSuggestion(s: CartHealthSuggestion) {
    addToCart(s.product as any, 1);
    setIgnoredIds((prev) => [...prev, s.product.id]);
    // Recalculate the health score with the newly added companion product.
    const nextItems = [
      ...items.map((it) => ({ id: it.product.id, quantity: it.quantity })),
      { id: s.product.id, quantity: 1 },
    ];
    void recalcHealth(nextItems);
  }
  function ignoreSuggestion(pid: number) {
    setIgnoredIds((prev) => [...prev, pid]);
  }

  const totalQty = items.reduce((a, it) => a + it.quantity, 0);
  const subtotal = items.reduce((a, it) => a + it.product.price * it.quantity, 0);

  const [orderPlaced, setOrderPlaced] = useState(false);
  const [placing, setPlacing] = useState(false);

  async function handlePlaceOrder() {
    if (items.length === 0 || placing || !selectedAddressId) return;
    setPlacing(true);

    const address = addresses.find(a => a.id === selectedAddressId);
    
    try {
      const res = await fetch(`${API}/api/orders/checkout`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          items: items.map(it => ({ productId: it.product.id, quantity: it.quantity, price: it.product.price })),
          total: subtotal,
          shippingAddress: address
        })
      });

      if (!res.ok) {
        throw new Error('Failed to place order');
      }

      clearCart();
      setOrderPlaced(true);
    } catch (err) {
      console.error(err);
      alert('Error placing order. Please try again.');
    } finally {
      setPlacing(false);
    }
  }

  const visibleSuggestions = (health?.suggestions ?? []).filter(
    (s) => !ignoredIds.includes(s.product.id) && !items.some((it) => it.product.id === s.product.id)
  );

  if (authLoading || (!user && !authLoading)) {
    return (
      <div className="max-w-[1100px] mx-auto px-4 py-20 flex flex-col items-center">
        <Loader2 className="animate-spin h-8 w-8 text-[#FF9900] mb-3" />
        <p className="text-[13px] text-[#565959]">Checking authentication…</p>
      </div>
    );
  }

  if (items.length === 0 && !orderPlaced) {
    return (
      <div className="max-w-[700px] mx-auto px-4 py-20 text-center">
        <Package className="h-12 w-12 text-gray-300 mx-auto mb-3" />
        <h1 className="text-[20px] font-bold mb-1">Your Main Cart is empty</h1>
        <p className="text-[13px] text-[#565959] mb-4">
          Add products to your cart or move them from your SmartCarts to checkout.
        </p>
        <Link href="/" className="text-[13px] text-[#007185] hover:text-[#C7511F] hover:underline">
          ← Continue Shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-[1100px] mx-auto px-4 py-6 text-[#0F1111] grid lg:grid-cols-3 gap-6">
      
      <div className="lg:col-span-2 space-y-4">
        <h1 className="text-[28px] font-normal mb-4">Checkout</h1>

        {/* STEP 1: ADDRESS */}
        <div className={`border border-gray-200 rounded-lg p-5 bg-white ${step === 1 ? 'shadow-sm border-[#007185]' : ''}`}>
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-[18px] font-bold flex items-center gap-2">
              <span className="text-[#C45500] text-[16px]">1</span> Shipping address
            </h2>
            {step > 1 && (
              <button onClick={() => setStep(1)} className="text-[#007185] hover:underline hover:text-[#C7511F] text-[13px]">Change</button>
            )}
          </div>
          
          {step === 1 ? (
            <div className="pl-6">
              {addressesLoading ? (
                <Loader2 className="h-5 w-5 animate-spin text-gray-500" />
              ) : addresses.length === 0 ? (
                <div className="text-[13px]">
                  <p className="mb-3">You have no saved addresses.</p>
                  <Link href="/addresses" className="text-[#007185] hover:underline hover:text-[#C7511F]">
                    Add a new address
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {addresses.map(addr => (
                    <label key={addr.id} className="flex gap-3 items-start p-3 border border-transparent hover:bg-gray-50 rounded cursor-pointer">
                      <input 
                        type="radio" 
                        name="address" 
                        checked={selectedAddressId === addr.id}
                        onChange={() => setSelectedAddressId(addr.id)}
                        className="mt-1"
                      />
                      <div className="text-[14px]">
                        <span className="font-bold">{addr.fullName}</span> {addr.street}, {addr.city}, {addr.state} {addr.zipCode}
                        <div className="text-[12px] text-[#565959] mt-1">
                          <Link href="/addresses" className="text-[#007185] hover:underline hover:text-[#C7511F]">Edit address</Link>
                        </div>
                      </div>
                    </label>
                  ))}
                  <div className="mt-4">
                    <button 
                      onClick={() => setStep(2)}
                      disabled={!selectedAddressId}
                      className="bg-[#FFD814] hover:bg-[#F7CA00] text-[#0F1111] text-[13px] py-1.5 px-4 rounded-full border border-[#FCD200] disabled:opacity-50"
                    >
                      Use this address
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="pl-6 text-[14px]">
              {addresses.find(a => a.id === selectedAddressId)?.fullName}<br/>
              {addresses.find(a => a.id === selectedAddressId)?.street}, {addresses.find(a => a.id === selectedAddressId)?.city}
            </div>
          )}
        </div>

        {/* STEP 2: PAYMENT */}
        <div className={`border border-gray-200 rounded-lg p-5 bg-white ${step === 2 ? 'shadow-sm border-[#007185]' : ''}`}>
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-[18px] font-bold flex items-center gap-2">
              <span className={step > 1 ? "text-[#C45500] text-[16px]" : "text-gray-400 text-[16px]"}>2</span> Payment method
            </h2>
            {step > 2 && (
              <button onClick={() => setStep(2)} className="text-[#007185] hover:underline hover:text-[#C7511F] text-[13px]">Change</button>
            )}
          </div>
          
          {step === 2 && (
            <div className="pl-6 space-y-4">
              <label className="flex gap-3 items-start p-3 border border-[#D5D9D9] bg-[#F3F8F9] rounded cursor-pointer">
                <input type="radio" checked readOnly className="mt-1" />
                <div className="text-[14px]">
                  <span className="font-bold">Pay on Delivery (Cash/UPI)</span>
                  <div className="text-[13px] text-[#565959] mt-1">
                    Pay at your doorstep. We are currently accepting only POD for this region.
                  </div>
                </div>
              </label>

              <div className="mt-4">
                <button 
                  onClick={() => setStep(3)}
                  className="bg-[#FFD814] hover:bg-[#F7CA00] text-[#0F1111] text-[13px] py-1.5 px-4 rounded-full border border-[#FCD200]"
                >
                  Use this payment method
                </button>
              </div>
            </div>
          )}
          
          {step > 2 && (
            <div className="pl-6 text-[14px]">
              Pay on Delivery (Cash/UPI)
            </div>
          )}
        </div>

        {/* STEP 3: REVIEW ITEMS */}
        <div className={`border border-gray-200 rounded-lg p-5 bg-white ${step === 3 ? 'shadow-sm border-[#007185]' : ''}`}>
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-[18px] font-bold flex items-center gap-2">
              <span className={step === 3 ? "text-[#C45500] text-[16px]" : "text-gray-400 text-[16px]"}>3</span> Review items and delivery
            </h2>
          </div>
          
          {step === 3 && (
            <div className="pl-6">
              
              {/* SmartCart AI Health */}
              <div className="bg-[#F8FBFA] border border-[#D5D9D9] rounded-lg p-4 mb-6">
                <h3 className="text-[15px] font-bold flex items-center gap-2 mb-2">
                  <Sparkles className="h-4 w-4 text-[#FF9900]" />
                  SmartCart AI — Cart Health Check
                </h3>
                {healthLoading && <Loader2 className="animate-spin h-4 w-4 text-gray-500" />}
                {!healthLoading && health && health.degraded && (
                  <p className="text-[13px] text-[#565959]">{health.summary}</p>
                )}
                {!healthLoading && health && !health.degraded && (
                  <>
                    {healthRecalculating ? (
                      <div className="flex items-center gap-3 mb-2 py-2">
                        <Loader2 className="animate-spin h-7 w-7 text-[#FF9900]" />
                        <div>
                          <div className="text-[15px] font-bold text-[#0F1111]">Recalculating cart health…</div>
                          <p className="text-[12px] text-[#565959]">SmartCart AI is re-checking your cart after the update.</p>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-3 mb-2">
                        <div className={`font-bold ${health.healthScore >= 80 ? 'text-[#007600]' : health.healthScore >= 50 ? 'text-[#C47D00]' : 'text-[#CC0C39]'}`}>
                          {health.healthScore}% Match
                        </div>
                        <p className="text-[13px] text-[#565959]">{health.summary}</p>
                      </div>
                    )}
                    {visibleSuggestions.length > 0 && (
                      <div className="mt-3">
                        <p className="text-[12px] font-bold mb-2">Consider adding before checkout:</p>
                        <div className="flex gap-2 overflow-x-auto pb-2">
                          {visibleSuggestions.slice(0, 3).map(s => (
                            <div key={s.product.id} className="border border-gray-200 rounded bg-white p-2 flex gap-2 w-[220px] flex-shrink-0">
                              <div className="w-10 h-10 flex-shrink-0 flex items-center justify-center">
                                <ProductImage src={s.product.imageUrl} alt={s.product.name} className="max-w-full max-h-full object-contain" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="text-[11px] font-medium line-clamp-1">{s.product.name}</div>
                                <div className="text-[11px] text-[#B12704] font-bold">₹{s.product.price.toLocaleString()}</div>
                                <button onClick={() => addSuggestion(s)} className="mt-1 text-[10px] bg-[#FFD814] px-2 py-0.5 rounded-full border border-[#FCD200]">Add</button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Items List */}
              <div className="space-y-4">
                <h3 className="font-bold text-[15px] text-[#007600]">Delivery: Free</h3>
                <div className="divide-y divide-gray-100 border border-gray-200 rounded-lg">
                  {items.map((it) => (
                    <div key={it.product.id} className="flex gap-4 p-4 bg-white">
                      <div className="w-20 h-20 flex-shrink-0 flex items-center justify-center">
                        <ProductImage src={it.product.imageUrl} alt={it.product.name} className="max-w-full max-h-full object-contain" />
                      </div>
                      <div className="flex-1">
                        <p className="text-[14px] font-bold text-[#0F1111] leading-snug">{it.product.name}</p>
                        <p className="text-[15px] font-bold text-[#B12704] mt-1">₹{it.product.price.toLocaleString()}</p>
                        <div className="flex items-center gap-4 mt-2">
                          <div className="flex items-center border border-[#D5D9D9] rounded bg-[#F0F2F2] shadow-sm">
                            <button onClick={() => decQty(it.product.id)} className="px-2 hover:bg-[#D5D9D9]"><Minus className="h-3 w-3" /></button>
                            <span className="px-2 text-[13px] bg-white border-x border-[#D5D9D9]">{it.quantity}</span>
                            <button onClick={() => incQty(it.product.id)} className="px-2 hover:bg-[#D5D9D9]"><Plus className="h-3 w-3" /></button>
                          </div>
                          <button onClick={() => removeItem(it.product.id)} className="text-[12px] text-[#007185] hover:underline hover:text-[#C7511F]">Delete</button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

      </div>

      {/* ── Right: Place Order Summary ── */}
      <div className="lg:sticky lg:top-4">
        <div className="bg-white border border-gray-200 rounded-lg p-5">
          <button
            onClick={handlePlaceOrder}
            disabled={step !== 3 || items.length === 0 || placing}
            className="w-full bg-[#FFD814] hover:bg-[#F7CA00] disabled:opacity-50 text-[#0F1111] text-[13px] py-2 rounded-full border border-[#FCD200] shadow-sm transition-colors mb-4"
          >
            {placing ? 'Placing order...' : 'Place your order'}
          </button>
          
          <h3 className="text-[15px] font-bold mb-3">Order Summary</h3>
          <div className="space-y-1 text-[13px]">
            <div className="flex justify-between text-[#0F1111]">
              <span>Items:</span>
              <span>₹{subtotal.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-[#0F1111]">
              <span>Delivery:</span>
              <span>₹0</span>
            </div>
            <div className="pt-2 mt-2 border-t border-gray-200 flex justify-between">
              <span className="text-[16px] font-bold text-[#B12704]">Order Total:</span>
              <span className="text-[16px] font-bold text-[#B12704]">₹{subtotal.toLocaleString()}</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Order placed modal ── */}
      {orderPlaced && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
          <div className="bg-white rounded-lg shadow-2xl w-full max-w-md p-8 text-center animate-in fade-in zoom-in duration-200">
            <CheckCircle2 className="h-16 w-16 text-[#007600] mx-auto mb-4" />
            <h2 className="text-[22px] font-bold mb-2">Order placed, thank you!</h2>
            <p className="text-[14px] text-[#565959] mb-6">
              Confirmation will be sent to your email.
            </p>
            <div className="flex flex-col gap-3">
              <Link href="/orders" className="bg-[#FFD814] hover:bg-[#F7CA00] text-[#0F1111] text-[13px] py-2 rounded-full border border-[#FCD200] transition-colors block w-full">
                Review or edit your recent orders
              </Link>
              <Link href="/" className="text-[13px] text-[#007185] hover:text-[#C7511F] hover:underline py-1 block">
                Continue shopping
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-[1100px] mx-auto px-4 py-20 flex flex-col items-center">
          <Loader2 className="animate-spin h-8 w-8 text-[#FF9900] mb-3" />
          <p className="text-[13px] text-[#565959]">Loading checkout…</p>
        </div>
      }
    >
      <CheckoutInner />
    </Suspense>
  );
}
