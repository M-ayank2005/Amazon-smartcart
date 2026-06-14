'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  Users, ThumbsUp, ThumbsDown, CheckCircle2, XCircle, MinusCircle, Copy, Check,
  Loader2, Trash2, Minus, Plus, ShoppingCart, ArrowRight, Repeat,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useSquadCartStore } from '@/context/SquadCartStore';
import ProductImage from '@/components/ProductImage';
import ReplacementModal, { type ReplacementProduct } from '@/components/ReplacementModal';
import type { SquadCart, SquadCartItem, SquadVoter } from '@/types/squadcart';

const AVATAR_COLORS = ['#232F3E', '#007185', '#C7511F', '#946300', '#1565C0', '#6A1B9A'];
function avatarColor(id: number) {
  return AVATAR_COLORS[id % AVATAR_COLORS.length];
}
function initials(name: string) {
  return name.charAt(0).toUpperCase();
}

/** Compact voter avatar list with a hover tooltip listing names. */
function VoterAvatars({ voters, label }: { voters: SquadVoter[]; label: string }) {
  if (voters.length === 0) return null;
  return (
    <div className="flex items-center gap-1 group/voters relative">
      <div className="flex -space-x-1.5">
        {voters.slice(0, 3).map((v) => (
          <div
            key={v.id}
            className="w-5 h-5 rounded-full flex items-center justify-center text-white text-[9px] font-bold border border-white"
            style={{ backgroundColor: avatarColor(v.id) }}
            title={v.name}
          >
            {initials(v.name)}
          </div>
        ))}
      </div>
      {voters.length > 3 && <span className="text-[11px] text-[#565959]">+{voters.length - 3}</span>}
      {/* Hover tooltip */}
      <div className="absolute bottom-full left-0 mb-1 hidden group-hover/voters:block bg-[#0F1111] text-white text-[11px] rounded px-2 py-1.5 whitespace-nowrap z-20 shadow-lg max-w-[220px]">
        <span className="font-bold">{label}:</span> {voters.map((v) => v.name).join(', ')}
      </div>
    </div>
  );
}

export default function SquadCartDetailPage() {
  const params = useParams();
  const shareCode = Array.isArray(params.shareCode) ? params.shareCode[0] : (params.shareCode as string);
  const router = useRouter();

  const { user, loading: authLoading } = useAuth();
  const { addToCart } = useCart();
  const { getSquadCart, vote, updateItem, removeItem, replaceItem, moveToMainCart, deleteSquadCart } = useSquadCartStore();

  const [cart, setCart] = useState<SquadCart | null>(null);
  const [loading, setLoading] = useState(true);
  const [moved, setMoved] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [copied, setCopied] = useState(false);
  const [votingItemId, setVotingItemId] = useState<number | null>(null);
  const [busyItemId, setBusyItemId] = useState<number | null>(null);
  const [moving, setMoving] = useState(false);
  const [replaceTarget, setReplaceTarget] = useState<SquadCartItem | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await getSquadCart(shareCode);
    setCart(res.cart);
    setMoved(res.moved);
    setLoadError(res.error);
    setLoading(false);
  }, [shareCode, getSquadCart]);

  // Auth guard → redirect to login with return path
  useEffect(() => {
    if (!authLoading && !user) {
      router.replace(`/login?redirect=${encodeURIComponent(`/squad-carts/${shareCode}`)}`);
    }
  }, [authLoading, user, router, shareCode]);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  const isOwner = cart?.isOwner ?? false;

  async function handleVote(item: SquadCartItem, next: 'LIKE' | 'DISLIKE') {
    // Clicking the active vote removes it (toggle).
    const value = item.currentUserVote === next ? null : next;
    setVotingItemId(item.id);
    const updated = await vote(shareCode, item.id, value);
    if (updated) setCart(updated);
    setVotingItemId(null);
  }

  async function changeQty(item: SquadCartItem, qty: number) {
    setBusyItemId(item.id);
    const updated = qty <= 0 ? await removeItem(shareCode, item.id) : await updateItem(shareCode, item.id, qty);
    if (updated) setCart(updated);
    setBusyItemId(null);
  }

  async function handleRemove(item: SquadCartItem) {
    setBusyItemId(item.id);
    const updated = await removeItem(shareCode, item.id);
    if (updated) setCart(updated);
    setBusyItemId(null);
  }

  async function handleReplace(product: ReplacementProduct) {
    if (!replaceTarget) return;
    setBusyItemId(replaceTarget.id);
    const updated = await replaceItem(shareCode, replaceTarget.id, product.id);
    if (updated) setCart(updated);
    setBusyItemId(null);
    setReplaceTarget(null);
  }

  async function copyLink() {
    const url = `${window.location.origin}/squad-carts/${shareCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch { /* ignore */ }
  }

  async function handleMoveToMain() {
    if (!cart) return;
    setMoving(true);
    const result = await moveToMainCart(shareCode);
    setMoving(false);
    if (result) {
      result.items.forEach((row) => addToCart(row.product as any, row.quantity));
      router.push('/'); // addToCart opens the sidebar cart
    }
  }

  async function handleDelete() {
    if (!cart) return;
    if (!confirm(`Delete "${cart.name}"? This cannot be undone.`)) return;
    const ok = await deleteSquadCart(shareCode);
    if (ok) router.push('/squad-carts');
  }

  // ── Loading / auth states ──
  if (authLoading || (!user && !authLoading)) {
    return (
      <div className="max-w-[1400px] mx-auto px-4 py-20 flex flex-col items-center">
        <Loader2 className="animate-spin h-8 w-8 text-[#FF9900] mb-3" />
        <p className="text-[13px] text-[#565959]">Loading…</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="max-w-[1400px] mx-auto px-4 py-20 flex flex-col items-center">
        <Loader2 className="animate-spin h-8 w-8 text-[#FF9900] mb-3" />
        <p className="text-[13px] text-[#565959]">Loading SquadCart…</p>
      </div>
    );
  }

  // ── Moved / unavailable ──
  if (moved || (!cart && loadError)) {
    return (
      <div className="max-w-[700px] mx-auto px-4 py-20 text-center">
        <MinusCircle className="h-12 w-12 text-gray-300 mx-auto mb-3" />
        <h1 className="text-[20px] font-bold mb-1">
          {moved ? 'This SquadCart has already been moved to Main Cart.' : 'SquadCart not found'}
        </h1>
        <p className="text-[13px] text-[#565959] mb-4">
          {moved ? 'The items are now in the owner’s Main Cart and voting is closed.' : (loadError || 'This link may be invalid.')}
        </p>
        <Link href="/" className="text-[13px] text-[#007185] hover:text-[#C7511F] hover:underline">← Continue Shopping</Link>
      </div>
    );
  }

  if (!cart) return null;

  const approvedCount = cart.items.filter((it) => it.likeCount + it.dislikeCount > 0 && it.likeCount >= it.dislikeCount).length;
  const disputedCount = cart.items.filter((it) => it.dislikeCount > it.likeCount).length;

  function StatusBadge({ item }: { item: SquadCartItem }) {
    const total = item.likeCount + item.dislikeCount;
    if (total === 0) {
      return (
        <span className="flex items-center gap-1 text-[12px] font-bold text-[#565959] bg-[#F0F2F2] px-2.5 py-1 rounded">
          <MinusCircle className="h-3.5 w-3.5" /> Neutral
        </span>
      );
    }
    if (item.dislikeCount > item.likeCount) {
      return (
        <span className="flex items-center gap-1 text-[12px] font-bold text-[#CC0C39] bg-[#FFEBEE] px-2.5 py-1 rounded">
          <XCircle className="h-3.5 w-3.5" /> Disputed
        </span>
      );
    }
    return (
      <span className="flex items-center gap-1 text-[12px] font-bold text-[#007600] bg-[#E8F5E9] px-2.5 py-1 rounded">
        <CheckCircle2 className="h-3.5 w-3.5" /> Approved
      </span>
    );
  }

  return (
    <div className="max-w-[1400px] mx-auto px-4 py-6 text-[#0F1111]">
      {/* Breadcrumb */}
      <div className="text-[12px] text-[#565959] mb-4">
        <Link href="/" className="text-[#007185] hover:text-[#C7511F] hover:underline">Home</Link>
        <span className="mx-1">›</span>
        <Link href="/squad-carts" className="text-[#007185] hover:text-[#C7511F] hover:underline">Your SquadCarts</Link>
        <span className="mx-1">›</span>
        <span>{cart.name}</span>
      </div>

      {/* Header Card */}
      <div className="bg-white p-6 mb-6 border border-gray-200 rounded-lg">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-[24px] font-bold flex items-center gap-2">
              <Users className="h-6 w-6 text-[#232F3E]" />
              {cart.name}
            </h1>
            <p className="text-[13px] text-[#565959] mt-1">
              {cart.description || 'Share this link with friends to vote on items before anyone buys.'}
            </p>
            {!isOwner && (
              <p className="text-[12px] text-[#565959] mt-1">
                Shared by <b>{cart.owner.name}</b> · you can vote on items
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={copyLink}
              className="flex items-center gap-2 bg-[#232F3E] hover:bg-[#37475A] text-white text-[13px] font-medium py-2.5 px-5 rounded-lg transition-colors"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Copied!' : 'Copy Invite Link'}
            </button>
          </div>
        </div>

        {/* Members strip */}
        <div className="mt-4 pt-4 border-t border-gray-200 flex items-center gap-4 text-[13px]">
          <span className="font-bold text-[#565959]">Members:</span>
          <div className="flex -space-x-2">
            {cart.members.map((m) => (
              <div
                key={m.id}
                className="w-7 h-7 rounded-full flex items-center justify-center text-white text-[11px] font-bold border-2 border-white"
                style={{ backgroundColor: avatarColor(m.id) }}
                title={m.isOwner ? `${m.name} (Host)` : m.name}
              >
                {initials(m.name)}
              </div>
            ))}
          </div>
          <span className="text-[#565959]">{cart.members.length} member{cart.members.length !== 1 ? 's' : ''}</span>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        {/* Main column: items */}
        <div className="md:col-span-2 space-y-0">
          <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3 border-b border-gray-200 bg-[#F0F2F2]">
              <h2 className="text-[17px] font-bold">Proposed Items ({cart.items.length})</h2>
            </div>

            {cart.items.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-[15px] font-bold text-[#0F1111] mb-2">This SquadCart is empty</p>
                <p className="text-[13px] text-[#565959] mb-4">
                  {isOwner ? 'Add products from any product page to start collecting votes.' : 'The owner hasn’t added any items yet.'}
                </p>
                <Link href="/" className="text-[13px] text-[#007185] hover:text-[#C7511F] hover:underline">← Browse products</Link>
              </div>
            ) : (
              <div className="divide-y divide-gray-200">
                {cart.items.map((item) => (
                  <div key={item.id} className="p-5 flex gap-4">
                    {/* Image */}
                    <Link
                      href={`/product/${item.productId}`}
                      className="w-[100px] h-[100px] flex-shrink-0 border border-gray-200 rounded p-1 flex items-center justify-center bg-white"
                    >
                      <ProductImage src={item.product.imageUrl} alt={item.product.name} className="max-w-full max-h-full object-contain" />
                    </Link>

                    {/* Details */}
                    <div className="flex-1 min-w-0">
                      <Link href={`/product/${item.productId}`} className="text-[14px] text-[#0F1111] font-medium line-clamp-2 hover:text-[#C7511F]">
                        {item.product.name}
                      </Link>
                      <div className="text-[18px] font-medium text-[#0F1111] mt-1">₹{item.product.price.toLocaleString()}</div>

                      {/* Owner quantity controls */}
                      {isOwner && (
                        <div className="flex items-center gap-3 mt-2">
                          <div className="flex items-center border border-[#D5D9D9] rounded-lg overflow-hidden bg-[#F0F2F2]">
                            <button
                              onClick={() => changeQty(item, item.quantity - 1)}
                              disabled={busyItemId === item.id}
                              aria-label="Decrease quantity"
                              className="px-2.5 py-1 hover:bg-[#D5D9D9] disabled:opacity-50 text-[#0F1111]"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="px-3 py-1 text-[13px] font-medium bg-white border-x border-[#D5D9D9] min-w-[34px] text-center">{item.quantity}</span>
                            <button
                              onClick={() => changeQty(item, item.quantity + 1)}
                              disabled={busyItemId === item.id}
                              aria-label="Increase quantity"
                              className="px-2.5 py-1 hover:bg-[#D5D9D9] disabled:opacity-50 text-[#0F1111]"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <button
                            onClick={() => setReplaceTarget(item)}
                            disabled={busyItemId === item.id}
                            className="flex items-center gap-1 text-[12px] text-[#0F1111] hover:bg-[#F7FAFA] disabled:opacity-50 border border-[#D5D9D9] rounded-full py-1.5 px-3 transition-colors"
                          >
                            <Repeat className="h-3.5 w-3.5" /> Replace
                          </button>
                          <button
                            onClick={() => handleRemove(item)}
                            disabled={busyItemId === item.id}
                            className="flex items-center gap-1 text-[12px] text-[#CC0C39] hover:bg-[#FFF8F8] disabled:opacity-50 border border-[#FFCDD2] rounded-full py-1.5 px-3 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Remove
                          </button>
                        </div>
                      )}
                      {!isOwner && <div className="text-[12px] text-[#565959] mt-1">Qty: {item.quantity}</div>}

                      {/* Voting */}
                      <div className="flex items-center gap-3 mt-3 flex-wrap">
                        <button
                          onClick={() => handleVote(item, 'LIKE')}
                          disabled={votingItemId === item.id}
                          className={`flex items-center gap-1.5 border px-3 py-1.5 rounded-full text-[13px] font-medium transition-colors disabled:opacity-60 ${
                            item.currentUserVote === 'LIKE'
                              ? 'bg-[#007600] border-[#007600] text-white'
                              : 'border-[#D5D9D9] bg-[#F7FBF7] hover:bg-[#E8F5E9] text-[#007600]'
                          }`}
                        >
                          <ThumbsUp className="h-4 w-4" />
                          <span className="font-bold">{item.likeCount}</span>
                        </button>
                        <button
                          onClick={() => handleVote(item, 'DISLIKE')}
                          disabled={votingItemId === item.id}
                          className={`flex items-center gap-1.5 border px-3 py-1.5 rounded-full text-[13px] font-medium transition-colors disabled:opacity-60 ${
                            item.currentUserVote === 'DISLIKE'
                              ? 'bg-[#CC0C39] border-[#CC0C39] text-white'
                              : 'border-[#D5D9D9] bg-[#FFF8F8] hover:bg-[#FFEBEE] text-[#CC0C39]'
                          }`}
                        >
                          <ThumbsDown className="h-4 w-4" />
                          <span className="font-bold">{item.dislikeCount}</span>
                        </button>
                        {votingItemId === item.id && <Loader2 className="h-4 w-4 animate-spin text-gray-400" />}
                      </div>

                      {/* Voter names/avatars */}
                      {(item.likedBy.length > 0 || item.dislikedBy.length > 0) && (
                        <div className="flex items-center gap-5 mt-2">
                          {item.likedBy.length > 0 && (
                            <div className="flex items-center gap-1.5">
                              <ThumbsUp className="h-3 w-3 text-[#007600]" />
                              <VoterAvatars voters={item.likedBy} label="Liked by" />
                            </div>
                          )}
                          {item.dislikedBy.length > 0 && (
                            <div className="flex items-center gap-1.5">
                              <ThumbsDown className="h-3 w-3 text-[#CC0C39]" />
                              <VoterAvatars voters={item.dislikedBy} label="Disliked by" />
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Status */}
                    <div className="flex-shrink-0 flex items-start">
                      <StatusBadge item={item} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          <div className="bg-white border border-gray-200 rounded-lg p-5">
            <h3 className="text-[15px] font-bold mb-4">Order Summary</h3>
            <div className="space-y-2 text-[13px]">
              <div className="flex justify-between text-[#565959]">
                <span>Total items</span>
                <span className="text-[#0F1111] font-medium">{cart.itemCount}</span>
              </div>
              <div className="flex justify-between text-[#565959]">
                <span>Approved</span>
                <span className="text-[#007600] font-bold">{approvedCount}</span>
              </div>
              <div className="flex justify-between text-[#565959]">
                <span>Disputed</span>
                <span className="text-[#CC0C39] font-bold">{disputedCount}</span>
              </div>
              <div className="pt-3 mt-3 border-t border-gray-200 flex justify-between">
                <span className="text-[15px] font-bold">Cart Total</span>
                <span className="text-[21px] font-bold text-[#0F1111]">₹{cart.subtotal.toLocaleString()}</span>
              </div>
            </div>

            {isOwner ? (
              <>
                <button
                  onClick={handleMoveToMain}
                  disabled={moving || cart.items.length === 0}
                  className="w-full mt-4 flex items-center justify-center gap-2 bg-[#FFD814] hover:bg-[#F7CA00] disabled:opacity-50 text-[#0F1111] text-[13px] font-bold py-2.5 rounded-full border border-[#FCD200] shadow-sm transition-colors"
                >
                  {moving ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingCart className="h-4 w-4" />}
                  Move all to Main Cart ({cart.itemCount})
                </button>
                <p className="text-[11px] text-[#565959] mt-2 text-center">All items move to your Main Cart, even disputed ones. Votes are not transferred.</p>
                <button
                  onClick={handleDelete}
                  className="w-full mt-3 flex items-center justify-center gap-1.5 text-[#CC0C39] hover:bg-[#FFF8F8] text-[13px] font-medium py-2 rounded-full border border-[#FFCDD2] transition-colors"
                >
                  <Trash2 className="h-4 w-4" /> Delete SquadCart
                </button>
              </>
            ) : (
              <div className="mt-4 text-[12px] text-[#565959] bg-[#F0F2F2] rounded-lg p-3">
                Only the owner (<b>{cart.owner.name}</b>) can move this cart to a Main Cart or edit items. You can vote on each item.
              </div>
            )}

            <Link
              href="/"
              className="w-full mt-3 flex items-center justify-center gap-1.5 bg-white hover:bg-gray-50 text-[#0F1111] text-[13px] font-medium py-2 rounded-full border border-[#D5D9D9] transition-colors"
            >
              Continue Shopping <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Squad Members panel */}
          <div className="bg-white border border-gray-200 rounded-lg p-5">
            <h3 className="text-[15px] font-bold mb-3">Squad Members</h3>
            <div className="space-y-3">
              {cart.members.map((m) => (
                <div key={m.id} className="flex items-center gap-3">
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center text-white text-[12px] font-bold"
                    style={{ backgroundColor: avatarColor(m.id) }}
                  >
                    {initials(m.name)}
                  </div>
                  <div>
                    <span className="text-[13px] font-medium text-[#0F1111]">{m.id === user?.id ? 'You' : m.name}</span>
                    {m.isOwner && <span className="text-[11px] text-[#565959] ml-2">Host</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Owner-only replacement picker (reuses the SmartCart ReplacementModal) */}
      {isOwner && (
        <ReplacementModal
          isOpen={!!replaceTarget}
          targetProduct={replaceTarget ? { id: replaceTarget.productId, name: replaceTarget.product.name } : null}
          cartProductIds={cart.items.map((it) => it.productId)}
          budgetRemaining={null}
          onClose={() => setReplaceTarget(null)}
          onReplace={handleReplace}
        />
      )}
    </div>
  );
}
