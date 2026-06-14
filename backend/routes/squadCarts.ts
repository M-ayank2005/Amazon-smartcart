import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { authenticate, AuthRequest } from '../middleware/auth';

const router = Router();
const prisma = new PrismaClient();

// All Squad Cart routes require authentication.
router.use(authenticate);

// ─── Includes & helpers ─────────────────────────────────────────────────────────

const cartInclude = {
  owner: { select: { id: true, name: true, email: true } },
  items: {
    include: {
      product: { include: { category: true } },
      votes: { include: { user: { select: { id: true, name: true, email: true } } } },
    },
    orderBy: { id: 'asc' as const },
  },
} as const;

type PublicUser = { id: number; name: string | null; email: string };

/** Express 5 types route params as string | string[]; coerce to a single string. */
function str(v: string | string[] | undefined): string {
  return Array.isArray(v) ? v[0] : v ?? '';
}

/** Public-safe display name: real name if present, else email prefix. */
function displayUser(u: PublicUser) {
  return { id: u.id, name: u.name || u.email.split('@')[0] };
}

async function generateShareCode(): Promise<string> {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  for (let attempt = 0; attempt < 8; attempt++) {
    let code = '';
    for (let i = 0; i < 8; i++) code += alphabet[Math.floor(Math.random() * alphabet.length)];
    const existing = await prisma.squadCart.findUnique({ where: { shareCode: code } });
    if (!existing) return code;
  }
  return `sq${Date.now().toString(36)}`;
}

/** Shape a SquadCart (with includes) into the API response for a given viewer. */
function serializeCart(cart: any, currentUserId: number) {
  const items = (cart.items || []).map((it: any) => {
    const likedBy: any[] = [];
    const dislikedBy: any[] = [];
    let currentUserVote: 'LIKE' | 'DISLIKE' | null = null;

    for (const v of it.votes || []) {
      if (v.vote === 'LIKE') likedBy.push(displayUser(v.user));
      else if (v.vote === 'DISLIKE') dislikedBy.push(displayUser(v.user));
      if (v.userId === currentUserId) currentUserVote = v.vote;
    }

    return {
      id: it.id,
      productId: it.productId,
      quantity: it.quantity,
      product: it.product,
      likeCount: likedBy.length,
      dislikeCount: dislikedBy.length,
      currentUserVote,
      likedBy,
      dislikedBy,
    };
  });

  // Members = owner + every distinct user who has voted at least once.
  const memberMap = new Map<number, { id: number; name: string; isOwner: boolean }>();
  memberMap.set(cart.owner.id, { ...displayUser(cart.owner), isOwner: true });
  for (const it of cart.items || []) {
    for (const v of it.votes || []) {
      if (!memberMap.has(v.user.id)) {
        memberMap.set(v.user.id, { ...displayUser(v.user), isOwner: false });
      }
    }
  }

  const subtotal = items.reduce((s: number, it: any) => s + it.product.price * it.quantity, 0);

  return {
    id: cart.id,
    name: cart.name,
    description: cart.description,
    shareCode: cart.shareCode,
    status: cart.status,
    createdAt: cart.createdAt,
    updatedAt: cart.updatedAt,
    owner: displayUser(cart.owner),
    isOwner: cart.owner.id === currentUserId,
    items,
    itemCount: items.reduce((n: number, it: any) => n + it.quantity, 0),
    subtotal: Math.round(subtotal * 100) / 100,
    members: [...memberMap.values()],
  };
}

/** Validate + dedupe incoming items against the DB. */
async function resolveItems(rawItems: any): Promise<{ error?: string; rows: { productId: number; quantity: number }[] }> {
  if (rawItems === undefined || rawItems === null) return { rows: [] };
  if (!Array.isArray(rawItems)) return { error: 'items must be an array', rows: [] };

  const qtyById = new Map<number, number>();
  for (const it of rawItems) {
    const id = parseInt(it?.productId ?? it?.id);
    const qty = Math.max(1, parseInt(it?.quantity) || 1);
    if (isNaN(id)) return { error: 'Each item needs a valid product id', rows: [] };
    qtyById.set(id, (qtyById.get(id) || 0) + qty);
  }

  const ids = [...qtyById.keys()];
  if (ids.length === 0) return { rows: [] };

  const products = await prisma.product.findMany({ where: { id: { in: ids } }, select: { id: true } });
  const known = new Set(products.map((p) => p.id));
  const missing = ids.filter((id) => !known.has(id));
  if (missing.length > 0) return { error: `Unknown product id(s): ${missing.join(', ')}`, rows: [] };

  return { rows: ids.map((id) => ({ productId: id, quantity: qtyById.get(id)! })) };
}

/**
 * Fetch an OPEN cart by shareCode and enforce that the current user is the owner.
 * Returns { error, status } on failure for the caller to relay.
 */
async function loadOwnedOpenCart(shareCode: string, userId: number): Promise<{ error: string | null; status: 200 | 403 | 404 | 409; cart: any }> {
  const cart = await prisma.squadCart.findUnique({ where: { shareCode }, include: cartInclude });
  if (!cart) return { error: 'SquadCart not found', status: 404, cart: null };
  if (cart.owner.id !== userId) return { error: 'Only the owner can modify this SquadCart', status: 403, cart: null };
  if (cart.status !== 'OPEN') return { error: 'This SquadCart has already been moved to Main Cart.', status: 409, cart: null };
  return { cart, error: null, status: 200 };
}

// ─── 1. Create a SquadCart (empty or item-filled) ──────────────────────────────
router.post('/', async (req: AuthRequest, res) => {
  const { name, description, items } = req.body;
  if (!name || typeof name !== 'string' || name.trim() === '') {
    return res.status(400).json({ error: 'name is required' });
  }

  const resolved = await resolveItems(items);
  if (resolved.error) return res.status(400).json({ error: resolved.error });

  try {
    const shareCode = await generateShareCode();
    const created = await prisma.squadCart.create({
      data: {
        name: name.trim(),
        description: typeof description === 'string' && description.trim() ? description.trim() : null,
        ownerId: req.user!.id,
        shareCode,
        items: { create: resolved.rows.map((r) => ({ productId: r.productId, quantity: r.quantity })) },
      },
      include: cartInclude,
    });
    res.status(201).json(serializeCart(created, req.user!.id));
  } catch (error) {
    console.error('Create SquadCart error:', error);
    res.status(500).json({ error: 'Failed to create SquadCart' });
  }
});

// ─── 2. List OPEN SquadCarts owned by the current user ─────────────────────────
router.get('/', async (req: AuthRequest, res) => {
  try {
    const carts = await prisma.squadCart.findMany({
      where: { ownerId: req.user!.id, status: 'OPEN' },
      include: cartInclude,
      orderBy: { createdAt: 'desc' },
    });
    res.json(carts.map((c) => serializeCart(c, req.user!.id)));
  } catch (error) {
    console.error('List SquadCarts error:', error);
    res.status(500).json({ error: 'Failed to load SquadCarts' });
  }
});

// ─── 4. Convert a SmartCart into a SquadCart (specific route BEFORE /:shareCode) ─
router.post('/from-smart-cart/:smartCartId', async (req: AuthRequest, res) => {
  const smartCartId = parseInt(str(req.params.smartCartId));
  const { ownerSessionId, name } = req.body;
  if (isNaN(smartCartId)) return res.status(400).json({ error: 'Invalid SmartCart id' });
  if (!ownerSessionId || typeof ownerSessionId !== 'string') {
    return res.status(400).json({ error: 'ownerSessionId is required' });
  }

  try {
    const smartCart = await prisma.smartCart.findUnique({
      where: { id: smartCartId },
      include: { items: true },
    });
    if (!smartCart) return res.status(404).json({ error: 'SmartCart not found' });
    if (smartCart.ownerSessionId !== ownerSessionId) {
      return res.status(403).json({ error: 'This SmartCart does not belong to your session' });
    }
    if (smartCart.items.length === 0) {
      return res.status(400).json({ error: 'Cannot create a SquadCart from an empty SmartCart' });
    }

    const shareCode = await generateShareCode();
    const created = await prisma.$transaction(async (tx) => {
      const squad = await tx.squadCart.create({
        data: {
          name: (typeof name === 'string' && name.trim()) || smartCart.name || 'Squad Cart',
          description: smartCart.detectedGoal ?? null,
          ownerId: req.user!.id,
          shareCode,
          items: { create: smartCart.items.map((it) => ({ productId: it.productId, quantity: it.quantity })) },
        },
        include: cartInclude,
      });
      // Remove the original SmartCart (cascade removes its items).
      await tx.smartCart.delete({ where: { id: smartCartId } });
      return squad;
    });

    res.status(201).json(serializeCart(created, req.user!.id));
  } catch (error) {
    console.error('from-smart-cart error:', error);
    res.status(500).json({ error: 'Failed to convert SmartCart to SquadCart' });
  }
});

// ─── 3. Get one SquadCart by shareCode (any logged-in viewer) ──────────────────
router.get('/:shareCode', async (req: AuthRequest, res) => {
  try {
    const cart = await prisma.squadCart.findUnique({
      where: { shareCode: str(req.params.shareCode) },
      include: cartInclude,
    });
    if (!cart) return res.status(404).json({ error: 'SquadCart not found' });
    if (cart.status !== 'OPEN') {
      return res.status(410).json({ moved: true, error: 'This SquadCart has already been moved to Main Cart.' });
    }
    res.json(serializeCart(cart, req.user!.id));
  } catch (error) {
    console.error('Get SquadCart error:', error);
    res.status(500).json({ error: 'Failed to load SquadCart' });
  }
});

// ─── 10. Rename / update description (owner, OPEN only) ─────────────────────────
router.patch('/:shareCode', async (req: AuthRequest, res) => {
  const { name, description } = req.body;
  const loaded = await loadOwnedOpenCart(str(req.params.shareCode), req.user!.id);
  if (loaded.error) return res.status(loaded.status).json({ error: loaded.error });

  const data: any = {};
  if (typeof name === 'string' && name.trim()) data.name = name.trim();
  if (description !== undefined) data.description = typeof description === 'string' && description.trim() ? description.trim() : null;

  try {
    const updated = await prisma.squadCart.update({
      where: { id: loaded.cart!.id },
      data,
      include: cartInclude,
    });
    res.json(serializeCart(updated, req.user!.id));
  } catch (error) {
    console.error('Update SquadCart error:', error);
    res.status(500).json({ error: 'Failed to update SquadCart' });
  }
});

// ─── 11. Delete a SquadCart (owner; OPEN or MOVED) ─────────────────────────────
router.delete('/:shareCode', async (req: AuthRequest, res) => {
  try {
    const cart = await prisma.squadCart.findUnique({ where: { shareCode: str(req.params.shareCode) } });
    if (!cart) return res.status(404).json({ error: 'SquadCart not found' });
    if (cart.ownerId !== req.user!.id) return res.status(403).json({ error: 'Only the owner can delete this SquadCart' });

    await prisma.squadCart.delete({ where: { id: cart.id } }); // cascade removes items + votes
    res.json({ success: true, shareCode: str(req.params.shareCode) });
  } catch (error) {
    console.error('Delete SquadCart error:', error);
    res.status(500).json({ error: 'Failed to delete SquadCart' });
  }
});

// ─── 5. Add an item / increase quantity (owner, OPEN only) ─────────────────────
router.post('/:shareCode/items', async (req: AuthRequest, res) => {
  const { productId, quantity } = req.body;
  const pid = parseInt(productId);
  const qty = Math.max(1, parseInt(quantity) || 1);
  if (isNaN(pid)) return res.status(400).json({ error: 'A valid productId is required' });

  const loaded = await loadOwnedOpenCart(str(req.params.shareCode), req.user!.id);
  if (loaded.error) return res.status(loaded.status).json({ error: loaded.error });

  const product = await prisma.product.findUnique({ where: { id: pid }, select: { id: true } });
  if (!product) return res.status(400).json({ error: `Unknown product id: ${pid}` });

  try {
    const existing = await prisma.squadCartItem.findUnique({
      where: { squadCartId_productId: { squadCartId: loaded.cart!.id, productId: pid } },
    });
    if (existing) {
      await prisma.squadCartItem.update({ where: { id: existing.id }, data: { quantity: existing.quantity + qty } });
    } else {
      await prisma.squadCartItem.create({ data: { squadCartId: loaded.cart!.id, productId: pid, quantity: qty } });
    }
    const fresh = await prisma.squadCart.findUnique({ where: { id: loaded.cart!.id }, include: cartInclude });
    res.json(serializeCart(fresh, req.user!.id));
  } catch (error) {
    console.error('Add item error:', error);
    res.status(500).json({ error: 'Failed to add item' });
  }
});

// ─── 6. Update item quantity (owner, OPEN only) ────────────────────────────────
router.patch('/:shareCode/items/:itemId', async (req: AuthRequest, res) => {
  const itemId = parseInt(str(req.params.itemId));
  const qty = parseInt(req.body?.quantity);
  if (isNaN(itemId)) return res.status(400).json({ error: 'Invalid item id' });
  if (isNaN(qty) || qty <= 0) return res.status(400).json({ error: 'quantity must be > 0 (use DELETE to remove)' });

  const loaded = await loadOwnedOpenCart(str(req.params.shareCode), req.user!.id);
  if (loaded.error) return res.status(loaded.status).json({ error: loaded.error });

  const item = loaded.cart!.items.find((it: any) => it.id === itemId);
  if (!item) return res.status(404).json({ error: 'Item not found in this SquadCart' });

  try {
    await prisma.squadCartItem.update({ where: { id: itemId }, data: { quantity: qty } });
    const fresh = await prisma.squadCart.findUnique({ where: { id: loaded.cart!.id }, include: cartInclude });
    res.json(serializeCart(fresh, req.user!.id));
  } catch (error) {
    console.error('Update item error:', error);
    res.status(500).json({ error: 'Failed to update item' });
  }
});

// ─── 7. Remove an item (owner, OPEN only) ──────────────────────────────────────
router.delete('/:shareCode/items/:itemId', async (req: AuthRequest, res) => {
  const itemId = parseInt(str(req.params.itemId));
  if (isNaN(itemId)) return res.status(400).json({ error: 'Invalid item id' });

  const loaded = await loadOwnedOpenCart(str(req.params.shareCode), req.user!.id);
  if (loaded.error) return res.status(loaded.status).json({ error: loaded.error });

  const item = loaded.cart!.items.find((it: any) => it.id === itemId);
  if (!item) return res.status(404).json({ error: 'Item not found in this SquadCart' });

  try {
    await prisma.squadCartItem.delete({ where: { id: itemId } }); // cascade removes its votes
    const fresh = await prisma.squadCart.findUnique({ where: { id: loaded.cart!.id }, include: cartInclude });
    res.json(serializeCart(fresh, req.user!.id));
  } catch (error) {
    console.error('Remove item error:', error);
    res.status(500).json({ error: 'Failed to remove item' });
  }
});

// ─── 7b. Replace an item's product (owner, OPEN only) ──────────────────────────
// Votes are tied to the existing item row. On replace they are NOT transferred to
// the new product: a merge deletes the old row (cascading its votes); an in-place
// product swap explicitly clears that row's votes.
router.patch('/:shareCode/items/:itemId/replace', async (req: AuthRequest, res) => {
  const itemId = parseInt(str(req.params.itemId));
  const newPid = parseInt(req.body?.productId);
  if (isNaN(itemId)) return res.status(400).json({ error: 'Invalid item id' });
  if (isNaN(newPid)) return res.status(400).json({ error: 'A valid productId is required' });

  const loaded = await loadOwnedOpenCart(str(req.params.shareCode), req.user!.id);
  if (loaded.error) return res.status(loaded.status).json({ error: loaded.error });

  const oldItem = loaded.cart!.items.find((it: any) => it.id === itemId);
  if (!oldItem) return res.status(404).json({ error: 'Item not found in this SquadCart' });

  const product = await prisma.product.findUnique({ where: { id: newPid }, select: { id: true } });
  if (!product) return res.status(400).json({ error: `Unknown product id: ${newPid}` });

  try {
    if (oldItem.productId !== newPid) {
      const existing = loaded.cart!.items.find((it: any) => it.productId === newPid && it.id !== itemId);
      await prisma.$transaction(async (tx) => {
        if (existing) {
          // Merge into the existing row, then drop the old row (votes cascade away).
          await tx.squadCartItem.update({
            where: { id: existing.id },
            data: { quantity: existing.quantity + oldItem.quantity },
          });
          await tx.squadCartItem.delete({ where: { id: itemId } });
        } else {
          // Swap product on this row and clear its votes so they don't transfer.
          await tx.squadCartVote.deleteMany({ where: { squadCartItemId: itemId } });
          await tx.squadCartItem.update({ where: { id: itemId }, data: { productId: newPid } });
        }
      });
    }

    const fresh = await prisma.squadCart.findUnique({ where: { id: loaded.cart!.id }, include: cartInclude });
    res.json(serializeCart(fresh, req.user!.id));
  } catch (error) {
    console.error('Replace item error:', error);
    res.status(500).json({ error: 'Failed to replace item' });
  }
});

// ─── 8. Vote on an item (any logged-in viewer, OPEN only) ──────────────────────
router.post('/:shareCode/items/:itemId/vote', async (req: AuthRequest, res) => {
  const itemId = parseInt(str(req.params.itemId));
  const vote = req.body?.vote; // 'LIKE' | 'DISLIKE' | null
  if (isNaN(itemId)) return res.status(400).json({ error: 'Invalid item id' });
  if (vote !== 'LIKE' && vote !== 'DISLIKE' && vote !== null) {
    return res.status(400).json({ error: "vote must be 'LIKE', 'DISLIKE', or null" });
  }

  try {
    const cart = await prisma.squadCart.findUnique({ where: { shareCode: str(req.params.shareCode) }, include: cartInclude });
    if (!cart) return res.status(404).json({ error: 'SquadCart not found' });
    if (cart.status !== 'OPEN') {
      return res.status(410).json({ moved: true, error: 'This SquadCart has already been moved to Main Cart.' });
    }
    const item = cart.items.find((it: any) => it.id === itemId);
    if (!item) return res.status(404).json({ error: 'Item not found in this SquadCart' });

    if (vote === null) {
      await prisma.squadCartVote.deleteMany({ where: { squadCartItemId: itemId, userId: req.user!.id } });
    } else {
      await prisma.squadCartVote.upsert({
        where: { squadCartItemId_userId: { squadCartItemId: itemId, userId: req.user!.id } },
        create: { squadCartItemId: itemId, userId: req.user!.id, vote },
        update: { vote },
      });
    }

    const fresh = await prisma.squadCart.findUnique({ where: { id: cart.id }, include: cartInclude });
    res.json(serializeCart(fresh, req.user!.id));
  } catch (error) {
    console.error('Vote error:', error);
    res.status(500).json({ error: 'Failed to record vote' });
  }
});

// ─── 9. Move all items to Main Cart (owner, OPEN only) ─────────────────────────
router.post('/:shareCode/move-to-main', async (req: AuthRequest, res) => {
  const loaded = await loadOwnedOpenCart(str(req.params.shareCode), req.user!.id);
  if (loaded.error) return res.status(loaded.status).json({ error: loaded.error });

  try {
    // Products to add to Main Cart — NO voting metadata included.
    const products = loaded.cart!.items.map((it: any) => ({
      product: it.product,
      quantity: it.quantity,
    }));

    // Mark MOVED so it disappears from the owner's list and the shared link.
    await prisma.squadCart.update({ where: { id: loaded.cart!.id }, data: { status: 'MOVED' } });

    res.json({ success: true, items: products });
  } catch (error) {
    console.error('move-to-main error:', error);
    res.status(500).json({ error: 'Failed to move SquadCart to Main Cart' });
  }
});

export default router;

