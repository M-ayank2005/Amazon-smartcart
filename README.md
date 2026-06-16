# Amazon SmartCart AI

**Next-generation conversational and visual commerce powered by AI.**

## Overview

Amazon SmartCart AI is an AI-driven shopping platform that helps users discover, curate, save, share, and purchase products through natural language, visual search, and cart intelligence. It turns prompts such as "build a gaming setup under INR 50,000" and user-provided images into catalog-grounded SmartCart options. At checkout, it acts as a shopping companion by checking whether the cart is missing practical companion products, such as a display cable for a monitor.

The project is implemented as a Next.js frontend, a TypeScript Express backend, a PostgreSQL database managed through Prisma, and AI workflows powered by Google Gemini.

## Key Features

- **Natural Language SmartCart Generation:** Convert free-form shopping goals into curated, ready-to-buy carts.
- **Visual SmartCart Generation:** Upload a photo, capture an image, or provide an image URL. The AI detects shoppable objects and maps them to the product catalog.
- **AI Cart Health Analysis:** Analyze checkout carts and suggest missing companion products.
- **Multiple Cart Strategies:** Generate "Personalized", "Best Reviewed", and "Budget Saver" cart options.
- **Editable Generated Carts:** Replace generated items with catalog-grounded alternatives.
- **Saved and Shareable SmartCarts:** Save generated carts and share them through generated links.
- **SquadCart Collaborative Shopping:** Create shared carts with share codes, voting, and owner-controlled cart resolution.
- **AI Product Insights and Comparison:** Generate pros, cons, verdicts, alternatives, and side-by-side comparisons.
- **Complete E-commerce Flow:** Authentication, product browsing, checkout, orders, addresses, and recommendations from order history.

## Implemented Architecture

```mermaid
flowchart TD
    User[User Browser] --> FE[Next.js Frontend]
    FE --> Context[React Context Stores]

    Context --> PublicAPI[Public Express Routes]
    Context --> ProtectedAPI[Protected Express Routes]
    ProtectedAPI --> Auth[JWT Auth Middleware]

    PublicAPI --> Products[Products API]
    PublicAPI --> AIRoutes[AI Routes]
    PublicAPI --> SmartCartRoutes[SmartCart Save/Share API]

    Auth --> Orders[Orders API]
    Auth --> Addresses[Addresses API]
    Auth --> SquadCarts[SquadCart API]
    Auth --> Recommendations[Order History Recommendations]

    AIRoutes --> SmartAgent[SmartCart Agent]
    AIRoutes --> VisualAgent[Visual SmartCart Agent]
    AIRoutes --> HealthAgent[Cart Health Agent]
    AIRoutes --> CompareAgent[Product Insights / Compare / Alternatives]

    SmartAgent --> Gemini[Google Gemini]
    VisualAgent --> Gemini
    HealthAgent --> Gemini
    CompareAgent --> Gemini

    SmartAgent --> Catalog[Catalog Match and Grounding]
    VisualAgent --> Catalog
    HealthAgent --> Catalog
    CompareAgent --> Catalog

    Products --> Prisma[Prisma ORM]
    SmartCartRoutes --> Prisma
    SquadCarts --> Prisma
    Orders --> Prisma
    Addresses --> Prisma
    Recommendations --> Prisma
    Catalog --> Prisma

    Prisma --> Postgres[(PostgreSQL)]
```

### Core Flows

1. **Natural Language SmartCart:** The frontend sends a prompt and optional budget. The SmartCart Agent plans product groups, grounds them against the catalog, and returns real database products.
2. **Visual SmartCart:** The user provides an image through upload, camera, or URL. The Visual SmartCart Agent detects shoppable objects, estimates budget context, maps objects to catalog products, and reuses the SmartCart generation pipeline.
3. **Cart Health:** Checkout items are sent to the backend. The Cart Health Agent analyzes practical missing companions and validates all suggestions against the catalog.
4. **Saved SmartCarts and SquadCarts:** REST APIs persist saved carts, share codes, collaborative carts, votes, and checkout/order state through Prisma and PostgreSQL.

## Production Scale Reference Architecture

The current repository is a local/hackathon implementation. The diagram below shows a production reference architecture for evolving the same feature set toward **100,000 requests/minute** across browsing, cart operations, AI workflows, checkout, and collaborative shopping.

100,000 requests/minute is approximately **1,667 requests/second**. Actual capacity depends on cloud sizing, database tuning, cache hit rate, AI vendor quotas, image size, model latency, and benchmark results. The architecture below is a scaling plan, not a claim that the local single-process setup already reaches that throughput.

```mermaid
flowchart TD
    Users[Web and Mobile Users] --> DNS[DNS + Global Traffic Manager]
    DNS --> CDN[CDN / Edge Cache]
    CDN --> WAF[WAF + Bot Protection + Rate Limits]
    WAF --> FE[Next.js Frontend on Edge / Autoscaled Web Tier]
    FE --> APIGW[API Gateway / Load Balancer]

    APIGW --> ProductSvc[Product Catalog Service]
    APIGW --> CartSvc[Cart and SmartCart Service]
    APIGW --> SquadSvc[SquadCart Collaboration Service]
    APIGW --> OrderSvc[Checkout and Orders Service]
    APIGW --> AuthSvc[Auth Service]
    APIGW --> AISvc[AI Orchestration API]

    ProductSvc --> ProductCache[(Redis Product Cache)]
    ProductSvc --> Search[(Search Index / OpenSearch)]
    ProductSvc --> ReadReplica[(PostgreSQL Read Replicas)]

    AuthSvc --> SessionCache[(Redis Sessions / Token Metadata)]
    CartSvc --> CartCache[(Redis Cart Cache)]
    SquadSvc --> CartCache
    OrderSvc --> PrimaryDB[(PostgreSQL Primary)]
    CartSvc --> PrimaryDB
    SquadSvc --> PrimaryDB
    AuthSvc --> PrimaryDB
    PrimaryDB --> ReadReplica

    AISvc --> AIQueue[Queue / Stream for AI Jobs]
    AISvc --> AICache[(Redis AI Response Cache)]

    AIQueue --> TextWorkers[Autoscaled SmartCart Workers]
    AIQueue --> VisionWorkers[Autoscaled Visual Search Workers]
    AIQueue --> HealthWorkers[Autoscaled Cart Health Workers]

    VisionWorkers --> ObjectStore[(Object Storage for Images)]
    VisionWorkers --> VisionDetector[Fine-tuned YOLO-family Detector]
    VisionWorkers --> GeminiVision[Gemini Vision / Multimodal Reasoning]

    TextWorkers --> GeminiText[Gemini Text Reasoning]
    HealthWorkers --> GeminiText

    TextWorkers --> CatalogGrounding[Catalog Grounding Service]
    VisionWorkers --> CatalogGrounding
    HealthWorkers --> ProductGraph[(Product Knowledge Graph)]
    HealthWorkers --> CatalogGrounding

    CatalogGrounding --> VectorDB[(Vector Search / Embeddings)]
    CatalogGrounding --> Search
    CatalogGrounding --> ReadReplica
    ProductGraph --> ReadReplica

    SquadSvc --> EventBus[Event Bus]
    OrderSvc --> EventBus
    CartSvc --> EventBus
    EventBus --> Notifications[Notifications / Optional WebSocket Fanout]
    EventBus --> Analytics[Analytics and Recommendation Pipelines]

    APIGW --> Observability[Logs / Metrics / Traces / Alerts]
    TextWorkers --> Observability
    VisionWorkers --> Observability
    HealthWorkers --> Observability
```

### Scalability and Production Roadmap

The architecture diagram above aligns with our future tech stack and handles scale through these core design principles:

- **Separate read-heavy and write-heavy paths:** Product browsing and search are served from CDN, Redis, search indexes, and read replicas. Checkout, cart mutation, votes, and orders use controlled write paths to the primary database.
- **Asynchronous AI workflows (Queues):** Text SmartCart, visual search, and cart health are routed through queues and autoscaled workers so request spikes do not overload the core API tier.
- **Cache deterministic work:** Product catalog reads, search results, AI responses, catalog grounding results, and recommendation candidates are cached (Redis) with clear invalidation rules.
- **Specialized Data Stores:** 
  - **PostgreSQL:** Transactional source of truth.
  - **Vector Embeddings:** Semantic catalog matching for large inventories.
  - **Graph-Based Product Intelligence:** Cart Health uses a graph database for "commonly bought together", compatibility, accessory, dependency, and substitution relationships.
- **Protect AI vendor calls (Observability):** AI integration relies on strict rate limits, retries with backoff, circuit breakers, timeout budgets, fallback responses, tracing, logs, and metrics.
- **Dedicated Vision Pipeline:** Visual search scales independently. Image uploads move through CDN/object storage to a dedicated worker pool where a fine-tuned YOLOv5 (or comparable YOLO-family detector) provides fast, domain-specific object detection before Gemini performs higher-level scene reasoning.
- **Personalization Engine & Multi-tenancy:** Recommendations rank products using order history and behavioral signals, while the architecture easily supports multi-tenant catalogs for merchant-specific availability.
- **Measure before promising capacity:** A production claim of 100,000 requests/minute should always be validated with load tests covering product browsing, AI workflows, SquadCart voting, checkout, and order creation.
- **Event-driven collaboration and analytics:** Cart, SquadCart, and order events can flow through an event bus to support notifications, optional WebSocket fanout, analytics, and recommendation pipelines without coupling them to checkout latency.

## Tech Stack

- **Frontend:** Next.js, React, TypeScript, Tailwind CSS, Framer Motion, Lucide React
- **Backend:** Node.js, Express, TypeScript, JWT, bcrypt
- **AI:** Google Gemini through `@google/genai`
- **Database / ORM:** PostgreSQL, Prisma ORM
- **Tooling:** ESLint, ts-node, nodemon

## Repository Structure

```text
backend/
  index.ts                     # Express server entry point
  routes/                      # API route handlers
  lib/
    smartCartAgent.ts          # Natural language SmartCart generation
    visualSmartCartAgent.ts    # Image-to-cart visual workflow
    cartHealth.ts              # Checkout companion-product analysis
    catalogMatch.ts            # Catalog matching and grounding
  prisma/
    schema.prisma              # Database models and relations
  seed.ts                      # Seed data for product catalog

frontend/
  src/
    app/                       # Next.js app router pages
    components/                # Reusable React components
    context/                   # Application state management
  package.json
  next.config.ts
```

## Environment Variables

Create a `.env` file in the `backend/` directory:

```env
DATABASE_URL="postgresql://user:password@localhost:5432/smartcart?schema=public"
GEMINI_API_KEY="your_gemini_api_key_here"
JWT_SECRET="your_secure_jwt_secret"
PORT=5000
```

## Local Development Setup

### 1. Database Setup

Ensure PostgreSQL is running and update `DATABASE_URL` in `backend/.env`.

### 2. Backend Setup

```bash
cd backend
npm install
npx prisma db push
npm run seed
npm run dev
```

The backend runs on `http://localhost:5000`.

### 3. Frontend Setup

Open a new terminal:

```bash
cd frontend
npm install
npm run dev
```

The frontend runs on `http://localhost:3000`.

## API Overview

- **General:** `/api/health`, `/health`
- **Authentication:** `/api/auth/register`, `/api/auth/login`, `/api/auth/me`
- **Products:** `/api/products`, `/api/products/categories`, `/api/products/replacements`, `/api/products/:id`, `/api/products/:id/similar`
- **AI Services:**
  - `/api/ai/smart-carts` - Generate carts from text
  - `/api/ai/visual-search` - Generate carts from images
  - `/api/ai/cart-health` - Analyze cart for missing companion products
  - `/api/ai/compare` - Side-by-side product comparison
  - `/api/ai/product-insights` - AI-generated pros, cons, and verdict
  - `/api/ai/alternative-suggestion` - Contextual product alternative pitch
  - `/api/ai/recommendations` - Order history-based recommendations
- **SmartCarts:** `/api/smart-carts/*`
- **SquadCarts:** `/api/squad-carts/*`
- **Orders:** `/api/orders/*`
- **Addresses:** `/api/addresses/*`

## Core AI Workflows

- **Prompt to SmartCart:** The AI parses the request, infers product categories and budget intent, builds multiple cart strategies, and validates all items against real catalog products.
- **Image to Visual SmartCart:** The AI analyzes scene context and shoppable objects, maps detected groups to catalog products, infers a practical budget, and constructs themed cart options.
- **Checkout Cart Health:** The Cart Health Agent reviews the basket and suggests practical companion products while filtering out already-selected items and invalid product IDs.
- **Catalog Grounding:** AI output is treated as a planning signal. Product selection is grounded through backend catalog matching and Prisma-backed validation.

## Security Notes

- **Authentication:** JWT-based authentication protects user-specific routes.
- **Password Storage:** Passwords are hashed with bcrypt.
- **Data Integrity:** Server-side validation ensures carts and AI suggestions resolve to real catalog products.
- **Payload Handling:** Raw base64 image payloads should never be logged.
- **Production Secrets:** Production deployments require strong `JWT_SECRET` values and managed secret storage.

## Demo Flow

1. Browse the catalog and view AI product insights.
2. Generate a SmartCart from a prompt such as "WFH setup under INR 25,000".
3. Upload or capture a gaming desk image to generate a Visual SmartCart.
4. Edit the generated cart and replace selected items.
5. Save and share the SmartCart.
6. Convert a saved SmartCart into a SquadCart, share the code, and vote on items.
7. Move items to checkout and run Cart Health before placing a mock order.

## Future Enhancements

Future work includes voice-to-cart, richer product compatibility modeling, merchant analytics dashboards, deeper personalization, production-grade AI evaluation, and load-tested infrastructure for large-scale commerce traffic.

## Authors

- **Team Name:** Runtime_Terror
- **Team Members:** Shresth Sharma and Mayank Mishra
