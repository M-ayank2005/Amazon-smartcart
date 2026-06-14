import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { GoogleGenAI } from '@google/genai';
import { runSmartCartAgent } from '../lib/smartCartAgent';
import { runCartHealth } from '../lib/cartHealth';

const router = Router();
const prisma = new PrismaClient();

// Initialize Gemini
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

router.post('/optimize-cart', async (req, res) => {
  const { prompt, budget } = req.body;
  try {
    const products = await prisma.product.findMany({ include: { category: true } });
    
    const catalog = products.map(p => ({
      id: p.id,
      name: p.name,
      price: p.price,
      rating: p.rating,
      category: p.category?.name,
      description: p.description
    }));

    const systemPrompt = `You are SmartCart AI, an intelligent shopping assistant for Amazon India.

USER REQUEST: "${prompt}"
USER BUDGET: ₹${budget || 'not specified (use your best judgment)'}

PRODUCT CATALOG:
${JSON.stringify(catalog, null, 2)}

YOUR TASK:
1. Understand the user's GOAL or INTENT (e.g., "gaming setup", "hostel essentials", "study room", "I need a keyboard", etc.)
2. Select the BEST matching products from the catalog above that fulfill this goal.
3. If the user mentions a specific product type (e.g., "keyboard", "monitor", "headset"), find ALL matching products of that type.
4. If the user describes a scenario (e.g., "moving to hostel", "gaming setup"), select a COMPLETE set of complementary products.
5. Stay within the budget if one is specified.
6. Prefer higher-rated products.

CRITICAL: Return ONLY a valid JSON array of product IDs. Example: [1, 3, 7]
Do NOT include any other text, explanation, or markdown. Just the JSON array.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: systemPrompt,
    });
    
    let text = response.text || "[]";
    text = text.replace(/```json/g, '').replace(/```/g, '').trim();
    
    // Handle edge case where Gemini might return an object instead of array
    let productIds: number[];
    try {
      const parsed = JSON.parse(text);
      productIds = Array.isArray(parsed) ? parsed : [];
    } catch {
      // Try to extract numbers from the text as fallback
      const matches = text.match(/\d+/g);
      productIds = matches ? matches.map(Number) : [];
    }
    
    const cartItems = await prisma.product.findMany({
      where: { id: { in: productIds } }
    });
    
    res.json({ items: cartItems });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to optimize cart' });
  }
});

router.post('/visual-search', async (req, res) => {
  const { imageUrl } = req.body;
  try {
    const products = await prisma.product.findMany();
    
    const imageResp = await fetch(imageUrl);
    const arrayBuffer = await imageResp.arrayBuffer();
    const base64Data = Buffer.from(arrayBuffer).toString('base64');
    
    const prompt = `You are a Visual Shopping Assistant.
Look at this image and identify the primary product or items the user wants to buy.
Match them against this catalog and return ONLY a valid JSON array of product IDs that closely match or complement the visual intent. If nothing matches perfectly, suggest the closest alternatives.
Catalog:
${JSON.stringify(products.map(p => ({ id: p.id, name: p.name })))}
`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        {
          inlineData: {
            mimeType: imageResp.headers.get('content-type') || 'image/jpeg',
            data: base64Data
          }
        },
        prompt
      ]
    });
    
    let text = response.text || "[]";
    text = text.replace(/```json/g, '').replace(/```/g, '').trim();
    
    const productIds = JSON.parse(text);
    
    const cartItems = await prisma.product.findMany({
      where: { id: { in: productIds } }
    });
    
    res.json({ items: cartItems });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to process visual search' });
  }
});

router.post('/compare', async (req, res) => {
  const { product1Id, product2Id } = req.body;
  try {
    const products = await prisma.product.findMany({
      where: { id: { in: [product1Id, product2Id] } }
    });
    
    if (products.length !== 2) {
      return res.status(404).json({ error: 'Products not found' });
    }

    const p1 = products[0];
    const p2 = products[1];

    const prompt = `You are an AI Shopping Assistant for Amazon.
Please compare the following two products and provide a smart comparison highlight.
Product 1: ${p1.name} (Price: ${p1.price}, Rating: ${p1.rating}) - ${p1.description}
Product 2: ${p2.name} (Price: ${p2.price}, Rating: ${p2.rating}) - ${p2.description}

Return ONLY a valid JSON object with the following structure:
{
  "winnerId": <ID of the recommended product>,
  "verdict": "<Short 1-2 sentence verdict>",
  "product1Highlights": ["<pro 1>", "<pro 2>", "<con 1>"],
  "product2Highlights": ["<pro 1>", "<pro 2>", "<con 1>"]
}`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });

    let text = response.text || "{}";
    text = text.replace(/```json/g, '').replace(/```/g, '').trim();

    const comparison = JSON.parse(text);
    
    res.json({
      product1: p1,
      product2: p2,
      comparison
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to generate comparison' });
  }
});

router.post('/smart-carts', async (req, res) => {
  const { prompt, ownerSessionId, budget } = req.body;

  // Validate prompt
  if (!prompt || typeof prompt !== 'string' || prompt.trim() === '') {
    return res.status(400).json({ error: 'Prompt is required' });
  }

  try {
    const result = await runSmartCartAgent(
      prompt.trim(),
      budget ? parseFloat(budget) : undefined,
      typeof ownerSessionId === 'string' && ownerSessionId.trim() ? ownerSessionId.trim() : undefined
    );
    res.json(result);
  } catch (error) {
    console.error('Smart cart agent error:', error);
    res.status(500).json({ error: 'Failed to generate smart cart' });
  }
});

// ── Gemini-based, DB-grounded cart health check for the Main Checkout Cart ─────
router.post('/cart-health', async (req, res) => {
  const { items } = req.body;

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'items array is required' });
  }

  try {
    const result = await runCartHealth(items);
    res.json(result);
  } catch (error) {
    // Only unexpected backend/DB failures reach here. Gemini failures are handled
    // gracefully inside runCartHealth and never throw.
    console.error('Cart-health error:', error);
    res.status(500).json({ error: 'Failed to run cart health check' });
  }
});

export default router;
