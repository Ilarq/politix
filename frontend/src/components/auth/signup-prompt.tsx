"use client";

import { useClerk } from '@clerk/nextjs';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Lock, ArrowRight } from 'lucide-react';

interface SignupPromptProps {
  action: string; // e.g., "comment", "vote", "join discussion"
  onClose?: () => void;
}

export function SignupPrompt({ action, onClose }: SignupPromptProps) {
  const { openSignUp } = useClerk();

  const handleSignUp = async () => {
    try {
      console.log('Sign up button clicked in prompt, attempting to open modal...');
      await openSignUp({
        redirectUrl: '/',
        appearance: {
          elements: {
            modalContent: 'w-full max-w-md',
            card: 'shadow-lg'
          }
        }
      });
      console.log('Modal should be opening...');
      if (onClose) onClose();
    } catch (error) {
      console.error('Error opening sign up modal:', error);
      // Fallback: redirect to sign-up page
      window.location.href = '/sign-up';
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mb-4">
            <Lock className="w-6 h-6 text-primary" />
          </div>
          <CardTitle className="text-xl">Sign Up Required</CardTitle>
          <CardDescription>
            You need to sign up to {action}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-gray-600 text-center">
            Join Politix to participate in discussions, vote on topics, and engage with the community.
          </p>
          <div className="flex gap-3">
            <Button
              onClick={handleSignUp}
              className="flex-1"
            >
              Sign Up
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
            {onClose && (
              <Button
                variant="outline"
                onClick={onClose}
                className="flex-1"
              >
                Cancel
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}



