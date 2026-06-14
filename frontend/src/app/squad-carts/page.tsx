'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Users, Plus, Loader2, Copy, Check, Trash2, Package, ChevronRight, X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useSquadCartStore } from '@/context/SquadCartStore';

export default function SquadCartsPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { ownedSquadCarts, loading, error, refreshSquadCarts, createSquadCart, deleteSquadCart } = useSquadCartStore();

  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [creating, setCreating] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Auth guard
  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login?redirect=/squad-carts');
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    if (user) refreshSquadCarts();
  }, [user, refreshSquadCarts]);

  async function handleCreate() {
    if (!name.trim()) return;
    setCreating(true);
    const cart = await createSquadCart(name.trim(), description.trim() || undefined);
    setCreating(false);
    if (cart) {
      setShowCreate(false);
      setName('');
      setDescription('');
      router.push(`/squad-carts/${cart.shareCode}`);
    }
  }

  async function copyLink(shareCode: string) {
    const url = `${window.location.origin}/squad-carts/${shareCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCode(shareCode);
      setTimeout(() => setCopiedCode(null), 2200);
    } catch { /* ignore */ }
  }

  async function handleDelete(shareCode: string, cartName: string) {
    if (!confirm(`Delete "${cartName}"? This cannot be undone.`)) return;
    await deleteSquadCart(shareCode);
  }

  if (authLoading || (!user && !authLoading)) {
    return (
      <div className="max-w-[1400px] mx-auto px-4 py-20 flex flex-col items-center">
        <Loader2 className="animate-spin h-8 w-8 text-[#FF9900] mb-3" />
        <p className="text-[13px] text-[#565959]">Loading…</p>
      </div>
    );
  }

  return (
    <div className="max-w-[1400px] mx-auto px-4 py-6 text-[#0F1111]">
      {/* Breadcrumb */}
      <div className="text-[12px] text-[#565959] mb-4">
        <Link href="/" className="text-[#007185] hover:text-[#C7511F] hover:underline">Home</Link>
        <span className="mx-1">›</span>
        <span>Your SquadCarts</span>
      </div>

      <div className="flex items-center justify-between mb-6 pb-5 border-b border-gray-200">
        <div>
          <h1 className="text-[26px] font-bold flex items-center gap-2.5">
            <Users className="h-7 w-7 text-[#232F3E]" />
            Your SquadCarts
          </h1>
          <p className="text-[#565959] text-[14px] mt-1">Shop together — share a cart, vote on items, then move to your Main Cart.</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 bg-[#FFD814] hover:bg-[#F7CA00] text-[#0F1111] text-[14px] font-bold py-2.5 px-5 rounded-full border border-[#FCD200] shadow-sm transition-colors"
        >
          <Plus className="h-4 w-4" /> Create SquadCart
        </button>
      </div>

      {error && (
        <div className="bg-[#FFEBEE] border border-[#FFCDD2] rounded p-3 text-[13px] text-[#CC0C39] mb-4">{error}</div>
      )}

      {loading && (
        <div className="flex flex-col items-center justify-center py-20">
          <Loader2 className="animate-spin h-8 w-8 text-[#FF9900] mb-3" />
          <p className="text-[13px] text-[#565959]">Loading your SquadCarts…</p>
        </div>
      )}

      {!loading && ownedSquadCarts.length === 0 && (
        <div className="bg-white border border-gray-200 rounded-lg p-12 text-center shadow-sm mt-6">
          <div className="w-20 h-20 bg-[#F0F2F2] rounded-full flex items-center justify-center mb-6 mx-auto">
            <Users className="h-10 w-10 text-[#232F3E]" />
          </div>
          <h2 className="text-[22px] font-bold mb-2">No SquadCarts yet</h2>
          <p className="text-[14px] text-[#565959] max-w-md mx-auto mb-8">
            Create a SquadCart, share the link with friends, and vote together before you buy.
          </p>
          <button
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-2 bg-[#FFD814] hover:bg-[#F7CA00] text-[#0F1111] text-[14px] font-bold py-2.5 px-8 rounded-full border border-[#FCD200] shadow-sm transition-colors"
          >
            <Plus className="h-4 w-4" /> Create your first SquadCart
          </button>
        </div>
      )}

      {!loading && ownedSquadCarts.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {ownedSquadCarts.map((cart) => (
            <div key={cart.id} className="bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-md transition-shadow flex flex-col">
              <Link href={`/squad-carts/${cart.shareCode}`} className="p-5 flex-1 group">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <h3 className="text-[17px] font-bold text-[#0F1111] group-hover:text-[#C7511F] line-clamp-1">{cart.name}</h3>
                  <ChevronRight className="h-5 w-5 text-gray-300 group-hover:text-[#C7511F] flex-shrink-0" />
                </div>
                {cart.description && <p className="text-[13px] text-[#565959] line-clamp-2 mb-3">{cart.description}</p>}
                <div className="flex flex-wrap items-center gap-2.5 text-[12px]">
                  <span className="bg-gray-50 border border-gray-100 text-[#565959] font-medium px-2.5 py-1 rounded-md flex items-center gap-1.5">
                    <Package className="h-3.5 w-3.5 text-gray-400" />
                    {cart.itemCount} item{cart.itemCount !== 1 ? 's' : ''}
                  </span>
                  <span className="bg-[#FFF3E3] border border-[#FFD814]/30 text-[#0F1111] font-bold px-3 py-1 rounded-md">
                    ₹{cart.subtotal.toLocaleString()}
                  </span>
                  <span className="bg-[#F0F2F2] text-[#565959] px-2.5 py-1 rounded-md flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5" /> {cart.members.length}
                  </span>
                </div>
                <p className="text-[12px] text-[#565959] mt-3">
                  Created {new Date(cart.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                </p>
              </Link>

              <div className="border-t border-gray-100 px-4 py-3 flex items-center gap-2">
                <button
                  onClick={() => copyLink(cart.shareCode)}
                  className="flex items-center gap-1.5 text-[13px] text-white bg-[#232F3E] hover:bg-[#37475A] font-medium px-3 py-1.5 rounded-full transition-colors"
                >
                  {copiedCode === cart.shareCode ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedCode === cart.shareCode ? 'Copied' : 'Copy link'}
                </button>
                <div className="flex-1" />
                <button
                  onClick={() => handleDelete(cart.shareCode, cart.name)}
                  aria-label={`Delete ${cart.name}`}
                  className="flex items-center gap-1.5 text-[#CC0C39] hover:bg-[#FFF8F8] text-[13px] font-medium py-1.5 px-3 rounded-full transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60" onClick={() => !creating && setShowCreate(false)} />
          <div className="relative bg-white rounded-lg shadow-2xl z-10 w-full max-w-md overflow-hidden">
            <div className="bg-[#232F3E] text-white px-5 py-4 flex justify-between items-center">
              <h2 className="text-[16px] font-bold flex items-center gap-2"><Users className="h-5 w-5 text-[#FF9900]" /> New SquadCart</h2>
              <button onClick={() => !creating && setShowCreate(false)} aria-label="Close" className="p-1 hover:bg-white/10 rounded transition-colors">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-[13px] font-bold mb-1.5">Name</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
                  autoFocus
                  placeholder="e.g. Hostel Room Squad"
                  className="w-full text-[14px] px-3 py-2 border border-[#D5D9D9] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FF9900] focus:border-[#FF9900]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-bold mb-1.5">Description <span className="font-normal text-[#565959]">(optional)</span></label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={2}
                  placeholder="What's this cart for?"
                  className="w-full text-[14px] px-3 py-2 border border-[#D5D9D9] rounded-md focus:outline-none focus:ring-2 focus:ring-[#FF9900] focus:border-[#FF9900] resize-none"
                />
              </div>
              <button
                onClick={handleCreate}
                disabled={!name.trim() || creating}
                className="w-full flex items-center justify-center gap-2 bg-[#FFD814] hover:bg-[#F7CA00] disabled:opacity-50 text-[#0F1111] text-[14px] font-bold py-2.5 rounded-full border border-[#FCD200] shadow-sm transition-colors"
              >
                {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                Create &amp; open
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
