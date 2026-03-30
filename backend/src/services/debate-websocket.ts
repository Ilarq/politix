import { Server as SocketIOServer, Socket } from 'socket.io';
import { Server as HTTPServer } from 'http';
import { PrismaClient } from '@prisma/client';
import { verifyToken } from '@clerk/backend';
import { awardXP, XP_VALUES, applyAuthorUpvoteDelta } from './xp-service';

const prisma = new PrismaClient();

interface AuthenticatedSocket extends Socket {
  userId?: string;
  username?: string;
}

export class DebateWebSocketService {
  private io: SocketIOServer;
  private debateTimers: Map<string, NodeJS.Timeout> = new Map();

  constructor(server: HTTPServer) {
    this.io = new SocketIOServer(server, {
      cors: {
        origin: process.env.FRONTEND_URL || "http://localhost:3000",
        methods: ["GET", "POST"]
      }
    });

    this.setupMiddleware();
    this.setupEventHandlers();
  }

  private setupMiddleware() {
    this.io.use(async (socket: Socket, next) => {
      try {
        const auth = socket.handshake.auth as { token?: string } | undefined;
        const token = auth?.token;
        const secretKey = process.env.CLERK_SECRET_KEY;
        if (!token || !secretKey) {
          return next(new Error('Unauthorized'));
        }
        const payload = await verifyToken(token, { secretKey });
        const socketUserId = payload.sub;
        if (!socketUserId) {
          return next(new Error('Unauthorized'));
        }
        (socket as AuthenticatedSocket).userId = socketUserId;
        (socket as AuthenticatedSocket).username = (payload as { username?: string }).username || 'User';
        next();
      } catch {
        next(new Error('Authentication error'));
      }
    });
  }

  private setupEventHandlers() {
    this.io.on('connection', (socket: Socket) => {
      const authSocket = socket as AuthenticatedSocket;

      // Join debate room
      socket.on('join-debate', async (data: { debateId: string }) => {
        const { debateId } = data;
        socket.join(`debate-${debateId}`);
        
        // Send current debate state
        await this.sendDebateState(debateId);
      });

      // Leave debate room
      socket.on('leave-debate', (data: { debateId: string }) => {
        const { debateId } = data;
        socket.leave(`debate-${debateId}`);
      });

      // Submit hook
      socket.on('submit-hook', async (data: { debateId: string, side: string, text: string }) => {
        await this.handleSubmitHook(authSocket, data);
      });

      // Vote on submission
      socket.on('vote-submission', async (data: { submissionId: string, value: number }) => {
        await this.handleVoteSubmission(authSocket, data);
      });

      // Submit debate message
      socket.on('submit-message', async (data: { roundId: string, content: string }) => {
        await this.handleSubmitMessage(authSocket, data);
      });

      // Vote keep/swap
      socket.on('vote-keep-swap', async (data: { debateId: string, vote: string }) => {
        await this.handleVoteKeepSwap(authSocket, data);
      });

      // Add reaction to message
      socket.on('add-reaction', async (data: { messageId: string, type: string }) => {
        await this.handleAddReaction(authSocket, data);
      });

      // Disconnect
      socket.on('disconnect', () => {
      });
    });
  }

  private async sendDebateState(debateId: string) {
    try {
      const debate = await prisma.debate.findUnique({
        where: { id: debateId },
        include: {
          article: true,
          rounds: {
            orderBy: { roundNumber: 'desc' },
            take: 1,
            include: {
              messages: {
                include: {
                  user: {
                    select: { id: true, username: true }
                  },
                  reactions: {
                    include: {
                      user: {
                        select: { id: true, username: true }
                      }
                    }
                  }
                },
                orderBy: { createdAt: 'asc' }
              }
            }
          }
        }
      });

      if (debate) {
        this.io.to(`debate-${debateId}`).emit('debate-state', {
          debate,
          timeRemaining: Math.max(0, debate.endTime.getTime() - Date.now()),
          isActive: debate.state !== 'ENDED'
        });
      }
    } catch (error) {
    }
  }

  private async handleSubmitHook(socket: AuthenticatedSocket, data: { debateId: string, side: string, text: string }) {
    try {
      if (!socket.userId) return;

      const { debateId, side, text } = data;

      // Validate submission
      const wordCount = text.trim().split(/\s+/).length;
      if (wordCount < 30 || wordCount > 75) {
        this.io.to(socket.id).emit('submission-error', { error: 'Text must be between 30 and 75 words' });
        return;
      }

      // Check if user already submitted
      const existingSubmission = await prisma.debateSubmission.findFirst({
        where: {
          debateId,
          userId: socket.userId
        }
      });

      if (existingSubmission) {
        this.io.to(socket.id).emit('submission-error', { error: 'You have already submitted a hook for this debate' });
        return;
      }

      // Get current slot count
      const currentSlots = await prisma.debateSubmission.count({
        where: {
          debateId,
          side: side as 'GOOD' | 'BAD',
          isValid: true
        }
      });

      if (currentSlots >= 250) {
        this.io.to(socket.id).emit('submission-error', { error: 'No more slots available for this side' });
        return;
      }

      // Create submission
      const submission = await prisma.debateSubmission.create({
        data: {
          debateId,
          userId: socket.userId,
          side: side as 'GOOD' | 'BAD',
          text: text.trim(),
          wordCount,
          slotNumber: currentSlots + 1
        }
      });

      // Broadcast to all users in debate
      this.io.to(`debate-${debateId}`).emit('submission-added', {
        submission,
        slotsRemaining: {
          GOOD: 250 - await prisma.debateSubmission.count({ where: { debateId, side: 'GOOD', isValid: true } }),
          BAD: 250 - await prisma.debateSubmission.count({ where: { debateId, side: 'BAD', isValid: true } })
        }
      });

      this.io.to(socket.id).emit('submission-success', submission);

      try {
        await awardXP(socket.userId!, XP_VALUES.POST_ARGUMENT);
      } catch {
        // ignore XP errors
      }
    } catch (error) {
      this.io.to(socket.id).emit('submission-error', { error: 'Failed to submit hook' });
    }
  }

  private async handleVoteSubmission(socket: AuthenticatedSocket, data: { submissionId: string, value: number }) {
    try {
      if (!socket.userId) return;

      const { submissionId, value } = data;

      // Get submission and debate
      const submission = await prisma.debateSubmission.findUnique({
        where: { id: submissionId },
        include: { debate: true }
      });

      if (!submission) {
        this.io.to(socket.id).emit('vote-error', { error: 'Submission not found' });
        return;
      }

      // Check vote limits
      const userVoteCount = await prisma.debateVote.count({
        where: {
          debateId: submission.debateId,
          userId: socket.userId,
          type: 'SUBMISSION_UPVOTE'
        }
      });

      if (userVoteCount >= 3) {
        this.io.to(socket.id).emit('vote-error', { error: 'You have reached the maximum number of votes' });
        return;
      }

      // Create or update vote
      const existingVote = await prisma.debateVote.findFirst({
        where: {
          submissionId,
          userId: socket.userId,
          type: 'SUBMISSION_UPVOTE'
        }
      });
      const previousValue = existingVote?.value ?? null;

      if (existingVote) {
        await prisma.debateVote.update({
          where: { id: existingVote.id },
          data: { value }
        });
      } else {
        await prisma.debateVote.create({
          data: {
            debateId: submission.debateId,
            submissionId,
            userId: socket.userId,
            type: 'SUBMISSION_UPVOTE',
            value
          }
        });
      }

      try {
        await applyAuthorUpvoteDelta({
          authorId: submission.userId,
          voterId: socket.userId!,
          previousValue,
          newValue: value,
        });
      } catch {
        // ignore XP errors
      }

      // Broadcast updated vote counts
      const voteCount = await prisma.debateVote.count({
        where: {
          submissionId,
          type: 'SUBMISSION_UPVOTE',
          value: 1
        }
      });

      this.io.to(`debate-${submission.debateId}`).emit('vote-updated', {
        submissionId,
        voteCount
      });

      this.io.to(socket.id).emit('vote-success', { submissionId, voteCount });
    } catch (error) {
      this.io.to(socket.id).emit('vote-error', { error: 'Failed to vote on submission' });
    }
  }

  private async handleSubmitMessage(socket: AuthenticatedSocket, data: { roundId: string, content: string }) {
    try {
      if (!socket.userId) return;

      const { roundId, content } = data;

      // Validate message
      const wordCount = content.trim().split(/\s+/).length;
      if (wordCount < 30 || wordCount > 120) {
        this.io.to(socket.id).emit('message-error', { error: 'Message must be between 30 and 120 words' });
        return;
      }

      // Check if it's user's turn
      const round = await prisma.debateRound.findUnique({
        where: { id: roundId }
      });

      if (!round || round.currentDebater !== socket.userId) {
        this.io.to(socket.id).emit('message-error', { error: 'It is not your turn to speak' });
        return;
      }

      if (round.state !== 'TYPING') {
        this.io.to(socket.id).emit('message-error', { error: 'Round is not in typing phase' });
        return;
      }

      // Create message
      const message = await prisma.debateMessage.create({
        data: {
          debateId: round.debateId,
          roundId,
          userId: socket.userId,
          content: content.trim(),
          wordCount,
          turnNumber: round.turnOrder.indexOf(socket.userId) + 1,
          isLowEffort: wordCount < 50
        },
        include: {
          user: {
            select: { id: true, username: true }
          }
        }
      });

      // Advance to next debater
      const currentIndex = round.turnOrder.indexOf(socket.userId);
      const nextIndex = (currentIndex + 1) % round.turnOrder.length;
      const nextDebater = round.turnOrder[nextIndex];

      await prisma.debateRound.update({
        where: { id: roundId },
        data: {
          state: 'READING',
          currentDebater: nextDebater
        }
      });

      // Broadcast message and state update
      this.io.to(`debate-${round.debateId}`).emit('message-added', message);
      this.io.to(`debate-${round.debateId}`).emit('round-state-updated', {
        state: 'READING',
        currentDebater: nextDebater,
        turnOrder: round.turnOrder
      });

      this.io.to(socket.id).emit('message-success', message);

      try {
        await awardXP(socket.userId!, XP_VALUES.POST_ARGUMENT);
      } catch {
        // ignore XP errors
      }
    } catch (error) {
      this.io.to(socket.id).emit('message-error', { error: 'Failed to submit message' });
    }
  }

  private async handleVoteKeepSwap(socket: AuthenticatedSocket, data: { debateId: string, vote: string }) {
    try {
      if (!socket.userId) return;

      const { debateId, vote } = data;

      if (!['KEEP', 'SWAP'].includes(vote)) {
        this.io.to(socket.id).emit('vote-error', { error: 'Vote must be KEEP or SWAP' });
        return;
      }

      const voteValue = vote === 'KEEP' ? 1 : -1;

      // Create or update vote
      const existingVote = await prisma.debateVote.findFirst({
        where: {
          debateId,
          userId: socket.userId,
          type: 'KEEP_SWAP'
        }
      });

      if (existingVote) {
        await prisma.debateVote.update({
          where: { id: existingVote.id },
          data: { value: voteValue }
        });
      } else {
        await prisma.debateVote.create({
          data: {
            debateId,
            userId: socket.userId,
            type: 'KEEP_SWAP',
            value: voteValue
          }
        });
      }

      // Get updated counts
      const keepVotes = await prisma.debateVote.count({
        where: {
          debateId,
          type: 'KEEP_SWAP',
          value: 1
        }
      });

      const swapVotes = await prisma.debateVote.count({
        where: {
          debateId,
          type: 'KEEP_SWAP',
          value: -1
        }
      });

      // Update round
      const currentRound = await prisma.debateRound.findFirst({
        where: { debateId },
        orderBy: { roundNumber: 'desc' }
      });

      if (currentRound) {
        await prisma.debateRound.update({
          where: { id: currentRound.id },
          data: {
            keepVotes,
            swapVotes
          }
        });
      }

      // Broadcast updated counts
      this.io.to(`debate-${debateId}`).emit('keep-swap-votes-updated', {
        keepVotes,
        swapVotes
      });

      this.io.to(socket.id).emit('vote-success', { keepVotes, swapVotes });
    } catch (error) {
      this.io.to(socket.id).emit('vote-error', { error: 'Failed to vote keep/swap' });
    }
  }

  private async handleAddReaction(socket: AuthenticatedSocket, data: { messageId: string, type: string }) {
    try {
      if (!socket.userId) return;

      const { messageId, type } = data;

      if (!['AGREE', 'DISAGREE', 'FACT_CHECK', 'CITE_SOURCE'].includes(type)) {
        this.io.to(socket.id).emit('reaction-error', { error: 'Invalid reaction type' });
        return;
      }

      // Get the message to find debateId
      const message = await prisma.debateMessage.findUnique({
        where: { id: messageId }
      });

      if (!message) {
        this.io.to(socket.id).emit('reaction-error', { error: 'Message not found' });
        return;
      }

      // Check if user already reacted with this type
      const existingReaction = await prisma.debateReaction.findFirst({
        where: {
          messageId,
          userId: socket.userId,
          type: type as any
        }
      });

      if (existingReaction) {
        // Remove reaction
        await prisma.debateReaction.delete({
          where: { id: existingReaction.id }
        });
      } else {
        // Add reaction
        await prisma.debateReaction.create({
          data: {
            debateId: message.debateId,
            messageId,
            userId: socket.userId,
            type: type as any
          }
        });
      }

      // Get updated reactions
      const reactions = await prisma.debateReaction.findMany({
        where: { messageId },
        include: {
          user: {
            select: { id: true, username: true }
          }
        }
      });

      // Broadcast updated reactions
      const messageForRound = await prisma.debateMessage.findUnique({
        where: { id: messageId },
        select: { roundId: true }
      });

      if (messageForRound) {
        const round = await prisma.debateRound.findUnique({
          where: { id: messageForRound.roundId },
          select: { debateId: true }
        });

        if (round) {
          this.io.to(`debate-${round.debateId}`).emit('reactions-updated', {
            messageId,
            reactions
          });
        }
      }

      this.io.to(socket.id).emit('reaction-success', { messageId, reactions });
    } catch (error) {
      this.io.to(socket.id).emit('reaction-error', { error: 'Failed to add reaction' });
    }
  }

  // Public methods for external use
  public async startDebateTimer(debateId: string, duration: number) {
    const timer = setTimeout(async () => {
      await this.endDebate(debateId);
    }, duration);

    this.debateTimers.set(debateId, timer);
  }

  public async endDebate(debateId: string) {
    try {
      await prisma.debate.update({
        where: { id: debateId },
        data: { state: 'ENDED' }
      });

      await this.rewardDebateEnd(debateId);

      this.io.to(`debate-${debateId}`).emit('debate-ended');
      
      const timer = this.debateTimers.get(debateId);
      if (timer) {
        clearTimeout(timer);
        this.debateTimers.delete(debateId);
      }
    } catch (error) {
    }
  }

  /** Top argument (+50 XP) and winning side (+25 XP) when a debate ends */
  private async rewardDebateEnd(debateId: string) {
    try {
      const submissions = await prisma.debateSubmission.findMany({
        where: { debateId, isValid: true },
        select: { id: true, userId: true, side: true },
      });
      if (submissions.length === 0) return;

      const withCounts = await Promise.all(
        submissions.map(async (s) => {
          const count = await prisma.debateVote.count({
            where: { submissionId: s.id, type: 'SUBMISSION_UPVOTE', value: 1 },
          });
          return { ...s, count };
        })
      );

      let maxVotes = 0;
      for (const row of withCounts) {
        if (row.count > maxVotes) maxVotes = row.count;
      }
      if (maxVotes > 0) {
        const topUserIds = [
          ...new Set(withCounts.filter((r) => r.count === maxVotes).map((r) => r.userId)),
        ];
        for (const uid of topUserIds) {
          await awardXP(uid, XP_VALUES.TOP_ARGUMENT_DEBATE);
        }
      }

      let goodTotal = 0;
      let badTotal = 0;
      for (const row of withCounts) {
        if (row.side === 'GOOD') goodTotal += row.count;
        else badTotal += row.count;
      }

      let winningSide: 'GOOD' | 'BAD' | null = null;
      if (goodTotal > badTotal) winningSide = 'GOOD';
      else if (badTotal > goodTotal) winningSide = 'BAD';

      if (winningSide) {
        const winnerUserIds = [
          ...new Set(
            submissions.filter((s) => s.side === winningSide).map((s) => s.userId)
          ),
        ];
        for (const uid of winnerUserIds) {
          await awardXP(uid, XP_VALUES.WINNING_SIDE);
        }
      }
    } catch {
      // ignore XP errors
    }
  }

  public async updateDebateState(debateId: string, state: string) {
    try {
      await prisma.debate.update({
        where: { id: debateId },
        data: { state: state as any }
      });

      this.io.to(`debate-${debateId}`).emit('debate-state-changed', { state });
    } catch (error) {
    }
  }

  public getIO() {
    return this.io;
  }
}
