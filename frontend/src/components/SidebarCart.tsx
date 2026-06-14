'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { X, ShoppingCart, Share2, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { useSquadCartStore } from '@/context/SquadCartStore';
import { useRouter } from 'next/navigation';
import ProductImage from '@/components/ProductImage';

export default function SidebarCart() {
  const { cart, isSidebarOpen, setSidebarOpen, updateQuantity, removeFromCart, clearCart } = useCart();
  const { user } = useAuth();
  const { createSquadCart } = useSquadCartStore();
  const router = useRouter();
  const [makingSquad, setMakingSquad] = useState(false);

  const subtotal = cart.reduce((acc, item) => acc + (item.price * item.quantity), 0);
  const totalItems = cart.reduce((acc, item) => acc + item.quantity, 0);

  async function handleMakeSquadCart() {
    if (cart.length === 0) return;
    if (!user) {
      setSidebarOpen(false);
      router.push('/login?redirect=/');
      return;
    }
    setMakingSquad(true);
    const defaultName = `Squad Cart - ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`;
    const created = await createSquadCart(
      defaultName,
      undefined,
      cart.map((it) => ({ productId: it.id, quantity: it.quantity }))
    );
    setMakingSquad(false);
    if (created) {
      clearCart();
      setSidebarOpen(false);
      router.push(`/squad-carts/${created.shareCode}`);
    }
  }

  return (
    <>
      {/* Overlay */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 bg-black/50 z-40"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed inset-y-0 right-0 w-[420px] max-w-full bg-white z-50 flex flex-col shadow-2xl"
          >
            {/* Header */}
            <div className="bg-[#232F3E] text-white px-5 py-4 flex justify-between items-center">
              <h2 className="text-[17px] font-bold flex items-center gap-2">
                <ShoppingCart className="h-5 w-5" />
                Shopping Cart
                <span className="text-[13px] font-normal text-gray-300">({totalItems} items)</span>
              </h2>
              <button onClick={() => setSidebarOpen(false)} aria-label="Close cart" className="p-1 hover:bg-white/10 rounded transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>


            {/* Items */}
            <div className="flex-1 overflow-y-auto px-4 py-3">
              {cart.length === 0 ? (
                <div className="text-center py-16">
                  <ShoppingCart className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                  <p className="text-[15px] font-bold text-[#0F1111]">Your Amazon Cart is empty</p>
                  <p className="text-[13px] text-gray-500 mt-1">Use SmartCart AI to instantly fill your cart!</p>
                </div>
              ) : (
                <div className="space-y-0 divide-y divide-gray-200">
                  {cart.map((item) => (
                    <div key={item.id} className="py-4 flex gap-3">
                      {/* Image */}
                      <div className="w-[90px] h-[90px] flex-shrink-0 border border-gray-200 rounded-sm p-1 flex items-center justify-center bg-white">
                        <ProductImage src={item.imageUrl} alt={item.name} className="max-w-full max-h-full object-contain" />
                      </div>
                      {/* Details */}
                      <div className="flex-1 min-w-0">
                        <h4 className="text-[13px] text-[#0F1111] line-clamp-2 leading-snug hover:text-[#C7511F] cursor-pointer">{item.name}</h4>
                        <p className="text-[12px] text-[#007600] font-medium mt-1">In Stock</p>
                        <div className="text-[18px] font-bold text-[#0F1111] mt-0.5">₹{item.price.toLocaleString()}</div>

                        {/* Quantity + Delete */}
                        <div className="flex items-center gap-3 mt-2">
                          <div className="flex items-center border border-[#D5D9D9] rounded-lg overflow-hidden shadow-sm bg-[#F0F2F2]">
                            <button
                              onClick={() => updateQuantity(item.id, item.quantity - 1)}
                              aria-label={`Decrease quantity of ${item.name}`}
                              className="px-2.5 py-1 hover:bg-[#D5D9D9] text-[13px] font-bold text-[#0F1111] transition-colors"
                            >
                              −
                            </button>
                            <span className="px-3 py-1 text-[13px] font-medium bg-white border-x border-[#D5D9D9] min-w-[32px] text-center">{item.quantity}</span>
                            <button
                              onClick={() => updateQuantity(item.id, item.quantity + 1)}
                              aria-label={`Increase quantity of ${item.name}`}
                              className="px-2.5 py-1 hover:bg-[#D5D9D9] text-[13px] font-bold text-[#0F1111] transition-colors"
                            >
                              +
                            </button>
                          </div>
                          <span className="text-[#D5D9D9]">|</span>
                          <button
                            onClick={() => removeFromCart(item.id)}
                            className="text-[12px] text-[#007185] hover:text-[#C7511F] hover:underline"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer / Checkout */}
            {cart.length > 0 && (
              <div className="border-t border-gray-200 px-5 py-4 bg-white">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-[15px] text-[#0F1111]">
                    Subtotal ({totalItems} items): <b className="text-[18px]">₹{subtotal.toLocaleString()}</b>
                  </span>
                </div>
                <div className="space-y-2">
                  <button
                    onClick={() => { setSidebarOpen(false); router.push('/checkout'); }}
                    className="w-full bg-[#FFD814] hover:bg-[#F7CA00] text-[#0F1111] text-[13px] font-medium py-2.5 rounded-full border border-[#FCD200] shadow-sm transition-colors"
                  >
                    Proceed to Buy
                  </button>
                  <button
                    onClick={handleMakeSquadCart}
                    disabled={makingSquad}
                    className="w-full bg-[#FFA41C] hover:bg-[#FA8900] disabled:opacity-60 text-[#0F1111] text-[13px] font-medium py-2.5 rounded-full border border-[#FF8F00] shadow-sm transition-colors flex items-center justify-center gap-2"
                  >
                    {makingSquad ? <Loader2 className="h-4 w-4 animate-spin" /> : <Share2 className="h-4 w-4" />}
                    {makingSquad ? 'Creating…' : 'Make Squad Cart'}
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
