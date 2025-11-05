import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

const fakeUsernames = [
  'j.smith.819', 'Civic.Mind_42', 'Red.State.Blue', 'rj.davis42',
  'Liberty_Logic', 'PixelPenguin_77', 'PoliThinker99', 'a.morgan_77',
  'Debate.Dynamo', 'k.taylor.303', 'VoteWatcher88', 'NinjaNoodle_21',
  'Public.Square_33', 'm.johnson.88', 'OrbitalOtter_101', 'Forum.Politico',
  't.walker_33', 'Policy.Nexus', 'CrankyKoala_77', 'j.adams_64'
];

// 5 unique main comments for AI regulation
const aiRegulationComments = [
  "I work in cybersecurity and deepfakes are terrifying. Last week, I saw AI that can clone a candidate's voice in real-time during a live call. We need mandatory watermarks on all AI-generated political content. If something is fake, voters deserve to know before they vote, not after.",
  "As a campaign manager for 15 years, I've watched disinformation evolve from flyers to Facebook to AI. The real issue isn't AI itself - it's that there's zero accountability for foreign actors using these tools. We need regulation that targets the source, not the technology.",
  "The First Amendment protects speech, not fraud. When AI creates fake videos showing candidates committing crimes they didn't commit, that's not protected political expression. We already prosecute election fraud. AI-generated fraud should be prosecuted the same way.",
  "I'm skeptical of any government regulation on this. Remember the Fairness Doctrine? It was supposed to ensure balanced coverage and got weaponized by both sides. AI regulation will follow the same path. Instead, let tech companies self-regulate with better detection tools.",
  "The real problem is speed - false AI content spreads faster than fact-checkers can debunk it. By the time we prove something's fake, millions have already seen it and moved on. We need rapid response teams that can flag suspicious content within hours, not days."
];

// Unique replies for each comment (1-3 replies per comment)
const aiRegulationReplies = [
  // Replies to comment 1 (watermarks)
  [
    "Watermarks are a good start, but hackers will remove them within weeks. We saw this with image watermarking. We need multi-layered verification including blockchain tracking of AI model origin.",
    "I agree completely. Transparency should be mandatory. When I vote, I need to know if the attack ad I'm seeing is based on real footage or AI-generated fiction."
  ],
  // Replies to comment 2 (foreign actors)
  [
    "Exactly! The foreign interference angle is the real threat. But how do we enforce regulations internationally? Will Russia or China care about our AI rules?",
    "Good point about targeting sources. My fear is that domestic bad actors will use VPNs and shell companies to look 'foreign' and avoid accountability.",
    "You're thinking about this backwards. We should focus on making AI detection so good that the source doesn't matter. If voters can instantly verify authenticity, manipulation becomes pointless."
  ],
  // Replies to comment 3 (fraud prosecution)
  [
    "The legal argument is sound, but what about parody? Political satire has always used exaggeration. Where's the line between criminal fraud and protected satire when AI is involved?",
    "Prosecution after the fact doesn't solve the immediate problem. By the time we investigate and charge someone, the election is over and the damage is done."
  ],
  // Replies to comment 4 (self-regulation)
  [
    "Tech companies have shown they can't self-regulate - they only act when publicly shamed or fined billions. Look at Meta's record with false information. Why would AI be different?"
  ],
  // Replies to comment 5 (speed of misinformation)
  [
    "The speed problem is real, but 'rapid response teams' sound like a new bureaucracy. Who funds these teams? Who decides what's suspicious? This could become political ammunition itself.",
    "I saw this happen in real-time last election cycle. False information about CDC endorsements went viral on AI-generated news sites. By the time they were debunked, thousands had voted based on lies."
  ]
];

export async function POST(request: NextRequest) {
  try {
    
    const { data: discussions, error: fetchError } = await supabase
      .from('user_discussions')
      .select('*')
      .eq('type', 'user_question')
      .order('created_at', { ascending: false })
      .limit(10);
    
    if (fetchError) {
      return NextResponse.json({ error: 'Failed to fetch discussions' }, { status: 500 });
    }
    
    if (!discussions || discussions.length === 0) {
      return NextResponse.json({ message: 'No discussions found' });
    }
    
    const results = [];
    
    for (const discussion of discussions) {
      
      const isAIRegulation = discussion.title?.toLowerCase().includes('ai') || 
                           discussion.title?.toLowerCase().includes('artificial intelligence') ||
                           discussion.content?.toLowerCase().includes('ai') ||
                           discussion.content?.toLowerCase().includes('deepfake');
      
      if (!isAIRegulation) {
        continue;
      }
      
      // Clear existing comments first
      const { error: deleteError } = await supabase
        .from('user_discussion_replies')
        .delete()
        .eq('discussion_id', discussion.id);
      
      if (deleteError) {
      }
      
      const numComments = 5; // Only 5 unique comments
      const shuffledUsernames = fakeUsernames.sort(() => 0.5 - Math.random());
      let usernameIndex = 0; // Track which usernames we've used
      let commentCount = 0;
      let replyCount = 0;
      
      for (let i = 0; i < numComments; i++) {
        // Get next unused username for the comment
        const username = shuffledUsernames[usernameIndex++];
        const commentContent = aiRegulationComments[i];
        const fakeUserId = `fake-${username.toLowerCase()}-${Date.now()}-${i}`;
        
        const { data: comment, error: commentError } = await supabase
          .from('user_discussion_replies')
          .insert({
            discussion_id: discussion.id,
            content: commentContent,
            author: username,
            user_id: fakeUserId,
            upvotes: 0,
            downvotes: 0,
            political_affiliation: ['Democrat', 'Republican', 'Independent', 'Libertarian', 'Not Affiliated'][Math.floor(Math.random() * 5)]
          })
          .select()
          .single();
        
        if (commentError) {
          continue;
        }
        
        commentCount++;
        const numUpvotes = Math.floor(Math.random() * 16) + 15;
        const numDownvotes = Math.floor(Math.random() * 8) + 3;
        
        await supabase
          .from('user_discussion_replies')
          .update({ upvotes: numUpvotes, downvotes: numDownvotes })
          .eq('id', comment.id);
        
        // Get unique replies for this specific comment
        const repliesForComment = aiRegulationReplies[i];
        const numReplies = repliesForComment.length;
        
        for (let j = 0; j < numReplies; j++) {
          // Get next unused username for the reply (never reuse a username)
          const replyUser = shuffledUsernames[usernameIndex++];
          const replyContent = repliesForComment[j];
          
          const replyUserId = `fake-${replyUser.toLowerCase()}-${Date.now()}-${i}-reply-${j}`;
          
          const { data: reply, error: replyError } = await supabase
            .from('user_discussion_replies')
            .insert({
              discussion_id: discussion.id,
              content: replyContent,
              author: replyUser,
              user_id: replyUserId,
              parent_reply_id: comment.id,
              upvotes: 0,
              downvotes: 0,
              political_affiliation: ['Democrat', 'Republican', 'Independent', 'Libertarian', 'Not Affiliated'][Math.floor(Math.random() * 5)]
            })
            .select()
            .single();
          
          if (replyError) {
            continue;
          }
          
          replyCount++;
          const replyUpvotes = Math.floor(Math.random() * 11) + 5;
          const replyDownvotes = Math.floor(Math.random() * 4) + 1;
          
          await supabase
            .from('user_discussion_replies')
            .update({ upvotes: replyUpvotes, downvotes: replyDownvotes })
            .eq('id', reply.id);
          
          await new Promise(resolve => setTimeout(resolve, 50));
        }
        
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      
      // Update comment count and add upvotes/downvotes to the discussion
      const discussionUpvotes = Math.floor(Math.random() * 11) + 20; // 20-30 upvotes
      const discussionDownvotes = Math.floor(Math.random() * 6) + 2; // 2-7 downvotes
      
      await supabase
        .from('user_discussions')
        .update({ 
          comment_count: commentCount,
          upvotes: discussionUpvotes,
          downvotes: discussionDownvotes
        })
        .eq('id', discussion.id);
      
      results.push({
        discussionTitle: discussion.title,
        comments: commentCount,
        replies: replyCount,
        discussionUpvotes,
        discussionDownvotes
      });
    }
    
    return NextResponse.json({ 
      success: true,
      message: 'Seeding completed successfully!',
      results 
    });
  } catch (error) {
    return NextResponse.json({ 
      error: 'Failed to seed discussions',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
