import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';

const prisma = new PrismaClient();

const voteSchema = z.object({
  postId: z.string(),
  value: z.number().refine((val: number) => val === 1 || val === -1, {
    message: 'Vote value must be either 1 or -1',
  }),
});

interface VoteCount {
  value: number;
  _count: number;
}

export class VoteController {
  async createVote(req: Request, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const { postId, value } = voteSchema.parse(req.body);

      // Check if user has already voted
      const existingVote = await prisma.vote.findFirst({
        where: {
          userId: req.user.id,
          postId,
        },
      });

      if (existingVote) {
        // Update existing vote
        await prisma.vote.update({
          where: { id: existingVote.id },
          data: { value },
        });
      } else {
        // Create new vote
        await prisma.vote.create({
          data: {
            userId: req.user.id,
            postId,
            value,
          },
        });
      }

      // Get updated vote counts
      const votes = await prisma.vote.groupBy({
        by: ['value'],
        where: { postId },
        _count: true,
      }) as VoteCount[];

      const upvotes = votes.find((v: VoteCount) => v.value === 1)?._count || 0;
      const downvotes = votes.find((v: VoteCount) => v.value === -1)?._count || 0;

      res.json({ upvotes, downvotes });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: error.errors });
      }
      console.error('Vote creation error:', error);
      res.status(500).json({ error: 'Failed to create vote' });
    }
  }

  async getVotes(req: Request, res: Response) {
    try {
      const { postId } = req.params;

      const votes = await prisma.vote.groupBy({
        by: ['value'],
        where: { postId },
        _count: true,
      }) as VoteCount[];

      const upvotes = votes.find((v: VoteCount) => v.value === 1)?._count || 0;
      const downvotes = votes.find((v: VoteCount) => v.value === -1)?._count || 0;

      res.json({ upvotes, downvotes });
    } catch (error) {
      console.error('Get votes error:', error);
      res.status(500).json({ error: 'Failed to get votes' });
    }
  }
} 