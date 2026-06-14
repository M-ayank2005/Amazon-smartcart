-- Non-destructive creation of Phase 4/5 SmartCart tables.
-- Safe to run multiple times (IF NOT EXISTS). Does not touch existing tables.

CREATE TABLE IF NOT EXISTS "SmartCart" (
  "id"             SERIAL PRIMARY KEY,
  "name"           TEXT NOT NULL,
  "sourcePrompt"   TEXT,
  "detectedGoal"   TEXT,
  "strategy"       TEXT,
  "budget"         DOUBLE PRECISION,
  "subtotal"       DOUBLE PRECISION NOT NULL DEFAULT 0,
  "ownerSessionId" TEXT,
  "isShared"       BOOLEAN NOT NULL DEFAULT false,
  "shareCode"      TEXT,
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS "SmartCart_shareCode_key" ON "SmartCart" ("shareCode");

CREATE TABLE IF NOT EXISTS "SmartCartItem" (
  "id"          SERIAL PRIMARY KEY,
  "smartCartId" INTEGER NOT NULL,
  "productId"   INTEGER NOT NULL,
  "quantity"    INTEGER NOT NULL DEFAULT 1
);

-- Foreign keys (added separately so re-runs don't fail if they already exist)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SmartCartItem_smartCartId_fkey') THEN
    ALTER TABLE "SmartCartItem"
      ADD CONSTRAINT "SmartCartItem_smartCartId_fkey"
      FOREIGN KEY ("smartCartId") REFERENCES "SmartCart"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SmartCartItem_productId_fkey') THEN
    ALTER TABLE "SmartCartItem"
      ADD CONSTRAINT "SmartCartItem_productId_fkey"
      FOREIGN KEY ("productId") REFERENCES "Product"("id") ON UPDATE CASCADE;
  END IF;
END $$;
