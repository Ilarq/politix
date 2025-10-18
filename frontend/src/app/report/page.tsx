'use client';

import { useState, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useAuthSafe, useUserSafe } from '@/hooks/use-auth-safe';
import { toast } from 'react-hot-toast';

export default function ReportPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { isSignedIn } = useAuthSafe();
  const { user } = useUserSafe();
  
  const [reportData, setReportData] = useState<{
    questionId?: string;
    username?: string;
    content?: string;
    title?: string;
    type?: 'question' | 'comment' | 'reply';
  } | null>(null);
  
  const [reportForm, setReportForm] = useState<{ 
    email: string; 
    message: string; 
  }>({ 
    email: '', 
    message: '' 
  });
  
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);

  useEffect(() => {
    // Get report data from URL parameters
    const questionId = searchParams.get('questionId');
    const username = searchParams.get('username');
    const content = searchParams.get('content');
    const title = searchParams.get('title');
    const type = searchParams.get('type') as 'question' | 'comment' | 'reply' || 'question';

    if (questionId && username && content) {
      setReportData({
        questionId,
        username,
        content,
        title: title || undefined,
        type
      });
    }

    // Pre-fill email if user is signed in
    if (isSignedIn && user?.emailAddresses?.[0]?.emailAddress) {
      setReportForm(prev => ({
        ...prev,
        email: user.emailAddresses[0].emailAddress
      }));
    }
  }, [searchParams, isSignedIn, user]);

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportData || !reportForm.email || !reportForm.message) {
      toast.error('Please fill in all required fields');
      return;
    }

    setIsSubmittingReport(true);
    try {
      // Create form data for Formspree
      const formData = new FormData();
      formData.append('email', reportForm.email);

      const reportMessage = `Report for ${reportData.type} by ${reportData.username}:\n\n${reportData.type === 'question' ? 'Question' : 'Content'} ID: ${reportData.questionId}\n${reportData.title ? `Title: "${reportData.title}"\n` : ''}Content: "${reportData.content}"\n\nReport Message: ${reportForm.message}`;

      formData.append('message', reportMessage);

      const response = await fetch('https://formspree.io/f/xrbypzqd', {
        method: 'POST',
        body: formData,
        mode: 'no-cors', // This prevents CORS issues with Formspree redirects
      });

      // With no-cors mode, we can't check response.ok, so we assume success
      // Formspree will handle the submission and redirect
      toast.success('Report submitted successfully!');
      
      // Show redirecting state
      setIsRedirecting(true);
      
      // Redirect back to discussions page after a short delay
      setTimeout(() => {
        router.push('/discussions');
      }, 1500);
      
    } catch (error) {
      console.error('Error submitting report:', error);
      toast.error('Failed to submit report. Please try again.');
    } finally {
      setIsSubmittingReport(false);
    }
  };

  const handleCancel = () => {
    router.push('/discussions');
  };

  if (!reportData) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-white rounded-lg shadow-md p-8 max-w-md w-full mx-4">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Invalid Report</h1>
          <p className="text-gray-600 mb-6">No report data found. Please go back and try again.</p>
          <button
            onClick={handleCancel}
            className="w-full px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
          >
            Go Back to Discussions
          </button>
        </div>
      </div>
    );
  }

  // Show redirecting state
  if (isRedirecting) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Report Submitted Successfully!</h1>
          <p className="text-gray-600 mb-4">Redirecting you back to discussions...</p>
          <div className="flex items-center justify-center space-x-2 text-sm text-gray-500">
            <div className="animate-pulse">•</div>
            <div className="animate-pulse" style={{ animationDelay: '0.2s' }}>•</div>
            <div className="animate-pulse" style={{ animationDelay: '0.4s' }}>•</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center py-8">
      <div className="bg-white rounded-lg shadow-md p-8 max-w-2xl w-full mx-4">
        <h1 className="text-2xl font-bold text-gray-900 mb-6">Report Content</h1>
        
        <div className="mb-6 p-4 bg-gray-100 rounded-lg">
          <h3 className="font-semibold text-gray-900 mb-2">Content Being Reported:</h3>
          <p className="text-sm text-gray-600 mb-2">
            <strong>Author:</strong> {reportData.username}
          </p>
          {reportData.title && (
            <p className="text-sm text-gray-600 mb-2">
              <strong>Title:</strong> {reportData.title}
            </p>
          )}
          <p className="text-sm text-gray-600 mb-2">
            <strong>Type:</strong> {reportData.type}
          </p>
          <div className="mt-2 p-3 bg-white rounded border">
            <p className="text-sm text-gray-800">{reportData.content}</p>
          </div>
        </div>

        <form onSubmit={handleSubmitReport} className="space-y-6">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
              Your Email Address *
            </label>
            <input
              type="email"
              id="email"
              required
              value={reportForm.email}
              onChange={(e) => setReportForm(prev => ({ ...prev, email: e.target.value }))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSubmitReport(e);
                }
              }}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="your@email.com"
            />
          </div>

          <div>
            <label htmlFor="message" className="block text-sm font-medium text-gray-700 mb-2">
              Report Reason *
            </label>
            <textarea
              id="message"
              required
              value={reportForm.message}
              onChange={(e) => setReportForm(prev => ({ ...prev, message: e.target.value }))}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmitReport(e);
                }
              }}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              rows={5}
              placeholder="Please explain why you're reporting this content..."
            />
            <p className="text-xs text-gray-500 mt-1">
              Be specific about what violates our community guidelines.
            </p>
          </div>

          <div className="flex gap-4 pt-4">
            <button
              type="button"
              onClick={handleCancel}
              className="flex-1 px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmittingReport || !reportForm.email || !reportForm.message}
              className="flex-1 px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 disabled:bg-gray-400 rounded-md transition-colors flex items-center justify-center"
            >
              {isSubmittingReport ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Submitting Report...
                </>
              ) : (
                'Submit Report'
              )}
            </button>
          </div>
        </form>

        <div className="mt-6 p-4 bg-blue-50 rounded-lg">
          <h4 className="font-medium text-blue-900 mb-2">Report Guidelines</h4>
          <ul className="text-sm text-blue-800 space-y-1">
            <li>• Report content that violates our community guidelines</li>
            <li>• Include harassment, hate speech, or inappropriate content</li>
            <li>• Provide specific details about what you're reporting</li>
            <li>• Reports are reviewed by our moderation team</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
