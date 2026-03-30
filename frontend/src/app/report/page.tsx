'use client';

import { useState, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertCircle, Flag, ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useAuthSafe, useUserSafe } from '@/hooks/use-auth-safe';
import { sanitizeReportReturnTo, reportBackLabel } from '@/lib/report-return-to';
import { isPlainEnter } from '@/lib/keyboard-submit';
import { cn } from '@/lib/utils';

export default function ReportPage() {
  const { isSignedIn } = useAuthSafe();
  const { user } = useUserSafe();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [formData, setFormData] = useState({
    email: '',
    reason: '',
    message: ''
  });

  // Auto-populate email when user signs in
  useEffect(() => {
    if (isSignedIn && user?.emailAddresses?.[0]?.emailAddress && !formData.email) {
      setFormData(prev => ({ ...prev, email: user.emailAddresses[0].emailAddress }));
    }
  }, [isSignedIn, user]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<'idle' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  // Get report data from URL parameters
  const reportData = {
    questionId: searchParams.get('questionId'),
    username: searchParams.get('username'),
    content: searchParams.get('content'),
    title: searchParams.get('title'),
    type: searchParams.get('type') || 'comment'
  };

  const returnTo = sanitizeReportReturnTo(searchParams.get('returnTo'));
  const backHref = returnTo ?? '/discussions';
  const backLinkLabel = returnTo ? reportBackLabel(returnTo) : 'Back to Discussions';

  const navigateBack = () => {
    if (returnTo) {
      router.push(returnTo);
    } else if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
    } else {
      router.push('/discussions');
    }
  };

  const reportReasons = [
    { value: 'spam', label: 'Spam or irrelevant content' },
    { value: 'harassment', label: 'Harassment or bullying' },
    { value: 'hate_speech', label: 'Hate speech or discrimination' },
    { value: 'inappropriate', label: 'Inappropriate content' },
    { value: 'misinformation', label: 'Misinformation or false information' },
    { value: 'copyright', label: 'Copyright violation' },
    { value: 'privacy', label: 'Privacy violation' },
    { value: 'other', label: 'Other (please specify in description)' }
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const submitEmail =
      formData.email?.trim() ||
      user?.emailAddresses?.[0]?.emailAddress?.trim() ||
      '';
    if (!submitEmail || !formData.reason) {
      alert('Please fill in all required fields');
      return;
    }

    setIsSubmitting(true);
    setSubmitStatus('idle');
    setErrorMessage('');

    try {
      // Submit to our API which will forward to Formspree server-side
      const response = await fetch('/api/report/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          type: reportData.type,
          targetId: reportData.questionId || 'unknown',
          reason: formData.reason,
          email: submitEmail,
          message: formData.message,
          content: reportData.content,
          username: reportData.username,
          // Forward to Formspree server-side
          forwardToFormspree: true,
          formspreeEndpoint: 'https://formspree.io/f/xrbypzqd'
        }),
      });

      const result = await response.json();

      if (response.ok) {
        const q = returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : '';
        router.push(`/report/thank-you${q}`);
        return;
      } else {
        setSubmitStatus('error');
        setErrorMessage(result.error || 'Failed to submit report. Please try again.');
      }
    } catch (error) {
      setSubmitStatus('error');
      setErrorMessage('Network error. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // Optional message field uses <Textarea submitOnEnter>; avoid double-submit on bubble
    if (e.target instanceof HTMLTextAreaElement) return;
    if (!isPlainEnter(e)) return;
    e.preventDefault();
    if (formData.email && formData.reason && !isSubmitting) {
      handleSubmit(e as React.FormEvent);
    }
  };

  return (
    <div className="container mx-auto py-8 max-w-2xl">
      <div className="mb-6">
        <Link
          href={backHref}
          className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-800 transition-colors"
        >
          <ArrowLeft size={16} />
          {backLinkLabel}
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Flag className="h-5 w-5 text-red-500" />
            Report Content
          </CardTitle>
          <CardDescription>
            Help us maintain a safe and respectful community by reporting inappropriate content.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* Report Context */}
          {(reportData.questionId || reportData.title || reportData.content) && (
            <div className="mb-6 p-4 bg-gray-50 rounded-lg border">
              <h3 className="font-medium text-gray-900 mb-2">Content Being Reported:</h3>
              <div className="space-y-1 text-sm text-gray-600">
                <p><strong>Type:</strong> {reportData.type}</p>
                {reportData.username && <p><strong>Author:</strong> {reportData.username}</p>}
                {reportData.title && <p><strong>Title:</strong> {reportData.title}</p>}
                {reportData.content && (
                  <div>
                    <strong>Content:</strong>
                    <p className="mt-1 p-2 bg-white rounded border text-xs max-h-32 overflow-y-auto">
                      {reportData.content}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Error Message */}
          {submitStatus === 'error' && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
              <div className="flex items-center gap-2 text-red-800">
                <AlertCircle size={16} />
                <span className="font-medium">Error Submitting Report</span>
              </div>
              <p className="text-red-700 text-sm mt-1">
                {errorMessage}
              </p>
            </div>
          )}

          {/* Report Form */}
          <form onSubmit={handleSubmit} className="space-y-4" onKeyDown={handleKeyDown}>
            <div>
              <Label htmlFor="email">Your Email * {isSignedIn && '(from your account)'}</Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => !isSignedIn && handleInputChange('email', e.target.value)}
                placeholder="your@email.com"
                className={cn(
                  'mt-1',
                  'read-only:bg-muted/60 read-only:text-muted-foreground read-only:cursor-not-allowed'
                )}
                required
                readOnly={isSignedIn}
              />
              <p className="text-xs text-gray-500 mt-1">
                {isSignedIn ? 'Your email is automatically used for report submission.' : 'Required for report submission and follow-up.'}
              </p>
            </div>

            <div>
              <Label htmlFor="reason">Reason for Report *</Label>
              <Select value={formData.reason} onValueChange={(value) => handleInputChange('reason', value)}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Select a reason" />
                </SelectTrigger>
                <SelectContent>
                  {reportReasons.map((reason) => (
                    <SelectItem key={reason.value} value={reason.value}>
                      {reason.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="message">Your Message (Optional)</Label>
              <Textarea
                id="message"
                value={formData.message}
                onChange={(e) => handleInputChange('message', e.target.value)}
                placeholder="Provide any additional context about why you're reporting this content..."
                className="mt-1"
                rows={4}
              />
            </div>

            <div className="flex gap-3 pt-4">
              <Button
                type="submit"
                variant="submit"
                disabled={isSubmitting || !formData.reason || !formData.email}
                className="flex-1"
              >
                {isSubmitting ? 'Submitting...' : 'Submit Report'}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={navigateBack}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
            </div>
          </form>

          <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <h4 className="font-medium text-blue-900 mb-2">What happens next?</h4>
            <ul className="text-sm text-blue-800 space-y-1">
              <li>• Your report will be reviewed by our moderation team</li>
              <li>• We'll take appropriate action if the content violates our guidelines</li>
              <li>• You may receive a follow-up email if you provided your contact information</li>
              <li>• All reports are handled confidentially</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}



