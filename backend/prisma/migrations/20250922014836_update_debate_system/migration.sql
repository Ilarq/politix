/*
  Warnings:

  - Added the required column `articleTitle` to the `Debate` table without a default value. This is not possible if the table is not empty.
  - Added the required column `timeRemaining` to the `Debate` table without a default value. This is not possible if the table is not empty.
  - Added the required column `debateId` to the `DebateMessage` table without a default value. This is not possible if the table is not empty.
  - Added the required column `debateId` to the `DebateReaction` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "DebatePhase" AS ENUM ('SUBMISSION_DRAFTING', 'SUBMISSION_OPEN', 'VOTING', 'SPOTLIGHT_DEBATE', 'KEEP_SWAP_VOTING', 'ROTATION_SUBMISSION', 'ROTATION_VOTING', 'POST_ROUND_FEEDBACK', 'ENDED');

-- AlterTable
ALTER TABLE "Debate" ADD COLUMN     "activeViewers" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "articleTitle" TEXT NOT NULL,
ADD COLUMN     "currentSpeaker" TEXT,
ADD COLUMN     "currentTurnOrder" TEXT[],
ADD COLUMN     "phase" "DebatePhase" NOT NULL DEFAULT 'SUBMISSION_DRAFTING',
ADD COLUMN     "slotsRemainingBad" INTEGER NOT NULL DEFAULT 250,
ADD COLUMN     "slotsRemainingGood" INTEGER NOT NULL DEFAULT 250,
ADD COLUMN     "timeRemaining" INTEGER NOT NULL,
ADD COLUMN     "totalSlotsBad" INTEGER NOT NULL DEFAULT 250,
ADD COLUMN     "totalSlotsGood" INTEGER NOT NULL DEFAULT 250,
ADD COLUMN     "turnPhase" TEXT,
ADD COLUMN     "turnTimeRemaining" INTEGER;

-- AlterTable
ALTER TABLE "DebateMessage" ADD COLUMN     "debateId" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "DebateReaction" ADD COLUMN     "debateId" TEXT NOT NULL;

-- CreateTable
CREATE TABLE "DebateSpotlightDebater" (
    "id" TEXT NOT NULL,
    "debateId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "side" "DebateSide" NOT NULL,
    "position" TEXT NOT NULL,
    "roundsUsed" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DebateSpotlightDebater_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DebateUserRole" (
    "id" TEXT NOT NULL,
    "debateId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "side" "DebateSide",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DebateUserRole_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DebateSpotlightDebater_debateId_userId_key" ON "DebateSpotlightDebater"("debateId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "DebateUserRole_debateId_userId_key" ON "DebateUserRole"("debateId", "userId");

-- AddForeignKey
ALTER TABLE "DebateMessage" ADD CONSTRAINT "DebateMessage_debateId_fkey" FOREIGN KEY ("debateId") REFERENCES "Debate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DebateReaction" ADD CONSTRAINT "DebateReaction_debateId_fkey" FOREIGN KEY ("debateId") REFERENCES "Debate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DebateSpotlightDebater" ADD CONSTRAINT "DebateSpotlightDebater_debateId_fkey" FOREIGN KEY ("debateId") REFERENCES "Debate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DebateSpotlightDebater" ADD CONSTRAINT "DebateSpotlightDebater_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DebateUserRole" ADD CONSTRAINT "DebateUserRole_debateId_fkey" FOREIGN KEY ("debateId") REFERENCES "Debate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DebateUserRole" ADD CONSTRAINT "DebateUserRole_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
