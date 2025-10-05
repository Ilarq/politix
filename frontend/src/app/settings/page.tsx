"use client";
import { useAuth, useUser } from '@clerk/nextjs';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { 
  User, 
  Palette, 
  FileText, 
  HelpCircle,
  Settings as SettingsIcon,
  ChevronRight,
  CheckCircle,
  AlertCircle,
  Award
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
  const { isSignedIn, getToken } = useAuth();
  const { user } = useUser();
  const router = useRouter();
  const [politicalAffiliation, setPoliticalAffiliation] = useState<string>('');
  const [originalPoliticalAffiliation, setOriginalPoliticalAffiliation] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [newUsername, setNewUsername] = useState<string>('');
  const [currentUsername, setCurrentUsername] = useState<string>('');
  const [activeTab, setActiveTab] = useState('profile');
  const [fontSize, setFontSize] = useState('medium');
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [hasUsernameChanges, setHasUsernameChanges] = useState(false);
  const [showAllSavedMessage, setShowAllSavedMessage] = useState(false);
  const [platformStats, setPlatformStats] = useState<{
    activeUsers: number;
    totalDiscussions: number;
    totalComments: number;
    totalVotes: number;
    totalDebates: number;
    recentActivity: {
      newUsers: number;
      newComments: number;
      newVotes: number;
    };
    topUsers: Array<{ username: string; totalActivity: number }>;
    politicalDistribution: Array<{ affiliation: string; count: number }>;
  } | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [lastStatsUpdate, setLastStatsUpdate] = useState<Date | null>(null);
  const [isRefreshingStats, setIsRefreshingStats] = useState(false);

  const fetchPlatformStats = async (isManualRefresh = false) => {
    if (isManualRefresh) {
      setIsRefreshingStats(true);
    }
    
    try {
      const response = await fetch('/api/stats/platform');
      if (response.ok) {
        const data = await response.json();
        setPlatformStats(data);
        setLastStatsUpdate(new Date());
      }
    } catch (error) {
      console.error('Error fetching platform stats:', error);
    } finally {
      setStatsLoading(false);
      setIsRefreshingStats(false);
    }
  };

  useEffect(() => {
    if (!isSignedIn) {
      router.push('/sign-in');
    } else {
      // Get username from Clerk user data
      if (user) {
        let username = '';
        if (user.firstName && user.lastName) {
          username = `${user.firstName} ${user.lastName}`.trim();
        } else if (user.firstName) {
          username = user.firstName;
        } else if (user.emailAddresses?.[0]?.emailAddress) {
          username = user.emailAddresses[0].emailAddress.split('@')[0];
        } else if (user.id) {
          username = `User_${user.id.slice(-6)}`;
        } else {
          username = 'Anonymous';
        }
        setCurrentUsername(username);
        console.log('Settings - Current username from Clerk:', username);
      }
      
      // Fetch current party
      fetch('/api/users/me').then(async (res) => {
        if (res.ok) {
          const data = await res.json();
          setPoliticalAffiliation(data.politicalAffiliation || '');
          setOriginalPoliticalAffiliation(data.politicalAffiliation || '');
        }
      });
    }

    // Load saved preferences
    const savedFontSize = localStorage.getItem('politix-font-size') || 'medium';
    setFontSize(savedFontSize);
    
    // Apply saved font size
    const root = document.documentElement;
    root.className = root.className.replace(/font-\w+/g, '');
    root.classList.add(`font-${savedFontSize}`);

    // Fetch platform stats
    fetchPlatformStats();

    // Set up periodic refresh of platform stats every 30 seconds
    const statsInterval = setInterval(() => {
      fetchPlatformStats();
    }, 30000); // 30 seconds

    // Cleanup interval on unmount
    return () => {
      clearInterval(statsInterval);
    };
  }, [isSignedIn, router, user]);

  // Clear success message when component unmounts or when user navigates away
  useEffect(() => {
    return () => {
      setSuccess(null);
      setShowAllSavedMessage(false);
    };
  }, []);

  // Username validation function
  const validateUsername = (username: string): { isValid: boolean; error?: string } => {
    if (!username || !username.trim()) {
      return { isValid: false, error: 'Username cannot be empty' };
    }

    if (username.includes(' ')) {
      return { isValid: false, error: 'Username cannot contain spaces' };
    }

    if (username.length < 3) {
      return { isValid: false, error: 'Username must be at least 3 characters long' };
    }

    if (username.length > 20) {
      return { isValid: false, error: 'Username must be 20 characters or less' };
    }

    // Check for vulgar words (basic list)
    const vulgarWords = ['fuck', 'shit', 'bitch', 'ass', 'damn', 'hell', 'crap', 'stupid', 'idiot', 'moron'];
    const lowerUsername = username.toLowerCase();
    for (const word of vulgarWords) {
      if (lowerUsername.includes(word)) {
        return { isValid: false, error: 'Username contains inappropriate language' };
      }
    }

    // Check for special characters (only allow alphanumeric and underscores)
    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
      return { isValid: false, error: 'Username can only contain letters, numbers, and underscores' };
    }

    return { isValid: true };
  };

  const handlePartyChange = (party: string) => {
    setPoliticalAffiliation(party);
    setHasUnsavedChanges(party !== originalPoliticalAffiliation);
  };

  const handleUsernameChange = (username: string) => {
    setNewUsername(username);
    setUsernameError(null);
    setHasUsernameChanges(username.trim() !== '' && username.trim() !== currentUsername);
    
    if (username.trim()) {
      const validation = validateUsername(username);
      if (!validation.isValid) {
        setUsernameError(validation.error || 'Invalid username');
      }
    }
  };

  const saveAllChanges = async () => {
    // Validate username if there are changes
    if (hasUsernameChanges) {
      if (!newUsername.trim()) {
        setError('Username cannot be empty');
        return;
      }

      const validation = validateUsername(newUsername);
      if (!validation.isValid) {
        setUsernameError(validation.error || 'Invalid username');
        setError(validation.error || 'Invalid username');
        return;
      }
    }

    setIsLoading(true);
    setError(null);
    setSuccess(null);
    setUsernameError(null);
    
    try {
      const token = await getToken();
      let successMessages = [];

      // Save username if there are changes
      if (hasUsernameChanges) {
        console.log('Sending username update request:', { 
          newUsername, 
          currentUsername, 
          hasUsernameChanges 
        });
        
        const usernameRes = await fetch('/api/users/profile', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ 
            username: newUsername,
            oldUsername: currentUsername 
          }),
        });
        
        console.log('Username update response status:', usernameRes.status);
        
        if (!usernameRes.ok) {
          const errorData = await usernameRes.json();
          console.error('Username update failed:', errorData);
          throw new Error(errorData.error || 'Failed to update username');
        }
        
        const successData = await usernameRes.json();
        console.log('Username update success:', successData);
        
        setCurrentUsername(newUsername);
        setNewUsername('');
        setHasUsernameChanges(false);
        successMessages.push('Username updated successfully');
      }

      // Save political affiliation if there are changes
      if (hasUnsavedChanges) {
        const partyRes = await fetch('/api/users/party', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ politicalAffiliation }),
        });
        
        if (!partyRes.ok) {
          const errorData = await partyRes.json();
          throw new Error(errorData.error || 'Failed to update political affiliation');
        }
        
        setOriginalPoliticalAffiliation(politicalAffiliation);
        setHasUnsavedChanges(false);
        successMessages.push('Political affiliation updated successfully');
      }

      if (successMessages.length > 0) {
        setSuccess(successMessages.join(' • '));
        // Auto-clear success message after 3 seconds
        setTimeout(() => {
          setSuccess(null);
        }, 3000);
        // Show "All changes saved" message briefly
        setShowAllSavedMessage(true);
        setTimeout(() => {
          setShowAllSavedMessage(false);
        }, 3000);
      } else {
        setSuccess('No changes to save');
        // Auto-clear success message after 3 seconds
        setTimeout(() => {
          setSuccess(null);
        }, 3000);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save changes');
    } finally {
      setIsLoading(false);
    }
  };


  const handleFontSizeChange = (newFontSize: string) => {
    setFontSize(newFontSize);
    localStorage.setItem('politix-font-size', newFontSize);
    
    // Apply font size to document
    const root = document.documentElement;
    root.className = root.className.replace(/font-\w+/g, '');
    root.classList.add(`font-${newFontSize}`);
    
    setSuccess('Font size updated successfully');
    // Auto-clear success message after 3 seconds
    setTimeout(() => {
      setSuccess(null);
    }, 3000);
    // Show "All changes saved" message briefly
    setShowAllSavedMessage(true);
    setTimeout(() => {
      setShowAllSavedMessage(false);
    }, 3000);
  };

  if (!isSignedIn) return null;

  const tabs = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'appearance', label: 'Appearance', icon: Palette },
    { id: 'legal', label: 'Legal', icon: FileText },
    { id: 'credits', label: 'Credits', icon: Award },
    { id: 'about', label: 'About', icon: HelpCircle },
  ];

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <SettingsIcon className="w-8 h-8 text-primary" />
          <h1 className="text-3xl font-bold">Settings</h1>
        </div>
        <p className="text-muted-foreground">Manage your account settings and preferences</p>
      </div>

      {/* Alert Messages */}
      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-red-600" />
          <span className="text-red-700">{error}</span>
        </div>
      )}
      {success && (
        <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg flex items-center gap-2">
          <CheckCircle className="w-5 h-5 text-green-600" />
          <span className="text-green-700">{success}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Sidebar */}
        <div className="lg:col-span-1">
          <Card className="p-4">
            <nav className="space-y-2">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors ${
                      activeTab === tab.id
                        ? 'bg-muted/50 text-foreground font-medium border border-border'
                        : 'hover:bg-muted text-foreground'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{tab.label}</span>
                    <ChevronRight className="w-4 h-4 ml-auto" />
                  </button>
                );
              })}
            </nav>
          </Card>
        </div>

        {/* Main Content */}
        <div className="lg:col-span-3">
          <Card className="p-6">
            {/* Profile Tab */}
            {activeTab === 'profile' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-2xl font-semibold mb-2">Profile Settings</h2>
                  <p className="text-muted-foreground">Manage your personal information and account details</p>
                </div>

                <div className="space-y-6">
                  <div>
                    <Label htmlFor="username">Username</Label>
                    <div className="mt-1">
                      <Input
                        id="username"
                        value={newUsername}
                        onChange={(e) => handleUsernameChange(e.target.value)}
                        placeholder="Enter new username"
                        className={`w-full ${usernameError ? 'border-red-500' : ''}`}
                      />
                    </div>
                    {usernameError && (
                      <p className="text-sm text-red-600 mt-1 flex items-center gap-1">
                        <AlertCircle className="w-4 h-4" />
                        {usernameError}
                      </p>
                    )}
                    <div className="text-sm text-muted-foreground mt-1">
                      Current: <Badge variant="secondary">{currentUsername}</Badge>
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      • 3-20 characters • Letters, numbers, and underscores only • No spaces or inappropriate language
                    </div>
                  </div>

                  <Separator />

                  <div>
                    <Label htmlFor="affiliation">Political Affiliation</Label>
                    <div className="mt-1">
                      <select
                        id="affiliation"
                        value={politicalAffiliation}
                        onChange={(e) => handlePartyChange(e.target.value)}
                        className="w-full p-3 border border-input rounded-md bg-background"
                      >
                        <option value="">-- Select your political affiliation --</option>
                        {PARTIES.map((party) => (
                          <option key={party} value={party}>{party}</option>
                        ))}
                      </select>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      This helps us show you relevant content and discussions
                    </p>
                  </div>

                  {/* Single Save Button */}
                  <div className="pt-4 border-t border-border">
                    <div className="flex items-center justify-between">
                      <div className="text-sm text-muted-foreground">
                        {(hasUsernameChanges || hasUnsavedChanges) && (
                          <span className="text-amber-600 flex items-center gap-1">
                            <AlertCircle className="w-4 h-4" />
                            You have unsaved changes
                          </span>
                        )}
                        {!hasUsernameChanges && !hasUnsavedChanges && showAllSavedMessage && (
                          <span className="text-green-600">All changes saved</span>
                        )}
                      </div>
                      <Button
                        onClick={saveAllChanges}
                        disabled={isLoading || (!hasUsernameChanges && !hasUnsavedChanges) || !!usernameError}
                        className="bg-green-600 hover:bg-green-700 text-white px-8 py-2"
                      >
                        {isLoading ? 'Saving...' : 'Save Changes'}
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            )}


            {/* Appearance Tab */}
            {activeTab === 'appearance' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-2xl font-semibold mb-2">Appearance</h2>
                  <p className="text-muted-foreground">Customize how Politix looks and feels</p>
                </div>

                <div className="space-y-6">
                  <div>
                    <Label htmlFor="fontSize">Font Size</Label>
                    <p className="text-sm text-muted-foreground mb-3">Adjust text size for better readability</p>
                    <select
                      id="fontSize"
                      value={fontSize}
                      onChange={(e) => handleFontSizeChange(e.target.value)}
                      className="w-full p-3 border border-input rounded-md bg-background"
                    >
                      <option value="small">Small</option>
                      <option value="medium">Medium</option>
                      <option value="large">Large</option>
                      <option value="xlarge">Extra Large</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* Legal Tab */}
            {activeTab === 'legal' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-2xl font-semibold mb-2">Legal & Policies</h2>
                  <p className="text-muted-foreground">Important legal information and platform policies</p>
                </div>

                <div className="space-y-4">
                  <div className="p-4 border rounded-lg">
                    <h3 className="font-medium mb-2">Terms of Service</h3>
                    <p className="text-sm text-muted-foreground mb-3">
                      By using Politix, you agree to our terms of service. Please read them carefully.
                    </p>
                    <div className="text-sm space-y-2">
                      <p><strong>1. Acceptance of Terms:</strong> By accessing and using Politix, you accept and agree to be bound by the terms and provision of this agreement.</p>
                      <p><strong>2. User Conduct:</strong> Users must engage in respectful, constructive political discourse. Harassment, hate speech, or personal attacks are prohibited.</p>
                      <p><strong>3. Content Responsibility:</strong> Users are responsible for their own content and must ensure it complies with applicable laws.</p>
                      <p><strong>4. Privacy:</strong> We respect your privacy and handle your data in accordance with our privacy policy.</p>
                      <p><strong>5. Modifications:</strong> We reserve the right to modify these terms at any time. Continued use constitutes acceptance of changes.</p>
                    </div>
                  </div>

                  <div className="p-4 border rounded-lg">
                    <h3 className="font-medium mb-2">Code of Conduct</h3>
                    <p className="text-sm text-muted-foreground mb-3">
                      Our community guidelines to ensure a respectful and productive environment.
                    </p>
                    <div className="text-sm space-y-2">
                      <p><strong>Be Respectful:</strong> Treat all users with dignity and respect, regardless of political differences.</p>
                      <p><strong>Stay Civil:</strong> Engage in constructive debate without personal attacks or inflammatory language.</p>
                      <p><strong>Fact-Based Discussion:</strong> Support your arguments with credible sources and evidence.</p>
                      <p><strong>No Spam:</strong> Avoid repetitive, off-topic, or promotional content.</p>
                      <p><strong>Report Violations:</strong> Help maintain our community by reporting inappropriate behavior.</p>
                    </div>
                  </div>

                  <div className="p-4 border rounded-lg">
                    <h3 className="font-medium mb-2">Privacy Policy</h3>
                    <p className="text-sm text-muted-foreground mb-3">
                      How we collect, use, and protect your personal information.
                    </p>
                    <div className="text-sm space-y-2">
                      <p><strong>Data Collection:</strong> We collect information you provide directly, such as username and political affiliation.</p>
                      <p><strong>Usage Data:</strong> We track how you interact with our platform to improve your experience.</p>
                      <p><strong>Cookies:</strong> We use cookies to maintain your session and remember your preferences.</p>
                      <p><strong>Data Security:</strong> We implement appropriate security measures to protect your information.</p>
                      <p><strong>Third Parties:</strong> We do not sell your personal information to third parties.</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Credits Tab */}
            {activeTab === 'credits' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-2xl font-semibold mb-2">Credits & Attribution</h2>
                  <p className="text-muted-foreground">We acknowledge and thank all the creators, services, and resources that make Politix possible.</p>
                </div>

                <div className="space-y-4">
                  <div className="p-4 border rounded-lg">
                    <h3 className="font-medium mb-2 flex items-center gap-2">
                      <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
                      Freepik
                    </h3>
                    <p className="text-sm text-muted-foreground mb-2">
                      Background videos, illustrations, and graphic elements used throughout the platform
                    </p>
                    <div className="flex gap-2 mb-2">
                      <Badge variant="secondary">Video Assets</Badge>
                      <Badge variant="secondary">Graphics</Badge>
                    </div>
                    <a 
                      href="https://www.freepik.com" 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-primary hover:text-primary/80 transition-colors text-sm"
                    >
                      Visit Freepik →
                    </a>
                  </div>

                  <div className="p-4 border rounded-lg">
                    <h3 className="font-medium mb-2 flex items-center gap-2">
                      <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                      Lucide React
                    </h3>
                    <p className="text-sm text-muted-foreground mb-2">
                      Icon library for UI elements and navigation throughout the platform
                    </p>
                    <div className="flex gap-2 mb-2">
                      <Badge variant="secondary">Icons</Badge>
                      <Badge variant="secondary">Open Source</Badge>
                    </div>
                    <a 
                      href="https://lucide.dev" 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-primary hover:text-primary/80 transition-colors text-sm"
                    >
                      Visit Lucide →
                    </a>
                  </div>

                  <div className="p-4 border rounded-lg">
                    <h3 className="font-medium mb-2 flex items-center gap-2">
                      <span className="w-2 h-2 bg-purple-500 rounded-full"></span>
                      Alpha Vantage
                    </h3>
                    <p className="text-sm text-muted-foreground mb-2">
                      Real-time and historical stock data and financial news for the stocks page
                    </p>
                    <div className="flex gap-2 mb-2">
                      <Badge variant="secondary">Stock Data</Badge>
                      <Badge variant="secondary">Financial News</Badge>
                    </div>
                    <a 
                      href="https://www.alphavantage.co" 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-primary hover:text-primary/80 transition-colors text-sm"
                    >
                      Visit Alpha Vantage →
                    </a>
                  </div>

                  <div className="p-4 border rounded-lg">
                    <h3 className="font-medium mb-2 flex items-center gap-2">
                      <span className="w-2 h-2 bg-orange-500 rounded-full"></span>
                      Clerk
                    </h3>
                    <p className="text-sm text-muted-foreground mb-2">
                      Complete authentication and user management solution
                    </p>
                    <div className="flex gap-2 mb-2">
                      <Badge variant="secondary">Authentication</Badge>
                      <Badge variant="secondary">User Management</Badge>
                    </div>
                    <a 
                      href="https://clerk.com" 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-primary hover:text-primary/80 transition-colors text-sm"
                    >
                      Visit Clerk →
                    </a>
                  </div>

                  <div className="p-4 border rounded-lg">
                    <h3 className="font-medium mb-2 flex items-center gap-2">
                      <span className="w-2 h-2 bg-red-500 rounded-full"></span>
                      Formspree
                    </h3>
                    <p className="text-sm text-muted-foreground mb-2">
                      Form handling service for user feedback and reports
                    </p>
                    <div className="flex gap-2 mb-2">
                      <Badge variant="secondary">Form Handling</Badge>
                      <Badge variant="secondary">Feedback</Badge>
                    </div>
                    <a 
                      href="https://formspree.io" 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-primary hover:text-primary/80 transition-colors text-sm"
                    >
                      Visit Formspree →
                    </a>
                  </div>

                  <div className="p-4 border rounded-lg bg-muted/30">
                    <h3 className="font-medium mb-2">Open Source Community</h3>
                    <p className="text-sm text-muted-foreground">
                      Special thanks to the open source community, contributors, and developers who have made the tools and libraries we use possible. Your work enables innovation and helps build better software for everyone.
                    </p>
                  </div>

                  <div className="p-4 border border-amber-200 bg-amber-50/50 rounded-lg">
                    <h3 className="font-medium text-amber-800 mb-2">Legal Notice</h3>
                    <p className="text-sm text-amber-700">
                      All third-party resources are used in accordance with their respective licenses and terms of service. 
                      This platform is for educational and demonstration purposes. Please ensure you have the appropriate 
                      rights and licenses for any content you use in your own projects.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* About Tab */}
            {activeTab === 'about' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-2xl font-semibold mb-2">About Politix</h2>
                  <p className="text-muted-foreground">Learn more about our platform and mission</p>
                </div>

                <div className="space-y-4">
                  <div className="p-4 border rounded-lg">
                    <h3 className="font-medium mb-2">Our Mission</h3>
                    <p className="text-sm text-muted-foreground">
                      Politix aims to foster constructive political discourse by providing a platform where users can engage in meaningful discussions, share diverse perspectives, and participate in democratic processes through voting and debate.
                    </p>
                  </div>

                  <div className="p-4 border rounded-lg">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-medium">Platform Statistics</h3>
                      <div className="flex items-center gap-2">
                        {lastStatsUpdate && (
                          <span className="text-xs text-muted-foreground">
                            Last updated: {lastStatsUpdate.toLocaleTimeString()}
                          </span>
                        )}
                        <span className="text-xs text-green-600 flex items-center gap-1">
                          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                          Auto-updating
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => fetchPlatformStats(true)}
                          disabled={isRefreshingStats}
                          className="h-8 px-2"
                        >
                          {isRefreshingStats ? (
                            <div className="w-4 h-4 border-2 border-gray-300 border-t-blue-600 rounded-full animate-spin" />
                          ) : (
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                          )}
                        </Button>
                      </div>
                    </div>
                    {statsLoading ? (
                      <div className="grid grid-cols-2 gap-4 mt-2">
                        {[...Array(4)].map((_, i) => (
                          <div key={i} className="text-center">
                            <div className="text-2xl font-bold text-muted-foreground animate-pulse">---</div>
                            <div className="text-sm text-muted-foreground">Loading...</div>
                          </div>
                        ))}
                      </div>
                    ) : platformStats ? (
                      <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                          <div className="text-center">
                            <div className="text-2xl font-bold text-primary">{(platformStats.activeUsers || 0).toLocaleString()}</div>
                            <div className="text-sm text-muted-foreground">Active Users</div>
                          </div>
                          <div className="text-center">
                            <div className="text-2xl font-bold text-primary">{(platformStats.totalDiscussions || 0).toLocaleString()}</div>
                            <div className="text-sm text-muted-foreground">Discussions</div>
                          </div>
                          <div className="text-center">
                            <div className="text-2xl font-bold text-primary">{(platformStats.totalComments || 0).toLocaleString()}</div>
                            <div className="text-sm text-muted-foreground">Comments</div>
                          </div>
                          <div className="text-center">
                            <div className="text-2xl font-bold text-primary">{(platformStats.totalVotes || 0).toLocaleString()}</div>
                            <div className="text-sm text-muted-foreground">Votes Cast</div>
                          </div>
                        </div>
                        
                        {platformStats.totalDebates > 0 && (
                          <div className="text-center pt-2 border-t">
                            <div className="text-lg font-bold text-primary">{(platformStats.totalDebates || 0).toLocaleString()}</div>
                            <div className="text-sm text-muted-foreground">Live Debates</div>
                          </div>
                        )}

                        {platformStats.recentActivity && (
                          <div className="pt-2 border-t">
                            <h4 className="text-sm font-medium text-muted-foreground mb-2">Recent Activity (30 days)</h4>
                            <div className="grid grid-cols-3 gap-2 text-xs">
                              <div className="text-center">
                                <div className="font-semibold text-green-600">+{platformStats.recentActivity.newUsers}</div>
                                <div className="text-muted-foreground">New Users</div>
                              </div>
                              <div className="text-center">
                                <div className="font-semibold text-blue-600">+{platformStats.recentActivity.newComments}</div>
                                <div className="text-muted-foreground">New Comments</div>
                              </div>
                              <div className="text-center">
                                <div className="font-semibold text-purple-600">+{platformStats.recentActivity.newVotes}</div>
                                <div className="text-muted-foreground">New Votes</div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="text-center text-muted-foreground">
                        <p>Unable to load statistics</p>
                      </div>
                    )}
                  </div>

                  {platformStats && (platformStats.topUsers.length > 0 || platformStats.politicalDistribution.length > 0) && (
                    <div className="p-4 border rounded-lg">
                      <h3 className="font-medium mb-2">Community Insights</h3>
                      <div className="space-y-4">
                        {platformStats.topUsers.length > 0 && (
                          <div>
                            <h4 className="text-sm font-medium text-muted-foreground mb-2">Most Active Users</h4>
                            <div className="space-y-1">
                              {platformStats.topUsers.slice(0, 3).map((user, index) => (
                                <div key={user.username} className="flex justify-between items-center text-sm">
                                  <span className="font-medium">{user.username}</span>
                                  <span className="text-muted-foreground">{user.totalActivity} activities</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                        
                        {platformStats.politicalDistribution.length > 0 && (
                          <div>
                            <h4 className="text-sm font-medium text-muted-foreground mb-2">Political Distribution</h4>
                            <div className="space-y-1">
                              {platformStats.politicalDistribution.slice(0, 5).map((item) => (
                                <div key={item.affiliation} className="flex justify-between items-center text-sm">
                                  <span>{item.affiliation}</span>
                                  <span className="text-muted-foreground">{item.count} users</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="p-4 border rounded-lg">
                    <h3 className="font-medium mb-2">Contact & Support</h3>
                    <div className="space-y-2 text-sm">
                      <p><strong>Email:</strong> support@politix.com</p>
                      <p><strong>Feedback:</strong> Use the feedback button in the sidebar</p>
                      <p><strong>Bug Reports:</strong> Report issues through our feedback system</p>
                      <p><strong>Feature Requests:</strong> Suggest new features via feedback</p>
                    </div>
                  </div>

                  <div className="p-4 border rounded-lg">
                    <h3 className="font-medium mb-2">Version Information</h3>
                    <div className="space-y-1 text-sm">
                      <p><strong>Platform Version:</strong> 1.0.0</p>
                      <p><strong>Last Updated:</strong> {new Date().toLocaleDateString()}</p>
                      <p><strong>Build:</strong> Production</p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
} 