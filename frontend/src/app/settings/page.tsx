"use client";
import { useAuth, useUser } from '@clerk/nextjs';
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
  const { preferences, setPreference, getPreference, loading: preferencesLoading } = useUserPreferences();
  const [politicalAffiliation, setPoliticalAffiliation] = useState<string>('');
  const [originalPoliticalAffiliation, setOriginalPoliticalAffiliation] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('profile');
  const [fontSize, setFontSize] = useState('medium');
  const [originalFontSize, setOriginalFontSize] = useState('medium');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [hasUnsavedAppearanceChanges, setHasUnsavedAppearanceChanges] = useState(false);
  const [showAllSavedMessage, setShowAllSavedMessage] = useState(false);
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
    if (!isSignedIn) {
      router.push('/sign-in');
    } else {
      // Fetch platform stats
      fetch('/api/stats/platform').then(async (res) => {
        if (res.ok) {
          const data = await res.json();
          setPlatformStats(data);
        }
      }).finally(() => {
        setStatsLoading(false);
      });
    }

    return () => {
      setError(null);
      setSuccess(null);
      setShowAllSavedMessage(false);
    };
  }, [isSignedIn, router]);

  // Load preferences when they're available (separate effect to wait for preferences to load)
  useEffect(() => {
    if (!preferencesLoading && isSignedIn) {
      // Load political affiliation from Supabase preferences
      const savedAffiliation = getPreference('politicalAffiliation', 'Not Affiliated');
      setPoliticalAffiliation(savedAffiliation);
      setOriginalPoliticalAffiliation(savedAffiliation);
      
      // Load font size from Supabase preferences
      const savedFontSize = getPreference('fontSize', 'medium');
      console.log('Loading font size from preferences:', savedFontSize);
      setFontSize(savedFontSize);
      setOriginalFontSize(savedFontSize);
    }
  }, [preferencesLoading, isSignedIn, getPreference]);

  // Also try to load preferences immediately if they're available (optimization)
  useEffect(() => {
    if (isSignedIn && !preferencesLoading) {
      // Load political affiliation from Supabase preferences
      const savedAffiliation = getPreference('politicalAffiliation', 'Not Affiliated');
      if (savedAffiliation && !politicalAffiliation) {
        setPoliticalAffiliation(savedAffiliation);
        setOriginalPoliticalAffiliation(savedAffiliation);
      }
      
      // Load font size from Supabase preferences
      const savedFontSize = getPreference('fontSize', 'medium');
      console.log('Optimization effect - savedFontSize:', savedFontSize, 'current fontSize:', fontSize);
      if (savedFontSize && fontSize === 'medium') {
        console.log('Setting font size from optimization effect:', savedFontSize);
        setFontSize(savedFontSize);
        setOriginalFontSize(savedFontSize);
      }
    }
  }, [isSignedIn, preferencesLoading, getPreference, politicalAffiliation, fontSize]);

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

  // Debug effect to log fontSize changes
  useEffect(() => {
    console.log('FontSize state changed to:', fontSize, 'type:', typeof fontSize);
  }, [fontSize]);

  const handlePartyChange = (party: string) => {
    setPoliticalAffiliation(party);
    setHasUnsavedChanges(party !== originalPoliticalAffiliation);
  };

  const handleFontSizeChange = (size: string) => {
    console.log('Font size changing from', fontSize, 'to', size);
    console.log('Original font size:', originalFontSize);
    console.log('Will set hasUnsavedAppearanceChanges to:', size !== originalFontSize);
    
    setFontSize(size);
    setHasUnsavedAppearanceChanges(size !== originalFontSize);
    
    // Apply font size immediately for preview
    if (typeof window !== 'undefined') {
      const root = document.documentElement;
      root.className = root.className.replace(/font-\w+/g, '');
      root.classList.add('font-' + size);
      console.log('Applied font class:', 'font-' + size);
      console.log('Root classes after change:', root.className);
    }
  };

  const saveAllChanges = async () => {
    // Check if there are any changes to save
    if (!hasUnsavedChanges && !hasUnsavedAppearanceChanges) {
      return;
    }

    setIsLoading(true);
    setError(null);
    setSuccess(null);
    
    try {
      let successMessages = [];

      // Save political affiliation if there are changes
      if (hasUnsavedChanges) {
        const partyRes = await fetch('/api/users/party', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ politicalAffiliation }),
        });
        
        if (!partyRes.ok) {
          const errorData = await partyRes.json();
          throw new Error(errorData.error || 'Failed to update political affiliation');
        }
        
        // Store in Supabase preferences
        await setPreference('politicalAffiliation', politicalAffiliation);
        
        setOriginalPoliticalAffiliation(politicalAffiliation);
        setHasUnsavedChanges(false);
        successMessages.push('Political affiliation updated successfully');
      }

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

  if (!isSignedIn) {
    return null;
  }

  // Show a minimal loading state only if preferences are still loading and we haven't loaded them yet
  if (preferencesLoading && !politicalAffiliation && !fontSize) {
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
                      <div>
                        <Label htmlFor="political-affiliation">Political Affiliation</Label>
                        <div className="mt-1">
                          <select
                            id="political-affiliation"
                            value={politicalAffiliation}
                            onChange={(e) => handlePartyChange(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                          >
                            <option value="">Select your political affiliation</option>
                            {PARTIES.map((party) => (
                              <option key={party} value={party}>
                                {party}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="text-sm text-muted-foreground mt-3 mb-4">
                          This helps us understand the political diversity of our community and displays as a badge next to your comments
                        </div>
                      </div>

                      {/* Save Button */}
                      <div className="pt-6 border-t border-border">
                        <Button
                          onClick={saveAllChanges}
                          disabled={!hasUnsavedChanges || isLoading}
                          className="w-full bg-green-600 hover:bg-green-700 text-white"
                        >
                          {isLoading ? 'Saving...' : 'Save Changes'}
                        </Button>
                      </div>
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
                          key={fontSize} // Force re-render when fontSize changes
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
                    <h2 className="text-xl font-semibold text-gray-900 mb-4">Privacy Settings</h2>
                    <p className="text-gray-600">Privacy settings will be available soon.</p>
                  </div>
                )}

                {activeTab === 'help' && (
                  <div className="space-y-6">
                    <h2 className="text-xl font-semibold text-gray-900 mb-4">Help & Support</h2>
                    <p className="text-gray-600">Help and support information will be available soon.</p>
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