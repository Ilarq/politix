import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuthSafe } from './use-auth-safe';
import { useUserPreferences } from './use-user-preferences';
import toast from 'react-hot-toast';

type UserVote = 1 | -1 | 0;

function nextVoteState(
  prevUp: number,
  prevDown: number,
  prevUser: UserVote,
  clicked: 1 | -1
): { upvotes: number; downvotes: number; userVote: UserVote; apiValue: UserVote } {
  const hadUp = prevUser === 1;
  const hadDown = prevUser === -1;

  if (clicked === 1) {
    if (hadUp) {
      return {
        upvotes: Math.max(0, prevUp - 1),
        downvotes: prevDown,
        userVote: 0,
        apiValue: 0,
      };
    }
    if (hadDown) {
      return {
        upvotes: prevUp + 1,
        downvotes: Math.max(0, prevDown - 1),
        userVote: 1,
        apiValue: 1,
      };
    }
    return { upvotes: prevUp + 1, downvotes: prevDown, userVote: 1, apiValue: 1 };
  }

  if (hadDown) {
    return {
      upvotes: prevUp,
      downvotes: Math.max(0, prevDown - 1),
      userVote: 0,
      apiValue: 0,
    };
  }
  if (hadUp) {
    return {
      upvotes: Math.max(0, prevUp - 1),
      downvotes: prevDown + 1,
      userVote: -1,
      apiValue: -1,
    };
  }
  return { upvotes: prevUp, downvotes: prevDown + 1, userVote: -1, apiValue: -1 };
}

export function useCommentVote(commentId: string, initialUpvotes: number, initialDownvotes: number) {
  const { isSignedIn, getToken } = useAuthSafe();
  const { getPreference, setPreference } = useUserPreferences();
  const [upvotes, setUpvotes] = useState(initialUpvotes);
  const [downvotes, setDownvotes] = useState(initialDownvotes);
  const [userVote, setUserVote] = useState<UserVote>(0);
  const countsRef = useRef({ upvotes: initialUpvotes, downvotes: initialDownvotes, userVote: 0 as UserVote });

  useEffect(() => {
    setUpvotes(initialUpvotes);
    setDownvotes(initialDownvotes);
    countsRef.current.upvotes = initialUpvotes;
    countsRef.current.downvotes = initialDownvotes;
  }, [initialUpvotes, initialDownvotes]);

  useEffect(() => {
    countsRef.current = { ...countsRef.current, upvotes, downvotes, userVote };
  }, [upvotes, downvotes, userVote]);

  const loadUserVote = useCallback(async () => {
    if (!commentId) {
      setUserVote(0);
      countsRef.current.userVote = 0;
      return;
    }
    try {
      const headers: Record<string, string> = {};
      let url = `/api/comment-votes?commentId=${encodeURIComponent(commentId)}`;

      if (isSignedIn) {
        const token = await getToken();
        if (token) headers.Authorization = `Bearer ${token}`;
      } else if (typeof window !== 'undefined') {
        const anonymousId = getPreference('anonymousId', '');
        if (!anonymousId) {
          setUserVote(0);
          countsRef.current.userVote = 0;
          return;
        }
        url += `&userId=${encodeURIComponent(anonymousId)}`;
      } else {
        return;
      }

      const res = await fetch(url, { headers, cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      const v = data.userVote;
      const uv: UserVote = v === 1 ? 1 : v === -1 ? -1 : 0;
      setUserVote(uv);
      countsRef.current.userVote = uv;
    } catch {
      /* ignore */
    }
  }, [commentId, isSignedIn, getToken, getPreference]);

  useEffect(() => {
    loadUserVote();
  }, [loadUserVote]);

  const applyVote = useCallback(
    async (clicked: 1 | -1) => {
      const snap = countsRef.current;
      const previousUpvotes = snap.upvotes;
      const previousDownvotes = snap.downvotes;
      const previousUserVote = snap.userVote;

      const next = nextVoteState(snap.upvotes, snap.downvotes, snap.userVote, clicked);
      countsRef.current = {
        upvotes: next.upvotes,
        downvotes: next.downvotes,
        userVote: next.userVote,
      };
      setUpvotes(next.upvotes);
      setDownvotes(next.downvotes);
      setUserVote(next.userVote);

      let userId: string | null = null;
      if (isSignedIn) {
        userId = 'signed-in-user';
      } else if (typeof window !== 'undefined') {
        let anonymousId = getPreference('anonymousId', '');
        if (!anonymousId) {
          anonymousId = `anon-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
          setPreference('anonymousId', anonymousId);
        }
        userId = anonymousId;
      }

      if (!userId) {
        countsRef.current = {
          upvotes: previousUpvotes,
          downvotes: previousDownvotes,
          userVote: previousUserVote,
        };
        setUpvotes(previousUpvotes);
        setDownvotes(previousDownvotes);
        setUserVote(previousUserVote);
        return null;
      }

      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (isSignedIn) {
          try {
            const token = await getToken();
            if (token) headers.Authorization = `Bearer ${token}`;
          } catch {
            /* continue */
          }
        }

        const response = await fetch('/api/comment-votes', {
          method: 'POST',
          headers,
          body: JSON.stringify({ commentId, voteValue: next.apiValue, userId }),
        });

        if (!response.ok) {
          throw new Error(`Failed to vote: ${response.status}`);
        }

        const data = await response.json();
        const finalUp = data.upvotes ?? next.upvotes;
        const finalDown = data.downvotes ?? next.downvotes;
        const uv = data.userVote;
        const finalUser: UserVote = uv === 1 ? 1 : uv === -1 ? -1 : 0;
        countsRef.current = { upvotes: finalUp, downvotes: finalDown, userVote: finalUser };
        setUpvotes(finalUp);
        setDownvotes(finalDown);
        setUserVote(finalUser);

        return { upvotes: finalUp, downvotes: finalDown };
      } catch {
        countsRef.current = {
          upvotes: previousUpvotes,
          downvotes: previousDownvotes,
          userVote: previousUserVote,
        };
        setUpvotes(previousUpvotes);
        setDownvotes(previousDownvotes);
        setUserVote(previousUserVote);
        toast.error('Failed to vote. Please try again.');
        return null;
      }
    },
    [commentId, isSignedIn, getToken, getPreference, setPreference]
  );

  return {
    upvotes,
    downvotes,
    userVote,
    applyVote,
  };
}
