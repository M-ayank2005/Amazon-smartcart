# Amazon SmartCart AI — Design

## Architecture Overview

```
Frontend (Next.js 15 + React 19 + Tailwind 4)
  └── Navbar.tsx          ← mode-aware search (SmartAI vs normal)
  └── SmartCartResults.tsx ← NEW: renders smart-cart response
  └── page.tsx            ← adds normal search result state
  └── CartContext.tsx     ← unchanged

Backend (Express 5 + Prisma + Gemini 2.5 Flash)
  └── routes/ai.ts        ← add POST /api/ai/smart-carts
  └── routes/products.ts  ← unchanged
  └── lib/smartCartAgent.ts ← NEW: agentic logic
```

---

## Phase 1: Mode Gating

### Navbar changes

**State additions:**
- `searchMode: 'ai' | 'normal'` — derived from `selectedCategory` (`✨ AI Smart` → `'ai'`, else `'normal'`)

**Search handler split:**
```
handleSearch()
  if searchMode === 'ai' → POST /api/ai/smart-carts → show SmartCartResults
  else                   → GET /api/products?search=&categoryId= → pass results up to page
```

**Communication pattern:**
- Navbar fires a custom event or calls a prop callback to pass normal-search results to `page.tsx`.
- Use a URL-search-param approach OR a shared context. Simplest: add `onNormalSearchResults` prop from page → navbar, or lift state into a `SearchContext`.
- Chosen approach: add `onSearchResults` and `onSmartCartResult` callbacks as props passed from `page.tsx` to `Navbar` via a shared context (`SearchContext`).

**Mode indicator:**
- Placeholder text already differs. Add a small pill badge below/beside the search bar on small screens when SmartAI is active.

### page.tsx changes

**State additions:**
- `searchResults: Product[] | null` — non-null when normal search is active
- `smartCartResponse: SmartCartResponse | null` — non-null when SmartAI returns

**Render logic:**
```
if smartCartResponse → show <SmartCartResults>
else if searchResults !== null → show filtered product grid (replaces Today's Deals + Trending)
else → show normal homepage (hero, panels, deals, trending)
```

---

## Phase 2: Smart Cart Endpoint

### Backend: `POST /api/ai/smart-carts`

**File:** `backend/routes/ai.ts` — add new route handler.
**Helper module:** `backend/lib/smartCartAgent.ts`

#### Flow

```
1. Validate prompt (400 if empty)
2. Load full product catalog from DB (with categories)
3. Call Gemini: intent extraction + shopping plan
   Input: prompt + catalog summary
   Output: { detectedGoal, budget, budgetType, budgetMode, budgetReason, shoppingPlan[] }
4. [Code] Score products against shopping plan groups
   - For each group, find candidate products by keyword/category match
   - Score: relevance (keyword match) + rating (0-5) + reviews (log-normalised) + value score
5. [Code] Select best product per group within budget
   - must_have groups: always try to fill
   - nice_to_have: fill only if budget allows
   - Track running total
6. Self-validation (code):
   - Verify all selected IDs exist in catalog
   - Check budget constraint
   - Collect missingCatalogNeeds
7. Build response JSON
8. Return
```

#### Gemini prompt design (Phase 2)

System instruction:
```
You are SmartCart AI — an expert agentic shopping planner.
Given a user shopping prompt and a product catalog, you must:
1. Detect the shopping goal
2. Extract or infer budget
3. Break the goal into required product groups

Return ONLY valid JSON. No markdown. No chain-of-thought.
Schema: { detectedGoal, budget, budgetType, budgetMode, budgetReason, shoppingPlan[] }
```

The LLM does planning only. All product selection, scoring, and validation is done in TypeScript code.

#### Scoring algorithm

```typescript
function scoreProduct(product, group, budget): number {
  const relevance = keywordMatch(product, group.name) // 0-3
  const ratingScore = product.rating / 5 * 2          // 0-2
  const reviewScore = Math.log10(product.numReviews + 1) / 3 // 0-~1
  const valueScore = budget > 0 
    ? Math.max(0, 1 - product.price / budget) * 2     // 0-2
    : 1
  return relevance + ratingScore + reviewScore + valueScore
}
```

#### Response schema (full, Phase 2 returns single cart in array)

```typescript
interface SmartCartResponse {
  originalPrompt: string
  detectedGoal: string
  budget: number
  budgetType: 'user_provided' | 'inferred'
  budgetMode: 'hard_cap' | 'exact_target' | 'flexible'
  budgetReason: string
  shoppingPlan: ShoppingPlanGroup[]
  generatedCarts: GeneratedCart[]
  missingCatalogNeeds: string[]
  reasoningSummary: string
  warnings: string[]
}

interface GeneratedCart {
  id: string
  name: string
  strategy: 'best_reviewed' | 'budget_saver' | 'personalized'
  items: CartItemWithProduct[]
  subtotal: number
  budget: number
  budgetRemaining: number
  confidenceScore: number
  explanation: string
  coveredGroups: string[]
  missingImportantItems: string[]
}
```

---

## Phase 2: Frontend — SmartCartResults component

**New file:** `frontend/src/components/SmartCartResults.tsx`

Renders when `smartCartResponse` is set in page context.

Layout:
```
[Back to browsing] button
┌─────────────────────────────────────────┐
│ Goal: "PC gaming setup"    Budget: ₹40k  │
│ Strategy: Best Reviewed                  │
│ Confidence: 87%                          │
│ Summary paragraph                        │
└─────────────────────────────────────────┘
[Product cards × N]  ← same card style as existing
[Add all to cart]    ← calls setCart()
[Warnings if any]
[Missing items if any]
```

Uses existing product card markup from `page.tsx` to keep visual consistency.

---

## Data Flow Diagram

```
User types "gaming setup under 30k" with ✨ AI Smart selected
  → Navbar.handleSearch()
  → POST /api/ai/smart-carts { prompt, budget: 30000 }
  → backend: Gemini plans → code scores → code selects
  → { generatedCarts: [{ items: [...] }] }
  → SearchContext.setSmartCartResponse(data)
  → page.tsx renders <SmartCartResults>
  → User clicks "Add all to cart" → CartContext.setCart(items)
  → SidebarCart opens

User types "keyboard" with "Electronics" selected
  → Navbar.handleSearch()
  → GET /api/products?search=keyboard
  → SearchContext.setSearchResults(products)
  → page.tsx shows filtered grid, hides hero/deals/trending
```

---

## Files Changed

### New files
- `backend/lib/smartCartAgent.ts` — agentic planning + scoring logic
- `frontend/src/components/SmartCartResults.tsx` — result display
- `frontend/src/context/SearchContext.tsx` — search state shared between Navbar and page

### Modified files
- `backend/routes/ai.ts` — add `POST /api/ai/smart-carts` route
- `frontend/src/components/Navbar.tsx` — mode-aware search handler
- `frontend/src/app/page.tsx` — consume SearchContext, conditional rendering
- `frontend/src/components/Providers.tsx` — add SearchProvider

### Unchanged files
- `CartContext.tsx`, `SidebarCart.tsx`, `VisualSearchModal.tsx`, `ComparisonModal.tsx`, `ProductImage.tsx`, `Footer.tsx`, `squad-cart/page.tsx`, `layout.tsx`, all backend route files except ai.ts
