import React, { useState } from 'react';
import { useUserSafe, useAuthSafe } from '@/hooks/use-auth-safe';
import { submitButtonClassName } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { handleTextareaEnterSubmit } from '@/lib/keyboard-submit';

export function FeedbackModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { isSignedIn } = useAuthSafe();
  const { user } = useUserSafe();
  const [state, setState] = useState({
    submitting: false,
    submitted: false,
    error: null as string | null
  });

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setState({ submitting: true, submitted: false, error: null });

    // Check if form exists
    if (!e.currentTarget) {
      setState({ submitting: false, submitted: false, error: 'Form not found' });
      return;
    }

    const formData = new FormData(e.currentTarget);
    // Disabled inputs are omitted from FormData; signed-in users had disabled email → always use Clerk when present.
    const fromForm = (formData.get('email') as string | null)?.trim() || '';
    const email =
      fromForm ||
      user?.emailAddresses?.[0]?.emailAddress?.trim() ||
      'anonymous@example.com';
    const message = formData.get('message') as string;

    if (!message.trim()) {
      setState({ submitting: false, submitted: false, error: 'Message is required' });
      return;
    }

    try {
      const response = await fetch('/api/report/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email,
          message,
          forwardToFormspree: true,
          formspreeEndpoint: 'https://formspree.io/f/movdbqae'
        }),
      });

      if (response.ok) {
        setState({ submitting: false, submitted: true, error: null });
        if (e.currentTarget) {
          e.currentTarget.reset();
        }
      } else {
        const result = await response.json().catch(() => null);
        setState({
          submitting: false,
          submitted: false,
          error: result?.error || 'Failed to submit feedback. Please try again.',
        });
      }
    } catch (error) {
      setState({
        submitting: false,
        submitted: false,
        error: 'Network error. Please try again.'
      });
    }
  };

  if (!open) return null;

  return (
      <div className="fixed z-50 flex items-center justify-center bg-black bg-opacity-40" style={{ top: -50, left: -10, right: -10, bottom: -10, width: 'calc(100vw + 20px)', height: 'calc(100vh + 60px)' }}>
      <div className="bg-white rounded-lg shadow-lg p-6 w-full max-w-md relative">
        <button
          className="absolute top-2 right-2 text-gray-400 hover:text-gray-600 text-xl font-bold"
          onClick={onClose}
          aria-label="Close feedback form"
        >
          ×
        </button>
        <h2 className="text-xl font-semibold mb-4">Submit Feedback</h2>
        {state.submitted ? (
          <div className="text-center py-4">
            <p className="text-green-600 font-medium mb-2">Thank you for your feedback!</p>
            <p className="text-sm text-gray-600">We'll review your message and get back to you if needed.</p>
            <button
              onClick={() => setState({ submitting: false, submitted: false, error: null })}
              className="mt-2 text-blue-600 hover:text-blue-800 text-sm"
            >
              Submit another feedback
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            {state.error && (
              <div className="text-red-600 text-sm bg-red-50 p-2 rounded">
                {state.error}
              </div>
            )}
            <label htmlFor="email" className="text-sm font-medium">Email Address</label>
            <input
              id="email"
              type="email"
              name="email"
              defaultValue={user?.emailAddresses?.[0]?.emailAddress || ''}
              readOnly={isSignedIn}
              className="border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-primary bg-white read-only:bg-gray-100 read-only:text-gray-500 read-only:cursor-not-allowed"
              placeholder="you@example.com"
            />
            {isSignedIn && (
              <p className="text-xs text-gray-500 -mt-1">Your email is automatically used for feedback submission.</p>
            )}
            <label htmlFor="message" className="text-sm font-medium">Message</label>
            <textarea
              id="message"
              name="message"
              onKeyDown={(e) => handleTextareaEnterSubmit(e)}
              className="border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-primary min-h-[80px] bg-white"
              placeholder="Your feedback..."
              required
            />
            <button
              type="submit"
              disabled={state.submitting}
              className={cn(submitButtonClassName, 'mt-2 w-full px-4 py-2')}
            >
              {state.submitting ? 'Submitting...' : 'Submit'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
} 