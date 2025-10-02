import * as express from 'express';
import { requireAuth } from '../middleware/auth';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const router = express.Router();

// Get all user questions
router.get('/questions', async (_req, res) => {
  try {
    const questions = await prisma.userQuestion.findMany({
      include: {
        user: {
          select: {
            id: true,
            username: true,
            politicalAffiliation: true
          }
        },
        answers: {
          include: {
            user: {
              select: {
                id: true,
                username: true,
                politicalAffiliation: true
              }
            },
            votes: {
              select: {
                value: true
              }
            }
          },
          orderBy: {
            createdAt: 'desc'
          }
        },
        votes: {
          select: {
            value: true
          }
        }
      },
      orderBy: [
        { createdAt: 'desc' }
      ]
    });

    // Calculate vote counts for each question and find top answer
    const questionsWithVotes = questions.map(question => {
      const upvotes = question.votes.filter(vote => vote.value === 1).length;
      const downvotes = question.votes.filter(vote => vote.value === -1).length;
      
      // Find the most upvoted answer
      let topAnswer = null;
      if (question.answers.length > 0) {
        topAnswer = question.answers.reduce((top, answer) => {
          const answerUpvotes = answer.votes.filter(vote => vote.value === 1).length;
          const topUpvotes = top.votes.filter(vote => vote.value === 1).length;
          return answerUpvotes > topUpvotes ? answer : top;
        });
        
        // Format the top answer
        topAnswer = {
          id: topAnswer.id,
          content: topAnswer.content,
          createdAt: topAnswer.createdAt,
          user: topAnswer.user,
          upvotes: topAnswer.votes.filter(vote => vote.value === 1).length,
          downvotes: topAnswer.votes.filter(vote => vote.value === -1).length
        };
      }
      
      return {
        ...question,
        upvotes,
        downvotes,
        answerCount: question.answers.length,
        topAnswer,
        votes: undefined, // Remove raw votes from response
        answers: question.answers.map(answer => ({
          ...answer,
          upvotes: answer.votes.filter(vote => vote.value === 1).length,
          downvotes: answer.votes.filter(vote => vote.value === -1).length,
          votes: undefined // Remove raw votes from response
        }))
      };
    });

    return res.json({ questions: questionsWithVotes });
  } catch (error) {
    console.error('Error fetching user questions:', error);
    return res.status(500).json({ error: 'Failed to fetch user questions' });
  }
});

// Create a new user question
router.post('/questions', requireAuth(), async (req, res) => {
  try {
    const { title, content } = req.body;

    if (!title || !content) {
      return res.status(400).json({ error: 'Title and content are required' });
    }

    const question = await prisma.userQuestion.create({
      data: {
        title: title.trim(),
        content: content.trim(),
        userId: req.user!.id
      },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            politicalAffiliation: true
          }
        }
      }
    });

    return res.status(201).json({ question });
  } catch (error) {
    console.error('Error creating user question:', error);
    return res.status(500).json({ error: 'Failed to create question' });
  }
});

// Get answers for a specific question
router.get('/questions/:questionId/answers', async (req, res) => {
  try {
    const { questionId } = req.params;

    const answers = await prisma.userAnswer.findMany({
      where: {
        questionId
      },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            politicalAffiliation: true
          }
        },
        votes: {
          select: {
            value: true
          }
        }
      },
      orderBy: [
        { createdAt: 'desc' }
      ]
    });

    // Calculate vote counts for each answer
    const answersWithVotes = answers.map(answer => {
      const upvotes = answer.votes.filter(vote => vote.value === 1).length;
      const downvotes = answer.votes.filter(vote => vote.value === -1).length;
      
      return {
        ...answer,
        upvotes,
        downvotes,
        votes: undefined // Remove raw votes from response
      };
    });

    return res.json({ answers: answersWithVotes });
  } catch (error) {
    console.error('Error fetching answers:', error);
    return res.status(500).json({ error: 'Failed to fetch answers' });
  }
});

// Create an answer for a question
router.post('/questions/:questionId/answers', requireAuth(), async (req, res) => {
  try {
    const { questionId } = req.params;
    const { content } = req.body;

    if (!content) {
      return res.status(400).json({ error: 'Content is required' });
    }

    // Check if question exists
    const question = await prisma.userQuestion.findUnique({
      where: { id: questionId }
    });

    if (!question) {
      return res.status(404).json({ error: 'Question not found' });
    }

    const answer = await prisma.userAnswer.create({
      data: {
        content: content.trim(),
        questionId,
        userId: req.user!.id
      },
      include: {
        user: {
          select: {
            id: true,
            username: true
          }
        }
      }
    });

    return res.status(201).json({ answer });
  } catch (error) {
    console.error('Error creating answer:', error);
    return res.status(500).json({ error: 'Failed to create answer' });
  }
});

// Vote on a question
router.post('/questions/:questionId/vote', requireAuth(), async (req, res) => {
  try {
    const { questionId } = req.params;
    const { value } = req.body; // 1 for upvote, -1 for downvote

    if (![1, -1].includes(value)) {
      return res.status(400).json({ error: 'Invalid vote value' });
    }

    // Check if question exists
    const question = await prisma.userQuestion.findUnique({
      where: { id: questionId }
    });

    if (!question) {
      return res.status(404).json({ error: 'Question not found' });
    }

    // Upsert vote (update if exists, create if not)
    await prisma.userQuestionVote.upsert({
      where: {
        userId_questionId: {
          userId: req.user!.id,
          questionId
        }
      },
      update: {
        value
      },
      create: {
        userId: req.user!.id,
        questionId,
        value
      }
    });

    // Get updated vote counts
    const upvotes = await prisma.userQuestionVote.count({
      where: { questionId, value: 1 }
    });
    const downvotes = await prisma.userQuestionVote.count({
      where: { questionId, value: -1 }
    });

    return res.json({ upvotes, downvotes });
  } catch (error) {
    console.error('Error voting on question:', error);
    return res.status(500).json({ error: 'Failed to vote on question' });
  }
});

// Vote on an answer
router.post('/answers/:answerId/vote', requireAuth(), async (req, res) => {
  try {
    const { answerId } = req.params;
    const { value } = req.body; // 1 for upvote, -1 for downvote

    if (![1, -1].includes(value)) {
      return res.status(400).json({ error: 'Invalid vote value' });
    }

    // Check if answer exists
    const answer = await prisma.userAnswer.findUnique({
      where: { id: answerId }
    });

    if (!answer) {
      return res.status(404).json({ error: 'Answer not found' });
    }

    // Upsert vote (update if exists, create if not)
    await prisma.userAnswerVote.upsert({
      where: {
        userId_answerId: {
          userId: req.user!.id,
          answerId
        }
      },
      update: {
        value
      },
      create: {
        userId: req.user!.id,
        answerId,
        value
      }
    });

    // Get updated vote counts
    const upvotes = await prisma.userAnswerVote.count({
      where: { answerId, value: 1 }
    });
    const downvotes = await prisma.userAnswerVote.count({
      where: { answerId, value: -1 }
    });

    return res.json({ upvotes, downvotes });
  } catch (error) {
    console.error('Error voting on answer:', error);
    return res.status(500).json({ error: 'Failed to vote on answer' });
  }
});

// Delete a user question
router.delete('/questions/:questionId', requireAuth(), async (req, res) => {
  try {
    const { questionId } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    // Check if the question exists and belongs to the user
    const question = await prisma.userQuestion.findFirst({
      where: {
        id: questionId,
        userId
      }
    });

    if (!question) {
      return res.status(404).json({ error: 'Question not found or not authorized' });
    }

    // Get all answers for this question first
    const answers = await prisma.userAnswer.findMany({
      where: { questionId: questionId },
      select: { id: true }
    });

    // Delete nested replies for each answer
    for (const answer of answers) {
      await prisma.userAnswerReply.deleteMany({
        where: { answerId: answer.id }
      });
    }

    // Delete answer votes for each answer
    for (const answer of answers) {
      await prisma.userAnswerVote.deleteMany({
        where: { answerId: answer.id }
      });
    }

    // Delete related answers
    await prisma.userAnswer.deleteMany({
      where: { questionId: questionId }
    });

    // Delete related votes
    await prisma.userQuestionVote.deleteMany({
      where: { questionId: questionId }
    });

    // Now delete the question
    await prisma.userQuestion.delete({
      where: { id: questionId }
    });

    return res.json({ success: true });
  } catch (error) {
    console.error('Error deleting question:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete a user answer
router.delete('/answers/:answerId', requireAuth(), async (req, res) => {
  try {
    const { answerId } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    // Check if the answer exists and belongs to the user
    const answer = await prisma.userAnswer.findFirst({
      where: {
        id: answerId,
        userId
      }
    });

    if (!answer) {
      return res.status(404).json({ error: 'Answer not found or not authorized' });
    }

    // Delete nested replies first
    await prisma.userAnswerReply.deleteMany({
      where: { answerId: answerId }
    });

    // Delete related votes
    await prisma.userAnswerVote.deleteMany({
      where: { answerId: answerId }
    });

    // Now delete the answer
    await prisma.userAnswer.delete({
      where: { id: answerId }
    });

    return res.json({ success: true });
  } catch (error) {
    console.error('Error deleting answer:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Reply to an answer
router.post('/answers/:answerId/reply', requireAuth(), async (req, res) => {
  try {
    const { answerId } = req.params;
    const { content } = req.body;
    const userId = req.user?.id;

    if (!content?.trim()) {
      return res.status(400).json({ error: 'Content is required' });
    }

    // Check if answer exists
    const answer = await prisma.userAnswer.findUnique({
      where: { id: answerId }
    });

    if (!answer) {
      return res.status(404).json({ error: 'Answer not found' });
    }

    // Create nested reply
    const reply = await prisma.userAnswerReply.create({
      data: {
        content: content.trim(),
        answerId: answerId,
        userId: userId!
      },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            politicalAffiliation: true
          }
        }
      }
    });

    return res.json(reply);
  } catch (error) {
    console.error('Error creating reply:', error);
    return res.status(500).json({ error: 'Failed to create reply' });
  }
});

// Get replies for an answer
router.get('/answers/:answerId/replies', async (req, res) => {
  try {
    const { answerId } = req.params;

    const replies = await prisma.userAnswerReply.findMany({
      where: { answerId },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            politicalAffiliation: true
          }
        }
      },
      orderBy: {
        createdAt: 'asc'
      }
    });

    return res.json(replies);
  } catch (error) {
    console.error('Error fetching replies:', error);
    return res.status(500).json({ error: 'Failed to fetch replies' });
  }
});


export default router;
