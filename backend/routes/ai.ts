import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { GoogleGenAI } from '@google/genai';
import { runSmartCartAgent } from '../lib/smartCartAgent';
import { runVisualSmartCart } from '../lib/visualSmartCartAgent';
import { runCartHealth } from '../lib/cartHealth';
import { authenticate, AuthRequest } from '../middleware/auth';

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
    // Fallback: return no items if API fails
    res.json({ items: [] });
  }
});

// ── Agentic Visual SmartCart ───────────────────────────────────────────────────
// Accepts an uploaded/captured image (base64) or an image URL, runs Gemini Vision
// object detection → catalog filtering → market price research → budget inference,
// then feeds the existing SmartCart pipeline. Returns the standard SmartCart
// response (plus optional visualAnalysis metadata).
router.post('/visual-search', async (req, res) => {
  const { imageUrl, imageBase64, mimeType, source, ownerSessionId, budget } = req.body;

  // Validation — do NOT log raw base64 image data.
  if (!imageUrl && !imageBase64) {
    return res.status(400).json({ error: 'Provide an image (imageBase64 + mimeType) or an imageUrl.' });
  }
  if (imageBase64 && (typeof mimeType !== 'string' || !mimeType.startsWith('image/'))) {
    return res.status(400).json({ error: 'A valid image mimeType (image/*) is required for uploaded images.' });
  }

  const resolvedSource: 'upload' | 'camera' | 'url' =
    source === 'upload' || source === 'camera' || source === 'url'
      ? source
      : imageUrl
      ? 'url'
      : 'upload';

  try {
    const result = await runVisualSmartCart({
      imageBase64: typeof imageBase64 === 'string' ? imageBase64 : undefined,
      mimeType: typeof mimeType === 'string' ? mimeType : undefined,
      imageUrl: typeof imageUrl === 'string' ? imageUrl : undefined,
      source: resolvedSource,
      ownerSessionId:
        typeof ownerSessionId === 'string' && ownerSessionId.trim() ? ownerSessionId.trim() : undefined,
      budget: budget ? parseFloat(budget) : undefined,
    });
    res.json(result);
  } catch (error: any) {
    const msg = error?.message || 'Failed to process visual search';
    console.error('Visual search error:', msg);
    // Vision/image-understanding failures surface as 502 (upstream AI), others as 500.
    const isUpstream = /vision|image|detect|fetch the provided/i.test(msg);
    res.status(isUpstream ? 502 : 500).json({ error: msg });
  }
});

router.post('/compare', async (req, res) => {
  const { product1Id, product2Id } = req.body;
  let p1: any = null;
  let p2: any = null;
  try {
    const products = await prisma.product.findMany({
      where: { id: { in: [product1Id, product2Id] } }
    });
    
    if (products.length !== 2) {
      return res.status(404).json({ error: 'Products not found' });
    }

    p1 = products[0];
    p2 = products[1];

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
    // Fallback comparison
    if (p1 && p2) {
      res.json({
        product1: p1,
        product2: p2,
        comparison: {
          winnerId: p1.id,
          verdict: "Both products are excellent choices depending on your specific needs.",
          product1Highlights: ["Great features", "Good value"],
          product2Highlights: ["Solid alternative", "Reliable"]
        }
      });
    } else {
      res.status(500).json({ error: 'Failed to generate comparison' });
    }
  }
});

router.post('/product-insights', async (req, res) => {
  const { productId } = req.body;
  try {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: { reviews: true } as any
    });

    if (!product) return res.status(404).json({ error: 'Product not found' });

    const prompt = `You are SmartCart AI. Generate concise insights for the following product to display on its product page.
Product: ${product.name}
Description: ${product.description}
Price: ₹${product.price}
Rating: ${product.rating} / 5 (${product.numReviews} reviews)

User Reviews (sample):
${((product as any).reviews || []).slice(0, 3).map((r: any) => `- ${r.rating} stars: "${r.comment}"`).join('\n')}

Provide ONLY a valid JSON object with:
{
  "pros": ["<pro1>", "<pro2>", "<pro3>"],
  "cons": ["<con1>", "<con2>"],
  "verdict": "<A short 1-sentence AI verdict or recommendation>"
}`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });

    let text = response.text || "{}";
    text = text.replace(/```json/g, '').replace(/```/g, '').trim();
    res.json(JSON.parse(text));
  } catch (error) {
    console.error(error);
    // Fallback data if API rate limit is hit
    res.json({
      pros: ["High quality materials", "Great value for the price", "Positive user feedback"],
      cons: ["Delivery might take a few days"],
      verdict: "A solid choice that balances performance and affordability."
    });
  }
});

router.post('/alternative-suggestion', async (req, res) => {
  const { productId } = req.body;
  let alternative: any = null;
  try {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      include: { category: true }
    });
    
    if (!product) return res.status(404).json({ error: 'Product not found' });

    // Find competitors in same category
    const competitors = await prisma.product.findMany({
      where: { categoryId: product.categoryId, id: { not: product.id } },
    });

    if (competitors.length === 0) {
      return res.json({ alternative: null, pitch: null });
    }

    // Sort by a heuristic: higher rating, then lower price, and pick the top one
    alternative = competitors.sort((a, b) => {
      if (a.rating !== b.rating) return b.rating - a.rating; // Highest rating first
      return a.price - b.price; // Lowest price first
    })[0];

    const prompt = `You are a helpful AI shopping assistant on Amazon.
The user is viewing: ${product.name} (₹${product.price}, ${product.rating} stars).
There is a potential alternative: ${alternative.name} (₹${alternative.price}, ${alternative.rating} stars).

Write a short, engaging 1-2 sentence pitch suggesting this alternative. 
Example: "Looking for better battery life? The [Alternative Name] offers a higher 4.8 star rating for just ₹50 more!"
IMPORTANT: Return ONLY the raw string text of the pitch. Do not use quotes or markdown.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });

    const pitch = response.text?.trim() || `Check out the ${alternative.name} for ₹${alternative.price} with a rating of ${alternative.rating} stars!`;
    res.json({ alternative, pitch });
  } catch (error) {
    console.error(error);
    // Return a generic pitch if the AI fails
    if (alternative) {
      res.json({ alternative, pitch: `Check out the highly-rated ${alternative.name} as a great alternative choice!` });
    } else {
      res.json({ alternative: null, pitch: "" });
    }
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
  } catch (error: any) {
    // Only unexpected backend/DB failures reach here. Gemini failures are handled
    // gracefully inside runCartHealth and never throw.
    console.error('Cart-health error:', error);
    res.status(500).json({ error: error.message || 'Failed to analyze cart health' });
  }
});

// ── Personalised recommendations based on Order History ──
router.get('/recommendations', authenticate, async (req: AuthRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ error: 'Unauthorized' });

    const pastOrders = await prisma.order.findMany({
      where: { userId: req.user.id },
      include: {
        items: {
          include: { product: true }
        }
      }
    });

    const pastProductIds = new Set<number>();
    const pastProductNames: string[] = [];

    pastOrders.forEach(order => {
      order.items.forEach(item => {
        pastProductIds.add(item.productId);
        pastProductNames.push(item.product.name);
      });
    });

    const allProducts = await prisma.product.findMany({ include: { category: true } });

    if (pastProductNames.length === 0) {
      // Fallback: Suggest some top-rated trending products
      const fallbackProducts = [...allProducts]
        .sort((a, b) => b.rating - a.rating)
        .slice(0, 6);
      
      return res.json({ 
        recommendations: fallbackProducts, 
        reasoning: 'Trending products to get you started on your smart shopping journey.' 
      });
    }

    const availableCatalog = allProducts.filter(p => !pastProductIds.has(p.id));

    if (availableCatalog.length === 0) {
      return res.json({ recommendations: [], reasoning: 'You have bought everything in our catalog!' });
    }

    const catalogMini = availableCatalog.map(p => ({
      id: p.id,
      name: p.name,
      category: p.category?.name
    }));

    const systemPrompt = `You are an AI personal shopper for Amazon.
The user has previously purchased these items:
${JSON.stringify(pastProductNames, null, 2)}

Here is the catalog of items the user has NEVER purchased:
${JSON.stringify(catalogMini, null, 2)}

YOUR TASK:
Recommend up to 6 items from the catalog that the user would likely want to buy NEXT based on their purchase history.
Think about complementary products, upgrades, or items commonly bought together with their past purchases.

CRITICAL INSTRUCTION:
Return ONLY a raw JSON object (NO Markdown, NO formatting, NO backticks) with this exact schema:
{
  "recommendedProductIds": [id1, id2, ...],
  "reasoning": "A short, friendly sentence explaining why these items were picked."
}
Do NOT include any extra text.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: systemPrompt,
    });

    let text = response.text || "{}";
    text = text.replace(/```json/g, '').replace(/```/g, '').trim();

    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { recommendedProductIds: [], reasoning: "We thought you might like these!" };
    }

    const recIds = Array.isArray(parsed.recommendedProductIds) ? parsed.recommendedProductIds : [];
    
    // Fetch full product details for recommended IDs
    const recommendations = allProducts.filter(p => recIds.includes(p.id));

    res.json({
      recommendations,
      reasoning: parsed.reasoning || "Picked just for you."
    });

  } catch (error) {
    console.error('Recommendations error:', error);
    try {
      const allProducts = await prisma.product.findMany({ include: { category: true } });
      const fallbackProducts = [...allProducts]
        .sort((a, b) => b.rating - a.rating)
        .slice(0, 6);
      
      return res.json({ 
        recommendations: fallbackProducts, 
        reasoning: 'Trending products to get you started on your smart shopping journey.' 
      });
    } catch (_) {
      return res.status(500).json({ error: 'Failed to generate recommendations' });
    }
  }
});

export default router;
