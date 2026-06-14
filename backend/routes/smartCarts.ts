import { Router } from 'express';
import { PrismaClient } from '@prisma/client';

const router = Router();
const prisma = new PrismaClient();

// ─── Helpers ─────────────────────────────────────────────────────────────────

const cartInclude = {
  items: {
    include: { product: { include: { category: true } } },
  },
} as const;

/** Generate a short, URL-friendly unique share code. */
async function generateShareCode(): Promise<string> {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  for (let attempt = 0; attempt < 8; attempt++) {
    let code = '';
    for (let i = 0; i < 8; i++) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    const existing = await prisma.smartCart.findUnique({ where: { shareCode: code } });
    if (!existing) return code;
  }
  // Extremely unlikely fallback
  return `sc${Date.now().toString(36)}`;
}

/**
 * Validate the incoming items against the DB, returning the resolved product
 * rows and a recomputed subtotal. Never trusts a frontend-supplied subtotal.
 */
async function resolveItems(
  rawItems: any
): Promise<{ error?: string; rows: { productId: number; quantity: number; price: number }[]; subtotal: number }> {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return { error: 'items must be a non-empty array', rows: [], subtotal: 0 };
  }

  // Normalize + dedupe by productId (summing quantities)
  const qtyById = new Map<number, number>();
  for (const it of rawItems) {
    const id = parseInt(it?.id ?? it?.productId);
    const qty = Math.max(1, parseInt(it?.quantity) || 1);
    if (isNaN(id)) return { error: 'Each item needs a valid product id', rows: [], subtotal: 0 };
    qtyById.set(id, (qtyById.get(id) || 0) + qty);
  }

  const ids = [...qtyById.keys()];
  const products = await prisma.product.findMany({ where: { id: { in: ids } } });
  const priceById = new Map(products.map((p) => [p.id, p.price]));

  // Verify every requested product actually exists
  const missing = ids.filter((id) => !priceById.has(id));
  if (missing.length > 0) {
    return { error: `Unknown product id(s): ${missing.join(', ')}`, rows: [], subtotal: 0 };
  }

  let subtotal = 0;
  const rows = ids.map((id) => {
    const quantity = qtyById.get(id)!;
    const price = priceById.get(id)!;
    subtotal += price * quantity;
    return { productId: id, quantity, price };
  });

  return { rows, subtotal: Math.round(subtotal * 100) / 100 };
}

// ─── 1. Create a saved SmartCart ───────────────────────────────────────────────
router.post('/', async (req, res) => {
  const { name, sourcePrompt, detectedGoal, strategy, budget, ownerSessionId, items } = req.body;

  if (!name || typeof name !== 'string' || name.trim() === '') {
    return res.status(400).json({ error: 'name is required' });
  }

  const resolved = await resolveItems(items);
  if (resolved.error) {
    return res.status(400).json({ error: resolved.error });
  }

  try {
    const created = await prisma.smartCart.create({
      data: {
        name: name.trim(),
        sourcePrompt: sourcePrompt ?? null,
        detectedGoal: detectedGoal ?? null,
        strategy: strategy ?? null,
        budget: typeof budget === 'number' ? budget : budget ? parseFloat(budget) : null,
        subtotal: resolved.subtotal,
        ownerSessionId: ownerSessionId ?? null,
        items: {
          create: resolved.rows.map((r) => ({ productId: r.productId, quantity: r.quantity })),
        },
      },
      include: cartInclude,
    });
    res.status(201).json(created);
  } catch (error) {
    console.error('Create SmartCart error:', error);
    res.status(500).json({ error: 'Failed to save SmartCart' });
  }
});

// ─── 2. List carts owned by a session ──────────────────────────────────────────
router.get('/', async (req, res) => {
  const { ownerSessionId } = req.query;
  if (!ownerSessionId || typeof ownerSessionId !== 'string') {
    return res.status(400).json({ error: 'ownerSessionId is required' });
  }
  try {
    const carts = await prisma.smartCart.findMany({
      where: { ownerSessionId },
      include: cartInclude,
      orderBy: { createdAt: 'desc' },
    });
    res.json(carts);
  } catch (error) {
    console.error('List SmartCarts error:', error);
    res.status(500).json({ error: 'Failed to load SmartCarts' });
  }
});

// ─── 7. Public read of a shared cart by shareCode ──────────────────────────────
// NOTE: defined before "/:id" so "shared" is not parsed as an id.
router.get('/shared/:shareCode', async (req, res) => {
  try {
    const cart = await prisma.smartCart.findUnique({
      where: { shareCode: req.params.shareCode },
      include: cartInclude,
    });
    if (!cart || !cart.isShared) {
      return res.status(404).json({ error: 'Shared cart not found' });
    }
    res.json(cart);
  } catch (error) {
    console.error('Get shared cart error:', error);
    res.status(500).json({ error: 'Failed to load shared cart' });
  }
});

// ─── 6. Enable sharing for an owned cart ───────────────────────────────────────
router.post('/:id/share', async (req, res) => {
  const id = parseInt(req.params.id);
  const { ownerSessionId } = req.body;
  if (isNaN(id)) return res.status(400).json({ error: 'Invalid cart id' });
  if (!ownerSessionId) return res.status(400).json({ error: 'ownerSessionId is required' });

  try {
    const cart = await prisma.smartCart.findUnique({ where: { id } });
    if (!cart) return res.status(404).json({ error: 'Cart not found' });
    if (cart.ownerSessionId !== ownerSessionId) {
      return res.status(403).json({ error: 'Not authorized to share this cart' });
    }

    const shareCode = cart.shareCode ?? (await generateShareCode());
    const updated = await prisma.smartCart.update({
      where: { id },
      data: { isShared: true, shareCode },
      include: cartInclude,
    });

    res.json({
      shareCode: updated.shareCode,
      shareUrl: `/shared-cart/${updated.shareCode}`,
      cart: updated,
    });
  } catch (error) {
    console.error('Share cart error:', error);
    res.status(500).json({ error: 'Failed to share cart' });
  }
});

// ─── 3. Get one owned (or shared) cart ─────────────────────────────────────────
router.get('/:id', async (req, res) => {
  const id = parseInt(req.params.id);
  const { ownerSessionId } = req.query;
  if (isNaN(id)) return res.status(400).json({ error: 'Invalid cart id' });

  try {
    const cart = await prisma.smartCart.findUnique({ where: { id }, include: cartInclude });
    if (!cart) return res.status(404).json({ error: 'Cart not found' });

    // If not shared, require the owner session to match
    if (!cart.isShared && cart.ownerSessionId !== ownerSessionId) {
      return res.status(403).json({ error: 'Not authorized to view this cart' });
    }
    res.json(cart);
  } catch (error) {
    console.error('Get cart error:', error);
    res.status(500).json({ error: 'Failed to load cart' });
  }
});

// ─── 4. Update name/items ──────────────────────────────────────────────────────
router.patch('/:id', async (req, res) => {
  const id = parseInt(req.params.id);
  const { name, items, ownerSessionId } = req.body;
  if (isNaN(id)) return res.status(400).json({ error: 'Invalid cart id' });
  if (!ownerSessionId) return res.status(400).json({ error: 'ownerSessionId is required' });

  try {
    const cart = await prisma.smartCart.findUnique({ where: { id } });
    if (!cart) return res.status(404).json({ error: 'Cart not found' });
    if (cart.ownerSessionId !== ownerSessionId) {
      return res.status(403).json({ error: 'Not authorized to edit this cart' });
    }

    const data: any = {};
    if (typeof name === 'string' && name.trim() !== '') data.name = name.trim();

    // If items provided, validate + replace them and recompute subtotal
    if (items !== undefined) {
      const resolved = await resolveItems(items);
      if (resolved.error) return res.status(400).json({ error: resolved.error });

      await prisma.smartCartItem.deleteMany({ where: { smartCartId: id } });
      data.subtotal = resolved.subtotal;
      data.items = {
        create: resolved.rows.map((r) => ({ productId: r.productId, quantity: r.quantity })),
      };
    }

    const updated = await prisma.smartCart.update({
      where: { id },
      data,
      include: cartInclude,
    });
    res.json(updated);
  } catch (error) {
    console.error('Update cart error:', error);
    res.status(500).json({ error: 'Failed to update cart' });
  }
});

// ─── 5. Delete an owned cart ───────────────────────────────────────────────────
router.delete('/:id', async (req, res) => {
  const id = parseInt(req.params.id);
  const ownerSessionId = req.body?.ownerSessionId ?? req.query?.ownerSessionId;
  if (isNaN(id)) return res.status(400).json({ error: 'Invalid cart id' });
  if (!ownerSessionId) return res.status(400).json({ error: 'ownerSessionId is required' });

  try {
    const cart = await prisma.smartCart.findUnique({ where: { id } });
    if (!cart) return res.status(404).json({ error: 'Cart not found' });
    if (cart.ownerSessionId !== ownerSessionId) {
      return res.status(403).json({ error: 'Not authorized to delete this cart' });
    }

    await prisma.smartCart.delete({ where: { id } });
    res.json({ success: true, id });
  } catch (error) {
    console.error('Delete cart error:', error);
    res.status(500).json({ error: 'Failed to delete cart' });
  }
});

export default router;
