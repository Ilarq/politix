# Global Voting System

A comprehensive voting system that provides global state management for user votes across the entire platform. Users can see their voting status (upvoted/downvoted) anywhere they can vote, providing a consistent and intuitive experience.

## Features

- **Global State Management**: Vote status persists across all pages and components
- **Visual Indicators**: Clear visual feedback showing user's vote status
- **Optimistic Updates**: Immediate UI updates for smooth user experience
- **Multi-Entity Support**: Works with articles, discussions, comments, user questions, and replies
- **Persistent Storage**: Vote states are saved to localStorage and synchronized with the server
- **Type Safety**: Full TypeScript support with proper type definitions

## Components

### Core Components

1. **VotingProvider** (`/contexts/voting-context.tsx`)
   - Global context provider that manages all voting state
   - Handles API calls and state synchronization
   - Provides hooks for accessing vote state

2. **GlobalVoteButton** (`/components/ui/global-vote-button.tsx`)
   - Universal vote button component
   - Supports all entity types (article, discussion, comment, etc.)
   - Provides visual feedback and loading states

3. **useGlobalVote** (`/hooks/use-global-vote.ts`)
   - Hook for accessing global vote state
   - Handles optimistic updates and error rollback
   - Provides easy integration with existing components

### Convenience Components

- `ArticleVoteButton` - Pre-configured for articles
- `DiscussionVoteButton` - Pre-configured for discussions  
- `CommentVoteButton` - Pre-configured for comments
- `UserQuestionVoteButton` - Pre-configured for user questions
- `UserReplyVoteButton` - Pre-configured for user replies

## Usage

### Basic Usage

```tsx
import { GlobalVoteButton } from '@/components/ui/global-vote-button';

function MyComponent() {
  return (
    <GlobalVoteButton
      entityId="article-123"
      entityType="article"
      initialUpvotes={15}
      initialDownvotes={3}
      onVoteUpdate={(counts) => console.log('Vote updated:', counts)}
    />
  );
}
```

### Using the Hook

```tsx
import { useGlobalVote } from '@/hooks/use-global-vote';

function MyComponent({ articleId }) {
  const { upvotes, downvotes, isUpvoted, isDownvoted, handleVote } = useGlobalVote({
    entityId: articleId,
    entityType: 'article',
    initialUpvotes: 0,
    initialDownvotes: 0,
  });

  return (
    <div>
      <button onClick={() => handleVote('upvote')}>
        {isUpvoted ? '✓ Upvoted' : 'Upvote'} ({upvotes})
      </button>
      <button onClick={() => handleVote('downvote')}>
        {isDownvoted ? '✓ Downvoted' : 'Downvote'} ({downvotes})
      </button>
    </div>
  );
}
```

### Direct Context Access

```tsx
import { useVoting } from '@/contexts/voting-context';

function MyComponent() {
  const { isVoted, getVoteCounts, handleVote } = useVoting();
  
  const isUpvoted = isVoted('article-123', 'upvote');
  const counts = getVoteCounts('article-123');
  
  return (
    <div>
      {isUpvoted && <span>You upvoted this!</span>}
      <button onClick={() => handleVote('article-123', 'article', 'upvote')}>
        Vote
      </button>
    </div>
  );
}
```

## Setup

### 1. Add the Provider

Add the `VotingProvider` to your app layout:

```tsx
// app/layout.tsx
import { VotingProvider } from '@/contexts/voting-context';

export default function RootLayout({ children }) {
  return (
    <html>
      <body>
        <VotingProvider>
          {children}
        </VotingProvider>
      </body>
    </html>
  );
}
```

### 2. Use Vote Components

Replace existing vote components with global vote components:

```tsx
// Before
import { DiscussionVoteButtons } from '@/components/ui/discussion-vote-buttons';

// After  
import { DiscussionVoteButton } from '@/components/ui/global-vote-button';
```

## API Integration

The global voting system integrates with existing API endpoints:

- **Articles**: `/api/vote/[articleId]`
- **Discussions**: `/api/discussions/user/[discussionId]/vote`
- **Comments**: `/api/comments/[commentId]/vote`
- **User Questions**: `/api/discussions/user-questions/[questionId]/vote`
- **User Replies**: `/api/discussions/user-replies/[replyId]/vote`

## State Management

### Vote State Structure

```typescript
interface VoteState {
  [entityId: string]: {
    voteType: 'upvote' | 'downvote' | null;
    upvotes: number;
    downvotes: number;
    lastUpdated: number;
  };
}
```

### Persistence

- Vote states are automatically saved to `localStorage`
- States are restored when the app loads
- Server synchronization happens on each vote action
- Optimistic updates provide immediate feedback

## Migration Guide

### From Existing Vote Components

1. **Replace the component**:
   ```tsx
   // Old
   <DiscussionVoteButtons 
     discussionId={id}
     initialUpvotes={upvotes}
     initialDownvotes={downvotes}
     onVoteUpdate={handleUpdate}
   />
   
   // New
   <DiscussionVoteButton
     entityId={id}
     initialUpvotes={upvotes}
     initialDownvotes={downvotes}
     onVoteUpdate={handleUpdate}
   />
   ```

2. **Update imports**:
   ```tsx
   // Old
   import { DiscussionVoteButtons } from '@/components/ui/discussion-vote-buttons';
   
   // New
   import { DiscussionVoteButton } from '@/components/ui/global-vote-button';
   ```

3. **Remove old hooks** (if using):
   ```tsx
   // Old
   const { upvotes, downvotes, handleVote } = useDiscussionVote(id, upvotes, downvotes);
   
   // New
   const { upvotes, downvotes, handleVote } = useGlobalVote({
     entityId: id,
     entityType: 'discussion',
     initialUpvotes: upvotes,
     initialDownvotes: downvotes,
   });
   ```

## Demo

Visit `/global-voting-demo` to see the system in action with interactive examples.

## Benefits

1. **Consistent UX**: Users see their vote status everywhere
2. **Better Performance**: Optimistic updates and efficient state management
3. **Easier Maintenance**: Single source of truth for all voting logic
4. **Type Safety**: Full TypeScript support prevents runtime errors
5. **Scalable**: Easy to add new voteable entity types
6. **User-Friendly**: Clear visual indicators and smooth interactions

