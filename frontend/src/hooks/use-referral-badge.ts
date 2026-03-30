import { useState, useEffect } from 'react';

interface ReferralBadgeData {
  referralCount: number;
}

const referralCountCache: Record<string, { data: ReferralBadgeData; timestamp: number }> = {};
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

export function useReferralBadge(userId: string | null | undefined) {
  const [referralCount, setReferralCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!userId) {
      setReferralCount(null);
      return;
    }

    // Check cache first
    const cached = referralCountCache[userId];
    if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
      setReferralCount(cached.data.referralCount);
      return;
    }

    // Fetch referral count
    setLoading(true);
    fetch(`/api/referrals/badge/${userId}`)
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          const count = data.referralCount || 0;
          setReferralCount(count);
          // Cache the result
          referralCountCache[userId] = {
            data: { referralCount: count },
            timestamp: Date.now()
          };
        } else {
          setReferralCount(0);
        }
      })
      .catch(() => {
        setReferralCount(0);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [userId]);

  return { referralCount, loading };
}






