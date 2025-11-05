'use client';

import { useState, useEffect } from 'react';
import { Copy, Check, Share2, Users, Gift, Award, Trophy, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useUser } from '@clerk/nextjs';

interface ReferralData {
  referralCode: string;
  referralLink: string;
  referralCount: number;
}

// Referral milestone badges
const REFERRAL_MILESTONES = [
  { count: 5, name: 'Advocate', icon: Star, color: 'bg-blue-100 text-blue-700 border-blue-300' },
  { count: 10, name: 'Influencer', icon: Award, color: 'bg-purple-100 text-purple-700 border-purple-300' },
  { count: 25, name: 'Community Builder', icon: Trophy, color: 'bg-yellow-100 text-yellow-700 border-yellow-300' },
  { count: 50, name: 'Political Pioneer', icon: Gift, color: 'bg-green-100 text-green-700 border-green-300' },
  { count: 100, name: 'Master Recruiter', icon: Trophy, color: 'bg-red-100 text-red-700 border-red-300' },
];

function getCurrentBadge(referralCount: number) {
  // Get the highest badge earned
  return REFERRAL_MILESTONES
    .filter(milestone => referralCount >= milestone.count)
    .sort((a, b) => b.count - a.count)[0] || null;
}

function getNextBadge(referralCount: number) {
  // Get the next badge to unlock
  return REFERRAL_MILESTONES
    .filter(milestone => referralCount < milestone.count)
    .sort((a, b) => a.count - b.count)[0] || null;
}

export function ReferralSystem() {
  const { isSignedIn, user } = useUser();
  const [referralData, setReferralData] = useState<ReferralData | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isSignedIn) {
      fetchReferralCode();
    } else {
      setLoading(false);
    }
  }, [isSignedIn]);

  const fetchReferralCode = async () => {
    try {
      // Pass user ID from frontend since Clerk auth might not work in API route
      const url = user?.id 
        ? `/api/referrals/create?userId=${encodeURIComponent(user.id)}`
        : '/api/referrals/create';
      
      const response = await fetch(url, {
        method: 'GET'
      });

      let data;
      const text = await response.text();
      try {
        data = text ? JSON.parse(text) : {};
      } catch (parseError) {
        console.error('Failed to parse response:', parseError);
        console.error('Response text:', text);
        setLoading(false);
        return;
      }
      
      // Always log the response for debugging
      console.log('Referral API Response:', {
        status: response.status,
        ok: response.ok,
        data: data
      });
      
      if (response.ok) {
        if (data.hasReferralCode) {
          setReferralData({
            referralCode: data.referralCode,
            referralLink: data.referralLink,
            referralCount: data.referralCount
          });
        } else {
          // Create a new referral code
          await createReferralCode();
        }
      } else {
        // Log detailed error for debugging
        console.error('Referral API Error:', {
          status: response.status,
          statusText: response.statusText,
          error: data.error,
          details: data.details,
          errorCode: data.errorCode,
          errorMessage: data.errorMessage,
          fullData: data
        });
        
        // Handle error responses
        if (response.status === 503 && data.error === 'Referral system not set up') {
          // Show helpful message about setting up the tables
          setLoading(false);
          return;
        }
      }
    } catch (error) {
      console.error('Error fetching referral code:', error);
      if (error instanceof Error) {
        console.error('Error details:', {
          message: error.message,
          stack: error.stack,
          name: error.name
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const createReferralCode = async () => {
    try {
      // Pass user ID from frontend since Clerk auth might not work in API route
      const response = await fetch('/api/referrals/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: user?.id || null
        })
      });

      if (response.ok) {
        const data = await response.json();
        setReferralData({
          referralCode: data.referralCode,
          referralLink: data.referralLink,
          referralCount: data.referralCount
        });
      }
    } catch (error) {
      console.error('Error creating referral code:', error);
    }
  };

  const handleCopy = async () => {
    if (referralData) {
      try {
        await navigator.clipboard.writeText(referralData.referralLink);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch (err) {
        console.error('Failed to copy:', err);
      }
    }
  };

  if (!isSignedIn) {
    return null;
  }

  if (loading) {
    return (
      <div className="bg-white rounded-lg p-6 border border-gray-200">
        <p className="text-gray-500">Loading referral system...</p>
      </div>
    );
  }

  if (!referralData) {
    return (
      <div className="bg-white rounded-lg p-6 border border-gray-200">
        <Button onClick={createReferralCode} className="w-full bg-blue-600 hover:bg-blue-700 text-white">
          Create Referral Code
        </Button>
        <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
          <p className="text-sm text-yellow-800">
            <strong>Note:</strong> If you see an error, the referral system tables may need to be set up in your database. 
            Run the SQL script <code className="bg-yellow-100 px-1 rounded">create-referral-tables.sql</code> in your Supabase SQL Editor.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gradient-to-br from-blue-50 to-purple-50 rounded-lg p-6 border border-gray-200">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-2">
          <Gift className="h-5 w-5 text-blue-600" />
          <h3 className="text-lg font-semibold text-gray-900">Invite Friends</h3>
        </div>
        <div className="flex items-center gap-2 bg-white px-3 py-1 rounded-full border border-gray-200">
          <Users className="h-4 w-4 text-gray-600" />
          <span className="text-sm font-medium text-gray-700">{referralData.referralCount} referrals</span>
        </div>
      </div>

      <p className="text-sm text-gray-600 mb-4">
        Share your referral link and invite friends to join Politix. Build your community!
      </p>

      <div className="bg-white rounded-lg p-4 border border-gray-200 mb-4">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs font-medium text-gray-500 uppercase">Your Referral Code</span>
        </div>
        <div className="flex items-center gap-2">
          <code className="flex-1 bg-gray-50 px-3 py-2 rounded font-mono text-lg font-semibold text-blue-600">
            {referralData.referralCode}
          </code>
          <Button
            variant="outline"
            size="sm"
            onClick={handleCopy}
            className="gap-2"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-green-600" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                Copy
              </>
            )}
          </Button>
        </div>
      </div>

      <div className="bg-white rounded-lg p-4 border border-gray-200">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs font-medium text-gray-500 uppercase">Referral Link</span>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={referralData.referralLink}
            readOnly
            className="flex-1 bg-gray-50 px-3 py-2 rounded text-sm border border-gray-200"
          />
          <Button
            variant="outline"
            size="sm"
            onClick={handleCopy}
            className="gap-2"
          >
            <Share2 className="h-4 w-4" />
            Share
          </Button>
        </div>
      </div>

      {/* Achievement Badge Display */}
      <div className="mt-4 space-y-3">
        {(() => {
          const currentBadge = getCurrentBadge(referralData.referralCount);
          const nextBadge = getNextBadge(referralData.referralCount);
          
          return (
            <>
              {currentBadge && (
                <div className={`flex items-center gap-3 p-3 rounded-lg border-2 ${currentBadge.color}`}>
                  <currentBadge.icon className="h-6 w-6" />
                  <div className="flex-1">
                    <div className="font-semibold text-sm">Current Badge: {currentBadge.name}</div>
                    <div className="text-xs opacity-80">Unlocked at {currentBadge.count} referrals</div>
                  </div>
                </div>
              )}
              
              {nextBadge && (
                <div className="flex items-center gap-3 p-3 rounded-lg border border-gray-300 bg-gray-50">
                  <nextBadge.icon className="h-6 w-6 text-gray-400" />
                  <div className="flex-1">
                    <div className="font-semibold text-sm text-gray-700">
                      Next: {nextBadge.name}
                    </div>
                    <div className="text-xs text-gray-600">
                      {nextBadge.count - referralData.referralCount} more {nextBadge.count - referralData.referralCount === 1 ? 'referral' : 'referrals'} needed
                    </div>
                    <div className="mt-2 w-full bg-gray-200 rounded-full h-2">
                      <div 
                        className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                        style={{ 
                          width: `${Math.min(100, (referralData.referralCount / nextBadge.count) * 100)}%` 
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {!currentBadge && !nextBadge && (
                <div className="p-3 rounded-lg border border-gray-300 bg-gray-50 text-center">
                  <div className="text-sm text-gray-600">
                    🎉 You've unlocked all referral badges! Keep inviting friends!
                  </div>
                </div>
              )}
            </>
          );
        })()}
      </div>

      <div className="mt-4 p-3 bg-blue-100 rounded-lg">
        <p className="text-xs text-blue-800">
          <strong>How it works:</strong> When someone signs up using your referral link, they'll be automatically connected to your referral network. Help grow the Politix community!
        </p>
      </div>
    </div>
  );
}

