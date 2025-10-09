'use client'

import React, { useState } from 'react'
import { useUserPreferences } from '@/hooks/use-user-preferences'
import { useVote } from '@/hooks/use-vote'
import { useCommentVote } from '@/hooks/use-comment-vote'

export default function OfflineTestPage() {
  const { offlineMode, setPreference, getPreference } = useUserPreferences()
  const [testArticleId] = useState('test-article-offline')
  const [testCommentId] = useState('test-comment-offline')
  
  const { upvotes: articleUpvotes, downvotes: articleDownvotes, handleVote: handleArticleVote } = useVote({
    postId: testArticleId,
    initialUpvotes: 0,
    initialDownvotes: 0
  })
  
  const { upvotes: commentUpvotes, downvotes: commentDownvotes, handleVote: handleCommentVote } = useCommentVote(
    testCommentId,
    0,
    0
  )

  const handleToggleOfflineMode = () => {
    if (offlineMode) {
      localStorage.removeItem('politix_offline_mode')
      window.location.reload()
    } else {
      localStorage.setItem('politix_offline_mode', 'true')
      window.location.reload()
    }
  }

  const handleClearOfflineData = () => {
    localStorage.removeItem('politix_offline_preferences')
    localStorage.removeItem('politix_offline_votes')
    localStorage.removeItem('politix_offline_comment_votes')
    alert('Offline data cleared!')
  }

  return (
    <div className="container mx-auto p-6 max-w-4xl">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6">
        <h1 className="text-3xl font-bold mb-6">Offline Mode Test</h1>
        
        <div className="mb-6 p-4 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800">
          <h2 className="text-lg font-semibold mb-2">Current Status</h2>
          <p className="text-sm">
            <strong>Offline Mode:</strong> {offlineMode ? '✅ Enabled' : '❌ Disabled'}
          </p>
          <p className="text-sm">
            <strong>Anonymous ID:</strong> {getPreference('anonymousId', 'Not set')}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          {/* Article Voting Test */}
          <div className="border rounded-lg p-4">
            <h3 className="text-lg font-semibold mb-3">Article Voting Test</h3>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
              Article ID: {testArticleId}
            </p>
            <div className="flex items-center gap-4 mb-3">
              <span>Upvotes: {articleUpvotes}</span>
              <span>Downvotes: {articleDownvotes}</span>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => handleArticleVote(1)}
                className="px-3 py-1 bg-green-500 text-white rounded hover:bg-green-600"
              >
                👍 Upvote
              </button>
              <button
                onClick={() => handleArticleVote(-1)}
                className="px-3 py-1 bg-red-500 text-white rounded hover:bg-red-600"
              >
                👎 Downvote
              </button>
            </div>
          </div>

          {/* Comment Voting Test */}
          <div className="border rounded-lg p-4">
            <h3 className="text-lg font-semibold mb-3">Comment Voting Test</h3>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
              Comment ID: {testCommentId}
            </p>
            <div className="flex items-center gap-4 mb-3">
              <span>Upvotes: {commentUpvotes}</span>
              <span>Downvotes: {commentDownvotes}</span>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => handleCommentVote(1)}
                className="px-3 py-1 bg-green-500 text-white rounded hover:bg-green-600"
              >
                👍 Upvote
              </button>
              <button
                onClick={() => handleCommentVote(-1)}
                className="px-3 py-1 bg-red-500 text-white rounded hover:bg-red-600"
              >
                👎 Downvote
              </button>
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="border-t pt-6">
          <h3 className="text-lg font-semibold mb-3">Controls</h3>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={handleToggleOfflineMode}
              className={`px-4 py-2 rounded font-medium ${
                offlineMode 
                  ? 'bg-green-500 text-white hover:bg-green-600' 
                  : 'bg-yellow-500 text-white hover:bg-yellow-600'
              }`}
            >
              {offlineMode ? 'Disable Offline Mode' : 'Enable Offline Mode'}
            </button>
            
            <button
              onClick={handleClearOfflineData}
              className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600 font-medium"
            >
              Clear Offline Data
            </button>
            
            <button
              onClick={() => setPreference('test-preference', `test-value-${Date.now()}`)}
              className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 font-medium"
            >
              Set Test Preference
            </button>
          </div>
        </div>

        {/* Instructions */}
        <div className="mt-6 p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
          <h3 className="text-lg font-semibold mb-2">How to Test</h3>
          <ol className="list-decimal list-inside space-y-1 text-sm">
            <li>Enable offline mode to simulate network restrictions</li>
            <li>Try voting on articles and comments - votes should work locally</li>
            <li>Set test preferences - they should be saved to localStorage</li>
            <li>Disable offline mode to return to normal operation</li>
            <li>Clear offline data to reset all local storage</li>
          </ol>
        </div>
      </div>
    </div>
  )
}
