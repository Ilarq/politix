"use client";

import { useAuthSafe } from '@/hooks/use-auth-safe';
import toast from 'react-hot-toast';
import { useRouter } from 'next/navigation';

export function useAuthNotification() {
  const { isSignedIn } = useAuthSafe();
  const router = useRouter();

  const showAuthRequiredNotification = (action: 'vote' | 'comment' | 'join discussion' | 'interact') => {
    const messages = {
      'vote': {
        title: 'Sign in to vote',
        message: 'You need to be signed in to vote on posts and comments.'
      },
      'comment': {
        title: 'Sign in to comment',
        message: 'You need to be signed in to share your thoughts.'
      },
      'join discussion': {
        title: 'Sign in to join discussion',
        message: 'You need to be signed in to participate in discussions.'
      },
      'interact': {
        title: 'Sign in to interact',
        message: 'You need to be signed in to interact with the community.'
      }
    };

    const config = messages[action];
    
    toast(
      `${config.title}: ${config.message}`,
      {
        duration: 5000,
        position: 'bottom-right',
        style: {
          background: '#fff',
          border: '1px solid #e5e7eb',
          borderRadius: '8px',
          boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
          padding: '12px 16px',
          fontSize: '14px',
          fontWeight: '500',
        },
      }
    );
  };

  const handleAuthAction = (action: 'vote' | 'comment' | 'join discussion' | 'interact', callback?: () => void) => {
    if (!isSignedIn) {
      showAuthRequiredNotification(action);
      return false;
    }
    
    if (callback) {
      callback();
    }
    return true;
  };

  return {
    isSignedIn,
    showAuthRequiredNotification,
    handleAuthAction
  };
}
