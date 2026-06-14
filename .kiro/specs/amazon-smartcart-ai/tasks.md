# Implementation Plan: Amazon SmartCart AI — Phase 1 & Phase 2

## Overview
Implement Phase 1 (SmartAI mode gating) and Phase 2 (agentic smart-cart endpoint) for Amazon SmartCart AI. All existing features (visual search, comparison modal, sidebar cart, squad cart, occasion buttons) must be preserved unchanged.

## Tasks

- [x] 1. Create SearchContext for shared search state
  - Create `frontend/src/context/SearchContext.tsx`
  - Export `SearchProvider` component and `useSearch` hook
  - State: `searchResults: Product[] | null`, `smartCartResponse: SmartCartResponse | null`, `isSearching: boolean`, `searchQuery: string`
  - Actions: `setSearchResults`, `setSmartCartResponse`, `setIsSearching`, `setSearchQuery`, `clearSearch`
  - Define and export `SmartCartResponse`, `GeneratedCart`, `ShoppingPlanGroup`, `CartItemWithProduct` TypeScript types matching the full schema in design.md
  - Use React context + useState pattern matching the existing CartContext pattern

- [x] 2. Add SearchProvider to Providers.tsx
  - Import `SearchProvider` from `../context/SearchContext`
  - Wrap children with `<SearchProvider>` inside the existing `Providers.tsx` component (nest it alongside `CartProvider`)
  - No other changes to this file

- [x] 3. Update Navbar to use SearchContext and split search modes
  - Import and use `useSearch` from `SearchContext`
  - Derive `searchMode`: `'ai'` when `selectedCategory === '✨ AI Smart'`, else `'normal'`
  - Replace the existing `handleSmartSearch` with a unified `handleSearch` function:
    - Normal mode: block empty query; call `GET http://localhost:5000/api/products?search=<prompt>`; call `setSearchResults(data)` and `setSearchQuery(prompt)`; never call any `/api/ai/*` endpoint
    - AI mode: block empty prompt (early return); extract budget from natural language as before; call `POST http://localhost:5000/api/ai/smart-carts { prompt, budget }`; call `setSmartCartResponse(data)` and `setSearchQuery(prompt)`
  - Call `clearSearch()` when the user switches categories
  - Keep all existing visual UI: logo, deliver-to, category dropdown, search input, right nav, sub-nav — no visual changes
  - Keep `isLoading` state and spinner during fetch
  - Keep the existing `isAI` placeholder text logic

- [x] 4. Update page.tsx to conditionally render search results
  - Import and use `useSearch` from `SearchContext`
  - When `smartCartResponse !== null`: render `<SmartCartResults />` component instead of the homepage body
  - When `searchResults !== null`: render a filtered product grid with heading `Search results for "<query>"`, hiding hero, category panels, AI banner, and product scroll/grid sections
  - When neither is set: render existing homepage exactly as-is (no changes to hero, panels, occasions, product grid)
  - Add a "← Back" / "Clear search" button at the top of each results view that calls `clearSearch()`
  - The `handleAutoBuild` function and occasion template buttons remain unchanged; they still call `optimize-cart` directly and still use `setCart` from CartContext

- [x] 5. Create SmartCartResults component
  - Create `frontend/src/components/SmartCartResults.tsx`
  - Read data from `useSearch()` context (`smartCartResponse`)
  - Display: detected goal, budget with currency, budgetMode label, confidence score as percentage, strategy name, explanation paragraph
  - Display `shoppingPlan` groups as small coloured pills (must_have = orange, nice_to_have = gray)
  - Display `reasoningSummary` in a highlighted box
  - Render product cards for items in `generatedCarts[0].items` using the same card markup and Tailwind classes as the existing product grid in `page.tsx` (border, hover shadow, star rating, price, Add to Cart button, AI Compare button)
  - "Add all to cart" button: calls `setCart(items.map(i => ({ ...i, quantity: 1 })))` from CartContext and opens sidebar
  - Show `missingCatalogNeeds` as an info box if array is non-empty
  - Show `warnings` as a yellow warning box if array is non-empty
  - "Back to browsing" button at top calls `clearSearch()` from SearchContext
  - Use existing design tokens: `#0F1111`, `#FF9900`, `#FFD814`, `#232F3E`, `#007185`, `#CC0C39`, Tailwind classes matching the rest of the app

- [x] 6. Create smartCartAgent.ts backend helper
  - Create `backend/lib/smartCartAgent.ts`
  - Export async function `runSmartCartAgent(prompt: string, userId?: number, budget?: number): Promise<SmartCartResponse>`
  - Step 1: validate prompt (return error shape if empty)
  - Step 2: load full product catalog from Prisma including category name
  - Step 3: call Gemini 2.5 Flash with a prompt asking for JSON only: `{ detectedGoal, budget, budgetType, budgetMode, budgetReason, shoppingPlan[] }`. Budget inference rules: "movie night" ≈ ₹400-1200, "hostel essentials" ≈ ₹3000-7000, "pc gaming setup" ≈ ₹30000-60000. Parse response; use safe fallback on parse failure
  - Step 4: for each shopping plan group, find candidate products by case-insensitive keyword matching of group name against product name + description + category name; score each: `relevance(0-3) + rating/5*2 + log10(numReviews+1)/3 + valueScore(price fit)`
  - Step 5: select best-scored product per group within budget constraints; must_have groups always attempted; nice_to_have only if budget allows; no duplicate product IDs
  - Step 6: self-validate — confirm product IDs exist, check budget constraint for hard_cap, build missingCatalogNeeds and warnings arrays
  - Step 7: build and return SmartCartResponse with one cart (strategy: 'best_reviewed'), confidenceScore = fraction of must_have groups covered
  - Define TypeScript interfaces for SmartCartResponse, GeneratedCart, ShoppingPlanGroup at top of file

- [x] 7. Add POST /api/ai/smart-carts route to ai.ts
  - Add new route handler in `backend/routes/ai.ts` (after existing routes, before `export default router`)
  - Handler: `router.post('/smart-carts', async (req, res) => { ... })`
  - Immediately return 400 `{ error: 'Prompt is required' }` if `req.body.prompt` is falsy or `.trim() === ''`
  - Import and call `runSmartCartAgent(prompt, userId, budget)` from `../lib/smartCartAgent`
  - Return 200 with the SmartCartResponse on success
  - Return 500 `{ error: 'Failed to generate smart cart' }` on caught exception
  - Do not modify or remove existing `/optimize-cart`, `/visual-search`, `/compare` routes

- [x] 8. TypeScript build verification
  - Run `npx tsc --noEmit` in the backend directory and fix any TypeScript errors
  - Run `npx tsc --noEmit` in the frontend directory and fix any TypeScript errors
  - Ensure no existing types are broken
  - Confirm the backend compiles cleanly before declaring this task done

## Task Dependency Graph

```json
{
  "waves": [
    { "wave": 1, "tasks": [1, 6] },
    { "wave": 2, "tasks": [2, 7] },
    { "wave": 3, "tasks": [3, 5] },
    { "wave": 4, "tasks": [4] },
    { "wave": 5, "tasks": [8] }
  ],
  "dependencies": {
    "2": [1],
    "3": [2],
    "4": [3, 5],
    "5": [1],
    "7": [6],
    "8": [4, 7]
  }
}
```

## Notes
- Tasks 1-5 are frontend; Tasks 6-7 are backend; Task 8 is verification.
- Tasks 1, 6 have no dependencies and can start in parallel.
- Task 8 depends on all other tasks.
- Preserve all existing behaviour: visual search, comparison modal, sidebar cart, squad cart, occasion template buttons.
