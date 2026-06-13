'use client';

import { useState } from 'react';
import { useCart } from '@/context/CartContext';
import { Users, ThumbsUp, ThumbsDown, MessageSquare, CheckCircle2, XCircle, Copy, Check, Star } from 'lucide-react';
import Link from 'next/link';
import ProductImage from '@/components/ProductImage';

export default function SquadCartPage() {
  const { cart } = useCart();
  const [copied, setCopied] = useState(false);

  const [votes, setVotes] = useState<Record<number, { up: number, down: number }>>(
    cart.reduce((acc, item) => {
      acc[item.id] = { up: Math.floor(Math.random() * 3) + 1, down: Math.floor(Math.random() * 2) };
      return acc;
    }, {} as any)
  );

  const handleVote = (itemId: number, type: 'up' | 'down') => {
    setVotes(prev => ({
      ...prev,
      [itemId]: { ...prev[itemId], [type]: (prev[itemId]?.[type] || 0) + 1 }
    }));
  };

  const handleCopy = () => {
    navigator.clipboard.writeText('https://amazon.in/squad/hx89-2pl');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const approvedItems = cart.filter(item => (votes[item.id]?.up || 0) >= (votes[item.id]?.down || 0));
  const approvedTotal = approvedItems.reduce((a, b) => a + b.price * b.quantity, 0);

  return (
    <div className="max-w-[1400px] mx-auto px-4 py-6 text-[#0F1111]">

      {/* Breadcrumb */}
      <div className="text-[12px] text-[#565959] mb-4">
        <Link href="/" className="text-[#007185] hover:text-[#C7511F] hover:underline">Home</Link>
        <span className="mx-1">›</span>
        <span>Squad Cart</span>
      </div>

      {/* Header Card */}
      <div className="bg-white p-6 mb-6 border border-gray-200 rounded-lg">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-[24px] font-bold flex items-center gap-2">
              <Users className="h-6 w-6 text-[#232F3E]" />
              Squad Cart — Collaborative Shopping
            </h1>
            <p className="text-[13px] text-[#565959] mt-1">Share this link with friends to vote on items before anyone buys.</p>
          </div>
          <button
            onClick={handleCopy}
            className="flex items-center gap-2 bg-[#232F3E] hover:bg-[#37475A] text-white text-[13px] font-medium py-2.5 px-5 rounded-lg transition-colors"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copied!' : 'Copy Invite Link'}
          </button>
        </div>

        {/* Members strip */}
        <div className="mt-4 pt-4 border-t border-gray-200 flex items-center gap-4 text-[13px]">
          <span className="font-bold text-[#565959]">Members:</span>
          <div className="flex -space-x-2">
            <div className="w-7 h-7 rounded-full bg-[#232F3E] flex items-center justify-center text-white text-[11px] font-bold border-2 border-white">Y</div>
            <div className="w-7 h-7 rounded-full bg-[#007185] flex items-center justify-center text-white text-[11px] font-bold border-2 border-white">A</div>
            <div className="w-7 h-7 rounded-full bg-[#C7511F] flex items-center justify-center text-white text-[11px] font-bold border-2 border-white">S</div>
          </div>
          <span className="text-[#565959]">3 members active</span>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        {/* Main column: items */}
        <div className="md:col-span-2 space-y-0">
          <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3 border-b border-gray-200 bg-[#F0F2F2]">
              <h2 className="text-[17px] font-bold">Proposed Items ({cart.length})</h2>
            </div>

            {cart.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-[15px] font-bold text-[#0F1111] mb-2">This squad cart is empty</p>
                <p className="text-[13px] text-[#565959] mb-4">Go add items using SmartCart AI first.</p>
                <Link href="/" className="text-[13px] text-[#007185] hover:text-[#C7511F] hover:underline">← Return to shopping</Link>
              </div>
            ) : (
              <div className="divide-y divide-gray-200">
                {cart.map((item) => {
                  const isApproved = (votes[item.id]?.up || 0) >= (votes[item.id]?.down || 0);
                  return (
                    <div key={item.id} className="p-5 flex gap-4">
                      {/* Image */}
                      <div className="w-[100px] h-[100px] flex-shrink-0 border border-gray-200 rounded p-1 flex items-center justify-center bg-white">
                        <ProductImage src={item.imageUrl} alt={item.name} className="max-w-full max-h-full object-contain" />
                      </div>

                      {/* Details */}
                      <div className="flex-1 min-w-0">
                        <h3 className="text-[14px] text-[#0F1111] font-medium line-clamp-2 hover:text-[#C7511F] cursor-pointer">{item.name}</h3>
                        <div className="text-[18px] font-medium text-[#0F1111] mt-1">₹{item.price.toLocaleString()}</div>

                        {/* Voting buttons */}
                        <div className="flex items-center gap-3 mt-3">
                          <button
                            onClick={() => handleVote(item.id, 'up')}
                            className="flex items-center gap-1.5 border border-[#D5D9D9] bg-[#F7FBF7] hover:bg-[#E8F5E9] text-[#007600] px-3 py-1.5 rounded-full text-[13px] font-medium transition-colors"
                          >
                            <ThumbsUp className="h-4 w-4" />
                            <span className="font-bold">{votes[item.id]?.up || 0}</span>
                          </button>
                          <button
                            onClick={() => handleVote(item.id, 'down')}
                            className="flex items-center gap-1.5 border border-[#D5D9D9] bg-[#FFF8F8] hover:bg-[#FFEBEE] text-[#CC0C39] px-3 py-1.5 rounded-full text-[13px] font-medium transition-colors"
                          >
                            <ThumbsDown className="h-4 w-4" />
                            <span className="font-bold">{votes[item.id]?.down || 0}</span>
                          </button>
                          <span className="text-[#D5D9D9]">|</span>
                          <button className="text-[12px] text-[#007185] hover:text-[#C7511F] hover:underline flex items-center gap-1">
                            <MessageSquare className="h-3.5 w-3.5" /> Add comment
                          </button>
                        </div>
                      </div>

                      {/* Status */}
                      <div className="flex-shrink-0 flex items-start">
                        {isApproved ? (
                          <span className="flex items-center gap-1 text-[12px] font-bold text-[#007600] bg-[#E8F5E9] px-2.5 py-1 rounded">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Approved
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-[12px] font-bold text-[#CC0C39] bg-[#FFEBEE] px-2.5 py-1 rounded">
                            <XCircle className="h-3.5 w-3.5" /> Disputed
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Sidebar summary */}
        <div className="space-y-4">
          <div className="bg-white border border-gray-200 rounded-lg p-5">
            <h3 className="text-[15px] font-bold mb-4">Order Summary</h3>
            <div className="space-y-2 text-[13px]">
              <div className="flex justify-between text-[#565959]">
                <span>Total items</span>
                <span className="text-[#0F1111] font-medium">{cart.length}</span>
              </div>
              <div className="flex justify-between text-[#565959]">
                <span>Approved items</span>
                <span className="text-[#007600] font-bold">{approvedItems.length}</span>
              </div>
              <div className="flex justify-between text-[#565959]">
                <span>Disputed items</span>
                <span className="text-[#CC0C39] font-bold">{cart.length - approvedItems.length}</span>
              </div>
              <div className="pt-3 mt-3 border-t border-gray-200 flex justify-between">
                <span className="text-[15px] font-bold">Approved Total</span>
                <span className="text-[21px] font-bold text-[#0F1111]">₹{approvedTotal.toLocaleString()}</span>
              </div>
            </div>

            <button className="w-full mt-4 bg-[#FFD814] hover:bg-[#F7CA00] text-[#0F1111] text-[13px] font-medium py-2.5 rounded-full border border-[#FCD200] shadow-sm transition-colors">
              Checkout Approved Items ({approvedItems.length})
            </button>
          </div>

          {/* Squad Members */}
          <div className="bg-white border border-gray-200 rounded-lg p-5">
            <h3 className="text-[15px] font-bold mb-3">Squad Members</h3>
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-[#232F3E] flex items-center justify-center text-white text-[12px] font-bold">Y</div>
                <div>
                  <span className="text-[13px] font-medium text-[#0F1111]">You</span>
                  <span className="text-[11px] text-[#565959] ml-2">Host</span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-[#007185] flex items-center justify-center text-white text-[12px] font-bold">A</div>
                <div>
                  <span className="text-[13px] font-medium text-[#0F1111]">Alex</span>
                  <span className="text-[11px] text-[#565959] ml-2">2 mins ago</span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-[#C7511F] flex items-center justify-center text-white text-[12px] font-bold">S</div>
                <div>
                  <span className="text-[13px] font-medium text-[#0F1111]">Sarah</span>
                  <span className="text-[11px] text-[#565959] ml-2">5 mins ago</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
