-- Single-user tracker: only the AI Engineering and Competitive Programming roadmaps remain.
DELETE FROM "Guide" WHERE "roadmapSlug" NOT IN ('ai-engineer', 'competitive-programming');
DELETE FROM "Progress" WHERE "roadmapSlug" NOT IN ('ai-engineer', 'competitive-programming');
-- Collapse per-user progress into one row per topic (prefer DONE, then most recent).
DELETE FROM "Progress" a USING "Progress" b
WHERE a."roadmapSlug" = b."roadmapSlug" AND a."topicId" = b."topicId" AND a.id <> b.id
  AND ((a.status <> 'DONE' AND b.status = 'DONE')
       OR (a.status = b.status AND (a."updatedAt", a.id) < (b."updatedAt", b.id)));

-- DropForeignKey
ALTER TABLE "Attachment" DROP CONSTRAINT "Attachment_uploaderId_fkey";

-- DropForeignKey
ALTER TABLE "Bookmark" DROP CONSTRAINT "Bookmark_guideId_fkey";

-- DropForeignKey
ALTER TABLE "Bookmark" DROP CONSTRAINT "Bookmark_userId_fkey";

-- DropForeignKey
ALTER TABLE "Comment" DROP CONSTRAINT "Comment_authorId_fkey";

-- DropForeignKey
ALTER TABLE "Comment" DROP CONSTRAINT "Comment_guideId_fkey";

-- DropForeignKey
ALTER TABLE "Comment" DROP CONSTRAINT "Comment_parentId_fkey";

-- DropForeignKey
ALTER TABLE "CommentLike" DROP CONSTRAINT "CommentLike_commentId_fkey";

-- DropForeignKey
ALTER TABLE "CommentLike" DROP CONSTRAINT "CommentLike_userId_fkey";

-- DropForeignKey
ALTER TABLE "Guide" DROP CONSTRAINT "Guide_authorId_fkey";

-- DropForeignKey
ALTER TABLE "GuideLike" DROP CONSTRAINT "GuideLike_guideId_fkey";

-- DropForeignKey
ALTER TABLE "GuideLike" DROP CONSTRAINT "GuideLike_userId_fkey";

-- DropForeignKey
ALTER TABLE "Progress" DROP CONSTRAINT "Progress_userId_fkey";

-- DropForeignKey
ALTER TABLE "Session" DROP CONSTRAINT "Session_userId_fkey";

-- DropIndex
DROP INDEX "Guide_authorId_idx";

-- DropIndex
DROP INDEX "Progress_userId_roadmapSlug_idx";

-- DropIndex
DROP INDEX "Progress_userId_roadmapSlug_topicId_key";

-- AlterTable
ALTER TABLE "Attachment" DROP COLUMN "uploaderId";

-- AlterTable
ALTER TABLE "Guide" DROP COLUMN "authorId",
DROP COLUMN "published";

-- AlterTable
ALTER TABLE "Progress" DROP COLUMN "userId";

-- DropTable
DROP TABLE "Bookmark";

-- DropTable
DROP TABLE "Comment";

-- DropTable
DROP TABLE "CommentLike";

-- DropTable
DROP TABLE "GuideLike";

-- DropTable
DROP TABLE "Session";

-- DropTable
DROP TABLE "User";

-- DropEnum
DROP TYPE "Role";

-- CreateTable
CREATE TABLE "PlatformAccount" (
    "id" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "handle" TEXT NOT NULL,
    "stats" JSONB,
    "error" TEXT,
    "fetchedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlatformAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TopicLink" (
    "id" TEXT NOT NULL,
    "roadmapSlug" TEXT NOT NULL,
    "topicId" TEXT NOT NULL,
    "kind" "ResourceKind" NOT NULL DEFAULT 'LINK',
    "title" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TopicLink_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PlatformAccount_platform_key" ON "PlatformAccount"("platform");

-- CreateIndex
CREATE INDEX "TopicLink_roadmapSlug_topicId_idx" ON "TopicLink"("roadmapSlug", "topicId");

-- CreateIndex
CREATE INDEX "Progress_updatedAt_idx" ON "Progress"("updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Progress_roadmapSlug_topicId_key" ON "Progress"("roadmapSlug", "topicId");

