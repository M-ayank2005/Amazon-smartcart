import { PrismaClient } from '@prisma/client';
import { GoogleGenAI } from '@google/genai';
import { searchByLabel } from './catalogMatch';
import {
  runSmartCartAgent,
  ShoppingPlanGroup,
  SmartCartResponse,
} from './smartCartAgent';

const prisma = new PrismaClient();
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// ─── Public input shape ────────────────────────────────────────────────────────
export interface VisualSearchInput {
  imageBase64?: string;
  mimeType?: string;
  imageUrl?: string;
  source: 'upload' | 'camera' | 'url';
  ownerSessionId?: string;
  budget?: number;
}

// ─── Internal types ─────────────────────────────────────────────────────────────
interface DetectedObject {
  label: string;
  productGroup: string;
  confidence: number;
  priority: 'must_have' | 'nice_to_have';
  reason: string;
}
interface ExcludedObject {
  label: string;
  reason: string;
}
interface VisionResult {
  detectedScene: string;
  detectedObjects: DetectedObject[];
  excludedObjects: ExcludedObject[];
}
interface PriceRange {
  productGroup: string;
  low: number;
  typical: number;
  high: number;
  currency: 'INR';
  confidence: number;
  sourceSummary: string;
}

// ─── Robust JSON extraction from LLM text ──────────────────────────────────────
function extractJson(text: string): any | null {
  const t = (text || '').replace(/```json/gi, '').replace(/```/g, '').trim();
  try {
    return JSON.parse(t);
  } catch {
    /* continue */
  }
  const s = t.indexOf('{');
  const e = t.lastIndexOf('}');
  if (s !== -1 && e > s) {
    try {
      return JSON.parse(t.slice(s, e + 1));
    } catch {
      /* continue */
    }
  }
  return null;
}

// ─── Build a Gemini inline image part from either base64 or a URL ──────────────
async function buildImagePart(
  input: VisualSearchInput
): Promise<{ inlineData: { mimeType: string; data: string } }> {
  if (input.imageBase64) {
    // Strip any data-URL prefix; never log the raw payload.
    const data = input.imageBase64.replace(/^data:[^;]+;base64,/, '');
    const mimeType = input.mimeType && input.mimeType.startsWith('image/') ? input.mimeType : 'image/jpeg';
    return { inlineData: { mimeType, data } };
  }
  if (input.imageUrl) {
    const resp = await fetch(input.imageUrl);
    if (!resp.ok) throw new Error('Could not fetch the provided image URL.');
    const contentType = resp.headers.get('content-type') || 'image/jpeg';
    if (!contentType.startsWith('image/')) {
      throw new Error('The provided URL does not point to an image.');
    }
    const buf = Buffer.from(await resp.arrayBuffer());
    return { inlineData: { mimeType: contentType, data: buf.toString('base64') } };
  }
  throw new Error('No image was provided.');
}

// ─── Step 1: Gemini Vision object detection ────────────────────────────────────
async function detectObjects(imagePart: any): Promise<VisionResult> {
  const prompt = `You are SmartCart Vision, an AI that looks at a photo of a room/scene/product and identifies BUYABLE shopping items.

Analyze the image and return ONLY strict JSON (no markdown, no prose, no chain-of-thought):
{
  "detectedScene": string,                         // short label, e.g. "gaming desk setup", "hostel room", "kitchen counter"
  "detectedObjects": [
    {
      "label": string,                             // what you see, e.g. "27-inch monitor"
      "productGroup": string,                      // concrete buyable product type, lowercase, e.g. "monitor", "keyboard", "mouse", "desk lamp", "water bottle", "bedsheet"
      "confidence": number,                        // 0..1
      "priority": "must_have" | "nice_to_have",
      "reason": string                             // why it belongs to this scene
    }
  ],
  "excludedObjects": [
    { "label": string, "reason": string }          // non-shoppable things you ignored: people, walls, floor, windows, scenery
  ]
}

RULES:
- Detect only visible objects or strongly implied buyable items.
- EXCLUDE people, body parts, walls, floors, ceilings, windows, doors, scenery, sky, plants growing outdoors, and generic background.
- productGroup must be a concrete product type that could match an Amazon India catalog item (e.g. monitor, keyboard, mouse, headset, desk lamp, chair, desk, water bottle, bedsheet, popcorn, cups, extension board).
- Do NOT invent objects that are not in the image.
- Mark the core items of the scene as "must_have" and accessories/extras as "nice_to_have".`;

  let text = '';
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [imagePart, prompt],
    });
    text = response.text || '';
  } catch (e: any) {
    throw new Error('Gemini Vision could not analyze the image. Please try another image.');
  }

  const parsed = extractJson(text);
  if (!parsed || !Array.isArray(parsed.detectedObjects)) {
    throw new Error('Vision analysis returned no usable objects. Please try a clearer image.');
  }

  const detectedObjects: DetectedObject[] = parsed.detectedObjects
    .filter((o: any) => o && typeof o.productGroup === 'string' && o.productGroup.trim())
    .map((o: any) => ({
      label: String(o.label ?? o.productGroup),
      productGroup: String(o.productGroup).toLowerCase().trim(),
      confidence: typeof o.confidence === 'number' ? o.confidence : 0.6,
      priority: o.priority === 'nice_to_have' ? 'nice_to_have' : 'must_have',
      reason: String(o.reason ?? ''),
    }));

  return {
    detectedScene: typeof parsed.detectedScene === 'string' ? parsed.detectedScene : '',
    detectedObjects,
    excludedObjects: Array.isArray(parsed.excludedObjects) ? parsed.excludedObjects : [],
  };
}

// ─── Step 3: Market price-range research (Gemini grounding → local fallback) ───
function localBand(group: string, products: any[]): PriceRange | null {
  const candidates = searchByLabel(group, products);
  const prices = candidates.map((p) => p.price).sort((a, b) => a - b);
  if (prices.length === 0) return null;
  const pct = (q: number) => prices[Math.min(prices.length - 1, Math.max(0, Math.floor(q * prices.length)))];
  return {
    productGroup: group,
    low: prices[0],
    typical: pct(0.5),
    high: prices[prices.length - 1],
    currency: 'INR',
    confidence: 0.5,
    sourceSummary: 'Estimated from local catalog price distribution.',
  };
}

async function researchPriceRanges(
  groups: string[],
  products: any[]
): Promise<{ priceRanges: PriceRange[]; warnings: string[]; grounded: boolean }> {
  const warnings: string[] = [];
  const uniqueGroups = [...new Set(groups)];

  // Always have local catalog bands ready as the safety net.
  const localRanges = uniqueGroups
    .map((g) => localBand(g, products))
    .filter((r): r is PriceRange => r !== null);

  if (!process.env.GEMINI_API_KEY || uniqueGroups.length === 0) {
    warnings.push('Market web grounding unavailable; used AI/local catalog price estimates.');
    return { priceRanges: localRanges, warnings, grounded: false };
  }

  const prompt = `You are a market price researcher for Amazon India.
For each of these product groups, give a realistic INR price band a shopper would expect to pay today: ${uniqueGroups.join(', ')}.

Return ONLY strict JSON (no markdown, no prose):
{
  "priceRanges": [
    { "productGroup": string, "low": number, "typical": number, "high": number, "currency": "INR", "confidence": number, "sourceSummary": string }
  ],
  "warnings": string[]
}`;

  try {
    // Attempt Google Search grounding if the installed SDK supports it.
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: { tools: [{ googleSearch: {} }] } as any,
    });
    const parsed = extractJson(response.text || '');
    if (parsed && Array.isArray(parsed.priceRanges) && parsed.priceRanges.length > 0) {
      const ranges: PriceRange[] = parsed.priceRanges
        .filter((r: any) => r && typeof r.productGroup === 'string')
        .map((r: any) => ({
          productGroup: String(r.productGroup).toLowerCase().trim(),
          low: Number(r.low) || 0,
          typical: Number(r.typical) || Number(r.low) || 0,
          high: Number(r.high) || Number(r.typical) || 0,
          currency: 'INR' as const,
          confidence: typeof r.confidence === 'number' ? r.confidence : 0.6,
          sourceSummary: String(r.sourceSummary ?? 'Gemini market estimate.'),
        }));
      // Fill any gaps with local bands.
      const haveGroups = new Set(ranges.map((r) => r.productGroup));
      for (const lr of localRanges) if (!haveGroups.has(lr.productGroup)) ranges.push(lr);
      return { priceRanges: ranges, warnings: Array.isArray(parsed.warnings) ? parsed.warnings : [], grounded: true };
    }
    warnings.push('Market web grounding unavailable; used AI/local catalog price estimates.');
    return { priceRanges: localRanges, warnings, grounded: false };
  } catch {
    warnings.push('Market web grounding unavailable; used AI/local catalog price estimates.');
    return { priceRanges: localRanges, warnings, grounded: false };
  }
}

// ─── Step 4: Visual budget inference ────────────────────────────────────────────
function inferVisualBudget(
  objects: DetectedObject[],
  priceRanges: PriceRange[]
): { amount: number; reason: string } {
  const byGroup = new Map(priceRanges.map((r) => [r.productGroup, r]));
  let total = 0;
  let counted = 0;
  for (const o of objects) {
    const r = byGroup.get(o.productGroup);
    if (!r) continue;
    counted++;
    total += o.priority === 'must_have' ? r.typical : r.typical * 0.5;
  }
  if (counted === 0 || total <= 0) {
    return { amount: 5000, reason: 'Budget inferred conservatively; detected items had no catalog price reference.' };
  }
  // 15% headroom, rounded to nearest ₹100, never below ₹1000.
  const amount = Math.max(1000, Math.round((total * 1.15) / 100) * 100);
  return {
    amount,
    reason: 'Budget inferred from visual object detection and market/catalog price ranges for the must-have items.',
  };
}

// ─── Scene → human-friendly cart goal ──────────────────────────────────────────
function visualGoalFromScene(scene: string): string {
  const s = (scene || '').toLowerCase();
  if (/gaming/.test(s)) return 'Visual Gaming Setup';
  if (/desk|study|work|office/.test(s)) return 'Visual Desk Setup';
  if (/hostel|dorm/.test(s)) return 'Visual Hostel Essentials';
  if (/kitchen/.test(s)) return 'Visual Kitchen Essentials';
  if (/bed|bedroom/.test(s)) return 'Visual Bedroom Essentials';
  if (/room/.test(s)) return 'Visual Room Essentials';
  return scene ? `Visual: ${scene.charAt(0).toUpperCase()}${scene.slice(1)}` : 'Visual SmartCart';
}

// ─── Orchestrator ───────────────────────────────────────────────────────────────
export async function runVisualSmartCart(input: VisualSearchInput): Promise<SmartCartResponse> {
  console.log(`\n[VisualSmartCart] ── New request | source: ${input.source} ──`);

  // Step 1 — Image understanding
  const imagePart = await buildImagePart(input);
  const vision = await detectObjects(imagePart);
  console.log(
    `[VisualSmartCart] scene: "${vision.detectedScene}" | detected: ${vision.detectedObjects
      .map((o) => o.productGroup)
      .join(', ') || 'none'}`
  );

  if (vision.detectedObjects.length === 0) {
    throw new Error('No shoppable objects were detected in the image. Please try a different photo.');
  }

  // Step 2 — Catalog-aware filtering
  const products = await prisma.product.findMany({ include: { category: true } });
  const keptObjects: DetectedObject[] = [];
  const missingCatalogNeeds: string[] = [];
  const seenGroups = new Set<string>();

  for (const obj of vision.detectedObjects) {
    if (seenGroups.has(obj.productGroup)) continue;
    seenGroups.add(obj.productGroup);
    const hasCandidates = searchByLabel(obj.productGroup, products).length > 0;
    if (hasCandidates) keptObjects.push(obj);
    else missingCatalogNeeds.push(obj.productGroup);
  }
  console.log(
    `[VisualSmartCart] kept (in catalog): ${keptObjects.map((o) => o.productGroup).join(', ') || 'none'}` +
      ` | missing: ${missingCatalogNeeds.join(', ') || 'none'}`
  );

  // If nothing maps to the catalog, still return a structured response (no carts)
  // with warnings explaining why — never silently empty, never invented products.
  if (keptObjects.length === 0) {
    return {
      originalPrompt: 'Visual SmartCart',
      detectedGoal: visualGoalFromScene(vision.detectedScene),
      budget: 0,
      budgetType: 'inferred',
      budgetMode: 'flexible',
      budgetReason: 'No budget computed because no detected items matched the catalog.',
      shoppingPlan: [],
      generatedCarts: [],
      missingCatalogNeeds,
      reasoningSummary: `Detected ${vision.detectedObjects.length} object group(s) in the image, but none are available in the current catalog.`,
      warnings: [
        `We spotted ${vision.detectedObjects.map((o) => o.productGroup).join(', ')} but none are in our catalog yet.`,
      ],
      visualAnalysis: {
        detectedScene: vision.detectedScene,
        detectedObjects: vision.detectedObjects,
        excludedObjects: vision.excludedObjects,
        priceRanges: [],
        source: input.source,
      },
    };
  }

  // Step 3 — Market price-range research
  const { priceRanges, warnings: priceWarnings } = await researchPriceRanges(
    keptObjects.map((o) => o.productGroup),
    products
  );

  // Step 4 — Visual budget reasoning
  const inferred = inferVisualBudget(keptObjects, priceRanges);
  console.log(`[VisualSmartCart] inferred budget: ₹${inferred.amount}`);

  // Step 5 — Feed the existing SmartCart pipeline via planning hints
  const shoppingPlan: ShoppingPlanGroup[] = keptObjects.map((o) => ({
    group: o.productGroup,
    reason: o.reason || `Detected in the image (${o.label})`,
    priority: o.priority,
  }));
  const detectedGoal = visualGoalFromScene(vision.detectedScene);

  const result = await runSmartCartAgent('Visual SmartCart', input.budget, input.ownerSessionId, undefined, {
    detectedGoal,
    shoppingPlan,
    budgetAmount: inferred.amount,
    budgetMode: 'flexible',
    budgetType: 'inferred',
    budgetReason: inferred.reason,
    visualAnalysis: {
      detectedScene: vision.detectedScene,
      detectedObjects: vision.detectedObjects,
      excludedObjects: vision.excludedObjects,
      priceRanges,
      source: input.source,
    },
  });

  // Step 6 — Merge visual warnings / missing needs into the SmartCart response
  result.missingCatalogNeeds = [...new Set([...result.missingCatalogNeeds, ...missingCatalogNeeds])];
  const visualWarnings = [...priceWarnings];
  if (missingCatalogNeeds.length > 0) {
    visualWarnings.push(`Some detected items aren't in our catalog yet: ${missingCatalogNeeds.join(', ')}.`);
  }
  result.warnings = [...new Set([...result.warnings, ...visualWarnings])];

  console.log('[VisualSmartCart] ──────────────────────────────────────────\n');
  return result;
}
