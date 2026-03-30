import { Request, Response } from 'express';
import { Prisma, PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { applyAuthorUpvoteDelta } from '../services/xp-service';

const prisma = new PrismaClient();

function respondPrismaFailure(res: Response, context: string, error: unknown) {
  console.error(`[debate-arguments] ${context}`, error);

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2021' || error.code === 'P2022') {
      return res.status(503).json({
        error:
          'Community submissions tables are missing. Run database migrations on the API server (e.g. prisma migrate deploy).',
        code: 'SCHEMA_MIGRATION_REQUIRED',
      });
    }
  }
  if (error instanceof Prisma.PrismaClientInitializationError) {
    return res.status(503).json({
      error: 'Cannot connect to the database. Check DATABASE_URL on the API server.',
      code: 'DATABASE_UNAVAILABLE',
    });
  }

  const message = error instanceof Error ? error.message : String(error);
  return res.status(500).json({
    error: 'Failed to load submissions',
    ...(process.env.NODE_ENV === 'development' ? { details: message } : {}),
  });
}

function respondPrismaMutationFailure(
  res: Response,
  context: string,
  error: unknown,
  fallbackMessage: string
) {
  console.error(`[debate-arguments] ${context}`, error);
  if (error instanceof Prisma.PrismaClientKnownRequestError && (error.code === 'P2021' || error.code === 'P2022')) {
    return res.status(503).json({
      error:
        'Community submissions tables are missing. Run database migrations on the API server (e.g. prisma migrate deploy).',
      code: 'SCHEMA_MIGRATION_REQUIRED',
    });
  }
  if (error instanceof Prisma.PrismaClientInitializationError) {
    return res.status(503).json({
      error: 'Cannot connect to the database. Check DATABASE_URL on the API server.',
      code: 'DATABASE_UNAVAILABLE',
    });
  }
  const message = error instanceof Error ? error.message : String(error);
  return res.status(500).json({
    error: fallbackMessage,
    ...(process.env.NODE_ENV === 'development' ? { details: message } : {}),
  });
}

const createSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().min(1).max(5000),
  authorName: z.string().min(1).max(120).optional(),
  affiliation: z.string().min(1).max(120).optional(),
});

const voteSchema = z.object({
  value: z.number().refine((v) => v === 1 || v === -1, {
    message: 'Vote value must be either 1 (upvote) or -1 (downvote)',
  }),
});

type DebateArgumentDTO = {
  id: string;
  title: string;
  description: string;
  authorName: string;
  affiliation: string;
  upvotes: number;
  downvotes: number;
  createdAt: string;
  upvoterIds: string[];
  downvoterIds: string[];
  authorUserId: string;
};

function toDTO(args: {
  id: string;
  title: string;
  description: string;
  authorUserId: string;
  authorName: string;
  affiliation: string;
  createdAt: Date;
  votes: Array<{ userId: string; value: number }>;
}): DebateArgumentDTO {
  const upvoterIds = args.votes.filter((v) => v.value === 1).map((v) => v.userId);
  const downvoterIds = args.votes.filter((v) => v.value === -1).map((v) => v.userId);

  return {
    id: args.id,
    title: args.title,
    description: args.description,
    authorName: args.authorName,
    affiliation: args.affiliation,
    upvotes: upvoterIds.length,
    downvotes: downvoterIds.length,
    createdAt: args.createdAt.toISOString(),
    upvoterIds,
    downvoterIds,
    authorUserId: args.authorUserId,
  };
}

export class DebateArgumentsController {
  // Public: allow browsing all community submissions.
  async list(_req: Request, res: Response) {
    try {
      const submissions = await prisma.debateArgument.findMany({
        orderBy: { createdAt: 'desc' },
        include: {
          votes: {
            select: { userId: true, value: true },
          },
        },
      });

      const dtos = submissions.map((s) =>
        toDTO({
          id: s.id,
          title: s.title,
          description: s.description,
          authorUserId: s.authorUserId,
          authorName: s.authorName,
          affiliation: s.affiliation,
          createdAt: s.createdAt,
          votes: s.votes,
        })
      );

      res.json({ submissions: dtos });
    } catch (error) {
      respondPrismaFailure(res, 'list', error);
    }
  }

  // Protected: create a community submission.
  async create(req: Request, res: Response) {
    try {
      if (!req.user) return (res as any).status(401).json({ error: 'Unauthorized' });

      const { title, description, authorName, affiliation } = createSchema.parse(req.body);

      const submission = await prisma.debateArgument.create({
        data: {
          title,
          description,
          authorUserId: req.user.id,
          authorName: authorName ?? req.user.username ?? 'Member',
          affiliation: affiliation ?? req.user.politicalAffiliation ?? 'Not Affiliated',
        },
        include: {
          votes: { select: { userId: true, value: true } },
        },
      });

      res.json({
        submission: toDTO({
          id: submission.id,
          title: submission.title,
          description: submission.description,
          authorUserId: submission.authorUserId,
          authorName: submission.authorName,
          affiliation: submission.affiliation,
          createdAt: submission.createdAt,
          votes: submission.votes,
        }),
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: 'Invalid request body', details: error.errors });
      }
      return respondPrismaMutationFailure(res, 'create', error, 'Failed to create submission');
    }
  }

  // Protected: upvote/downvote with toggle-off-on-repeat.
  async vote(req: Request, res: Response) {
    try {
      if (!req.user) return (res as any).status(401).json({ error: 'Unauthorized' });

      const { argumentId } = req.params;
      if (!argumentId) return res.status(400).json({ error: 'Missing submission id' });

      const { value } = voteSchema.parse(req.body);

      const submission = await prisma.debateArgument.findUnique({
        where: { id: argumentId },
        include: { votes: true },
      });

      if (!submission) return res.status(404).json({ error: 'Submission not found' });

      const existing = await prisma.debateArgumentVote.findUnique({
        where: {
          userId_submissionId: {
            userId: req.user.id,
            submissionId: argumentId,
          },
        },
      });

      const previousValue: number | null = existing?.value ?? null;
      const nextValue = existing && existing.value === value ? 0 : value; // 0 means "removed vote"

      if (existing && existing.value === value) {
        await prisma.debateArgumentVote.delete({ where: { id: existing.id } });
      } else if (existing) {
        await prisma.debateArgumentVote.update({
          where: { id: existing.id },
          data: { value },
        });
      } else {
        await prisma.debateArgumentVote.create({
          data: {
            userId: req.user.id,
            submissionId: argumentId,
            value,
          },
        });
      }

      // XP: only upvote -> author gains/loses "upvote received" XP.
      try {
        await applyAuthorUpvoteDelta({
          authorId: submission.authorUserId,
          voterId: req.user.id,
          previousValue,
          newValue: nextValue,
        });
      } catch {
        // ignore XP errors
      }

      const updated = await prisma.debateArgument.findUnique({
        where: { id: argumentId },
        include: {
          votes: {
            select: { userId: true, value: true },
          },
        },
      });

      if (!updated) return res.status(404).json({ error: 'Submission not found after update' });

      res.json({
        submission: toDTO({
          id: updated.id,
          title: updated.title,
          description: updated.description,
          authorUserId: updated.authorUserId,
          authorName: updated.authorName,
          affiliation: updated.affiliation,
          createdAt: updated.createdAt,
          votes: updated.votes,
        }),
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: 'Invalid request body', details: error.errors });
      }
      return respondPrismaMutationFailure(res, 'vote', error, 'Failed to vote');
    }
  }

  // Protected: only allow author to delete their submission.
  async remove(req: Request, res: Response) {
    try {
      if (!req.user) return (res as any).status(401).json({ error: 'Unauthorized' });

      const { argumentId } = req.params;
      if (!argumentId) return res.status(400).json({ error: 'Missing submission id' });

      const submission = await prisma.debateArgument.findUnique({ where: { id: argumentId } });
      if (!submission) return res.status(404).json({ error: 'Submission not found' });
      if (submission.authorUserId !== req.user.id) return res.status(403).json({ error: 'Forbidden' });

      await prisma.debateArgument.delete({ where: { id: argumentId } });
      res.json({ success: true });
    } catch (error) {
      return respondPrismaMutationFailure(res, 'remove', error, 'Failed to delete submission');
    }
  }
}

