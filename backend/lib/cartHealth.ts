import { PrismaClient } from '@prisma/client';
import { GoogleGenAI } from '@google/genai';

const prisma = new PrismaClient();
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// ─── Types ──────────────────────────────────────────────────────────────────

export interface CartHealthSuggestion {
  product: any;                  // a real DB product (with category)
  reason: string;
  source: 'gemini';
  relatedToProductIds: number[];
}

export interface CartHealthResponse {
  healthScore: number;
  summary: string;
  suggestions: CartHealthSuggestion[];
  missingCatalogNeeds: string[];
  warnings: string[];
}

export interface CartHealthInputItem {
  id: number;
  quantity: number;
}

// ─── Robust JSON extraction (handles code fences / surrounding text) ───────────

function extractJson(text: string): any | null {
  let t = (text || '').replace(/```json/gi, '').replace(/```/g, '').trim();
  try { return JSON.parse(t); } catch { /* continue */ }
  const s = t.indexOf('{');
  const e = t.lastIndexOf('}');
  if (s !== -1 && e > s) {
    try { return JSON.parse(t.slice(s, e + 1)); } catch { /* continue */ }
  }
  return null;
}

function clampScore(n: any, fallback = 75): number {
  const v = typeof n === 'number' ? n : parseFloat(n);
  if (isNaN(v)) return fallback;
  return Math.max(0, Math.min(100, Math.round(v)));
}

// Graceful response used when Gemini is unavailable (quota/network/parse).
function gracefulResponse(): CartHealthResponse {
  return {
    healthScore: 75,
    summary:
      'SmartCart AI could not complete the health check right now, but you can continue checkout.',
    suggestions: [],
    missingCatalogNeeds: [],
    warnings: ['Gemini cart-health analysis is temporarily unavailable.'],
  };
}

// ─── Main: Gemini-based, DB-grounded cart health ───────────────────────────────

export async function runCartHealth(rawItems: CartHealthInputItem[]): Promise<CartHealthResponse> {
  // Normalize + dedupe requested item ids
  const qtyById = new Map<number, number>();
  for (const it of rawItems) {
    const id = parseInt(String(it?.id));
    const qty = Math.max(1, parseInt(String(it?.quantity)) || 1);
    if (!isNaN(id)) qtyById.set(id, (qtyById.get(id) || 0) + qty);
  }
  const checkoutIds = [...qtyById.keys()];

  // DB is the source of truth for both checkout items and candidate catalog.
  const [checkoutProducts, catalog] = await Promise.all([
    prisma.product.findMany({ where: { id: { in: checkoutIds } }, include: { category: true } }),
    prisma.product.findMany({ include: { category: true } }),
  ]);

  const checkoutIdSet = new Set(checkoutProducts.map((p) => p.id));
  const catalogById = new Map(catalog.map((p) => [p.id, p]));

  // Candidate products Gemini may suggest = everything NOT already in checkout.
  const candidates = catalog.filter((p) => !checkoutIdSet.has(p.id));

  // Compact summaries for the prompt
  const checkoutSummary = checkoutProducts.map((p) => ({
    id: p.id,
    name: p.name,
    category: (p as any).category?.name ?? '',
    price: p.price,
    quantity: qtyById.get(p.id) ?? 1,
    description: p.description,
  }));

  const candidateSummary = candidates.map((p) => ({
    id: p.id,
    name: p.name,
    category: (p as any).category?.name ?? '',
    price: p.price,
    rating: p.rating,
    numReviews: p.numReviews,
    description: p.description,
  }));

  const systemPrompt = `You are SmartCart AI, reviewing a customer's FINAL checkout cart before purchase.

CHECKOUT ITEMS (already in the cart):
${JSON.stringify(checkoutSummary)}

AVAILABLE CATALOG PRODUCTS you may suggest (id, name, category, price, rating, numReviews, description):
${JSON.stringify(candidateSummary)}

YOUR TASK — analyze the checkout cart and identify MISSING companion products:
- Detect commonly-bought-together items, compatibility/accessory items, and practical missing essentials.
  (e.g. a monitor or PC setup usually needs an HDMI/display cable; a bed needs a bedsheet; etc.)
- Suggest products ONLY by choosing "productId" values that appear in the AVAILABLE CATALOG PRODUCTS above.
- Do NOT suggest items already in the checkout cart.
- Do NOT suggest unrelated upsells or expensive products just to increase cart value.
- Prioritize practical, genuinely missing essentials. Quality over quantity (0 to 6 suggestions).
- If you identify a useful missing concept that has NO matching catalog product, list it as a short string in "missingCatalogNeeds" (do NOT invent a productId for it).
- Give a concise, user-facing "reason" for each suggestion. Do NOT reveal your reasoning steps.
- "relatedToProductIds" lists which checkout item ids each suggestion complements.
- "healthScore" (0-100) reflects how complete the cart is (higher = more complete).

Return STRICT JSON ONLY — no markdown, no code fences, no prose:
{
  "healthScore": number,
  "summary": string,
  "suggestions": [
    { "productId": number, "reason": string, "relatedToProductIds": number[] }
  ],
  "missingCatalogNeeds": string[],
  "warnings": string[]
}`;

  let parsed: any = null;
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: systemPrompt,
    });
    const raw = response.text || '';
    parsed = extractJson(raw);
    if (!parsed) {
      console.warn('[CartHealth] Could not parse Gemini JSON. Raw (truncated):', raw.slice(0, 400));
      return gracefulResponse();
    }
  } catch (err: any) {
    // Quota / rate-limit / network → graceful, NOT a 500
    console.warn('[CartHealth] Gemini call failed:', err?.message || err);
    return gracefulResponse();
  }

  // ── Validate Gemini output against the DB ────────────────────────────────────
  const rawSuggestions = Array.isArray(parsed.suggestions) ? parsed.suggestions : [];
  const seen = new Set<number>();
  const suggestions: CartHealthSuggestion[] = [];

  for (const s of rawSuggestions) {
    const pid = parseInt(String(s?.productId));
    if (isNaN(pid)) continue;
    if (checkoutIdSet.has(pid)) continue;        // already in checkout
    if (seen.has(pid)) continue;                 // dedupe
    const product = catalogById.get(pid);        // must be a real catalog product
    if (!product) continue;                      // drop hallucinated ids

    seen.add(pid);
    const related = Array.isArray(s?.relatedToProductIds)
      ? s.relatedToProductIds.map((n: any) => parseInt(String(n))).filter((n: number) => !isNaN(n) && checkoutIdSet.has(n))
      : [];
    suggestions.push({
      product,
      reason: typeof s?.reason === 'string' && s.reason.trim() ? s.reason.trim() : 'Commonly bought together with your items.',
      source: 'gemini',
      relatedToProductIds: related,
    });
    if (suggestions.length >= 6) break;          // cap at 6
  }

  const missingCatalogNeeds = Array.isArray(parsed.missingCatalogNeeds)
    ? parsed.missingCatalogNeeds.filter((x: any) => typeof x === 'string' && x.trim()).slice(0, 8)
    : [];

  const warnings = Array.isArray(parsed.warnings)
    ? parsed.warnings.filter((x: any) => typeof x === 'string' && x.trim()).slice(0, 5)
    : [];

  const summary =
    typeof parsed.summary === 'string' && parsed.summary.trim()
      ? parsed.summary.trim()
      : (suggestions.length > 0
          ? 'SmartCart AI found a few items that are commonly bought with your selection.'
          : 'Your checkout cart looks complete.');

  return {
    healthScore: clampScore(parsed.healthScore),
    summary,
    suggestions,
    missingCatalogNeeds,
    warnings,
  };
}
