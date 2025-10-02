import React, { useState } from 'react';
import { useForm, ValidationError } from '@formspree/react';

export function FeedbackModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [state, handleSubmit] = useForm("movdbqae");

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
        {state.succeeded ? (
          <p className="text-green-600 font-medium">Thank you for your feedback!</p>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <label htmlFor="email" className="text-sm font-medium">Email Address</label>
            <input
              id="email"
              type="email"
              name="email"
              className="border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-primary bg-white"
              placeholder="you@example.com"
            />
            <ValidationError prefix="Email" field="email" errors={state.errors} />
            <label htmlFor="message" className="text-sm font-medium">Message</label>
            <textarea
              id="message"
              name="message"
              className="border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:border-primary min-h-[80px] bg-white"
              placeholder="Your feedback..."
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  const form = e.currentTarget.form;
                  if (form) {
                    handleSubmit(form);
                  }
                }
              }}
            />
            <ValidationError prefix="Message" field="message" errors={state.errors} />
            <button
              type="submit"
              disabled={state.submitting}
              className="mt-2 px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700 disabled:bg-gray-300 disabled:text-gray-500 transition"
            >
              Submit
            </button>
          </form>
        )}
      </div>
    </div>
  );
} 