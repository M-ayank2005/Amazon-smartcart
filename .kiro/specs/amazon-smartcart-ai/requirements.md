# Amazon SmartCart AI — Requirements

## Phase 1: SmartAI Mode Gating

### R1 — Search Mode Mutual Exclusivity
- When `✨ AI Smart` is selected in the Navbar category selector, the search bar submits to the AI agent endpoint.
- When any other category is selected (All, Electronics, Gaming, Home & Kitchen, etc.), the search bar calls `GET /api/products?search=<query>[&categoryId=<id>]` and displays results inline on the page — no AI endpoint is called.
- The two modes must never overlap: normal mode must never call `/api/ai/*`.

### R2 — Visible Mode Indicator
- The search bar must clearly indicate which mode is active (e.g., placeholder text, a badge, or icon treatment).
- On small screens the indicator may collapse to a compact form but must remain visible.

### R3 — Empty Prompt Guard
- Submitting an empty or whitespace-only prompt in SmartAI mode is blocked at the frontend (no request is sent).
- The backend `POST /api/ai/smart-carts` returns HTTP 400 `{ error: "Prompt is required" }` for missing or empty prompt.

### R4 — Normal Search Result Display
- Normal mode search results are shown in the page as a filtered product grid.
- The existing `Today's Deals` and `Trending Products` sections collapse or hide while search results are displayed, and reappear when the search query is cleared.

### R5 — Preserve Existing Features
- Visual search, AI comparison modal, sidebar cart, squad cart, and occasion buttons on the homepage continue to work exactly as before.
- Occasion template buttons always use the existing `optimize-cart` endpoint (they are not SmartAI mode).

---

## Phase 2: AI Agent Endpoint — `POST /api/ai/smart-carts`

### R6 — Endpoint Contract
Input:
```json
{ "prompt": string, "userId": number (optional), "budget": number (optional) }
```
Output: structured JSON matching the SmartCart response schema defined in the master spec.

### R7 — Intent Understanding
- Parse the prompt to detect shopping goal.
- Extract budget if stated; otherwise infer a realistic average budget from the goal type.
- Detect budget mode: `hard_cap` / `exact_target` / `flexible`.
- Do not default every query to ₹50,000.

### R8 — Budget Reasoning
- Hard cap: stay strictly within the stated amount.
- Exact target: try to get close to the stated amount.
- Flexible/inferred: maximise usefulness without wasteful overspending.
- Budget is not a spending target; the agent should not pad a cart just to fill the budget.

### R9 — Shopping Plan Generation
- Break the goal into required product groups with `priority: "must_have" | "nice_to_have"`.
- Only include product groups that are relevant to the goal.
- Do not add unrelated expensive items just because they fit a loose theme.

### R10 — Catalog-Only Products
- Only select products that exist in the database.
- No hallucinated products. If a needed item type is absent from the catalog, list it in `missingCatalogNeeds`.

### R11 — Candidate Scoring
Score each candidate on: relevance, rating, numReviews, value-for-money, price fit.
Use scored candidates as input to cart generation (code-side, not AI-side).

### R12 — Single Optimised Cart Response (Phase 2 scope)
For Phase 2, the endpoint returns a single optimised cart (Best Reviewed strategy).
The response must still use the full structured schema so Phase 3 (multiple carts) can extend it without breaking clients.

### R13 — Self-Validation
Before responding, the agent verifies:
- All selected products exist in the database.
- Cart total is within budget when budget mode is `hard_cap`.
- Required (`must_have`) groups are covered where catalog allows.
- No duplicate products.

### R14 — Warnings
Return `warnings[]` describing: budget overruns, missing required groups, low catalog coverage, etc.

### R15 — Preserve Existing AI Routes
`/api/ai/optimize-cart`, `/api/ai/visual-search`, `/api/ai/compare` must continue to work unchanged.
