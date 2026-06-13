'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { X, ShoppingCart, Sparkles } from 'lucide-react';
import { useCart } from '@/context/CartContext';

export default function SidebarCart() {
  const { cart, isSidebarOpen, setSidebarOpen, updateQuantity } = useCart();

  const subtotal = cart.reduce((acc, item) => acc + (item.price * item.quantity), 0);
  const totalItems = cart.reduce((acc, item) => acc + item.quantity, 0);

  return (
    <>
      {/* Trigger Button is now optionally hidden if we just rely on Navbar or we can keep it */}
      <button 
        onClick={() => setSidebarOpen(true)}
        className="fixed right-0 top-1/3 bg-orange-500 text-black p-3 rounded-l-xl shadow-2xl z-40 hover:bg-orange-600 transition-colors flex flex-col items-center"
      >
        <ShoppingCart className="h-6 w-6 mb-1" />
        <span className="font-bold text-sm bg-black text-white px-2 rounded-full">{totalItems}</span>
      </button>

      {/* Sidebar */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className="fixed inset-y-0 right-0 w-96 bg-white shadow-[-10px_0_30px_rgba(0,0,0,0.1)] z-50 flex flex-col border-l border-gray-200"
          >
            {/* Header */}
            <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50">
              <h2 className="text-xl font-bold flex items-center text-black">
                <ShoppingCart className="mr-2 h-5 w-5 text-orange-500" />
                Your Cart
              </h2>
              <button onClick={() => setSidebarOpen(false)} className="p-1 hover:bg-gray-200 rounded-full transition-colors text-black">
                <X className="h-6 w-6 text-gray-500" />
              </button>
            </div>

            {/* Cart Health Score */}
            {cart.length > 0 && (
              <div className="p-4 bg-orange-50 border-b border-orange-100 m-4 rounded-lg flex items-start">
                <Sparkles className="h-5 w-5 text-orange-500 mr-2 flex-shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-bold text-orange-800 text-sm">Cart Health: 85%</h3>
                  <p className="text-xs text-orange-700 mt-1">
                    AI Suggestion: You have {cart[0].name} but no compatible accessories.
                  </p>
                  <button className="mt-2 text-xs bg-orange-200 hover:bg-orange-300 text-orange-800 font-semibold py-1 px-3 rounded-full transition-colors">
                    Add Missing Items
                  </button>
                </div>
              </div>
            )}

            {/* Items */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 text-black">
              {cart.length === 0 ? (
                <div className="text-center text-gray-500 mt-10">Your SmartCart is empty.</div>
              ) : (
                cart.map((item) => (
                  <div key={item.id} className="flex space-x-3 border-b border-gray-100 pb-4">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={item.imageUrl || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=100'} alt={item.name} className="w-16 h-16 object-cover rounded-md bg-gray-200" />
                    <div className="flex-1">
                      <h4 className="text-sm font-semibold text-gray-800 line-clamp-2">{item.name}</h4>
                      <div className="flex justify-between items-center mt-2">
                        <span className="font-bold text-orange-600">₹{item.price.toLocaleString()}</span>
                        <div className="flex items-center space-x-2 text-sm bg-gray-100 rounded-md px-2 py-1">
                          <button onClick={() => updateQuantity(item.id, item.quantity - 1)} className="text-gray-500 hover:text-black w-4">-</button>
                          <span className="font-medium w-4 text-center">{item.quantity}</span>
                          <button onClick={() => updateQuantity(item.id, item.quantity + 1)} className="text-gray-500 hover:text-black w-4">+</button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer / Checkout */}
            <div className="p-6 bg-gray-50 border-t border-gray-200 text-black">
              <div className="flex justify-between items-center mb-4">
                <span className="font-medium text-gray-600">Subtotal</span>
                <span className="font-bold text-xl">₹{subtotal.toLocaleString()}</span>
              </div>
              <button disabled={cart.length === 0} className="w-full bg-[#FFD814] hover:bg-[#F7CA00] disabled:opacity-50 text-black font-semibold py-3 rounded-full shadow-sm transition-colors">
                Proceed to Checkout
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Overlay */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 bg-black/40 z-40 backdrop-blur-sm"
          />
        )}
      </AnimatePresence>
    </>
  );
}
