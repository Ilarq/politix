/**
 * Mirrors discussion-detail-client `loadReplies` merge so feed cards match `/discussions/[id]`.
 */

export function buildReplyTreeFromFlat(replies: any[]): any[] {
  const replyMap = new Map<string, any>();
  const rootReplies: any[] = [];

  replies.forEach((reply) => {
    replyMap.set(reply.id, reply);
  });

  replies.forEach((reply) => {
    if (reply.parent_reply_id) {
      const parent = replyMap.get(reply.parent_reply_id);
      if (parent) {
        if (!parent.replies) parent.replies = [];
        parent.replies.push(reply);
      } else {
        rootReplies.push(reply);
      }
    } else {
      rootReplies.push(reply);
    }
  });

  return rootReplies;
}

function formatHomeCommentsForMerge(comments: any[]): any[] {
  const formatComment = (comment: any): any => {
    const formatted = {
      id: comment.id,
      content: comment.content,
      author: comment.author || comment.user?.username || 'Anonymous',
      userId: comment.userId || comment.user_id || '',
      createdAt: comment.createdAt || comment.created_at || comment.timestamp,
      upvotes: comment.upvotes || 0,
      downvotes: comment.downvotes || 0,
      parent_reply_id: null as string | null,
      replies: [] as any[],
      authorImageUrl: comment.authorImageUrl ?? null,
      user: comment.user || {
        username: comment.author || 'Anonymous',
        politicalAffiliation: comment.user?.politicalAffiliation || 'Not Affiliated',
      },
      source: 'home' as const,
    };

    if (comment.replies && Array.isArray(comment.replies) && comment.replies.length > 0) {
      formatted.replies = comment.replies.map((reply: any) => formatComment(reply));
      formatted.replies.forEach((r: any) => {
        r.parent_reply_id = formatted.id;
        r.source = 'home';
      });
    }

    return formatted;
  };

  return comments.map(formatComment);
}

export function mergeArticleDiscussionThread(opts: {
  supabaseHomeComments: any[];
  discussionRepliesFromApi: any[];
  mergeHomeComments: boolean;
}): any[] {
  const { supabaseHomeComments, discussionRepliesFromApi, mergeHomeComments } = opts;

  const formattedDiscussion = discussionRepliesFromApi.map((reply: any) => ({
    id: reply.id,
    content: reply.content,
    author: reply.author,
    userId: reply.userId || reply.user_id || '',
    user_id: reply.user_id || reply.userId || '',
    createdAt: reply.created_at || reply.createdAt,
    upvotes: reply.upvotes,
    downvotes: reply.downvotes,
    parent_reply_id: reply.parent_reply_id,
    replies: [],
    authorImageUrl: reply.authorImageUrl ?? null,
    user: reply.user || {
      username: reply.author,
      politicalAffiliation: reply.political_affiliation || 'Not Affiliated',
    },
    source: 'discussion' as const,
  }));

  const allReplies: any[] = [...formattedDiscussion];

  if (mergeHomeComments && supabaseHomeComments.length > 0) {
    allReplies.push(...formatHomeCommentsForMerge(supabaseHomeComments));
  }

  if (allReplies.length === 0) return [];

  return buildReplyTreeFromFlat(allReplies);
}
