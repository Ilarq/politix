'use client';

import React from 'react';
import { GlobalVoteButton, ArticleVoteButton, DiscussionVoteButton, CommentVoteButton } from '@/components/ui/global-vote-button';
import { useVoting } from '@/contexts/voting-context';

export default function GlobalVotingDemo() {
  const { getVoteCounts, isVoted } = useVoting();
  
  // Demo entities with different IDs
  const demoEntities = [
    { id: 'demo-article-1', type: 'article' as const, title: 'Sample Article 1' },
    { id: 'demo-discussion-1', type: 'discussion' as const, title: 'Sample Discussion 1' },
    { id: 'demo-comment-1', type: 'comment' as const, title: 'Sample Comment 1' },
    { id: 'demo-article-2', type: 'article' as const, title: 'Sample Article 2' },
    { id: 'demo-discussion-2', type: 'discussion' as const, title: 'Sample Discussion 2' },
  ];
  
  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4">
        <div className="bg-white rounded-lg shadow-sm p-6 mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Global Voting System Demo
          </h1>
          <p className="text-gray-600 mb-6">
            This demonstrates the global voting system where users can see their voting status across all content.
            Vote on any item below and see how the state persists globally.
          </p>
          
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
            <h3 className="font-semibold text-blue-900 mb-2">Features:</h3>
            <ul className="text-blue-800 space-y-1">
              <li>• <strong>Persistent Colors:</strong> Vote buttons stay green (upvoted) or red (downvoted) permanently</li>
              <li>• Global vote state persistence across the entire platform</li>
              <li>• Visual indicators showing your upvote/downvote status</li>
              <li>• Optimistic updates for smooth user experience</li>
              <li>• Automatic state synchronization between components</li>
              <li>• Support for all voteable entity types (articles, discussions, comments, etc.)</li>
            </ul>
          </div>
          
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6">
            <h3 className="font-semibold text-green-900 mb-2">🎯 Test Instructions:</h3>
            <ol className="text-green-800 space-y-2">
              <li>1. <strong>Sign in</strong> to enable voting</li>
              <li>2. <strong>Click upvote (↑)</strong> - button should turn green and stay green</li>
              <li>3. <strong>Click downvote (↓)</strong> - button should turn red and stay red</li>
              <li>4. <strong>Refresh the page</strong> - colors should persist</li>
              <li>5. <strong>Navigate away and back</strong> - colors should still be there</li>
            </ol>
          </div>
        </div>
        
        <div className="space-y-6">
          {demoEntities.map((entity) => {
            const voteCounts = getVoteCounts(entity.id);
            const isUpvoted = isVoted(entity.id, 'upvote');
            const isDownvoted = isVoted(entity.id, 'downvote');
            
            return (
              <div key={entity.id} className="bg-white rounded-lg shadow-sm p-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      {entity.title}
                    </h3>
                    <p className="text-gray-600 mb-4">
                      This is a sample {entity.type} to demonstrate the global voting system.
                      Your vote status will be visible across all components.
                    </p>
                    
                    {/* Vote Status Display */}
                    <div className="flex items-center gap-4 text-sm mb-4">
                      <div className={`px-3 py-1 rounded-full font-medium ${
                        isUpvoted ? 'bg-green-100 text-green-800 border border-green-200' : 'bg-gray-100 text-gray-600'
                      }`}>
                        {isUpvoted ? '✓ Upvoted' : 'Not upvoted'}
                      </div>
                      <div className={`px-3 py-1 rounded-full font-medium ${
                        isDownvoted ? 'bg-red-100 text-red-800 border border-red-200' : 'bg-gray-100 text-gray-600'
                      }`}>
                        {isDownvoted ? '✓ Downvoted' : 'Not downvoted'}
                      </div>
                      {voteCounts && (
                        <div className="text-gray-500">
                          Total: {voteCounts.upvotes + voteCounts.downvotes} votes
                        </div>
                      )}
                    </div>
                    
                    {/* Debug Info */}
                    <div className="text-xs text-gray-400 mb-2">
                      Debug: isUpvoted={isUpvoted.toString()}, isDownvoted={isDownvoted.toString()}
                    </div>
                  </div>
                  
                  {/* Global Vote Button */}
                  <div className="ml-6">
                    <GlobalVoteButton
                      entityId={entity.id}
                      entityType={entity.type}
                      initialUpvotes={Math.floor(Math.random() * 20)}
                      initialDownvotes={Math.floor(Math.random() * 10)}
                      size="md"
                      showCounts={true}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        
        {/* Additional Examples */}
        <div className="mt-8 bg-white rounded-lg shadow-sm p-6">
          <h3 className="text-xl font-semibold text-gray-900 mb-4">
            Different Vote Button Types
          </h3>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="text-center">
              <h4 className="font-medium text-gray-700 mb-3">Article Vote</h4>
              <ArticleVoteButton
                entityId="example-article"
                initialUpvotes={15}
                initialDownvotes={3}
                size="sm"
              />
            </div>
            
            <div className="text-center">
              <h4 className="font-medium text-gray-700 mb-3">Discussion Vote</h4>
              <DiscussionVoteButton
                entityId="example-discussion"
                initialUpvotes={8}
                initialDownvotes={2}
                size="sm"
              />
            </div>
            
            <div className="text-center">
              <h4 className="font-medium text-gray-700 mb-3">Comment Vote</h4>
              <CommentVoteButton
                entityId="example-comment"
                initialUpvotes={5}
                initialDownvotes={1}
                size="sm"
              />
            </div>
          </div>
        </div>
        
        {/* Instructions */}
        <div className="mt-8 bg-yellow-50 border border-yellow-200 rounded-lg p-6">
          <h3 className="font-semibold text-yellow-900 mb-2">How to Use:</h3>
          <ol className="text-yellow-800 space-y-2">
            <li>1. Sign in to enable voting functionality</li>
            <li>2. Click the upvote (↑) or downvote (↓) buttons on any item</li>
            <li>3. Notice how the vote counts update immediately</li>
            <li>4. See the visual indicators showing your vote status</li>
            <li>5. Refresh the page - your votes will persist!</li>
            <li>6. Navigate to other pages - your vote status remains consistent</li>
          </ol>
        </div>
      </div>
    </div>
  );
}
