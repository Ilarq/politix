import React, { useState, useEffect } from 'react';
import { useUserPreferences } from '@/hooks/use-user-preferences';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertCircle, CheckCircle } from 'lucide-react';

interface PoliticalAffiliationSettingsProps {
  onAffiliationChange?: (affiliation: string) => void;
  onHasUnsavedChanges?: (hasChanges: boolean) => void;
}

const VALID_AFFILIATIONS = [
  'Democrat',
  'Republican', 
  'Independent',
  'Libertarian',
  'Green',
  'Not Affiliated'
];

export function PoliticalAffiliationSettings({ 
  onAffiliationChange, 
  onHasUnsavedChanges 
}: PoliticalAffiliationSettingsProps) {
  const { getPreference, setPreference, loading } = useUserPreferences();
  const [selectedAffiliation, setSelectedAffiliation] = useState<string>('Not Affiliated');
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateMessage, setUpdateMessage] = useState<string | null>(null);
  const [hasLoadedInitial, setHasLoadedInitial] = useState(false);
  const [userHasChanged, setUserHasChanged] = useState(false);

  // Load current affiliation from preferences when they load from server
  // Default to 'Not Affiliated' if no preference exists
  useEffect(() => {
    // Wait for loading to complete, then load preference
    if (!loading) {
      const currentAffiliation = getPreference('politicalAffiliation');
      
      // Only update if user hasn't manually changed it (to avoid overwriting their selection)
      if (!userHasChanged) {
        // Load saved preference, including 'Not Affiliated' if that's what was saved
        if (currentAffiliation && currentAffiliation !== '') {
          setSelectedAffiliation(currentAffiliation);
        } else {
          // Default to 'Not Affiliated' for new users (no preference saved)
          setSelectedAffiliation('Not Affiliated');
        }
        setHasLoadedInitial(true);
      }
    }
  }, [loading, getPreference, userHasChanged]); // Sync when preferences load or change

  // Notify parent component when affiliation changes
  useEffect(() => {
    if (onAffiliationChange) {
      onAffiliationChange(selectedAffiliation);
    }
  }, [selectedAffiliation, onAffiliationChange]);

  // Notify parent component about unsaved changes
  useEffect(() => {
    if (onHasUnsavedChanges) {
      const currentAffiliation = getPreference('politicalAffiliation', 'Not Affiliated');
      onHasUnsavedChanges(selectedAffiliation !== currentAffiliation);
    }
  }, [selectedAffiliation, getPreference, onHasUnsavedChanges]);

  const handleSave = async () => {
    const currentAffiliation = getPreference('politicalAffiliation', 'Not Affiliated');
    if (selectedAffiliation === currentAffiliation) return;

    setIsUpdating(true);
    setUpdateMessage(null);

    try {
      await setPreference('politicalAffiliation', selectedAffiliation);
      setUpdateMessage('Political affiliation updated successfully!');
      setUserHasChanged(false); // Reset after saving so preferences can sync
      setTimeout(() => setUpdateMessage(null), 3000);
    } catch (error) {
      setUpdateMessage('Failed to update political affiliation. Please try again.');
    }

    setIsUpdating(false);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Political Affiliation</CardTitle>
        <CardDescription>
          Your political affiliation will be displayed next to your comments and replies in discussions.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {updateMessage && (
          <div className={`flex items-center gap-2 p-3 rounded-md ${
            updateMessage.includes('successfully') 
              ? 'bg-green-50 border border-green-200' 
              : 'bg-red-50 border border-red-200'
          }`}>
            <CheckCircle className={`h-4 w-4 ${
              updateMessage.includes('successfully') ? 'text-green-600' : 'text-red-600'
            }`} />
            <span className={`text-sm ${
              updateMessage.includes('successfully') ? 'text-green-600' : 'text-red-600'
            }`}>
              {updateMessage}
            </span>
          </div>
        )}

        <div className="space-y-2">
          <label htmlFor="affiliation" className="text-sm font-medium">
            Select your political affiliation:
          </label>
          <Select 
            value={selectedAffiliation} 
            onValueChange={(value) => {
              setSelectedAffiliation(value);
              setUserHasChanged(true); // Mark that user manually changed it
            }}
            disabled={isUpdating}
          >
            <SelectTrigger>
              <SelectValue placeholder="Choose your political affiliation" />
            </SelectTrigger>
            <SelectContent>
              {VALID_AFFILIATIONS.map((aff) => (
                <SelectItem key={aff} value={aff}>
                  {aff}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex gap-2">
          <Button 
            onClick={handleSave}
            disabled={isUpdating || selectedAffiliation === getPreference('politicalAffiliation', 'Not Affiliated')}
            className="flex-1 bg-green-600 hover:bg-green-700 text-white disabled:bg-gray-400 disabled:cursor-not-allowed"
          >
            {isUpdating ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>

        <div className="text-xs text-gray-500">
          <p>• Your affiliation will be visible to other users in discussions</p>
          <p>• You can change this setting at any time</p>
          <p>• "Not Affiliated" means no badge will be displayed</p>
        </div>
      </CardContent>
    </Card>
  );
}
