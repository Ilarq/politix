import React from 'react';

interface PoliticalAffiliationBadgeProps {
  affiliation: string | null | undefined;
  className?: string;
}

export function PoliticalAffiliationBadge({ affiliation, className = '' }: PoliticalAffiliationBadgeProps) {
  // Don't show badge for "Not Affiliated" or empty values
  if (!affiliation || affiliation === 'Not Affiliated' || affiliation === 'none') {
    return null;
  }

  // Normalize affiliation for styling
  const normalizedAffiliation = affiliation.trim().toLowerCase().replace(/_/g, ' ');
  
  // Define badge styles based on affiliation
  const getBadgeStyles = (aff: string) => {
    switch (aff) {
      case 'democrat':
        return 'bg-blue-100 text-blue-600';
      case 'republican':
        return 'bg-red-100 text-red-600';
      case 'independent':
        return 'bg-gray-200 text-gray-600';
      case 'libertarian':
        return 'bg-yellow-100 text-yellow-700';
      case 'green':
      case 'green party':
        return 'bg-green-100 text-green-700';
      default:
        return 'bg-gray-100 text-gray-600';
    }
  };

  // Format affiliation for display
  const formatAffiliation = (aff: string) => {
    return aff.split(' ').map(word => 
      word.charAt(0).toUpperCase() + word.slice(1)
    ).join(' ');
  };

  const badgeStyles = getBadgeStyles(normalizedAffiliation);
  const displayText = formatAffiliation(normalizedAffiliation);

  return (
    <span className={`ml-2 mr-2 px-2 py-0.5 rounded text-xs font-medium inline-flex items-center ${badgeStyles} ${className}`}>
      • {displayText}
    </span>
  );
}
