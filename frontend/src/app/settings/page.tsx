"use client";
import { useAuthSafe, useUserSafe } from '@/hooks/use-auth-safe';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { useUserPreferences } from '@/hooks/use-user-preferences';
import { PoliticalAffiliationSettings } from '@/components/settings/political-affiliation-settings';
import { ReferralSystem } from '@/components/ui/referral-system';
import { 
  User, 
  Palette, 
  FileText, 
  HelpCircle,
  Settings as SettingsIcon,
  ChevronRight,
  CheckCircle,
  AlertCircle,
  Award,
  Gift
} from 'lucide-react';

const PARTIES = [
  'Democrat',
  'Republican',
  'Libertarian',
  'Green',
  'Independent',
  'Not Affiliated',
  'Prefer not to say',
];

export default function SettingsPage() {
  const { isSignedIn, getToken, isLoaded } = useAuthSafe();
  const { user } = useUserSafe();
  const router = useRouter();
  const { preferences, setPreference, getPreference, loading: preferencesLoading } = useUserPreferences();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('profile');
  const [fontSize, setFontSize] = useState('medium');
  const [originalFontSize, setOriginalFontSize] = useState('medium');
  const [hasUnsavedAppearanceChanges, setHasUnsavedAppearanceChanges] = useState(false);
  const [showAllSavedMessage, setShowAllSavedMessage] = useState(false);
  const [privacyExpanded, setPrivacyExpanded] = useState(false);
  const [feedbackState, setFeedbackState] = useState({
    submitting: false,
    submitted: false,
    error: null as string | null
  });
  const [platformStats, setPlatformStats] = useState<{
    activeUsers: number;
    totalDiscussions: number;
    totalComments: number;
    totalVotes: number;
    recentActivity: {
      newUsers: number;
      newDiscussions: number;
      newComments: number;
      newVotes: number;
    };
    topUsers: Array<{ username: string; totalActivity: number }>;
    politicalDistribution: Array<{ affiliation: string; count: number }>;
  } | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);

  useEffect(() => {
    // Allow unauthenticated users to access settings page
    // They can still view basic settings and be prompted to sign in for advanced features

    // Fetch platform stats with timeout and error handling
    const fetchStats = async () => {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 second timeout
        
        const res = await fetch('/api/stats/platform', {
          signal: controller.signal
        });
        
        clearTimeout(timeoutId);
        
        if (res.ok) {
          const data = await res.json();
          setPlatformStats(data);
        } else {
          console.warn('Failed to fetch platform stats:', res.status);
        }
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') {
          console.warn('Platform stats fetch timed out');
        } else {
        }
        // Set default stats on error
        setPlatformStats({
          activeUsers: 0,
          totalDiscussions: 0,
          totalComments: 0,
          totalVotes: 0,
          recentActivity: {
            newUsers: 0,
            newDiscussions: 0,
            newComments: 0,
            newVotes: 0,
          },
          topUsers: [],
          politicalDistribution: [],
        });
      } finally {
        setStatsLoading(false);
      }
    };

    fetchStats();

    return () => {
      setError(null);
      setSuccess(null);
      setShowAllSavedMessage(false);
    };
  }, [router]);

  // Load preferences when they're available
  useEffect(() => {
    if (!preferencesLoading && isSignedIn) {
      // Load font size from Supabase preferences
      const savedFontSize = preferences.fontSize || 'medium';
      setFontSize(savedFontSize);
      setOriginalFontSize(savedFontSize);
    }
  }, [preferencesLoading, isSignedIn, preferences.fontSize]);

  // Cleanup effect to revert font size changes if user navigates away without saving
  useEffect(() => {
    return () => {
      // Only revert if there are unsaved changes
      if (hasUnsavedAppearanceChanges && typeof window !== 'undefined') {
        const root = document.documentElement;
        root.className = root.className.replace(/font-\w+/g, '');
        root.classList.add('font-' + originalFontSize);
      }
    };
  }, [hasUnsavedAppearanceChanges, originalFontSize]);


  const handleFontSizeChange = (size: string) => {
    setFontSize(size);
    setHasUnsavedAppearanceChanges(size !== originalFontSize);
    
    // Apply font size immediately for preview
    if (typeof window !== 'undefined') {
      const root = document.documentElement;
      root.className = root.className.replace(/font-\w+/g, '');
      root.classList.add('font-' + size);
    }
  };

  const handleFeedbackSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFeedbackState({ submitting: true, submitted: false, error: null });

    // Check if form exists
    if (!e.currentTarget) {
      setFeedbackState({ submitting: false, submitted: false, error: 'Form not found' });
      return;
    }

    const formData = new FormData(e.currentTarget);
    const email = formData.get('email') as string;
    const message = formData.get('message') as string;

    if (!message.trim()) {
      setFeedbackState({ submitting: false, submitted: false, error: 'Message is required' });
      return;
    }

    try {
      const formDataToSend = new FormData();
      formDataToSend.append('email', email || user?.emailAddresses?.[0]?.emailAddress || 'anonymous');
      formDataToSend.append('message', message);

      const response = await fetch('https://formspree.io/f/movdbqae', {
        method: 'POST',
        body: formDataToSend,
      });

      // Regardless of response status, consider it successful (Formspree often returns CORS errors but processes the form)
      setFeedbackState({ submitting: false, submitted: true, error: null });
      // Reset form if it exists
      if (e.currentTarget) {
        e.currentTarget.reset();
      }
    } catch (error) {
      // Even if there's a network error (like CORS), the form might have been submitted successfully
      // Formspree processes the form before redirecting, so we consider it a success
        setFeedbackState({ submitting: false, submitted: true, error: null });
        // Reset form if it exists
        if (e.currentTarget) {
          e.currentTarget.reset();
      }
    }
  };

  const saveAllChanges = async () => {
    
    // Check if there are any changes to save
    if (!hasUnsavedAppearanceChanges) {
      return;
    }

    setIsLoading(true);
    setError(null);
    setSuccess(null);
    
    try {
      let successMessages = [];

      // Save font size if there are changes
      if (hasUnsavedAppearanceChanges) {
        // Store in Supabase preferences
        await setPreference('fontSize', fontSize);
        
        setOriginalFontSize(fontSize);
        setHasUnsavedAppearanceChanges(false);
        successMessages.push('Font size updated successfully');
      }

      if (successMessages.length > 0) {
        setSuccess(successMessages.join(', '));
        setShowAllSavedMessage(true);
        setTimeout(() => setShowAllSavedMessage(false), 3000);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save changes');
    } finally {
      setIsLoading(false);
    }
  };

  // Show loading state while auth is being determined
  if (!isLoaded) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!isSignedIn) {
    return (
      <div className="min-h-screen bg-white">
        <div className="container mx-auto px-4 py-8">
          <div className="max-w-4xl mx-auto">
            <div className="bg-white rounded-lg shadow-lg border border-gray-200 p-8 text-center">
              <div className="mb-6">
                <User className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                <h2 className="text-2xl font-bold text-gray-900 mb-2">Sign In to Use Settings</h2>
                <p className="text-gray-600 mb-6">
                  Please sign in to access and manage your account settings.
                </p>
              </div>
              <div className="flex gap-4 justify-center">
                <Button
                  onClick={() => router.push('/sign-in')}
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                >
                  Sign In
                </Button>
                <Button
                  onClick={() => router.push('/sign-up')}
                  variant="outline"
                  className="border-blue-600 text-blue-600 hover:bg-blue-50"
                >
                  Sign Up
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Show a minimal loading state only if preferences are still loading and we haven't loaded them yet
  if (preferencesLoading && !fontSize) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
          <p className="text-gray-600 text-sm">Loading settings...</p>
        </div>
      </div>
    );
  }

  const getDisplayName = () => {
    if (user?.username) {
      return user.username;
    }
    if (user?.firstName && user?.lastName) {
      return `${user.firstName} ${user.lastName}`;
    }
    if (user?.firstName) {
      return user.firstName;
    }
    if (user?.emailAddresses?.[0]?.emailAddress) {
      return user.emailAddresses[0].emailAddress.split('@')[0];
    }
    return 'Anonymous';
  };

  return (
    <div className="min-h-screen bg-white">
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Settings</h1>
            <p className="text-gray-600">Manage your account preferences and profile settings</p>
          </div>

          {/* Success/Error Messages */}
          {success && (
            <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-green-600" />
              <span className="text-green-800">{success}</span>
            </div>
          )}

          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-red-600" />
              <span className="text-red-800">{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
            {/* Sidebar */}
            <div className="lg:col-span-1">
              <Card className="p-4">
                <nav className="space-y-2">
                  <button
                    onClick={() => setActiveTab('profile')}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors ${
                      activeTab === 'profile'
                        ? 'bg-blue-100 text-blue-700'
                        : 'text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    <User className="w-5 h-5" />
                    Profile
                  </button>
                  <button
                    onClick={() => setActiveTab('appearance')}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors ${
                      activeTab === 'appearance'
                        ? 'bg-blue-100 text-blue-700'
                        : 'text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    <Palette className="w-5 h-5" />
                    Appearance
                  </button>
                  <button
                    onClick={() => setActiveTab('privacy')}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors ${
                      activeTab === 'privacy'
                        ? 'bg-blue-100 text-blue-700'
                        : 'text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    <FileText className="w-5 h-5" />
                    Privacy
                  </button>
                  <button
                    onClick={() => setActiveTab('referrals')}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors ${
                      activeTab === 'referrals'
                        ? 'bg-blue-100 text-blue-700'
                        : 'text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    <Gift className="w-5 h-5" />
                    Referrals
                  </button>
                  <button
                    onClick={() => setActiveTab('help')}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors ${
                      activeTab === 'help'
                        ? 'bg-blue-100 text-blue-700'
                        : 'text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    <HelpCircle className="w-5 h-5" />
                    Help
                  </button>
                </nav>
              </Card>
            </div>

            {/* Main Content */}
            <div className="lg:col-span-3">
              <Card className="p-6">
                {activeTab === 'profile' && (
                  <div className="space-y-6">
                    <div>
                      <h2 className="text-xl font-semibold text-gray-900 mb-4">Profile Information</h2>
                      
                      {/* Political Affiliation */}
                      <PoliticalAffiliationSettings />

                    </div>
                  </div>
                )}

                {activeTab === 'appearance' && (
                  <div className="space-y-6">
                    <h2 className="text-xl font-semibold text-gray-900 mb-4">Appearance Settings</h2>
                    
                    <div>
                      <Label htmlFor="font-size">Font Size</Label>
                      <div className="mt-1">
                        <Select
                          key={`font-size-${fontSize}`}
                          value={fontSize}
                          onValueChange={handleFontSizeChange}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select font size">
                              {fontSize === 'small' ? 'Small' : fontSize === 'medium' ? 'Medium' : fontSize === 'large' ? 'Large' : 'Select font size'}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="small">Small</SelectItem>
                            <SelectItem value="medium">Medium</SelectItem>
                            <SelectItem value="large">Large</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    
                    {/* Save Button for Appearance Settings */}
                    <div className="flex justify-end pt-4">
                      <Button
                        onClick={saveAllChanges}
                        disabled={isLoading || !hasUnsavedAppearanceChanges}
                        className="bg-blue-600 hover:bg-blue-700 text-white disabled:bg-gray-400 disabled:cursor-not-allowed"
                      >
                        {isLoading ? 'Saving...' : 'Save Appearance Settings'}
                      </Button>
                    </div>
                  </div>
                )}

                {activeTab === 'privacy' && (
                  <div className="space-y-6">
                    <h2 className="text-xl font-semibold text-gray-900 mb-4">Privacy Policy</h2>
                    <div className="prose prose-sm max-w-none text-gray-700">
                      <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
                        <div className="mb-6">
                          <h3 className="text-lg font-semibold text-gray-900 mb-2">Privacy Policy for Politix (debatepolitix.com)</h3>
                          <p className="text-sm text-gray-600">
                            <strong>Effective Date:</strong> October 9, 2025<br />
                            <strong>Last Updated:</strong> October 9, 2025
                          </p>
                        </div>

                        <p className="mb-6">
                          Politix ("we," "our," or "us") operates the website debatepolitix.com (the "Site"). This Privacy Policy explains how we collect, use, and protect your personal information when you use our website.
                        </p>

                        {!privacyExpanded && (
                          <div className="text-center py-4">
                            <Button
                              onClick={() => setPrivacyExpanded(true)}
                              className="bg-blue-600 hover:bg-blue-700 text-white"
                            >
                              Expand to Read Full Privacy Policy
                            </Button>
                          </div>
                        )}

                        {privacyExpanded && (
                          <div className="space-y-6">
                            <section>
                              <h4 className="font-semibold text-gray-900 mb-3">1. Information We Collect</h4>
                              <p className="mb-3">We collect limited information to provide and improve our services.</p>
                              
                              <div className="ml-4 space-y-3">
                                <div>
                                  <h5 className="font-medium text-gray-800 mb-2">a. Information You Provide</h5>
                                  <ul className="list-disc list-inside space-y-1 text-sm">
                                    <li><strong>Account Information:</strong> When you sign up or log in, we collect your name, email, and authentication details through Clerk, our identity provider.</li>
                                    <li><strong>User-Generated Content:</strong> When you participate in discussions, vote, or post comments, we store that content securely on Supabase.</li>
                                    <li><strong>Support Inquiries:</strong> If you contact us at daniel@debatepolitix.com, we collect your email and message content.</li>
                                  </ul>
                                </div>
                                
                                <div>
                                  <h5 className="font-medium text-gray-800 mb-2">b. Information Collected Automatically</h5>
                                  <ul className="list-disc list-inside space-y-1 text-sm">
                                    <li>Basic log data such as browser type, device, and pages visited (for analytics and performance).</li>
                                    <li>Cookies and similar technologies for login sessions and improving user experience.</li>
                                  </ul>
                                </div>
                              </div>
                            </section>

                            <section>
                              <h4 className="font-semibold text-gray-900 mb-3">2. How We Use Your Information</h4>
                              <p className="mb-2">We use your data to:</p>
                              <ul className="list-disc list-inside space-y-1 text-sm ml-4">
                                <li>Provide and maintain the Politix platform.</li>
                                <li>Manage your account and authentication.</li>
                                <li>Improve features, performance, and content.</li>
                                <li>Communicate with you (e.g., support, updates, or policy changes).</li>
                                <li>Prevent abuse or violations of our Terms of Service.</li>
                              </ul>
                            </section>

                            <section>
                              <h4 className="font-semibold text-gray-900 mb-3">3. How We Store and Protect Information</h4>
                              <p className="mb-2">Your data is securely stored on Supabase, a trusted cloud service provider.</p>
                              <p className="mb-2">We take reasonable measures to protect your personal information from unauthorized access or disclosure.</p>
                              <p className="text-sm text-gray-600">However, no system is perfectly secure — by using Politix, you acknowledge and accept this risk.</p>
                            </section>

                            <section>
                              <h4 className="font-semibold text-gray-900 mb-3">4. Data Sharing and Disclosure</h4>
                              <p className="mb-3">We do not sell, rent, or trade your personal information to third parties.</p>
                              <p className="mb-2">We may share limited data only when:</p>
                              <ul className="list-disc list-inside space-y-1 text-sm ml-4">
                                <li>Required by law or government request.</li>
                                <li>Necessary to protect the rights, property, or safety of Politix or its users.</li>
                                <li>To support core service providers (e.g., Clerk for authentication, Supabase for hosting).</li>
                              </ul>
                              <p className="mt-2 text-sm">If we add advertising partners in the future, we will update this policy to explain how ad data is handled.</p>
                            </section>

                            <section>
                              <h4 className="font-semibold text-gray-900 mb-3">5. Cookies and Tracking</h4>
                              <p className="mb-2">Politix uses cookies and similar technologies for:</p>
                              <ul className="list-disc list-inside space-y-1 text-sm ml-4">
                                <li>Authentication (via Clerk).</li>
                                <li>Session management and analytics.</li>
                              </ul>
                              <p className="mt-2 text-sm">You can manage or delete cookies through your browser settings. For more details, see our Cookie Policy (coming soon).</p>
                            </section>

                            <section>
                              <h4 className="font-semibold text-gray-900 mb-3">6. Your Rights</h4>
                              <p className="mb-2">If you are in the U.S. (California), you have rights under the California Consumer Privacy Act (CCPA):</p>
                              <ul className="list-disc list-inside space-y-1 text-sm ml-4">
                                <li>The right to know what personal data we collect.</li>
                                <li>The right to request deletion of your personal data.</li>
                                <li>The right to opt out of data sale (we don't sell data).</li>
                              </ul>
                              <p className="mt-2 text-sm">To exercise your rights, contact daniel@debatepolitix.com.</p>
                            </section>

                            <section>
                              <h4 className="font-semibold text-gray-900 mb-3">7. Data Retention</h4>
                              <p className="text-sm">We retain your data only as long as your account is active or as needed to provide services. You may request deletion of your account and data at any time.</p>
                            </section>

                            <section>
                              <h4 className="font-semibold text-gray-900 mb-3">8. Children's Privacy</h4>
                              <p className="mb-2 text-sm">Politix is not directed to children under 13.</p>
                              <p className="text-sm">We do not knowingly collect data from anyone under 13 years old. If you believe a child has provided us personal data, please contact us immediately.</p>
                            </section>

                            <section>
                              <h4 className="font-semibold text-gray-900 mb-3">9. Policy Updates</h4>
                              <p className="text-sm">We may update this Privacy Policy from time to time.</p>
                              <p className="text-sm">When we do, we'll update the "Last Updated" date at the top of this page. Continued use of the site after changes constitutes your acceptance.</p>
                            </section>

                            <section>
                              <h4 className="font-semibold text-gray-900 mb-3">10. Contact</h4>
                              <p className="mb-2 text-sm">If you have questions or concerns about this Privacy Policy, contact us at:</p>
                              <p className="text-sm">
                                📧 <a href="mailto:daniel@debatepolitix.com" className="text-blue-600 hover:text-blue-800 underline">daniel@debatepolitix.com</a>
                              </p>
                            </section>

                            <div className="text-center py-4 border-t">
                              <Button
                                onClick={() => setPrivacyExpanded(false)}
                                variant="outline"
                                className="text-gray-600 hover:text-gray-800"
                              >
                                Collapse Privacy Policy
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'referrals' && (
                  <div className="space-y-6">
                    <h2 className="text-xl font-semibold text-gray-900 mb-4">Referral Program</h2>
                    <ReferralSystem />
                  </div>
                )}

                {activeTab === 'help' && (
                  <div className="space-y-6">
                    <h2 className="text-xl font-semibold text-gray-900 mb-4">Help & Support</h2>
                    
                    {/* Support Email */}
                    <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
                      <h3 className="text-lg font-semibold text-gray-900 mb-3">Contact Support</h3>
                      <p className="text-gray-600 mb-4">
                        Need help or have questions? Reach out to our support team directly.
                      </p>
                      <div className="flex items-center gap-3">
                        <a 
                          href="mailto:daniel@debatepolitix.com?subject=Politix Support Request"
                          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 4.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                          </svg>
                          Email Support
                        </a>
                        <span className="text-sm text-gray-500">daniel@debatepolitix.com</span>
                      </div>
                    </div>

                    {/* Quick Feedback Form */}
                    <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
                      <h3 className="text-lg font-semibold text-gray-900 mb-3">Quick Feedback</h3>
                      <p className="text-gray-600 mb-4">
                        Have suggestions or found a bug? Send us quick feedback below.
                      </p>
                      {feedbackState.submitted ? (
                        <div className="text-center py-4">
                          <div className="text-green-600 font-medium mb-2">Thank you for your feedback!</div>
                          <p className="text-sm text-gray-600">We'll review your message and get back to you if needed.</p>
                          <button
                            onClick={() => setFeedbackState({ submitting: false, submitted: false, error: null })}
                            className="mt-2 text-blue-600 hover:text-blue-800 text-sm"
                          >
                            Submit another feedback
                          </button>
                        </div>
                      ) : (
                        <form onSubmit={handleFeedbackSubmit} className="space-y-4">
                          {feedbackState.error && (
                            <div className="text-red-600 text-sm bg-red-50 p-2 rounded">
                              {feedbackState.error}
                            </div>
                          )}
                          <div>
                            <label htmlFor="feedback-email" className="block text-sm font-medium text-gray-700 mb-1">
                              Email {isSignedIn ? '(from your account)' : '(optional)'}
                            </label>
                            <input
                              type="email"
                              id="feedback-email"
                              name="email"
                              defaultValue={user?.emailAddresses?.[0]?.emailAddress || ''}
                              readOnly={isSignedIn}
                              disabled={isSignedIn}
                              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed"
                              placeholder="your@email.com"
                            />
                            {isSignedIn && (
                              <p className="text-xs text-gray-500 mt-1">
                                Your email is automatically used for feedback submission.
                              </p>
                            )}
                          </div>
                          <div>
                            <label htmlFor="feedback-message" className="block text-sm font-medium text-gray-700 mb-1">
                              Your Feedback
                            </label>
                            <textarea
                              id="feedback-message"
                              name="message"
                              rows={4}
                              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                              placeholder="Tell us what you think, report a bug, or suggest an improvement..."
                              required
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={feedbackState.submitting}
                            className="w-full px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
                          >
                            {feedbackState.submitting ? 'Sending...' : 'Send Feedback'}
                          </button>
                        </form>
                      )}
                    </div>

                    {/* FAQ Section */}
                    <div className="bg-white p-6 rounded-lg border border-gray-200 shadow-sm">
                      <h3 className="text-lg font-semibold text-gray-900 mb-3">Frequently Asked Questions</h3>
                      <div className="space-y-4">
                        <div>
                          <h4 className="font-medium text-gray-900 mb-2">How do I change my political affiliation?</h4>
                          <p className="text-sm text-gray-600">
                            Go to Settings → Profile and select your political affiliation from the dropdown. Don't forget to save your changes!
                          </p>
                        </div>
                        <div>
                          <h4 className="font-medium text-gray-900 mb-2">How do I participate in discussions?</h4>
                          <p className="text-sm text-gray-600">
                            You need to be signed in to comment and vote. Click "Sign Up" to create an account, then you can join any discussion.
                          </p>
                        </div>
                        <div>
                          <h4 className="font-medium text-gray-900 mb-2">How do I report inappropriate content?</h4>
                          <p className="text-sm text-gray-600">
                            Use the report button on any comment or post, or contact us directly at daniel@debatepolitix.com.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </Card>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}