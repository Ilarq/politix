import { useState, useEffect } from 'react';
import { useAuth } from '@clerk/nextjs';

interface PoliticalAffiliationData {
  affiliation: string;
  validAffiliations: string[];
}

export function usePoliticalAffiliation() {
  const { isSignedIn, userId } = useAuth();
  const [affiliation, setAffiliation] = useState<string>('Not Affiliated');
  const [validAffiliations, setValidAffiliations] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load user's political affiliation
  const loadAffiliation = async () => {
    if (!isSignedIn) {
      setAffiliation('Not Affiliated');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/users/political-affiliation');
      const data = await response.json();

      if (data.success) {
        setAffiliation(data.affiliation);
        setValidAffiliations(data.validAffiliations);
      } else {
        setError(data.error || 'Failed to load affiliation');
        setAffiliation('Not Affiliated');
      }
    } catch (err) {
      console.error('Error loading political affiliation:', err);
      setError('Failed to load affiliation');
      setAffiliation('Not Affiliated');
    } finally {
      setLoading(false);
    }
  };

  // Update user's political affiliation
  const updateAffiliation = async (newAffiliation: string): Promise<boolean> => {
    if (!isSignedIn) {
      setError('Must be signed in to update affiliation');
      return false;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/users/political-affiliation', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ affiliation: newAffiliation }),
      });

      const data = await response.json();

      if (data.success) {
        setAffiliation(data.affiliation);
        return true;
      } else {
        setError(data.error || 'Failed to update affiliation');
        return false;
      }
    } catch (err) {
      console.error('Error updating political affiliation:', err);
      setError('Failed to update affiliation');
      return false;
    } finally {
      setLoading(false);
    }
  };

  // Load affiliation on mount and when auth state changes
  useEffect(() => {
    loadAffiliation();
  }, [isSignedIn, userId]);

  return {
    affiliation,
    validAffiliations,
    loading,
    error,
    updateAffiliation,
    refreshAffiliation: loadAffiliation
  };
}
