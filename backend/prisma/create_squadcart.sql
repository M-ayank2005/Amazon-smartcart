-- Non-destructive creation of Phase 8 Squad Cart tables.
-- Safe to run multiple times (IF NOT EXISTS). Does not touch existing tables/data.

CREATE TABLE IF NOT EXISTS "SquadCart" (
  "id"          SERIAL PRIMARY KEY,
  "name"        TEXT NOT NULL,
  "description" TEXT,
  "ownerId"     INTEGER NOT NULL,
  "shareCode"   TEXT NOT NULL,
  "status"      TEXT NOT NULL DEFAULT 'OPEN',
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS "SquadCart_shareCode_key" ON "SquadCart" ("shareCode");

CREATE TABLE IF NOT EXISTS "SquadCartItem" (
  "id"          SERIAL PRIMARY KEY,
  "squadCartId" INTEGER NOT NULL,
  "productId"   INTEGER NOT NULL,
  "quantity"    INTEGER NOT NULL DEFAULT 1
);

CREATE UNIQUE INDEX IF NOT EXISTS "SquadCartItem_squadCartId_productId_key"
  ON "SquadCartItem" ("squadCartId", "productId");

CREATE TABLE IF NOT EXISTS "SquadCartVote" (
  "id"              SERIAL PRIMARY KEY,
  "squadCartItemId" INTEGER NOT NULL,
  "userId"          INTEGER NOT NULL,
  "vote"            TEXT NOT NULL,
  "createdAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS "SquadCartVote_squadCartItemId_userId_key"
  ON "SquadCartVote" ("squadCartItemId", "userId");

-- Foreign keys (added separately so re-runs don't fail if they already exist)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SquadCart_ownerId_fkey') THEN
    ALTER TABLE "SquadCart"
      ADD CONSTRAINT "SquadCart_ownerId_fkey"
      FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SquadCartItem_squadCartId_fkey') THEN
    ALTER TABLE "SquadCartItem"
      ADD CONSTRAINT "SquadCartItem_squadCartId_fkey"
      FOREIGN KEY ("squadCartId") REFERENCES "SquadCart"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SquadCartItem_productId_fkey') THEN
    ALTER TABLE "SquadCartItem"
      ADD CONSTRAINT "SquadCartItem_productId_fkey"
      FOREIGN KEY ("productId") REFERENCES "Product"("id") ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SquadCartVote_squadCartItemId_fkey') THEN
    ALTER TABLE "SquadCartVote"
      ADD CONSTRAINT "SquadCartVote_squadCartItemId_fkey"
      FOREIGN KEY ("squadCartItemId") REFERENCES "SquadCartItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SquadCartVote_userId_fkey') THEN
    ALTER TABLE "SquadCartVote"
      ADD CONSTRAINT "SquadCartVote_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
