import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { GoogleGenAI } from '@google/genai';

const router = Router();
const prisma = new PrismaClient();

// Initialize Gemini
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

router.post('/optimize-cart', async (req, res) => {
  const { prompt, budget } = req.body;
  try {
    // 1. Fetch all products to give to Gemini (for a small catalog this is fine)
    const products = await prisma.product.findMany();
    
    const systemPrompt = `You are an AI SmartCart Optimizer for Amazon. 
The user wants to buy items for: "${prompt}". Their exact budget is ${budget}.
Act like a Knapsack algorithm optimizer. Select the highest-rated products from the catalog that fit this budget. 
Return ONLY a valid JSON array of product IDs, e.g., [1, 5, 12]. Do not include any other text or markdown formatting.
Catalog:
${JSON.stringify(products.map(p => ({ id: p.id, name: p.name, price: p.price, rating: p.rating, description: p.description })))}
`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: systemPrompt,
    });
    
    let text = response.text || "[]";
    // Clean up if it returned markdown json
    text = text.replace(/```json/g, '').replace(/```/g, '').trim();
    
    const productIds = JSON.parse(text);
    
    // Fetch the full product details for the generated cart
    const cartItems = await prisma.product.findMany({
      where: { id: { in: productIds } }
    });
    
    res.json({ items: cartItems });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to optimize cart' });
  }
});

export default router;
