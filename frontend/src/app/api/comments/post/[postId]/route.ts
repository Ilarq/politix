import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '@/lib/supabase';
import crypto from 'crypto';

export async function GET(
  request: NextRequest,
  { params }: { params: { postId: string } }
) {
  try {
    const { postId } = params;
    
      if (!supabase) {
      return NextResponse.json({
        error: 'Database not configured'
      }, { status: 500 });
    }

    // Generate UUID for the article_id (same as we do for articles)
    const hash = crypto.createHash('md5').update(postId).digest('hex');
    const uuidArticleId = `${hash.substring(0, 8)}-${hash.substring(8, 12)}-${hash.substring(12, 16)}-${hash.substring(16, 20)}-${hash.substring(20, 32)}`;

    // Fetch all comments for this article (including replies)
    const { data: comments, error } = await supabase
      .from('comments')
      .select('*')
      .eq('article_id', uuidArticleId)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Error fetching comments:', error);
      return NextResponse.json({ error: 'Failed to fetch comments' }, { status: 500 });
    }

    // Structure comments with nested replies
    const structuredComments = structureCommentsWithReplies(comments || []);
    
    return NextResponse.json({ 
      success: true, 
      comments: structuredComments 
    });
  } catch (error) {
    console.error('Error fetching comments for post:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { postId: string } }
) {
  try {
    const { postId } = params;
    const body = await request.json();
    
    // Handle different request formats
    const content = body.content || body.text || body.message;
    const author = body.author || body.username || 'Anonymous';
    const politicalAffiliation = body.politicalAffiliation || null;
    
    if (!content) {
      return NextResponse.json({ error: 'Content is required' }, { status: 400 });
    }

    if (!supabase) {
      return NextResponse.json({
        error: 'Database not configured'
      }, { status: 500 });
    }

    // Generate UUID for the article_id
    const hash = crypto.createHash('md5').update(postId).digest('hex');
    const uuidArticleId = `${hash.substring(0, 8)}-${hash.substring(8, 12)}-${hash.substring(12, 16)}-${hash.substring(16, 20)}-${hash.substring(20, 32)}`;

    // Ensure the article exists in the articles table
    const { error: upsertError } = await supabase
      .from('articles')
      .upsert({
        id: uuidArticleId,
        title: `Discussion for ${postId}`,
        content: `Discussion thread for ${postId}`,
        source: 'Politix',
        url: `#${postId}`,
        published_at: new Date().toISOString()
      });

    if (upsertError) {
      console.error('Error upserting article:', upsertError);
    }

    // Generate UUID for the comment
    const commentHash = crypto.createHash('md5').update(`comment-${Date.now()}-${Math.random()}`).digest('hex');
    const commentId = `${commentHash.substring(0, 8)}-${commentHash.substring(8, 12)}-${commentHash.substring(12, 16)}-${commentHash.substring(16, 20)}-${commentHash.substring(20, 32)}`;
    
    // Create new comment
    const { data: newComment, error: insertError } = await supabase
      .from('comments')
      .insert({
        id: commentId,
        article_id: uuidArticleId,
        content,
        author: `${author}|${politicalAffiliation || 'none'}`, // Store political affiliation with author
        upvotes: 0,
        downvotes: 0
      })
      .select()
      .single();
    
    if (insertError) {
      console.error('Error creating comment:', insertError);
      return NextResponse.json({ error: 'Failed to create comment' }, { status: 500 });
    }
    
    return NextResponse.json({ 
      success: true, 
      comment: {
        id: newComment.id,
        article_id: postId,
        content: newComment.content,
        author: newComment.author,
        upvotes: newComment.upvotes,
        downvotes: newComment.downvotes,
        created_at: newComment.created_at,
        createdAt: newComment.created_at, // Add both formats for compatibility
        timestamp: newComment.created_at,
        replies: [],
        user: {
          politicalAffiliation: politicalAffiliation
        }
      }
    });
  } catch (error) {
    console.error('Error posting comment:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// Helper function to structure comments with nested replies
function structureCommentsWithReplies(comments: any[]): any[] {
  // Create a map of all comments by ID
  const commentMap = new Map();
  comments.forEach(comment => {
    // Parse author field to extract political affiliation
    const authorParts = comment.author.split('|');
    const authorName = authorParts[0];
    const politicalAffiliation = authorParts[1] && authorParts[1] !== 'none' ? authorParts[1] : null;
    
    // Clean up author name - remove any trailing "|none" or similar
    const cleanAuthorName = authorName.replace(/\|\w+$/, '');
    
    commentMap.set(comment.id, {
      id: comment.id,
      article_id: comment.article_id,
      content: comment.content,
      author: cleanAuthorName, // Use cleaned author name
      upvotes: comment.upvotes,
      downvotes: comment.downvotes,
      created_at: comment.created_at,
      createdAt: comment.created_at, // Add both formats for compatibility
      timestamp: comment.created_at,
      replies: [],
      parent_id: comment.parent_id,
      userId: comment.user_id || null, // Add user_id for delete functionality
      user: politicalAffiliation ? {
        politicalAffiliation: politicalAffiliation
      } : null
    });
  });

  // Build the tree structure recursively
  const rootComments: any[] = [];
  
  comments.forEach(comment => {
    const commentObj = commentMap.get(comment.id);
    
    if (comment.parent_id) {
      // This is a reply, add it to its parent's replies array
      const parent = commentMap.get(comment.parent_id);
      if (parent) {
        // Add parent information to the reply
        commentObj.parent = {
          id: parent.id,
          author: parent.author
        };
        parent.replies.push(commentObj);
      }
    } else {
      // This is a root comment
      rootComments.push(commentObj);
    }
  });

  // Sort replies by creation time within each level
  function sortRepliesRecursively(comment: any) {
    if (comment.replies && comment.replies.length > 0) {
      comment.replies.sort((a: any, b: any) => 
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );
      // Recursively sort nested replies
      comment.replies.forEach(sortRepliesRecursively);
    }
  }

  // Sort all root comments and their nested replies
  rootComments.forEach(sortRepliesRecursively);

  return rootComments;
}