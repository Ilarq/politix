"use client";

import { SignUpButton } from '@clerk/nextjs';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Lock, ArrowRight } from 'lucide-react';

interface SignupPromptProps {
  action: string; // e.g., "comment", "vote", "join discussion"
  onClose?: () => void;
}

export function SignupPrompt({ action, onClose }: SignupPromptProps) {
  // Remove custom handler - let SignUpButton handle it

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
            <SignUpButton 
              mode="modal"
              redirectUrl="/"
              appearance={{
                elements: {
                  modalContent: "w-full max-w-md",
                  card: "shadow-lg border-0",
                  headerTitle: "text-xl font-bold",
                  headerSubtitle: "text-sm text-gray-600"
                }
              }}
            >
              <button className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90 px-4 py-2 rounded-md flex items-center justify-center">
                Sign Up
                <ArrowRight className="ml-2 h-4 w-4" />
              </button>
            </SignUpButton>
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



