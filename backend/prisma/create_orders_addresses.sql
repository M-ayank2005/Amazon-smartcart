-- Non-destructive creation of Phase 5 Order/OrderItem/Address tables.
-- Safe to run multiple times (IF NOT EXISTS). Does not touch existing tables/data.

CREATE TABLE IF NOT EXISTS "Order" (
  "id"              SERIAL PRIMARY KEY,
  "userId"          INTEGER NOT NULL,
  "total"           DOUBLE PRECISION NOT NULL,
  "status"          TEXT NOT NULL DEFAULT 'COMPLETED',
  "shippingAddress" JSONB,
  "createdAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "OrderItem" (
  "id"        SERIAL PRIMARY KEY,
  "orderId"   INTEGER NOT NULL,
  "productId" INTEGER NOT NULL,
  "quantity"  INTEGER NOT NULL,
  "price"     DOUBLE PRECISION NOT NULL
);

CREATE TABLE IF NOT EXISTS "Address" (
  "id"        SERIAL PRIMARY KEY,
  "userId"    INTEGER NOT NULL,
  "fullName"  TEXT NOT NULL,
  "street"    TEXT NOT NULL,
  "city"      TEXT NOT NULL,
  "state"     TEXT NOT NULL,
  "zipCode"   TEXT NOT NULL,
  "phone"     TEXT NOT NULL,
  "isDefault" BOOLEAN NOT NULL DEFAULT false
);

-- Foreign keys (added separately so re-runs don't fail if they already exist)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Order_userId_fkey') THEN
    ALTER TABLE "Order"
      ADD CONSTRAINT "Order_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'OrderItem_orderId_fkey') THEN
    ALTER TABLE "OrderItem"
      ADD CONSTRAINT "OrderItem_orderId_fkey"
      FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'OrderItem_productId_fkey') THEN
    ALTER TABLE "OrderItem"
      ADD CONSTRAINT "OrderItem_productId_fkey"
      FOREIGN KEY ("productId") REFERENCES "Product"("id") ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Address_userId_fkey') THEN
    ALTER TABLE "Address"
      ADD CONSTRAINT "Address_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
