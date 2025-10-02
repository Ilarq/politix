import { Request, Response } from 'express';
// import { PrismaClient } from '@prisma/client'; // Unused for now

// In-memory debate state storage
const debateStates = new Map<string, any>();

// Create a new debate
export const createDebate = async (req: Request, res: Response) => {
  try {
    const { articleId, articleTitle } = req.body;
    console.log('Creating debate for article:', { articleId, articleTitle });

    const debateId = `debate_${Date.now()}`;
    const debateState = createNewDebateState(debateId, articleId, articleTitle);
    debateStates.set(debateId, debateState);

    console.log('Mock debate created successfully:', debateId);
    return res.json({ debate: { ...debateState, id: debateId } });
  } catch (error) {
    // Error creating debate
    return res.status(500).json({ error: 'Failed to create debate' });
  }
};

// Get active debate
export const getActiveDebate = async (_req: Request, res: Response) => {
  try {
    // Return the first available debate or create a mock one
    const debateId = 'mock_debate_123';
    let debateState = debateStates.get(debateId);
    
    if (!debateState) {
      debateState = createNewDebateState(debateId, 'mock_article_123', 'Trump: Close to deal, maybe even peace in Gaza');
      debateStates.set(debateId, debateState);
    }

    return res.json(debateState);
  } catch (error) {
    // Error fetching active debate
    return res.status(500).json({ error: 'Failed to fetch active debate' });
  }
};

// Get debate state
export const getDebateState = async (req: Request, res: Response) => {
  try {
    const { debateId } = req.params;
    console.log('Getting debate state for:', debateId);

    let debateState = debateStates.get(debateId);
    
    if (!debateState) {
      debateState = createNewDebateState(debateId, 'mock_article_123', 'Trump: Close to deal, maybe even peace in Gaza');
      debateStates.set(debateId, debateState);
    }

    // Only reset if this is a fresh debate state (not already initialized)
    if (!debateState.phaseStartTime) {
      debateState.currentRound = 0;
      debateState.phase = 'submission_drafting';
      debateState.timeRemaining = 10;
      debateState.phaseDuration = 10000;
      debateState.phaseStartTime = Date.now();
      debateState.currentSpeaker = null;
      debateState.turnPhase = null;
      debateState.turnTimeRemaining = null;
      debateState.spotlightDebaters = [];
      debateState.messages = [];
      debateState.submissions = [];
      // Clear user roles to force fresh side selection
      debateState.userRoles.clear();
      debateState.userVotes.clear();
      debateState.userSubmissions.clear();
      debateState.keepVotes = 0;
      debateState.swapVotes = 0;
    }

    // Update time remaining and handle phase transitions
    const now = Date.now();
    const elapsed = now - debateState.phaseStartTime;
    const remaining = Math.max(0, debateState.phaseDuration - elapsed);
    debateState.timeRemaining = Math.floor(remaining / 1000);

    // Auto-advance phases
    if (remaining <= 0 && debateState.isActive) {
      await advancePhase(debateState);
    }

    // Handle turn timing during debate phases
    if (debateState.phase === 'spotlight_debate' && debateState.currentSpeaker) {
      await handleTurnTiming(debateState);
    }

    // Get user's specific role and side
    const userId = req.headers['x-user-id'] as string;
    const userRole = userId ? debateState.userRoles.get(userId) : null;
    
    console.log('User ID from header:', userId);
    console.log('User role found:', userRole);
    console.log('All user roles:', Object.fromEntries(debateState.userRoles));
    console.log('User roles map size:', debateState.userRoles.size);
    
    // Convert Maps to objects for JSON serialization
    const responseState = {
      ...debateState,
      userRoles: Object.fromEntries(debateState.userRoles),
      userVotes: Object.fromEntries(debateState.userVotes),
      userSubmissions: Object.fromEntries(debateState.userSubmissions),
      userRole: userRole?.role || null,
      userSide: userRole?.side || null
    };

    console.log('Returning debate state:', responseState.id, 'Phase:', responseState.phase);
    return res.json(responseState);
  } catch (error) {
    // Error getting debate state
    return res.status(500).json({ error: 'Failed to get debate state' });
  }
};

// Submit hook
export const submitHook = async (req: Request, res: Response) => {
  try {
    const { debateId } = req.params;
    const { side, text, userId, username } = req.body;

    const debateState = debateStates.get(debateId);
    if (!debateState) {
      return res.status(404).json({ error: 'Debate not found' });
    }

    // Validate submission
    const validation = validateHookSubmission(debateState, text, userId, side);
    if (!validation.isValid) {
      return res.status(400).json({ error: validation.error });
    }

    // Create submission
    const submission = {
      id: `submission_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      text: text.trim(),
      side,
      userId,
      username,
      wordCount: text.trim().split(/\s+/).length,
      slotNumber: null,
      isValid: true,
      isRejected: false,
      rejectionReason: null,
      submittedAt: new Date().toISOString(),
      votes: 0,
      userVoted: false
    };

    // Check if user already submitted
    const existingSubmission = Array.from(debateState.userSubmissions.values())
      .find((s: any) => s.userId === userId && s.side === side);
    
    if (existingSubmission) {
      return res.status(400).json({ error: 'You have already submitted a hook for this side' });
    }

    // Add submission
    debateState.submissions.push(submission);
    debateState.userSubmissions.set(`${userId}_${side}`, submission);

    console.log('Hook submitted:', submission.id, 'by', username);
    return res.json({ success: true, submission });
  } catch (error) {
    // Error submitting hook
    return res.status(500).json({ error: 'Failed to submit hook' });
  }
};

// Vote on submission
export const voteSubmission = async (req: Request, res: Response) => {
  try {
    const { submissionId } = req.params;
    const { userId, value } = req.body;

    const debateState = debateStates.get('mock_debate_123');
    if (!debateState) {
      return res.status(404).json({ error: 'Debate not found' });
    }

    const submission = debateState.submissions.find((s: any) => s.id === submissionId);
    if (!submission) {
      return res.status(404).json({ error: 'Submission not found' });
    }

    // Check if user already voted
    const voteKey = `${userId}_${submissionId}`;
    if (debateState.userVotes.has(voteKey)) {
      return res.status(400).json({ error: 'You have already voted on this submission' });
    }

    // Add vote
    submission.votes += value;
    debateState.userVotes.set(voteKey, { submissionId, userId, value });

    console.log('Vote added:', submissionId, 'by', userId, 'value:', value);
    return res.json({ success: true, votes: submission.votes });
  } catch (error) {
    // Error voting on submission
    return res.status(500).json({ error: 'Failed to vote on submission' });
  }
};

// Submit debate message
export const submitMessage = async (req: Request, res: Response) => {
  try {
    const { roundId: _roundId } = req.params;
    const { content, userId, username } = req.body;

    const debateState = debateStates.get('mock_debate_123');
    if (!debateState) {
      return res.status(404).json({ error: 'Debate not found' });
    }

    // Validate message
    if (!content || content.trim().length < 10) {
      return res.status(400).json({ error: 'Message must be at least 10 characters long' });
    }

    if (debateState.currentSpeaker !== userId) {
      return res.status(400).json({ error: 'It is not your turn to speak' });
    }

    // Create message
    const message = {
      id: `message_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      content: content.trim(),
      userId,
      username,
      wordCount: content.trim().split(/\s+/).length,
      turnNumber: debateState.roundData.currentTurn + 1,
      isLowEffort: content.trim().split(/\s+/).length < 20,
      createdAt: new Date().toISOString(),
      reactions: {},
      userReacted: false
    };

    debateState.messages.push(message);
    // Don't increment currentTurn here - advanceTurn will handle it

    // Move to next speaker
    await advanceTurn(debateState);

    console.log('Message submitted:', message.id, 'by', username);
    return res.json({ success: true, message });
  } catch (error) {
    // Error submitting message
    return res.status(500).json({ error: 'Failed to submit message' });
  }
};

// Vote keep/swap
export const voteKeepSwap = async (req: Request, res: Response) => {
  try {
    const { debateId } = req.params;
    const { vote, userId } = req.body;

    const debateState = debateStates.get(debateId);
    if (!debateState) {
      return res.status(404).json({ error: 'Debate not found' });
    }

    if (debateState.phase !== 'keep_swap_voting') {
      return res.status(400).json({ error: 'Keep/swap voting is not currently active' });
    }

    // Check if user already voted
    const voteKey = `${userId}_keep_swap`;
    if (debateState.userVotes.has(voteKey)) {
      return res.status(400).json({ error: 'You have already voted' });
    }

    // Add vote
    if (vote === 'keep') {
      debateState.keepVotes++;
    } else if (vote === 'swap') {
      debateState.swapVotes++;
    }

    debateState.userVotes.set(voteKey, { vote, userId });

    console.log('Keep/swap vote added:', vote, 'by', userId);
    return res.json({ success: true, keepVotes: debateState.keepVotes, swapVotes: debateState.swapVotes });
  } catch (error) {
    // Error voting keep/swap
    return res.status(500).json({ error: 'Failed to vote keep/swap' });
  }
};

// Join debate
export const joinDebate = async (req: Request, res: Response) => {
  try {
    const { debateId } = req.params;
    const { role, side, userId, username } = req.body;

    const debateState = debateStates.get(debateId);
    if (!debateState) {
      return res.status(404).json({ error: 'Debate not found' });
    }

    // Check if user already joined
    if (debateState.userRoles.has(userId)) {
      return res.status(400).json({ error: 'You have already joined this debate' });
    }

    // Add user role
    debateState.userRoles.set(userId, { role, side, username });
    debateState.activeViewers++;

    console.log('User joined debate:', userId, 'role:', role, 'side:', side);
    console.log('Current user roles after join:', Object.fromEntries(debateState.userRoles));
    return res.json({ success: true, userId, role, side });
  } catch (error) {
    // Error joining debate
    return res.status(500).json({ error: 'Failed to join debate' });
  }
};

// Helper function to create new debate state
function createNewDebateState(debateId: string, articleId: string, articleTitle: string) {
  return {
    id: debateId,
    articleId,
    articleTitle,
    state: 'pre_debate',
    phase: 'submission_drafting',
    currentRound: 0,
    maxRounds: 3, // Production: 3 rounds per debate
    timeRemaining: 10, // 10 seconds for testing (can be increased for production)
    slotsRemaining: {
      good: 250,
      bad: 250
    },
    totalSlots: {
      good: 250,
      bad: 250
    },
    currentSpeaker: null,
    currentTurnOrder: [],
    turnPhase: null,
    turnTimeRemaining: null,
    activeViewers: 1,
    submissions: [],
    spotlightDebaters: [],
    messages: [],
    userRoles: new Map(),
    userVotes: new Map(),
    userSubmissions: new Map(),
    phaseStartTime: Date.now(),
    phaseDuration: 10000, // 10 seconds for testing (can be increased for production)
    isActive: true,
    turnStartTime: null,
    turnDuration: null,
    keepVotes: 0,
    swapVotes: 0,
    roundData: {
      currentTurn: 0,
      totalTurns: 0,
      debaterA1: null,
      debaterA2: null,
      debaterB1: null,
      debaterB2: null
    }
  };
}

// Helper function to validate hook submission
function validateHookSubmission(debateState: any, text: string, _userId: string, side: string) {
  if (debateState.phase !== 'submission_open') {
    return { isValid: false, error: 'Hook submission is not currently open' };
  }

  if (!text || text.trim().length < 10) {
    return { isValid: false, error: 'Hook must be at least 10 characters long' };
  }

  if (text.trim().length > 500) {
    return { isValid: false, error: 'Hook must be less than 500 characters' };
  }

  const wordCount = text.trim().split(/\s+/).length;
  if (wordCount < 5) {
    return { isValid: false, error: 'Hook must be at least 5 words long' };
  }

  if (wordCount > 100) {
    return { isValid: false, error: 'Hook must be less than 100 words' };
  }

  if (!['good', 'bad'].includes(side)) {
    return { isValid: false, error: 'Invalid side. Must be "good" or "bad"' };
  }

  return { isValid: true };
}

// Helper function to advance debate phases
async function advancePhase(debateState: any) {
  const now = Date.now();
  
  switch (debateState.phase) {
    case 'submission_drafting':
      debateState.phase = 'submission_open';
      debateState.phaseDuration = 10000; // 10 seconds for testing
      debateState.phaseStartTime = now;
      console.log('Phase advanced to: submission_open');
      break;
      
    case 'submission_open':
      debateState.phase = 'voting';
      debateState.phaseDuration = 10000; // 10 seconds for testing
      debateState.phaseStartTime = now;
      console.log('Phase advanced to: voting');
      break;
      
    case 'voting':
      await selectDebaters(debateState);
      break;
      
    case 'spotlight_debate':
      // Check if we need to do keep/swap voting
      if (debateState.currentRound >= 1 && debateState.currentRound % 2 === 0) {
        debateState.phase = 'keep_swap_voting';
        debateState.phaseDuration = 10000; // 10 seconds for testing
        debateState.phaseStartTime = now;
        debateState.keepVotes = 0;
        debateState.swapVotes = 0;
        console.log('Phase advanced to: keep_swap_voting');
      } else {
        await advanceToNextRound(debateState);
      }
      break;
      
    case 'keep_swap_voting':
      // Process keep/swap votes
      if (debateState.swapVotes > debateState.keepVotes) {
        await rotateDebaters(debateState);
      }
      await advanceToNextRound(debateState);
      break;
      
    default:
      console.log('Unknown phase:', debateState.phase);
  }
}

// Helper function to select debaters
async function selectDebaters(debateState: any) {
  const goodSubmissions = debateState.submissions
    .filter((s: any) => s.side === 'good')
    .sort((a: any, b: any) => b.votes - a.votes)
    .slice(0, 2);
    
  const badSubmissions = debateState.submissions
    .filter((s: any) => s.side === 'bad')
    .sort((a: any, b: any) => b.votes - a.votes)
    .slice(0, 2);

  // Create spotlight debaters
  debateState.spotlightDebaters = [
    ...goodSubmissions.map((s: any, i: number) => ({
      id: `spotlight_${s.id}`,
      userId: s.userId,
      username: s.username,
      side: 'good',
      position: `A${i + 1}`,
      roundsUsed: 0,
      isActive: true
    })),
    ...badSubmissions.map((s: any, i: number) => ({
      id: `spotlight_${s.id}`,
      userId: s.userId,
      username: s.username,
      side: 'bad',
      position: `B${i + 1}`,
      roundsUsed: 0,
      isActive: true
    }))
  ];

  // Set up turn order
  debateState.currentTurnOrder = [
    debateState.spotlightDebaters[0]?.userId,
    debateState.spotlightDebaters[2]?.userId,
    debateState.spotlightDebaters[1]?.userId,
    debateState.spotlightDebaters[3]?.userId
  ].filter(Boolean);

  debateState.currentSpeaker = debateState.currentTurnOrder[0];
  debateState.turnPhase = 'speaking';
  debateState.turnTimeRemaining = 10; // 10 seconds for testing
  debateState.turnStartTime = Date.now();
  debateState.turnDuration = 10000;

  debateState.phase = 'spotlight_debate';
  debateState.currentRound = 1;
  debateState.phaseDuration = 10000; // 10 seconds for testing
  debateState.phaseStartTime = Date.now();

  console.log('Debaters selected:', debateState.spotlightDebaters.map((d: any) => d.username));
}

// Helper function to handle turn timing
async function handleTurnTiming(debateState: any) {
  const now = Date.now();
  const elapsed = now - debateState.turnStartTime;
  const remaining = Math.max(0, debateState.turnDuration - elapsed);
  debateState.turnTimeRemaining = Math.floor(remaining / 1000);

  if (remaining <= 0) {
    if (debateState.turnPhase === 'speaking') {
      // Transition to reading phase
      debateState.turnPhase = 'reading';
      debateState.turnTimeRemaining = 5; // 5 seconds reading time
      debateState.turnStartTime = now;
      debateState.turnDuration = 5000;
    } else if (debateState.turnPhase === 'reading') {
      // Move to next speaker
      await advanceTurn(debateState);
    }
  }
}

// Helper function to advance turn
async function advanceTurn(debateState: any) {
  const currentIndex = debateState.currentTurnOrder.indexOf(debateState.currentSpeaker);
  const nextIndex = (currentIndex + 1) % debateState.currentTurnOrder.length;
  
  debateState.currentSpeaker = debateState.currentTurnOrder[nextIndex];
  debateState.turnPhase = 'speaking';
  debateState.turnTimeRemaining = 10; // 10 seconds for testing
  debateState.turnStartTime = Date.now();
  debateState.turnDuration = 10000;
  debateState.roundData.currentTurn++;

  console.log('Turn advanced to:', debateState.currentSpeaker);
}

// Helper function to advance to next round
async function advanceToNextRound(debateState: any) {
  // End debates after maxRounds (production behavior)
  if (debateState.currentRound >= debateState.maxRounds) {
    debateState.phase = 'ended';
    debateState.isActive = false;
    console.log('Debate ended after', debateState.maxRounds, 'rounds');
    return;
  }

  debateState.currentRound++;
  debateState.currentSpeaker = debateState.currentTurnOrder[0];
  debateState.turnPhase = 'speaking';
  debateState.turnTimeRemaining = 10;
  debateState.turnStartTime = Date.now();
  debateState.turnDuration = 10000;
  debateState.phase = 'spotlight_debate';
  debateState.phaseDuration = 10000; // 10 seconds for testing
  debateState.phaseStartTime = Date.now();

  console.log('Advanced to round:', debateState.currentRound);
}

// Helper function to rotate debaters
async function rotateDebaters(debateState: any) {
  // Simple rotation: move everyone one position
  const newOrder = [...debateState.currentTurnOrder];
  const first = newOrder.shift();
  newOrder.push(first);
  
  debateState.currentTurnOrder = newOrder;
  debateState.currentSpeaker = newOrder[0];
  
  console.log('Debaters rotated');
}

// TESTING: Reset debate to beginning
export const resetDebate = async (req: Request, res: Response) => {
  try {
    const { debateId } = req.params;
    
    // Create a fresh debate state
    const newDebateState = createNewDebateState(debateId, 'mock_article_123', 'Trump: Close to deal, maybe even peace in Gaza');
    debateStates.set(debateId, newDebateState);
    
    console.log('Debate reset for testing:', debateId);
    return res.json({ success: true, message: 'Debate reset to beginning' });
  } catch (error) {
    // Error resetting debate
    return res.status(500).json({ error: 'Failed to reset debate' });
  }
};