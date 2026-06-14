import { PrismaClient } from '@prisma/client';
import { GoogleGenAI } from '@google/genai';
import {
  expandTerms,
  relevanceScoreForTerms,
  searchByLabel,
  STOPWORDS,
} from './catalogMatch';

const prisma = new PrismaClient();
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// ─── Interfaces ────────────────────────────────────────────────────────────────

export interface ShoppingPlanGroup {
  group: string;
  reason: string;
  priority: 'must_have' | 'nice_to_have';
}

export interface CartItemWithProduct {
  id: number;
  name: string;
  description: string;
  price: number;
  imageUrl: string | null;
  rating: number;
  numReviews: number;
  categoryId: number;
  quantity: number;
}

export interface GeneratedCart {
  id: string;
  name: string;
  strategy: 'best_reviewed' | 'budget_saver' | 'personalized';
  items: CartItemWithProduct[];
  subtotal: number;
  budget: number;
  budgetRemaining: number;
  confidenceScore: number;
  explanation: string;
  coveredGroups: string[];
  missingImportantItems: string[];
}

export interface SmartCartResponse {
  originalPrompt: string;
  detectedGoal: string;
  budget: number;
  budgetType: 'user_provided' | 'inferred';
  budgetMode: 'hard_cap' | 'exact_target' | 'flexible';
  budgetReason: string;
  shoppingPlan: ShoppingPlanGroup[];
  generatedCarts: GeneratedCart[];
  missingCatalogNeeds: string[];
  reasoningSummary: string;
  warnings: string[];
  visualAnalysis?: {
    detectedScene: string;
    detectedObjects: any[];
    excludedObjects: any[];
    priceRanges: any[];
    source: 'upload' | 'camera' | 'url';
  };
}

type BudgetMode = 'hard_cap' | 'exact_target' | 'flexible';
type Strategy = 'best_reviewed' | 'budget_saver' | 'personalized';

/**
 * Optional planning hints supplied by the visual SmartCart agent. When a
 * shoppingPlan is provided, the agent skips its own (text/AI) planning and
 * builds carts directly from the supplied groups. Fully backward-compatible:
 * text SmartAI calls omit this argument entirely.
 */
export interface VisualPlanHints {
  detectedGoal?: string;
  shoppingPlan?: ShoppingPlanGroup[];
  budgetAmount?: number;
  budgetMode?: BudgetMode;
  budgetType?: 'user_provided' | 'inferred';
  budgetReason?: string;
  visualAnalysis?: SmartCartResponse['visualAnalysis'];
}

// Lightweight preference signals derived from a session's saved SmartCarts.
interface HistorySignals {
  hasHistory: boolean;
  preferredCategories: Set<string>;
  savedProductIds: Set<number>;
}

// ─── Demo preference signals (safe fallback for Personalized Cart) ─────────────
// Replace with real user history in a later phase. No DB migration needed now.
const DEMO_PREFERRED_CATEGORIES = ['Gaming', 'Electronics'];
const DEMO_PREFERRED_MIN_RATING = 4.4;

// ─── Deterministic fallback plans (category planning, NOT product hardcoding) ──
const FALLBACK_PLANS: Record<string, ShoppingPlanGroup[]> = {
  gaming: [
    { group: 'monitor', reason: 'A display is the centerpiece of a gaming setup', priority: 'must_have' },
    { group: 'keyboard', reason: 'Primary input device for gaming', priority: 'must_have' },
    { group: 'mouse', reason: 'Precision pointing device for gaming', priority: 'must_have' },
    { group: 'headset', reason: 'Audio and voice chat for immersive play', priority: 'must_have' },
    { group: 'extension board', reason: 'Power all setup peripherals safely', priority: 'must_have' },
    { group: 'gaming chair', reason: 'Comfort during long sessions', priority: 'nice_to_have' },
    { group: 'gaming desk', reason: 'Dedicated surface for the setup', priority: 'nice_to_have' },
    { group: 'webcam', reason: 'For streaming and video calls', priority: 'nice_to_have' },
    { group: 'mouse pad', reason: 'Improves mouse tracking', priority: 'nice_to_have' },
    { group: 'cable management', reason: 'Keeps the setup tidy', priority: 'nice_to_have' },
    { group: 'ups', reason: 'Protects against power outages', priority: 'nice_to_have' },
  ],
  movie: [
    { group: 'snacks', reason: 'Snacks are essential for a movie night', priority: 'must_have' },
    { group: 'drinks', reason: 'Beverages to enjoy with the movie', priority: 'must_have' },
    { group: 'blanket', reason: 'Comfort while watching', priority: 'nice_to_have' },
    { group: 'light strip', reason: 'Ambient mood lighting', priority: 'nice_to_have' },
    { group: 'projector', reason: 'Big-screen experience if budget allows', priority: 'nice_to_have' },
    { group: 'soundbar', reason: 'Cinematic audio if budget allows', priority: 'nice_to_have' },
  ],
  hostel: [
    { group: 'bucket', reason: 'Basic bathroom essential', priority: 'must_have' },
    { group: 'bedsheet', reason: 'Bedding for the hostel bed', priority: 'must_have' },
    { group: 'water bottle', reason: 'Daily hydration', priority: 'must_have' },
    { group: 'laundry basket', reason: 'Store and carry laundry', priority: 'must_have' },
    { group: 'study lamp', reason: 'Lighting for late-night study', priority: 'must_have' },
    { group: 'extension board', reason: 'Charge multiple devices', priority: 'must_have' },
    { group: 'pillow', reason: 'Sleep comfort', priority: 'nice_to_have' },
    { group: 'storage', reason: 'Organize belongings', priority: 'nice_to_have' },
    { group: 'mug', reason: 'For tea/coffee', priority: 'nice_to_have' },
  ],
  study: [
    { group: 'study lamp', reason: 'Proper lighting for focus', priority: 'must_have' },
    { group: 'keyboard', reason: 'Typing for work/study', priority: 'must_have' },
    { group: 'mouse', reason: 'Navigation for work/study', priority: 'must_have' },
    { group: 'headset', reason: 'Calls and focus audio', priority: 'must_have' },
    { group: 'monitor', reason: 'Larger screen for productivity', priority: 'nice_to_have' },
    { group: 'desk', reason: 'Dedicated work surface', priority: 'nice_to_have' },
    { group: 'chair', reason: 'Ergonomic seating', priority: 'nice_to_have' },
    { group: 'extension board', reason: 'Power for devices', priority: 'nice_to_have' },
  ],
};

// ─── Helpers (matching primitives live in catalogMatch.ts) ─────────────────────

const expandGroupTerms = expandTerms;

function searchCatalog(group: ShoppingPlanGroup, products: any[]): any[] {
  return searchByLabel(group.group, products);
}

function relevanceScore(product: any, terms: string[]): number {
  return relevanceScoreForTerms(product, terms);
}

function scoreCandidate(
  product: any,
  terms: string[],
  budget: number,
  strategy: Strategy,
  signals?: HistorySignals
): number {
  const rel = relevanceScore(product, terms);
  if (rel === 0) return 0;

  const ratingScore = (product.rating / 5) * 2;                  // 0–2
  const reviewScore = Math.log10(product.numReviews + 1) / 3;    // 0–~1
  const valueScore = budget > 0 ? Math.max(0, 1 - product.price / budget) * 1.5 : 0.75;

  if (strategy === 'budget_saver') {
    const priceScore = budget > 0 ? Math.max(0, 1 - product.price / budget) * 3 : 1.5;
    return rel + (product.rating / 5) * 0.5 + priceScore;
  }

  if (strategy === 'personalized') {
    // Use real saved-cart history when available; otherwise fall back to demo prefs.
    const preferredCats = signals?.hasHistory ? signals.preferredCategories : new Set(DEMO_PREFERRED_CATEGORIES);
    const categoryBoost = preferredCats.has(product.category?.name ?? '') ? 1.5 : 0;
    const historyBoost = signals?.hasHistory && signals.savedProductIds.has(product.id) ? 1.0 : 0;
    const ratingBoost = product.rating >= DEMO_PREFERRED_MIN_RATING ? 0.5 : 0;
    return rel + ratingScore + reviewScore + valueScore + categoryBoost + historyBoost + ratingBoost;
  }

  // best_reviewed
  return rel + ratingScore + reviewScore + valueScore;
}

// ─── Deterministic budget parsing (does NOT rely on the LLM) ───────────────────

function extractAmount(lower: string): number | null {
  const patterns: RegExp[] = [
    /₹\s*(\d[\d,]*\.?\d*)\s*(k|lakh|lac)?/i,
    /(\d[\d,]*\.?\d*)\s*(k|lakh|lac)\b/i,
    /(?:under|below|within|max|upto|up to|less than|exactly|exact|budget of|budget|around|about|for|rs\.?|inr)\s*₹?\s*(\d[\d,]*\.?\d*)/i,
    /(\d[\d,]*\.?\d*)\s*(?:rupees|rs|inr)\b/i,
  ];
  for (const re of patterns) {
    const m = lower.match(re);
    if (m) {
      let amt = parseFloat(m[1].replace(/,/g, ''));
      const unit = (m[2] || '').toLowerCase();
      if (unit === 'k') amt *= 1000;
      else if (unit === 'lakh' || unit === 'lac') amt *= 100000;
      if (!isNaN(amt) && amt > 0) return amt;
    }
  }
  return null;
}

function inferBudget(lower: string): { amount: number; reason: string } {
  if (/movie|cinema|film/.test(lower))
    return { amount: 1500, reason: 'Inferred a modest budget suitable for movie-night snacks and comfort.' };
  if (/hostel|dorm/.test(lower))
    return { amount: 5000, reason: 'Inferred a typical hostel move-in essentials budget.' };
  if (/gaming|pc setup|\bpc\b|computer/.test(lower))
    return { amount: 40000, reason: 'Inferred a mid-range gaming setup budget.' };
  if (/wfh|work from home|study|office|desk/.test(lower))
    return { amount: 15000, reason: 'Inferred a work/study setup budget.' };
  return { amount: 5000, reason: 'Inferred a reasonable general budget from the request.' };
}

function parseBudget(
  prompt: string,
  providedBudget?: number
): { amount: number; mode: BudgetMode; type: 'user_provided' | 'inferred'; reason: string } {
  const lower = prompt.toLowerCase();
  const amountFromPrompt = extractAmount(lower);
  const amount = amountFromPrompt ?? providedBudget ?? null;

  if (amount && amount > 0) {
    let mode: BudgetMode;
    if (/exactly|exact target|precisely|exact\b/.test(lower)) {
      mode = 'exact_target';
    } else {
      // Per spec: a provided budget is treated as a maximum (cap) unless "exactly".
      mode = 'hard_cap';
    }
    return {
      amount,
      mode,
      type: 'user_provided',
      reason:
        mode === 'exact_target'
          ? 'User requested an exact target budget.'
          : 'User-provided budget treated as a maximum cap.',
    };
  }

  const inferred = inferBudget(lower);
  return { amount: inferred.amount, mode: 'flexible', type: 'inferred', reason: inferred.reason };
}

// ─── Deterministic intent / goal detection ─────────────────────────────────────

function detectIntentKey(lower: string): keyof typeof FALLBACK_PLANS | null {
  if (/gaming|pc setup|\bpc\b|computer/.test(lower)) return 'gaming';
  if (/movie|cinema|film/.test(lower)) return 'movie';
  if (/hostel|dorm/.test(lower)) return 'hostel';
  if (/wfh|work from home|study|office|desk/.test(lower)) return 'study';
  return null;
}

function deriveGoal(prompt: string, intentKey: string | null): string {
  switch (intentKey) {
    case 'gaming': return 'PC Gaming Setup';
    case 'movie': return 'Movie Night Essentials';
    case 'hostel': return 'Hostel Essentials';
    case 'study': return 'Study / Work Setup';
    default: return prompt;
  }
}

/**
 * Build a generic plan from prompt tokens + catalog, used when intent is unknown.
 * Creates category-style groups from prompt tokens that actually match products.
 * Never returns "general items".
 */
function genericPlan(lower: string, products: any[]): ShoppingPlanGroup[] {
  const tokens = lower
    .split(/[^a-z0-9]+/)
    .filter(t => t.length > 2 && !STOPWORDS.has(t));

  const groups: ShoppingPlanGroup[] = [];
  const seen = new Set<string>();

  for (const token of tokens) {
    if (seen.has(token)) continue;
    const probe: ShoppingPlanGroup = { group: token, reason: `Matches "${token}" in your request`, priority: 'must_have' };
    if (searchCatalog(probe, products).length > 0) {
      groups.push(probe);
      seen.add(token);
    }
  }

  // If nothing matched, surface distinct catalog categories as nice-to-have groups
  if (groups.length === 0) {
    const categories = [...new Set(products.map(p => p.category?.name).filter(Boolean))];
    for (const cat of categories.slice(0, 5)) {
      groups.push({ group: String(cat), reason: `Popular ${cat} products`, priority: 'nice_to_have' });
    }
  }

  return groups;
}

function deterministicPlan(lower: string, products: any[]): ShoppingPlanGroup[] {
  const intentKey = detectIntentKey(lower);
  if (intentKey) return FALLBACK_PLANS[intentKey];
  return genericPlan(lower, products);
}

/** A plan is "usable" only if at least one group resolves to a real catalog product. */
function planYieldsCandidates(plan: ShoppingPlanGroup[], products: any[]): boolean {
  return plan.some(g => searchCatalog(g, products).length > 0);
}

/** Detect vague/garbage AI plans (e.g. "general items"). */
function isVaguePlan(plan: ShoppingPlanGroup[]): boolean {
  if (!Array.isArray(plan) || plan.length === 0) return true;
  return plan.every(g => !g?.group || /general|item|misc|various|stuff/i.test(g.group));
}

// ─── Robust JSON extraction from LLM text ──────────────────────────────────────

function extractJson(text: string): any | null {
  let t = (text || '').replace(/```json/gi, '').replace(/```/g, '').trim();
  // direct parse
  try { return JSON.parse(t); } catch { /* continue */ }
  // slice between first { and last }
  const s = t.indexOf('{');
  const e = t.lastIndexOf('}');
  if (s !== -1 && e > s) {
    try { return JSON.parse(t.slice(s, e + 1)); } catch { /* continue */ }
  }
  return null;
}

// ─── Cart builder ───────────────────────────────────────────────────────────────

interface BuildCartOptions {
  strategy: Strategy;
  products: any[];
  shoppingPlan: ShoppingPlanGroup[];
  budgetAmount: number;
  detectedGoal: string;
  signals?: HistorySignals;
}

function buildCart(opts: BuildCartOptions): Omit<GeneratedCart, 'id'> {
  const { strategy, products, shoppingPlan, budgetAmount, detectedGoal, signals } = opts;

  const selectedItems: any[] = [];
  const selectedIds = new Set<number>();
  let runningTotal = 0;

  const mustHaveGroups = shoppingPlan.filter(g => g.priority === 'must_have');
  const niceToHaveGroups = shoppingPlan.filter(g => g.priority === 'nice_to_have');
  const orderedGroups = [...mustHaveGroups, ...niceToHaveGroups];

  const coveredGroups: string[] = [];
  const missingImportantItems: string[] = [];

  // Budget is ALWAYS a cap (never a spending target). Budget saver biases lower
  // by using 70% of the budget as a soft cap, relaxing to full budget only for
  // must-have groups that cannot otherwise fit.
  const softCap = strategy === 'budget_saver' ? budgetAmount * 0.70 : budgetAmount;

  for (const group of orderedGroups) {
    const terms = expandGroupTerms(group.group);
    const candidates = searchCatalog(group, products);

    if (candidates.length === 0) {
      if (group.priority === 'must_have') missingImportantItems.push(group.group);
      continue;
    }

    const scored = candidates
      .map(p => ({ product: p, score: scoreCandidate(p, terms, budgetAmount, strategy, signals) }))
      .filter(c => c.score > 0)
      .sort((a, b) => b.score - a.score);

    let picked = false;
    for (const { product } of scored) {
      if (selectedIds.has(product.id)) continue;

      const cap =
        strategy === 'budget_saver' && group.priority === 'must_have'
          ? budgetAmount         // relax soft cap for essential items
          : softCap;

      if (runningTotal + product.price > cap) continue;

      selectedItems.push(product);
      selectedIds.add(product.id);
      runningTotal += product.price;
      coveredGroups.push(group.group);
      picked = true;
      break;
    }

    if (!picked && group.priority === 'must_have') {
      missingImportantItems.push(group.group);
    }
  }

  // Validate: only real DB products, recompute subtotal from actual items.
  const productIdSet = new Set(products.map(p => p.id));
  const validatedItems = selectedItems.filter(p => productIdSet.has(p.id));
  const subtotal = validatedItems.reduce((sum, p) => sum + p.price, 0);

  const coveredMustHave = mustHaveGroups.filter(g => coveredGroups.includes(g.group)).length;
  const confidenceScore = mustHaveGroups.length > 0
    ? coveredMustHave / mustHaveGroups.length
    : (validatedItems.length > 0 ? 1 : 0);

  const strategyLabel =
    strategy === 'best_reviewed' ? 'Best Reviewed' :
    strategy === 'budget_saver'  ? 'Budget Saver' :
                                   'Personalized';

  const explanations: Record<Strategy, string> = {
    best_reviewed: `Top-rated picks covering ${coveredGroups.length} of your ${mustHaveGroups.length} must-have categories for ${detectedGoal}.`,
    budget_saver:  `Most affordable items covering your ${detectedGoal} essentials at the lowest overall cost.`,
    personalized:  signals?.hasHistory
      ? `Personalized from your saved-cart history — favouring ${[...signals.preferredCategories].slice(0, 3).join(', ') || 'your past picks'}.`
      : `Curated using demo preference signals (Gaming, Electronics) and highly-rated picks for ${detectedGoal}.`,
  };

  return {
    name: `${strategyLabel} Cart`,
    strategy,
    items: validatedItems.map(p => ({ ...p, quantity: 1 })) as CartItemWithProduct[],
    subtotal,
    budget: budgetAmount,
    budgetRemaining: Math.max(0, budgetAmount - subtotal),
    confidenceScore: Math.round(confidenceScore * 100) / 100,
    explanation: explanations[strategy],
    coveredGroups,
    missingImportantItems,
  };
}

// ─── Main agent function ───────────────────────────────────────────────────────

export async function runSmartCartAgent(
  prompt: string,
  budget?: number,
  ownerSessionId?: string,
  imageUrl?: string,
  hints?: VisualPlanHints
): Promise<SmartCartResponse> {

  const lower = prompt.toLowerCase();
  console.log('\n[SmartCart] ── New request ───────────────────────────────');
  console.log('[SmartCart] prompt:', prompt);

  // ── Step 1: Deterministic budget parsing (code, not LLM) ──────────────────
  const parsedBudget = parseBudget(prompt, budget);
  let budgetAmount = parsedBudget.amount;
  let budgetMode = parsedBudget.mode;
  let budgetType = parsedBudget.type;
  let budgetReason = parsedBudget.reason;

  // Visual flow can override the inferred budget (unless the user supplied one,
  // which parseBudget already treats as a hard cap).
  if (hints?.budgetAmount && hints.budgetAmount > 0 && parsedBudget.type === 'inferred') {
    budgetAmount = hints.budgetAmount;
    budgetMode = hints.budgetMode ?? 'flexible';
    budgetType = hints.budgetType ?? 'inferred';
    budgetReason = hints.budgetReason ?? budgetReason;
  }
  console.log(`[SmartCart] budget: ₹${budgetAmount} | mode: ${budgetMode} | type: ${budgetType}`);

  // ── Step 2: Load catalog ──────────────────────────────────────────────────
  const products = await prisma.product.findMany({ include: { category: true } });
  console.log(`[SmartCart] products loaded: ${products.length}`);

  // ── Step 2b: Personalization signals from saved-cart history ───────────────
  const historySignals: HistorySignals = {
    hasHistory: false,
    preferredCategories: new Set<string>(),
    savedProductIds: new Set<number>(),
  };
  if (ownerSessionId) {
    try {
      const saved = await prisma.smartCart.findMany({
        where: { ownerSessionId },
        include: { items: true },
      });
      const prodById = new Map(products.map((p) => [p.id, p]));
      for (const c of saved) {
        for (const it of c.items) {
          historySignals.savedProductIds.add(it.productId);
          const catName = (prodById.get(it.productId) as any)?.category?.name;
          if (catName) historySignals.preferredCategories.add(catName);
        }
      }
      historySignals.hasHistory = historySignals.savedProductIds.size > 0;
      console.log(
        `[SmartCart] history: ${historySignals.savedProductIds.size} saved items` +
        ` | preferred categories: ${[...historySignals.preferredCategories].join(', ') || 'none'}`
      );
    } catch (e: any) {
      console.warn('[SmartCart] could not load saved-cart history:', e?.message || e);
    }
  }

  // ── Step 3: Plan (visual hints → AI primary → deterministic fallback) ─────
  const intentKey = detectIntentKey(lower);
  let detectedGoal = deriveGoal(prompt, intentKey);
  let shoppingPlan: ShoppingPlanGroup[] = [];
  let planSource: 'ai' | 'deterministic' | 'visual' = 'deterministic';

  // Visual SmartCart supplies a ready-made plan from image object detection.
  // When present, use it directly and skip the AI/text planning call entirely.
  if (hints?.shoppingPlan && hints.shoppingPlan.length > 0) {
    shoppingPlan = hints.shoppingPlan;
    planSource = 'visual';
    if (hints.detectedGoal && hints.detectedGoal.trim()) {
      detectedGoal = hints.detectedGoal.trim();
    }
  }

  if (shoppingPlan.length === 0 && products.length > 0 && process.env.GEMINI_API_KEY) {
    const catalogSummary = products.map(p => ({
      id: p.id, name: p.name, price: p.price,
      category: (p as any).category?.name ?? '', rating: p.rating, numReviews: p.numReviews,
    }));

    const basePrompt = `You are SmartCart AI — an expert agentic shopping planner for Amazon India.

USER REQUEST: "${prompt}"
BUDGET: ₹${budgetAmount} (${budgetMode})

PRODUCT CATALOG (id, name, price, category, rating, numReviews):
${JSON.stringify(catalogSummary)}

YOUR TASK:
1. Detect the shopping GOAL (a short human-readable label). For images, correctly identify the CORE IDEA.
2. Break the goal into a shopping plan: concrete product GROUPS the user needs.
   - Each group: { "group": short product-type label (e.g. "monitor", "snacks"), "reason": why it fits, "priority": "must_have" | "nice_to_have" }
   - Use concrete product-type words that could match real catalog products.
   - NEVER use vague labels like "general items", "miscellaneous", or "various".
   - CRITICAL: Do NOT hallucinate or add any outlier products unrelated to the core goal.
   - Only include groups strictly relevant to the goal. Do NOT pad with unrelated items.

Return ONLY valid JSON (no markdown, no prose):
{
  "detectedGoal": string,
  "shoppingPlan": [ { "group": string, "reason": string, "priority": "must_have" | "nice_to_have" } ]
}`;

    try {
      let contents: any = basePrompt;
      
      if (imageUrl) {
        const imageResp = await fetch(imageUrl);
        const arrayBuffer = await imageResp.arrayBuffer();
        const base64Data = Buffer.from(arrayBuffer).toString('base64');
        
        contents = [
          {
            inlineData: {
              mimeType: imageResp.headers.get('content-type') || 'image/jpeg',
              data: base64Data
            }
          },
          `Look at this image to understand the user's implicit shopping goal.\n\n` + basePrompt
        ];
      }

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents,
      });
      const raw = response.text || '';
      const parsed = extractJson(raw);

      if (!parsed) {
        console.warn('[SmartCart] AI planning: could not parse JSON. Raw text follows:');
        console.warn(raw.slice(0, 500));
      } else {
        const aiPlan: ShoppingPlanGroup[] = Array.isArray(parsed.shoppingPlan) ? parsed.shoppingPlan : [];
        if (isVaguePlan(aiPlan) || !planYieldsCandidates(aiPlan, products)) {
          console.warn('[SmartCart] AI plan vague or yielded no catalog candidates — using deterministic planner.');
        } else {
          shoppingPlan = aiPlan;
          planSource = 'ai';
          if (typeof parsed.detectedGoal === 'string' && parsed.detectedGoal.trim()) {
            detectedGoal = parsed.detectedGoal.trim();
          }
        }
      }
    } catch (err: any) {
      console.warn('[SmartCart] AI planning call failed:', err?.message || err);
    }
  } else if (!process.env.GEMINI_API_KEY) {
    console.warn('[SmartCart] GEMINI_API_KEY not set — using deterministic planner.');
  }

  // Fallback / safety net: deterministic plan
  if (shoppingPlan.length === 0) {
    shoppingPlan = deterministicPlan(lower, products);
    planSource = 'deterministic';
  }

  console.log(`[SmartCart] detectedGoal: ${detectedGoal} | planSource: ${planSource}`);
  console.log('[SmartCart] shoppingPlan groups:', shoppingPlan.map(g => `${g.group}(${g.priority})`).join(', '));

  // Candidate count per group (debug)
  for (const g of shoppingPlan) {
    console.log(`[SmartCart]   group "${g.group}" → ${searchCatalog(g, products).length} candidates`);
  }

  // ── Step 4: Build three carts ─────────────────────────────────────────────
  const cartBase = { products, shoppingPlan, budgetAmount, detectedGoal };
  const personalizedData = buildCart({ ...cartBase, strategy: 'personalized', signals: historySignals });
  const bestReviewedData = buildCart({ ...cartBase, strategy: 'best_reviewed' });
  const budgetSaverData  = buildCart({ ...cartBase, strategy: 'budget_saver' });

  // ── Step 4.5: Cross-Verification (Anti-Hallucination & Duplicate Removal) ─
  if (process.env.GEMINI_API_KEY) {
    const allUniqueItems = new Map<number, any>();
    [personalizedData, bestReviewedData, budgetSaverData].forEach(cart => {
      cart.items.forEach(item => allUniqueItems.set(item.id, item));
    });

    if (allUniqueItems.size > 0) {
      const itemsList = Array.from(allUniqueItems.values()).map(p => ({ id: p.id, name: p.name, category: (p as any).category?.name || '' }));
      const verifyPrompt = `You are a strict QA bot for Amazon SmartCart. The user's core goal is: "${detectedGoal}".
Here is a list of candidate items for their carts:
${JSON.stringify(itemsList)}

YOUR TASK:
Identify items that should be REMOVED because they are:
1. OUTLIERS / UNRELATED to the core goal "${detectedGoal}".
2. DUPLICATES of purpose (e.g., if there are multiple laptops or multiple keyboards, keep only the best/most relevant one and remove the others, unless the goal explicitly requires multiple).

Return ONLY a JSON array of item IDs to remove:
[id1, id2, ...]
If all items are perfectly related and there are no duplicates of purpose, return an empty array: []`;

      try {
        const verifyResp = await ai.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: verifyPrompt,
        });
        const idsToRemove = extractJson(verifyResp.text || '') || [];
        if (Array.isArray(idsToRemove) && idsToRemove.length > 0) {
           const removeSet = new Set(idsToRemove.map(id => Number(id)));
           if (removeSet.size > 0) console.log(`[SmartCart] Cross-verification removed ${removeSet.size} outlier/duplicate items.`);
           [personalizedData, bestReviewedData, budgetSaverData].forEach(cart => {
             cart.items = cart.items.filter((item: any) => !removeSet.has(item.id));
             cart.subtotal = cart.items.reduce((sum: number, item: any) => sum + item.price, 0);
             cart.budgetRemaining = Math.max(0, cart.budget - cart.subtotal);
           });
        }
      } catch (err: any) {
        console.warn('[SmartCart] Cross-verification failed:', err?.message || err);
      }
    }
  }

  const ts = Date.now();
  const generatedCarts: GeneratedCart[] = [
    { id: `cart_personalized_${ts}`,  ...personalizedData },
    { id: `cart_best_reviewed_${ts}`, ...bestReviewedData },
    { id: `cart_budget_saver_${ts}`,  ...budgetSaverData },
  ];

  console.log('[SmartCart] cart item counts:',
    `personalized=${personalizedData.items.length}`,
    `best_reviewed=${bestReviewedData.items.length}`,
    `budget_saver=${budgetSaverData.items.length}`);

  // ── Step 5: Validation & warnings ─────────────────────────────────────────
  const warnings: string[] = [];

  // missingCatalogNeeds: plan groups with zero candidates anywhere in catalog
  const missingCatalogNeeds: string[] = [];
  for (const group of shoppingPlan) {
    if (searchCatalog(group, products).length === 0 && !missingCatalogNeeds.includes(group.group)) {
      missingCatalogNeeds.push(group.group);
    }
  }

  const allEmpty = generatedCarts.every(c => c.items.length === 0);
  if (allEmpty) {
    if (products.length === 0) {
      warnings.push('The product catalog is empty. Run the seed script (npm run seed) to populate products.');
    } else if (planSource === 'deterministic' && !process.env.GEMINI_API_KEY) {
      warnings.push('AI planning is unavailable (GEMINI_API_KEY not set) and no catalog products matched the planned categories.');
    } else {
      warnings.push('No catalog products matched the planned categories. Try broadening your query or run npm run seed:more to add more products.');
    }
  }

  const uniqueMissingImportant = [...new Set([
    ...personalizedData.missingImportantItems,
    ...bestReviewedData.missingImportantItems,
    ...budgetSaverData.missingImportantItems,
  ])];
  if (uniqueMissingImportant.length > 0) {
    warnings.push(`Some must-have items were not available within budget: ${uniqueMissingImportant.join(', ')}.`);
  }

  console.log('[SmartCart] warnings:', warnings.length ? warnings.join(' | ') : 'none');
  console.log('[SmartCart] ──────────────────────────────────────────────────\n');

  return {
    originalPrompt: prompt,
    detectedGoal,
    budget: budgetAmount,
    budgetType,
    budgetMode,
    budgetReason,
    shoppingPlan,
    generatedCarts,
    missingCatalogNeeds,
    reasoningSummary: `Planned "${detectedGoal}" into ${shoppingPlan.length} product groups and generated 3 cart options (Personalized, Best Reviewed, Budget Saver) within a ₹${budgetAmount.toLocaleString()} ${budgetMode === 'hard_cap' ? 'cap' : budgetMode === 'exact_target' ? 'target' : 'flexible'} budget.`,
    warnings,
    visualAnalysis: hints?.visualAnalysis,
  };
}
