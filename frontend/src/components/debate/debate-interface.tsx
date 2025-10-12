'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useAuthSafe, useClerkSafe } from '@/hooks/use-auth-safe';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { 
  Clock, 
  Users, 
  MessageSquare, 
  ThumbsUp, 
  ThumbsDown, 
  Crown,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Mic,
  Eye,
  Target,
  Zap,
  Flag,
  Volume2,
  VolumeX
} from 'lucide-react';
import { toast } from 'sonner';
import { BackButton } from '@/components/ui/back-button';
import { SignInPrompt } from '@/components/ui/signin-prompt';

interface DebateState {
  id: string;
  articleId: string;
  articleTitle: string;
  state: string;
  phase: string;
  currentRound: number;
  maxRounds: number;
  timeRemaining: number;
  slotsRemaining: { good: number; bad: number };
  totalSlots: { good: number; bad: number };
  currentSpeaker: string | null;
  currentTurnOrder: string[];
  turnPhase: string | null;
  turnTimeRemaining: number | null;
  activeViewers: number;
  submissions: Array<{
    id: string;
    text: string;
    side: string;
    userId: string;
    username: string;
    wordCount: number;
    slotNumber: number | null;
    isValid: boolean;
    isRejected: boolean;
    rejectionReason: string | null;
    submittedAt: string;
    votes: number;
    userVoted: boolean;
  }>;
  spotlightDebaters: Array<{
    id: string;
    userId: string;
    username: string;
    side: string;
    position: string;
    roundsUsed: number;
    isActive: boolean;
  }>;
  messages: Array<{
    id: string;
    content: string;
    userId: string;
    username: string;
    wordCount: number;
    turnNumber: number;
    isLowEffort: boolean;
    createdAt: string;
    reactions: Record<string, number>;
    userReacted: boolean;
  }>;
  userRole: string | null;
  userSide: string | null;
  currentRoundData: any;
  keepVotes: number;
  swapVotes: number;
}

interface DebateInterfaceProps {
  debateId: string;
  userSide?: 'good' | 'bad' | 'watch';
  skipSideSelection?: boolean;
}

export function DebateInterface({ debateId, userSide: propUserSide, skipSideSelection = false }: DebateInterfaceProps) {
  const { isSignedIn, getToken, userId } = useAuthSafe();
  const { user } = useClerkSafe();
  const [debateState, setDebateState] = useState<DebateState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hookText, setHookText] = useState('');
  const [messageText, setMessageText] = useState('');
  const [selectedSubmissions, setSelectedSubmissions] = useState<Set<string>>(new Set());
  const [sideSelectionTimer, setSideSelectionTimer] = useState(10);
  const [sideSelectionPhase, setSideSelectionPhase] = useState(!skipSideSelection);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [showDebaterSelection, setShowDebaterSelection] = useState(false);
  const [selectedDebaters, setSelectedDebaters] = useState<string[]>([]);
  const [expandedHooks, setExpandedHooks] = useState<Set<string>>(new Set());
  const [submissionWarning, setSubmissionWarning] = useState<string>('');
  const [userProfile, setUserProfile] = useState<{ username: string; politicalAffiliation: string } | null>(null);
  const [debaterPopupDismissed, setDebaterPopupDismissed] = useState(false);
  const [showReportPopup, setShowReportPopup] = useState(false);
  const [reportedUser, setReportedUser] = useState<any>(null);
  const [showSignupPrompt, setShowSignupPrompt] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Fetch user profile
  const fetchUserProfile = async () => {
    try {
      const token = await getToken();
      const response = await fetch('/api/users/me', {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      if (response.ok) {
        const data = await response.json();
        setUserProfile(data);
      }
    } catch (err) {
      // Error fetching user profile - using fallback
    }
  };

  // Fetch debate state
  const fetchDebateState = async () => {
    try {
      const token = await getToken();
      const userId = user?.id;
      
      console.log('Fetching debate state with user ID:', userId);
      console.log('Current user ID:', currentUserId);
      console.log('User ID from user object:', user?.id);
      
      const response = await fetch(`/api/debate/${debateId}/state`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'x-user-id': userId || '',
        },
      });
      
      if (response.ok) {
        const data = await response.json();
        
        console.log('Received debate state:', data);
        console.log('User role from server:', data.userRole);
        console.log('User side from server:', data.userSide);
        console.log('User ID:', userId);
        
        // The backend now returns userRole and userSide directly
        // No need to extract from userRoles map
        
        // Override with prop values if provided
        if (propUserSide) {
          data.userSide = propUserSide;
          data.userRole = propUserSide === 'watch' ? 'watch' : 'debate';
        }
        
        console.log('Final user role:', data.userRole);
        console.log('Final user side:', data.userSide);
        
        // TESTING: Always show side selection when phase is submission_drafting (reset state)
        // TODO: Remove this for production - this is only for testing purposes
        if (data.phase === 'submission_drafting' && (!data.userRole || !data.userSide)) {
          console.log('Phase is submission_drafting and user has no role, showing side selection for testing');
          setSideSelectionPhase(true);
          setSideSelectionTimer(10); // Reset timer for testing
          setShowDebaterSelection(false); // Reset popup states
          setDebaterPopupDismissed(false);
        } else if (data.userRole && data.userSide) {
          console.log('User already has role, skipping side selection');
          setSideSelectionPhase(false);
        } else if (userId) {
          console.log('User has no role, showing side selection');
          setSideSelectionPhase(true);
        } else {
          console.log('User ID not available, not showing side selection yet');
          setSideSelectionPhase(false);
        }
        
        setDebateState(data);
      } else {
        setError('Failed to fetch debate state');
      }
    } catch (err) {
      setError('Error connecting to server');
    } finally {
      setLoading(false);
    }
  };

  // Set current user ID from user object
  useEffect(() => {
    if (user?.id) {
      console.log('Setting current user ID:', user.id);
      setCurrentUserId(user.id);
    }
  }, [user]);

  useEffect(() => {
    if (debateId && user?.id) {
      console.log('User loaded, fetching debate state');
      fetchDebateState();
      fetchUserProfile();
      // Poll for updates every 1 second
      const interval = setInterval(fetchDebateState, 1000);
      return () => clearInterval(interval);
    }
  }, [debateId, user?.id]);

  // Side selection timer
  useEffect(() => {
    if (sideSelectionPhase && sideSelectionTimer > 0) {
      const timer = setTimeout(() => {
        setSideSelectionTimer(prev => prev - 1);
      }, 1000);
      return () => clearTimeout(timer);
    } else if (sideSelectionPhase && sideSelectionTimer === 0) {
      setSideSelectionPhase(false);
    }
  }, [sideSelectionPhase, sideSelectionTimer]);

  // Check for debater selection
  useEffect(() => {
    if (debateState?.phase !== 'spotlight_debate') {
      setShowDebaterSelection(false);
      setDebaterPopupDismissed(false);
      return;
    }

    if (debateState?.spotlightDebaters && 
        debateState.spotlightDebaters.length > 0 && 
        !showDebaterSelection && 
        !debaterPopupDismissed) {
      setSelectedDebaters(debateState.spotlightDebaters.map(d => d.username));
      setShowDebaterSelection(true);
      
      // Auto-hide popup after 3 seconds
      setTimeout(() => {
        setShowDebaterSelection(false);
        setDebaterPopupDismissed(true);
      }, 3000);
    }
  }, [debateState?.spotlightDebaters, debateState?.phase, showDebaterSelection, debaterPopupDismissed]);

  // Auto-scroll to bottom of messages when new messages are added
  useEffect(() => {
    if (messagesEndRef.current) {
      const messagesContainer = messagesEndRef.current.parentElement;
      if (messagesContainer) {
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
      }
    }
  }, [debateState?.messages]);

  // Join debate
  const joinDebate = async (role: 'debate' | 'watch', side?: 'good' | 'bad') => {
    if (!isSignedIn) {
      setShowSignupPrompt(true);
      return;
    }
    
    try {
      const token = await getToken();
      const userId = user?.id; // Always use user.id directly
      
      if (!userId) {
        toast.error('User ID not available. Please try again.');
        return;
      }
      
      // Check if user already has a role
      if (debateState?.userRole && debateState?.userSide) {
        console.log('User already has role, skipping join');
        setSideSelectionPhase(false);
        return;
      }
      
      console.log('Joining debate with:', { role, side, userId, username: userProfile?.username || user?.username || user?.firstName || 'Anonymous' });
      console.log('Current user ID:', currentUserId);
      console.log('User ID from user object:', user?.id);
      console.log('About to make API call to join debate...');
      
      const response = await fetch(`/api/debate/${debateId}/join`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
          'x-user-id': userId,
        },
        body: JSON.stringify({ 
          role, 
          side, 
          userId,
          username: userProfile?.username || user?.username || user?.firstName || 'Anonymous'
        }),
      });
      
      if (response.ok) {
        const data = await response.json();
        console.log('Join debate response:', data);
        setCurrentUserId(data.userId);
        toast.success(`Joined as ${role}${side ? ` (${side} side)` : ''}!`);
        
        // Update local state immediately
        if (debateState) {
          setDebateState({
            ...debateState,
            userRole: role,
            userSide: side || null
          });
        }
        setSideSelectionPhase(false);
        
        // Fetch updated state from server
        setTimeout(() => {
          fetchDebateState();
        }, 100);
      } else {
        const error = await response.json();
        // Join debate error - using fallback
        toast.error(error.error || 'Failed to join debate');
      }
    } catch (err) {
      toast.error('Error joining debate');
    }
  };

  // Submit hook
  const submitHook = async () => {
    if (!isSignedIn) {
      setShowSignupPrompt(true);
      return;
    }
    
    setSubmissionWarning('');
    
    if (!hookText.trim()) {
      setSubmissionWarning('Please enter a hook');
      return;
    }

    const wordCount = hookText.trim().split(/\s+/).length;
    if (wordCount < 3) {
      setSubmissionWarning('Hook must be at least 3 words long');
      return;
    }
    
    if (!debateState?.userSide || debateState.userSide === 'watch') {
      setSubmissionWarning('Please select a side first (Agree or Disagree)');
      return;
    }

    if (debateState.phase !== 'submission_open') {
      setSubmissionWarning('Hook submission is not currently open');
      return;
    }
    if (wordCount > 100) {
      setSubmissionWarning('Hook must be less than 100 words');
      return;
    }

    try {
      const token = await getToken();
      const response = await fetch(`/api/debate/${debateId}/submit-hook`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          text: hookText,
          side: debateState.userSide,
          userId: user?.id,
          username: userProfile?.username || user?.username || user?.firstName || 'Anonymous',
        }),
      });
      
      if (response.ok) {
        setHookText('');
        toast.success('Hook submitted successfully!');
        fetchDebateState();
      } else {
        const error = await response.json();
        setSubmissionWarning(error.error || 'Failed to submit hook');
      }
    } catch (err) {
      setSubmissionWarning('Error submitting hook');
    }
  };

  // Vote on submission
  const voteSubmission = async (submissionId: string, value: number) => {
    if (!isSignedIn) {
      setShowSignupPrompt(true);
      return;
    }
    
    try {
      const token = await getToken();
      const response = await fetch(`/api/debate/${debateId}/vote-submission`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          submissionId,
          userId: user?.id,
          value
        }),
      });
      
      if (response.ok) {
        toast.success('Vote recorded!');
        fetchDebateState();
      } else {
        const error = await response.json();
        toast.error(error.error || 'Failed to vote');
      }
    } catch (err) {
      toast.error('Error voting');
    }
  };

  // Submit debate message
  const submitMessage = async () => {
    if (!isSignedIn) {
      setShowSignupPrompt(true);
      return;
    }
    
    if (!messageText.trim()) {
      toast.error('Please enter a message');
      return;
    }

    const wordCount = messageText.trim().split(/\s+/).length;
    if (wordCount < 5) {
      toast.error('Message must be at least 5 words long');
      return;
    }

    if (debateState?.currentSpeaker !== user?.id) {
      toast.error('It is not your turn to speak');
      return;
    }

    try {
      const token = await getToken();
      const response = await fetch(`/api/debate/mock_round_123/submit-message`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          content: messageText,
          userId: user?.id,
          username: userProfile?.username || user?.username || user?.firstName || 'Anonymous'
        }),
      });
      
      if (response.ok) {
        setMessageText('');
        toast.success('Message submitted!');
        fetchDebateState();
      } else {
        const error = await response.json();
        toast.error(error.error || 'Failed to submit message');
      }
    } catch (err) {
      toast.error('Error submitting message');
    }
  };


  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-red-600 mb-4">Error</h2>
          <p className="text-gray-600">{error}</p>
        </div>
      </div>
    );
  }

  if (!debateState) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold mb-4">Debate Not Found</h2>
          <p className="text-gray-600">The requested debate could not be found.</p>
        </div>
      </div>
    );
  }

  // Get debater positions for center circle
  const getDebaterByPosition = (position: string) => {
    return debateState.spotlightDebaters.find(d => d.position === position);
  };

  const debaterA1 = getDebaterByPosition('A1');
  const debaterA2 = getDebaterByPosition('A2');
  const debaterB1 = getDebaterByPosition('B1');
  const debaterB2 = getDebaterByPosition('B2');

  return (
    <div className="min-h-screen bg-gray-50">
      <BackButton />
      
      <div className="container mx-auto py-8 px-4">
        {/* Coming Soon Message */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold mb-4">Live Debate</h1>
          <div className="bg-white rounded-lg p-12 shadow-lg max-w-2xl mx-auto">
            <div className="text-6xl mb-6">🚀</div>
            <h2 className="text-3xl font-bold text-gray-800 mb-4">Coming Really Soon!</h2>
            <p className="text-lg text-gray-600 mb-6">
              We're working hard to bring you an amazing live debate experience. 
              Stay tuned for real-time political discussions and interactive debates!
            </p>
            <div className="flex justify-center items-center gap-4 text-sm text-gray-500">
              <div className="flex items-center gap-1">
                <Users className="w-4 h-4" />
                <span>Real-time debates</span>
              </div>
              <div className="flex items-center gap-1">
                <MessageSquare className="w-4 h-4" />
                <span>Interactive discussions</span>
              </div>
              <div className="flex items-center gap-1">
                <Target className="w-4 h-4" />
                <span>Live voting</span>
              </div>
            </div>
          </div>
        </div>

        {/* End of Coming Soon Message */}
      </div>
      
      <SignInPrompt 
        action="interact"
        isOpen={showSignupPrompt}
        onClose={() => setShowSignupPrompt(false)}
      />
    </div>
  );
}

// Placeholder component to replace the entire debate interface
export function ComingSoonDebateInterface() {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto py-8 px-4">
        {/* Coming Soon Message */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold mb-4">Live Debate</h1>
          <div className="bg-white rounded-lg p-12 shadow-lg max-w-2xl mx-auto">
            <div className="text-6xl mb-6">🚀</div>
            <h2 className="text-3xl font-bold text-gray-800 mb-4">Coming Really Soon!</h2>
            <p className="text-lg text-gray-600 mb-6">
              We're working hard to bring you an amazing live debate experience. 
              Stay tuned for real-time political discussions and interactive debates!
            </p>
            <div className="flex justify-center items-center gap-4 text-sm text-gray-500">
              <div className="flex items-center gap-1">
                <Users className="w-4 h-4" />
                <span>Real-time debates</span>
              </div>
              <div className="flex items-center gap-1">
                <MessageSquare className="w-4 h-4" />
                <span>Interactive discussions</span>
              </div>
              <div className="flex items-center gap-1">
                <Target className="w-4 h-4" />
                <span>Live voting</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
