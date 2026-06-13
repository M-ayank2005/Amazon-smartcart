import { Router } from 'express';
import { PrismaClient } from '@prisma/client';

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
