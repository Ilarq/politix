-- CreateTable
CREATE TABLE "DebateArgument" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "authorUserId" TEXT NOT NULL,
    "authorName" TEXT NOT NULL,
    "affiliation" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DebateArgument_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DebateArgument_createdAt_idx" ON "DebateArgument"("createdAt");

-- AddForeignKey
ALTER TABLE "DebateArgument" ADD CONSTRAINT "DebateArgument_authorUserId_fkey" FOREIGN KEY ("authorUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE "DebateArgumentVote" (
    "id" TEXT NOT NULL,
    "submissionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "value" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DebateArgumentVote_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DebateArgumentVote_userId_submissionId_key" ON "DebateArgumentVote"("userId", "submissionId");

-- AddForeignKey
ALTER TABLE "DebateArgumentVote" ADD CONSTRAINT "DebateArgumentVote_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "DebateArgument"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DebateArgumentVote" ADD CONSTRAINT "DebateArgumentVote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

