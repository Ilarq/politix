import { useState, useEffect, useCallback } from 'react'
import { useAuthSafe } from './use-auth-safe'
import { useUserPreferences } from './use-user-preferences'
import { generateApiUserId } from '@/lib/user-id-manager'
import toast from 'react-hot-toast'

interface UseVoteProps {
  postId: string
  initialUpvotes: number
  initialDownvotes: number
}

export function useVote({ postId, initialUpvotes, initialDownvotes }: UseVoteProps) {
  const { isSignedIn, getToken, isLoaded } = useAuthSafe()
  const { getPreference, setPreference } = useUserPreferences()
  
  // Local state for optimistic updates
  const [upvotes, setUpvotes] = useState(initialUpvotes)
  const [downvotes, setDownvotes] = useState(initialDownvotes)
  const [loading, setLoading] = useState(false)
  const [userVote, setUserVote] = useState<'upvote' | 'downvote' | null>(null)

  // Fetch user's current vote status
  const fetchUserVote = useCallback(async () => {
    if (!isLoaded || !postId) {
      return;
    }

    try {
      const token = await getToken();
      
      // Generate a consistent user ID using the centralized manager
      const userId = generateApiUserId(null, isSignedIn);

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };

      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const response = await fetch(`/api/vote/${postId}`, {
        method: 'GET',
        headers,
      });

      if (response.ok) {
        const data = await response.json();
        setUpvotes(data.upvotes || initialUpvotes)
        setDownvotes(data.downvotes || initialDownvotes)
        // Convert numeric userVote to string format
        if (data.userVote === 1) {
          setUserVote('upvote')
        } else if (data.userVote === -1) {
          setUserVote('downvote')
        } else {
          setUserVote(null)
        }
      }
    } catch (error) {
      // Silent error handling
    }
  }, [isLoaded, isSignedIn, postId, getToken, getPreference, setPreference]);

  // Track if vote status has been loaded (prevents double voting)
  const [voteStatusLoaded, setVoteStatusLoaded] = useState(false);

  // Reset vote status loaded when postId changes
  useEffect(() => {
    setVoteStatusLoaded(false);
    setUserVote(null);
  }, [postId]);

  // Sync with initial values when they change AND fetch fresh votes
  useEffect(() => {
    // Always fetch fresh vote counts from the API when initial values change
    // This ensures we have the latest counts matching the home page
    const fetchFreshVotes = async () => {
      if (!postId || !isLoaded) return;
      
      try {
        const token = await getToken();
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        if (token) {
          headers['Authorization'] = `Bearer ${token}`;
        }

        const response = await fetch(`/api/vote/${postId}`, {
          method: 'GET',
          headers,
        });
        
        if (response.ok) {
          const data = await response.json();
          setUpvotes(data.upvotes || initialUpvotes);
          setDownvotes(data.downvotes || initialDownvotes);
          // Convert numeric userVote to string format
          if (data.userVote === 1) {
            setUserVote('upvote');
          } else if (data.userVote === -1) {
            setUserVote('downvote');
          } else {
            setUserVote(null);
          }
          // Mark vote status as loaded to prevent double voting
          setVoteStatusLoaded(true);
        } else {
          // Fallback to initial values if fetch fails
          setUpvotes(initialUpvotes);
          setDownvotes(initialDownvotes);
          // Still mark as loaded to prevent indefinite blocking
          setVoteStatusLoaded(true);
        }
      } catch (error) {
        // Fallback to initial values on error
        setUpvotes(initialUpvotes);
        setDownvotes(initialDownvotes);
        // Still mark as loaded to prevent indefinite blocking
        setVoteStatusLoaded(true);
      }
    };
    
    fetchFreshVotes();
  }, [postId, initialUpvotes, initialDownvotes, isLoaded, getToken]);

  // Fetch user vote when auth state changes
  useEffect(() => {
    if (isLoaded && postId) {
      fetchUserVote();
    }
  }, [isLoaded, postId]); // Only depend on isLoaded and postId

  const handleVote = async (value: number) => {
    if (!postId) {
      toast.error('Article ID is missing. Cannot vote.')
      return null
    }
    
    // Prevent voting if vote status hasn't loaded yet (prevents double voting)
    if (!voteStatusLoaded) {
      toast.error('Please wait for vote status to load.')
      return null
    }
    
    setLoading(true)
    
    // Store original values for rollback
    const originalUpvotes = upvotes
    const originalDownvotes = downvotes
    const originalUserVote = userVote
    
    // Optimistic update
    let newUpvotes = upvotes
    let newDownvotes = downvotes
    let newUserVote: 'upvote' | 'downvote' | null = value === 1 ? 'upvote' : 'downvote'
    
    if (value === 1) {
      // Upvote logic
      if (userVote === 'upvote') {
        // Already upvoted, remove vote
        newUpvotes = upvotes - 1
        newUserVote = null
      } else if (userVote === 'downvote') {
        // Was downvoted, change to upvote
        newUpvotes = upvotes + 1
        newDownvotes = downvotes - 1
      } else {
        // No previous vote, add upvote
        newUpvotes = upvotes + 1
      }
    } else {
      // Downvote logic
      if (userVote === 'downvote') {
        // Already downvoted, remove vote
        newDownvotes = downvotes - 1
        newUserVote = null
      } else if (userVote === 'upvote') {
        // Was upvoted, change to downvote
        newDownvotes = downvotes + 1
        newUpvotes = upvotes - 1
      } else {
        // No previous vote, add downvote
        newDownvotes = downvotes + 1
      }
    }
    
    // Apply optimistic update
    setUpvotes(newUpvotes)
    setDownvotes(newDownvotes)
    setUserVote(newUserVote)
    
    try {

      // Get token only if user is signed in
      let token = null;
      if (isSignedIn) {
        try {
          token = await getToken();
        } catch (tokenError) {
          // Continue without token for anonymous users
        }
      }

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };

      // Add authorization header only if we have a token
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      // Generate a consistent user ID using the centralized manager
      const userId = generateApiUserId(null, isSignedIn);

      const response = await fetch(`/api/vote/${postId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          voteType: value === 1 ? 'upvote' : 'downvote',
          userId: userId,
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to vote')
      }

      const data = await response.json()
      
      // Update with server response
      setUpvotes(data.upvotes)
      setDownvotes(data.downvotes)
      // Convert numeric userVote to string format
      if (data.userVote === 1) {
        setUserVote('upvote')
      } else if (data.userVote === -1) {
        setUserVote('downvote')
      } else {
        setUserVote(null)
      }
      
      return data
    } catch (error) {
      // Rollback optimistic update on error
      setUpvotes(originalUpvotes)
      setDownvotes(originalDownvotes)
      setUserVote(originalUserVote)
      
      toast.error('Failed to vote. Please try again.')
      return null
    } finally {
      setLoading(false)
    }
  }

  return {
    upvotes,
    downvotes,
    loading,
    handleVote,
    userVote,
    voteStatusLoaded, // Export this so components can check if vote status is loaded
  }
}