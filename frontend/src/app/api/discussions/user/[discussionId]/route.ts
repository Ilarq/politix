import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { clerkClient } from '@clerk/nextjs/server';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function GET(
  request: NextRequest,
  { params }: { params: { discussionId: string } }
) {
  try {
    const { discussionId } = params;
    

    // Fetch the specific user discussion
    const { data: discussion, error } = await supabase
      .from('user_discussions')
      .select('*')
      .eq('id', discussionId)
      .single();

    if (error) {
      console.error('Error fetching user discussion:', error);
      return NextResponse.json(
        { error: 'Failed to fetch discussion', details: error.message },
        { status: 500 }
      );
    }

    if (!discussion) {
      return NextResponse.json(
        { error: 'Discussion not found' },
        { status: 404 }
      );
    }


    // Use the author name directly from the database (set by our simple system)
    let authorName = discussion.author || 'Anonymous';
    let formattedDate = 'Unknown date';
    

    // Format the date properly
    if (discussion.created_at) {
      try {
        const date = new Date(discussion.created_at);
        formattedDate = date.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        });
      } catch (dateError) {
        formattedDate = 'Unknown date';
      }
    }

    // Return the discussion with updated author name and formatted date
    const updatedDiscussion = {
      ...discussion,
      author: authorName,
      createdAt: discussion.created_at,
      formattedDate: formattedDate
    };

      id: updatedDiscussion.id, 
      title: updatedDiscussion.title, 
      author: updatedDiscussion.author,
      formattedDate: updatedDiscussion.formattedDate
    });

    return NextResponse.json({ discussion: updatedDiscussion });

  } catch (error) {
    console.error('Error in user discussion API:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
