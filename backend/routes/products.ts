import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import {
  expandTerms,
  relevanceScoreForTerms,
} from '../lib/catalogMatch';

const router = Router();
const prisma = new PrismaClient();

// Get all products (with optional category filter)
router.get('/', async (req, res) => {
  const { categoryId, search } = req.query;

  try {
    const whereClause: any = {};
    if (categoryId) whereClause.categoryId = parseInt(categoryId as string);
    if (search) whereClause.name = { contains: search as string, mode: 'insensitive' };

    const products = await prisma.product.findMany({
      where: whereClause,
      include: { category: true }
    });
    res.json(products);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch products' });
  }
});

// Get categories
router.get('/categories', async (req, res) => {
  try {
    const categories = await prisma.category.findMany();
    res.json(categories);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch categories' });
  }
});

// ── Catalog-grounded replacement suggestions ──────────────────────────────────
// IMPORTANT: defined BEFORE "/:id" so Express does not treat "replacements" as an id.
router.get('/replacements', async (req, res) => {
  const { productId, group, budgetRemaining, cartProductIds, limit } = req.query;

  // Validate productId
  const pid = parseInt(productId as string);
  if (!productId || isNaN(pid)) {
    return res.status(400).json({ error: 'productId is required' });
  }

  try {
    const original = await prisma.product.findUnique({
      where: { id: pid },
      include: { category: true },
    });
    if (!original) {
      return res.status(404).json({ error: 'Original product not found' });
    }

    const maxResults = Math.max(1, Math.min(parseInt(limit as string) || 6, 24));
    const remainingBudget =
      budgetRemaining !== undefined && budgetRemaining !== ''
        ? parseFloat(budgetRemaining as string)
        : null;

    // Products already in the current cart to exclude
    const excludeIds = new Set<number>([pid]);
    if (typeof cartProductIds === 'string' && cartProductIds.trim() !== '') {
      cartProductIds.split(',').forEach((s) => {
        const n = parseInt(s.trim());
        if (!isNaN(n)) excludeIds.add(n);
      });
    }

    const allProducts = await prisma.product.findMany({ include: { category: true } });

    // Build search terms: prefer explicit group, else derive from the original
    // product's name; always blend in the category name as a fallback signal.
    const groupLabel = (typeof group === 'string' && group.trim()) ? group : original.name;
    const terms = [
      ...new Set([
        ...expandTerms(groupLabel),
        ...expandTerms(original.category?.name || ''),
      ]),
    ];

    // Candidate pool: same category OR shares a matching term with the group/original.
    const candidates = allProducts.filter((p) => {
      if (excludeIds.has(p.id)) return false;
      const sameCategory = p.categoryId === original.categoryId;
      const rel = relevanceScoreForTerms(p, terms);
      return sameCategory || rel > 0;
    });

    const originalPrice = original.price || 0;

    const scored = candidates
      .map((p) => {
        const rel = relevanceScoreForTerms(p, terms);
        const sameCategoryBonus = p.categoryId === original.categoryId ? 2 : 0;
        const ratingScore = (p.rating / 5) * 2;
        const reviewScore = Math.log10(p.numReviews + 1) / 3;
        // Price similarity: closer to original price scores higher (0..1.5)
        const priceCloseness =
          originalPrice > 0
            ? Math.max(0, 1 - Math.abs(p.price - originalPrice) / originalPrice)
            : 0.5;
        const priceSimScore = priceCloseness * 1.5;

        const score = rel + sameCategoryBonus + ratingScore + reviewScore + priceSimScore;

        const priceDelta = Math.round((p.price - originalPrice) * 100) / 100;
        const withinBudget = remainingBudget === null ? true : priceDelta <= remainingBudget;

        // Short, human-readable reason
        let replacementReason: string;
        if (priceDelta < 0) {
          replacementReason = `Cheaper alternative — saves ₹${Math.abs(priceDelta).toLocaleString()}`;
        } else if (p.rating > original.rating) {
          replacementReason = `Higher rated (${p.rating}★) similar option`;
        } else if (p.numReviews > original.numReviews) {
          replacementReason = `More reviewed (${p.numReviews.toLocaleString()}) similar option`;
        } else if (p.categoryId === original.categoryId) {
          replacementReason = `Similar ${original.category?.name || 'product'} option`;
        } else {
          replacementReason = `Related alternative`;
        }

        return {
          product: p,
          score: Math.round(score * 100) / 100,
          priceDelta,
          withinBudget,
          replacementReason,
        };
      })
      // Prefer in-budget items first, then by score
      .sort((a, b) => {
        if (a.withinBudget !== b.withinBudget) return a.withinBudget ? -1 : 1;
        return b.score - a.score;
      })
      .slice(0, maxResults);

    res.json({ originalProduct: original, replacements: scored });
  } catch (error) {
    console.error('Replacement search error:', error);
    res.status(500).json({ error: 'Failed to fetch replacements' });
  }
});

// Get single product
router.get('/:id', async (req, res) => {
  try {
    const product = await prisma.product.findUnique({
      where: { id: parseInt(req.params.id) },
      include: { 
        category: true,
        reviews: { orderBy: { createdAt: 'desc' } }
      } as any
    });
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json(product);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch product' });
  }
});

// Get similar products
router.get('/:id/similar', async (req, res) => {
  try {
    const product = await prisma.product.findUnique({
      where: { id: parseInt(req.params.id) }
    });
    if (!product) return res.status(404).json({ error: 'Product not found' });

    const similar = await prisma.product.findMany({
      where: { 
        categoryId: product.categoryId,
        id: { not: product.id }
      },
      take: 4
    });
    res.json(similar);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch similar products' });
  }
});

export default router;
