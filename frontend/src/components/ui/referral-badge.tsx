import React from 'react';
import { Star, Award, Trophy, Gift } from 'lucide-react';

interface ReferralBadgeProps {
  referralCount: number | null | undefined;
  className?: string;
}

// Referral milestone badges (matching the referral system)
const REFERRAL_MILESTONES = [
  { count: 5, name: 'Advocate', icon: Star, color: 'bg-blue-100 text-blue-700' },
  { count: 10, name: 'Influencer', icon: Award, color: 'bg-purple-100 text-purple-700' },
  { count: 25, name: 'Community Builder', icon: Trophy, color: 'bg-yellow-100 text-yellow-700' },
  { count: 50, name: 'Political Pioneer', icon: Gift, color: 'bg-green-100 text-green-700' },
  { count: 100, name: 'Master Recruiter', icon: Trophy, color: 'bg-red-100 text-red-700' },
];

function getCurrentBadge(referralCount: number): typeof REFERRAL_MILESTONES[0] | null {
  if (!referralCount || referralCount < 5) return null;
  
  // Get the highest badge earned
  const earned = REFERRAL_MILESTONES
    .filter(milestone => referralCount >= milestone.count)
    .sort((a, b) => b.count - a.count);
  
  return earned[0] || null;
}

export function ReferralBadge({ referralCount, className = '' }: ReferralBadgeProps) {
  if (!referralCount || referralCount < 5) {
    return null;
  }

  const badge = getCurrentBadge(referralCount);
  
  if (!badge) {
    return null;
  }

  const IconComponent = badge.icon;

  return (
    <span 
      className={`ml-2 mr-2 px-2 py-0.5 rounded text-xs font-medium inline-flex items-center gap-1 ${badge.color} ${className}`}
      title={`${badge.name} - ${referralCount} referrals`}
    >
      <IconComponent className="w-3 h-3" />
      {badge.name}
    </span>
  );
}






