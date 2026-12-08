-- Accounts must now be verified before they're connected.
ALTER TABLE "PlatformAccount" ADD COLUMN "verified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "pendingHandle" TEXT,
ADD COLUMN "verifyCode" TEXT,
ADD COLUMN "verifyStartedAt" TIMESTAMP(3);

-- Anything added before verification existed becomes a pending connection.
UPDATE "PlatformAccount" SET "pendingHandle" = "handle", "stats" = NULL, "fetchedAt" = NULL, "error" = NULL;
