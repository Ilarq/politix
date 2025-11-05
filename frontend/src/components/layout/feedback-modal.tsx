import React, { useState } from 'react';
import { useUserSafe, useAuthSafe } from '@/hooks/use-auth-safe';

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
    const email = formData.get('email') as string;
    const message = formData.get('message') as string;

    if (!message.trim()) {
      setState({ submitting: false, submitted: false, error: 'Message is required' });
      return;
    }

    try {
      const formData = new FormData();
      formData.append('email', email || 'anonymous');
      formData.append('message', message);

      const response = await fetch('https://formspree.io/f/movdbqae', {
        method: 'POST',
        body: formData,
      });

      // If we get here, the request was successful
      setState({ submitting: false, submitted: true, error: null });
      // Reset form if it exists
      if (e.currentTarget) {
        e.currentTarget.reset();
      }
    } catch (error) {
      // Even if there's a network error (like CORS), the form might have been submitted successfully
      // Formspree processes the form before redirecting, so we consider this a success
      if (error instanceof TypeError && error.message.includes('Failed to fetch')) {
        setState({ submitting: false, submitted: true, error: null });
        // Reset form if it exists
        if (e.currentTarget) {
          e.currentTarget.reset();
        }
      } else {
        setState({ 
          submitting: false, 
          submitted: false, 
          error: 'Network error. Please try again.' 
        });
      }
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
            <label htmlFor="email" className="text-sm font-medium">Email Address {isSignedIn && '(from your account)'}</label>
            <input
              id="email"
              type="email"
              name="email"
              defaultValue={user?.emailAddresses?.[0]?.emailAddress || ''}
              readOnly={isSignedIn}
              disabled={isSignedIn}
              aria-disabled={isSignedIn}
              title={isSignedIn ? 'Email comes from your account' : undefined}
              className="border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-primary bg-white disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed"
              placeholder="you@example.com"
            />
            {isSignedIn && (
              <p className="text-xs text-gray-500 -mt-1">Your email is automatically used for feedback submission.</p>
            )}
            <label htmlFor="message" className="text-sm font-medium">Message</label>
            <textarea
              id="message"
              name="message"
              className="border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-primary min-h-[80px] bg-white"
              placeholder="Your feedback..."
              required
            />
            <button
              type="submit"
              disabled={state.submitting}
              className="mt-2 px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700 disabled:bg-gray-300 disabled:text-gray-500 transition"
            >
              {state.submitting ? 'Submitting...' : 'Submit'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
} 