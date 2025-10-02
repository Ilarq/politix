-- CreateEnum
CREATE TYPE "DebateState" AS ENUM ('PRE_DEBATE', 'SUBMISSION_OPEN', 'SUBMISSION_DRAFTING', 'VOTING', 'SPOTLIGHT_DEBATE', 'KEEP_SWAP_VOTING', 'ROTATION_SUBMISSION', 'ROTATION_VOTING', 'POST_ROUND_FEEDBACK', 'ENDED');

-- CreateEnum
CREATE TYPE "DebateSide" AS ENUM ('GOOD', 'BAD');

-- CreateEnum
CREATE TYPE "DebateVoteType" AS ENUM ('SUBMISSION_UPVOTE', 'KEEP_SWAP', 'POST_ROUND_FEEDBACK', 'VOTE_KICK');

-- CreateEnum
CREATE TYPE "DebateRoundState" AS ENUM ('READING', 'TYPING', 'POSTING', 'VOTING', 'FEEDBACK', 'ENDED');

-- CreateEnum
CREATE TYPE "ReactionType" AS ENUM ('AGREE', 'DISAGREE', 'FACT_CHECK', 'CITE_SOURCE');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "NotificationType" ADD VALUE 'DEBATE_START';
ALTER TYPE "NotificationType" ADD VALUE 'DEBATE_ROUND_START';
ALTER TYPE "NotificationType" ADD VALUE 'DEBATE_ROUND_END';
ALTER TYPE "NotificationType" ADD VALUE 'DEBATE_SUBMISSION_OPEN';
ALTER TYPE "NotificationType" ADD VALUE 'DEBATE_VOTING_OPEN';

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "isVerified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "phoneVerified" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "Debate" (
    "id" TEXT NOT NULL,
    "articleId" TEXT NOT NULL,
    "startTime" TIMESTAMP(3) NOT NULL,
    "endTime" TIMESTAMP(3) NOT NULL,
    "state" "DebateState" NOT NULL DEFAULT 'PRE_DEBATE',
    "currentRound" INTEGER NOT NULL DEFAULT 0,
    "maxRounds" INTEGER NOT NULL DEFAULT 3,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Debate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DebateSubmission" (
    "id" TEXT NOT NULL,
    "debateId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "side" "DebateSide" NOT NULL,
    "text" TEXT NOT NULL,
    "wordCount" INTEGER NOT NULL,
    "slotNumber" INTEGER,
    "isValid" BOOLEAN NOT NULL DEFAULT true,
    "isRejected" BOOLEAN NOT NULL DEFAULT false,
    "rejectionReason" TEXT,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DebateSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DebateVote" (
    "id" TEXT NOT NULL,
    "debateId" TEXT NOT NULL,
    "submissionId" TEXT,
    "userId" TEXT NOT NULL,
    "type" "DebateVoteType" NOT NULL,
    "value" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DebateVote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DebateRound" (
    "id" TEXT NOT NULL,
    "debateId" TEXT NOT NULL,
    "roundNumber" INTEGER NOT NULL,
    "startTime" TIMESTAMP(3) NOT NULL,
    "endTime" TIMESTAMP(3),
    "state" "DebateRoundState" NOT NULL DEFAULT 'READING',
    "currentDebater" TEXT,
    "turnOrder" TEXT[],
    "debaterA1" TEXT,
    "debaterA2" TEXT,
    "debaterB1" TEXT,
    "debaterB2" TEXT,
    "keepVotes" INTEGER NOT NULL DEFAULT 0,
    "swapVotes" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DebateRound_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DebateMessage" (
    "id" TEXT NOT NULL,
    "roundId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "wordCount" INTEGER NOT NULL,
    "turnNumber" INTEGER NOT NULL,
    "isLowEffort" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DebateMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DebateReaction" (
    "id" TEXT NOT NULL,
    "messageId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "ReactionType" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DebateReaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DebateFeedback" (
    "id" TEXT NOT NULL,
    "debateId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "debaterId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DebateFeedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DebateReputation" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "score" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "totalRounds" INTEGER NOT NULL DEFAULT 0,
    "totalVotes" INTEGER NOT NULL DEFAULT 0,
    "lastUpdate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DebateReputation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VoteKick" (
    "id" TEXT NOT NULL,
    "debateId" TEXT NOT NULL,
    "targetUserId" TEXT NOT NULL,
    "initiatorId" TEXT NOT NULL,
    "reason" TEXT,
    "votesFor" INTEGER NOT NULL DEFAULT 0,
    "votesAgainst" INTEGER NOT NULL DEFAULT 0,
    "threshold" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isSuccessful" BOOLEAN,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VoteKick_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VoteKickVote" (
    "id" TEXT NOT NULL,
    "voteKickId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "isFor" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VoteKickVote_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DebateVote_userId_submissionId_type_key" ON "DebateVote"("userId", "submissionId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "DebateVote_userId_debateId_type_key" ON "DebateVote"("userId", "debateId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "DebateReaction_userId_messageId_type_key" ON "DebateReaction"("userId", "messageId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "DebateFeedback_userId_debateId_debaterId_key" ON "DebateFeedback"("userId", "debateId", "debaterId");

-- CreateIndex
CREATE UNIQUE INDEX "DebateReputation_userId_key" ON "DebateReputation"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "VoteKickVote_userId_voteKickId_key" ON "VoteKickVote"("userId", "voteKickId");

-- AddForeignKey
ALTER TABLE "Debate" ADD CONSTRAINT "Debate_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Post"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DebateSubmission" ADD CONSTRAINT "DebateSubmission_debateId_fkey" FOREIGN KEY ("debateId") REFERENCES "Debate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DebateSubmission" ADD CONSTRAINT "DebateSubmission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DebateVote" ADD CONSTRAINT "DebateVote_debateId_fkey" FOREIGN KEY ("debateId") REFERENCES "Debate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DebateVote" ADD CONSTRAINT "DebateVote_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "DebateSubmission"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DebateVote" ADD CONSTRAINT "DebateVote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DebateRound" ADD CONSTRAINT "DebateRound_debateId_fkey" FOREIGN KEY ("debateId") REFERENCES "Debate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DebateMessage" ADD CONSTRAINT "DebateMessage_roundId_fkey" FOREIGN KEY ("roundId") REFERENCES "DebateRound"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DebateMessage" ADD CONSTRAINT "DebateMessage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DebateReaction" ADD CONSTRAINT "DebateReaction_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "DebateMessage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DebateReaction" ADD CONSTRAINT "DebateReaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DebateFeedback" ADD CONSTRAINT "DebateFeedback_debateId_fkey" FOREIGN KEY ("debateId") REFERENCES "Debate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DebateFeedback" ADD CONSTRAINT "DebateFeedback_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DebateReputation" ADD CONSTRAINT "DebateReputation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VoteKick" ADD CONSTRAINT "VoteKick_debateId_fkey" FOREIGN KEY ("debateId") REFERENCES "Debate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VoteKick" ADD CONSTRAINT "VoteKick_initiatorId_fkey" FOREIGN KEY ("initiatorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VoteKickVote" ADD CONSTRAINT "VoteKickVote_voteKickId_fkey" FOREIGN KEY ("voteKickId") REFERENCES "VoteKick"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VoteKickVote" ADD CONSTRAINT "VoteKickVote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
