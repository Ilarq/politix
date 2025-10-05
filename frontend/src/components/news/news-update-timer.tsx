'use client';

import React, { useState, useEffect } from 'react';
import { Clock, RefreshCw } from 'lucide-react';

interface NewsUpdateStatus {
  lastUpdated: string;
  nextUpdate: string;
  totalArticles: number;
  updateIntervalMinutes: number;
  isOverdue: boolean;
}

export const NewsUpdateTimer: React.FC = () => {
  const [status, setStatus] = useState<NewsUpdateStatus | null>(null);
  const [timeUntilNext, setTimeUntilNext] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);

  const fetchStatus = async () => {
    try {
      const response = await fetch('/api/news-cache/status');
      if (response.ok) {
        const data = await response.json();
        setStatus(data.data);
      }
    } catch (error) {
      console.error('Error fetching news update status:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const formatTimeAgo = (dateString: string): string => {
    if (!dateString) return 'Unknown date';
    
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return 'Unknown date';
    
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMinutes = Math.floor(diffMs / (1000 * 60));
    
    if (diffMinutes < 1) return 'just now';
    if (diffMinutes === 1) return '1 min ago';
    if (diffMinutes < 60) return `${diffMinutes} mins ago`;
    
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours === 1) return '1 hour ago';
    if (diffHours < 24) return `${diffHours} hours ago`;
    
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays === 1) return '1 day ago';
    return `${diffDays} days ago`;
  };

  const formatTimeUntil = (dateString: string): string => {
    if (!dateString) return 'Unknown date';
    
    const targetDate = new Date(dateString);
    if (isNaN(targetDate.getTime())) return 'Unknown date';
    
    const now = new Date();
    const diffMs = targetDate.getTime() - now.getTime();
    
    if (diffMs <= 0) return 'updating now';
    
    const diffMinutes = Math.floor(diffMs / (1000 * 60));
    const diffSeconds = Math.floor((diffMs % (1000 * 60)) / 1000);
    
    if (diffMinutes < 1) return `${diffSeconds}s`;
    return `${diffMinutes}m ${diffSeconds}s`;
  };

  useEffect(() => {
    fetchStatus();
    
    // Refresh status every 30 seconds
    const statusInterval = setInterval(fetchStatus, 30000);
    
    return () => clearInterval(statusInterval);
  }, []);

  useEffect(() => {
    if (!status) return;

    // Update countdown every second
    const countdownInterval = setInterval(() => {
      setTimeUntilNext(formatTimeUntil(status.nextUpdate));
    }, 1000);

    return () => clearInterval(countdownInterval);
  }, [status]);

  if (isLoading) {
    return (
      <div className="bg-white rounded-lg border border-gray-200 p-3 mb-4">
        <div className="flex items-center justify-center">
          <RefreshCw className="animate-spin h-4 w-4 text-gray-400" />
          <span className="ml-2 text-sm text-gray-500">Loading news status...</span>
        </div>
      </div>
    );
  }

  if (!status) {
    return null;
  }

  return (
    <div className="bg-white rounded-lg border-2 border-blue-200 shadow-md p-4 mb-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center">
          <Clock className="h-5 w-5 text-blue-600 mr-3" />
          <div className="text-sm">
            <span className="text-gray-700 font-medium">News updated </span>
            <span className="font-semibold text-gray-900">
              {formatTimeAgo(status.lastUpdated)}
            </span>
          </div>
        </div>
        
        <div className="flex items-center">
          <div className="text-sm text-right">
            <div className="text-gray-700 font-medium">
              Next update in{' '}
              <span className={`font-bold text-lg ${status.isOverdue ? 'text-orange-600' : 'text-green-600'}`}>
                {timeUntilNext}
              </span>
            </div>
            <div className="text-xs text-gray-600 font-medium">
              {status.totalArticles} articles cached
            </div>
          </div>
          {status.isOverdue && (
            <div className="ml-3 w-3 h-3 bg-orange-400 rounded-full animate-pulse" />
          )}
        </div>
      </div>
    </div>
  );
};
