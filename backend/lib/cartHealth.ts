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
  degraded?: boolean; // true when Gemini was unavailable and this is a safe fallback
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
// `degraded` lets the UI avoid showing a misleading numeric score.
function gracefulResponse(): CartHealthResponse {
  return {
    healthScore: 0,
    summary: 'AI health check is temporarily unavailable. Checkout is still safe to continue.',
    suggestions: [],
    missingCatalogNeeds: [],
    warnings: ['Gemini cart-health analysis is temporarily unavailable.'],
    degraded: true,
  };
}

// Models tried in order. gemini-2.5-flash is primary; flash-lite is a fast,
// more-available fallback when flash is overloaded (503) or rate-limited (429).
const CART_HEALTH_MODELS = ['gemini-2.5-flash', 'gemini-2.5-flash-lite'];

function isRetriableStatus(status: any): boolean {
  return status === 503 || status === 429 || status === 500;
}

/**
 * Call Gemini for the cart-health JSON, retrying transient failures with backoff
 * and falling back to a secondary model. Returns null if all attempts fail.
 */
async function generateCartHealth(prompt: string): Promise<{ text: string; model: string } | null> {
  for (const model of CART_HEALTH_MODELS) {
    const maxAttempts = 2;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const response = await ai.models.generateContent({ model, contents: prompt });
        console.log(`[CartHealth] Gemini OK | model=${model} attempt=${attempt}`);
        return { text: response.text || '', model };
      } catch (err: any) {
        const status = err?.status ?? err?.code;
        const msg = (err?.message || String(err)).split('\n')[0].slice(0, 160);
        console.warn(`[CartHealth] Gemini fail | model=${model} attempt=${attempt} status=${status} msg=${msg}`);
        if (attempt < maxAttempts && isRetriableStatus(status)) {
          await new Promise((r) => setTimeout(r, 500 * attempt));
          continue;
        }
        break; // give up on this model → try next model
      }
    }
  }
  return null;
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

  console.log(
    `[CartHealth] request | items=${checkoutIds.length} ids=[${checkoutIds.join(',')}] ` +
    `resolved=${checkoutProducts.length} candidates=${candidates.length}`
  );

  // Compact summaries for the prompt. Descriptions are intentionally OMITTED to
  // keep the prompt small (~30KB vs ~150KB) — this lowers latency and the chance
  // of transient 503/size errors while still grounding suggestions to real ids.
  const checkoutSummary = checkoutProducts.map((p) => ({
    id: p.id,
    name: p.name,
    category: (p as any).category?.name ?? '',
    price: p.price,
    quantity: qtyById.get(p.id) ?? 1,
  }));

  const candidateSummary = candidates.map((p) => ({
    id: p.id,
    name: p.name,
    category: (p as any).category?.name ?? '',
    price: p.price,
    rating: p.rating,
  }));

  const systemPrompt = `You are SmartCart AI, reviewing a customer's FINAL checkout cart before purchase.

CHECKOUT ITEMS (already in the cart):
${JSON.stringify(checkoutSummary)}

AVAILABLE CATALOG PRODUCTS you may suggest (id, name, category, price, rating):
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
  const generated = await generateCartHealth(systemPrompt);
  if (!generated) {
    // All models/attempts failed (overload/quota/network) → graceful, NOT a 500
    return gracefulResponse();
  }
  parsed = extractJson(generated.text);
  if (!parsed) {
    console.warn('[CartHealth] Could not parse Gemini JSON. Raw (truncated):', generated.text.slice(0, 400));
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

  console.log(`[CartHealth] result | model=${generated.model} score=${clampScore(parsed.healthScore)} suggestions=${suggestions.length} missingNeeds=${missingCatalogNeeds.length}`);

  return {
    healthScore: clampScore(parsed.healthScore),
    summary,
    suggestions,
    missingCatalogNeeds,
    warnings,
  };
}
