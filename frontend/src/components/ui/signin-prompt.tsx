"use client";

import { useState, useEffect } from 'react';
import { useAuthSafe } from '@/hooks/use-auth-safe';
import { useRouter } from 'next/navigation';
import { X, LogIn, MessageSquare, ThumbsUp } from 'lucide-react';
import { LoadingSpinner } from '@/components/ui/loading-spinner';

interface SignInPromptProps {
  action: 'comment' | 'vote' | 'interact';
  isOpen: boolean;
  onClose: () => void;
}

export function SignInPrompt({ action, isOpen, onClose }: SignInPromptProps) {
  const { isSignedIn, isLoaded } = useAuthSafe();
  const router = useRouter();

  // Close the prompt when user successfully signs in
  useEffect(() => {
    if (isLoaded && isSignedIn && isOpen) {
      // Add a small delay to show success state before closing
      const timer = setTimeout(() => {
        onClose();
      }, 1000);
      
      return () => clearTimeout(timer);
    }
  }, [isLoaded, isSignedIn, isOpen, onClose]);

  if (!isOpen) return null;

  // Show loading state while authentication is processing
  if (!isLoaded) {
    return (
      <div
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          margin: 0,
          padding: 0
        }}
      >
        <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 p-6 relative">
          <div className="text-center">
            <div className="flex justify-center mb-4">
              <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center text-blue-600">
                <LoadingSpinner size="md" />
              </div>
            </div>
            <h3 className="text-xl font-semibold text-gray-900 mb-2">
              Signing you in...
            </h3>
            <p className="text-gray-600">
              Please wait while we complete your sign-in.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Show success state when user is signed in
  if (isSignedIn) {
    return (
      <div
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100vw',
          height: '100vh',
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          margin: 0,
          padding: 0
        }}
      >
        <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 p-6 relative">
          <div className="text-center">
            <div className="flex justify-center mb-4">
              <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center text-green-600">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
            </div>
            <h3 className="text-xl font-semibold text-gray-900 mb-2">
              Welcome back!
            </h3>
            <p className="text-gray-600">
              You're now signed in and ready to participate.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const getActionText = () => {
    switch (action) {
      case 'comment':
        return {
          title: 'Sign Up to Comment',
          description: 'Join the discussion by creating your account.',
          icon: <MessageSquare className="w-6 h-6" />
        };
      case 'vote':
        return {
          title: 'Sign Up to Vote',
          description: 'Share your opinion by voting on posts and comments.',
          icon: <ThumbsUp className="w-6 h-6" />
        };
      case 'interact':
        return {
          title: 'Sign Up to Interact',
          description: 'Sign up to participate in discussions and share your thoughts.',
          icon: <LogIn className="w-6 h-6" />
        };
      default:
        return {
          title: 'Sign Up Required',
          description: 'Please sign up to continue.',
          icon: <LogIn className="w-6 h-6" />
        };
    }
  };

  const { title, description, icon } = getActionText();

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100vw',
        height: '100vh',
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
        margin: 0,
        padding: 0
      }}
    >
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 p-6 relative">
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Content */}
        <div className="text-center">
          <div className="flex justify-center mb-4">
            <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center text-blue-600">
              {icon}
            </div>
          </div>
          
          <h3 className="text-xl font-semibold text-gray-900 mb-2">
            {title}
          </h3>
          
          <p className="text-gray-600 mb-6">
            {description}
          </p>

          {/* Sign up button */}
          <button 
            onClick={() => {
              onClose();
              router.push('/');
            }}
            className="w-full bg-blue-600 text-white py-3 px-4 rounded-lg font-medium hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"
          >
            <LogIn className="w-4 h-4" />
            Sign Up
          </button>

          <p className="text-sm text-gray-500 mt-4">
            Create your account to join the discussion and participate in the community.
          </p>
        </div>
      </div>
    </div>
  );
}
