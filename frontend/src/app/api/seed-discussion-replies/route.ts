import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

// Varied usernames list - mix of lengths, some with numbers, some without
const USERNAMES = [
  // Short usernames (3-8 chars) - mix with/without numbers
  'mx3', 'j4m', 'lxr', 'tina92', 'aj7', 'sam', 'k8y', 'zoe',
  'nate48', 'marc', 'jin', 'ray5', 'pam', 'dave', 'kim2',
  
  // Medium usernames (9-15 chars) - various patterns
  'jsmith819', 'nbernard', 'ellamarie', 'andrewjones', 'theodore_x',
  'mariebaker03', 'mitch_ross', 'lucaswrites', 'samuelT', 'hannahcole',
  'alexcarter', 'kevinlaw', 'zoemarx', 'ryderby', 'danielb',
  'mattjournalist', 'emmaprogress', 'aaronsmith', 'lylabee', 'georgereacts',
  'kylereads', 'tarapolls', 'maxwinston', 'clairemod', 'edwardb',
  
  // Longer usernames (16-25 chars) - descriptive
  'civicwatcher22', 'voteaware', 'policynerd', 'bluerightnow', 'factchecked',
  'swingdistrictkid', 'urbanlefty', 'centrismexplained', 'debateaddict', 'politicaljunkie',
  'campusconservative', 'pollingdatenerd', 'redtide2020', 'libertarianlatte', 'thegreenballot',
  'moderatethinker', 'factfindr', 'mediabiasaware', 'wokeandbroke', 'genzforchange',
  'unregisteredvoter', 'ballotwatch', 'bipartisanblues', 'libertyrising', 'poliscigeek',
  
  // Very varied patterns - underscores, dots, numbers, mixed case
  'throwaway_932', 'ironicpeanut', 'justhere4chaos', 'latecapybara', 'okbutlisten',
  'sarcasticowl', 'sleepdeprived', 'mildlyupset', 'usernameideas', 'deleteduser99',
  'notanalttrustme', 'intellectualpotato', 'unverifiedsource', 'loweffort', 'wokeintraining',
  'datanotdrama', 'banmepls', 'smolgovernment', 'thealgorithmknows', 'disassociated',
  'modmaildenied', 'upvoteforclarity', 'user404found', 'factsoverfeels', 'questionabletake',
  
  // More variety - different styles
  'jdoe95', 'ashlynnmichelle', 'tommystats', 'readingpolitix', 'cyberdebater',
  'coldbrewmod', 'verifiednot', 'timmyohio', 'claireincrisis', 'chillpolicydude',
  'dataguru', 'nobias', 'anticlickbait', 'jackhills', 'catsofreedom',
  'willvotepizza', 'modernpundit', 'late2forum', 'neutralbutnosleep', 'politicsncoffee',
  'anonfreethinker', 'subredditcitizen', 'rationalleft', 'ideapeddler', 'newsfeedwanderer',
  
  // Additional varied usernames
  'newsreader', 'voter2024', 'politicslover', 'debatesenjoyer', 'opinionated_user',
  'thinker99', 'analysis_guy', 'factchecker', 'truthseeker', 'informed_citizen',
  'politicalgeek', 'newsjunkie', 'discussionfan', 'debateaddict', 'policynerd',
  'currentevents', 'worldnews_fan', 'politics_watcher', 'election_follower', 'govt_observer'
];

// Extract key terms from discussion to make replies more relevant
function extractKeyTerms(title: string, content: string = ''): string[] {
  const text = `${title} ${content}`.toLowerCase();
  const words = text.split(/\s+/);
  
  // Filter out common words and get significant terms (3+ chars, not common words)
  const commonWords = new Set(['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'is', 'are', 'was', 'were', 'this', 'that', 'these', 'those', 'what', 'when', 'where', 'why', 'how', 'about', 'into', 'through', 'during', 'before', 'after', 'above', 'below', 'up', 'down', 'out', 'off', 'over', 'under', 'again', 'further', 'then', 'once', 'here', 'there', 'when', 'where', 'why', 'how', 'all', 'each', 'few', 'more', 'most', 'other', 'some', 'such', 'no', 'nor', 'not', 'only', 'own', 'same', 'so', 'than', 'too', 'very', 'can', 'will', 'just', 'don', 'should', 'now']);
  
  const keyTerms = words
    .filter(word => word.length >= 3 && !commonWords.has(word))
    .filter(word => /^[a-z]+$/.test(word)) // Only alphabetic words
    .slice(0, 5); // Get top 5 key terms
  
  return keyTerms;
}

// Generate topic-relevant reply content for discussions that ACTUALLY RESPONDS to the title/content
function generateDiscussionReply(discussionTitle: string, discussionContent: string): string {
  const titleLower = discussionTitle.toLowerCase();
  const contentLower = (discussionContent || '').toLowerCase();
  const combined = `${titleLower} ${contentLower}`;
  
  // Extract key terms to reference in replies
  const keyTerms = extractKeyTerms(discussionTitle, discussionContent);
  const primaryTerm = keyTerms[0] || '';
  const secondaryTerm = keyTerms[1] || '';

  // Sports topics
  if (combined.match(/\b(sports?|football|basketball|soccer|baseball|hockey|tennis|golf|nfl|nba|mlb|nhl|ufc|boxing|olympics?|athlete|player|game|match|team|coach|quarterback|stadium|championship|tournament|race|racing|ronda rousey|lebron|brady|nadal)\b/i)) {
    // SHORT replies
    const shortReplies = [
      primaryTerm ? `You're right about ${primaryTerm}.` : "You're absolutely right about this.",
      primaryTerm ? `The ${primaryTerm} point is spot on.` : "Spot on analysis.",
      primaryTerm ? `Agree on ${primaryTerm}.` : "I completely agree.",
      "Great take.",
      primaryTerm ? `${primaryTerm} needs attention.` : "This needs attention."
    ];
    
    // MEDIUM replies
    const mediumReplies = [
      primaryTerm && secondaryTerm ? `You're absolutely right about ${primaryTerm} and ${secondaryTerm}. This is a huge issue that needs attention. The point you made really resonates with me.` : "You're absolutely right about this. This is a huge issue that needs attention.",
      primaryTerm ? `I completely agree with your take on ${primaryTerm}. The implications are significant and this affects a lot of people. Your analysis is spot on and we need more discussions like this.` : "I completely agree with your take. The implications are significant.",
      primaryTerm ? `Regarding ${primaryTerm}, I think there's another angle to consider here. Your discussion brings up some valid concerns that I've been thinking about too.` : "Regarding what you mentioned, I think there's another angle to consider.",
      primaryTerm ? `The ${primaryTerm} you highlighted is exactly what I've been thinking about. I see where you're coming from but I also think we need to factor in a few more things. Can't disagree with your main points though.` : "The issue you highlighted is exactly what I've been thinking about. I see where you're coming from.",
      primaryTerm ? `I appreciate you bringing up ${primaryTerm}. It's something that's been overlooked and honestly needs way more attention than it's getting. Thanks for starting this discussion.` : "I appreciate you bringing this up. It's something that's been overlooked."
    ];
    
    // LONG replies
    const longReplies = [
      primaryTerm && secondaryTerm ? `Okay so about ${primaryTerm} and ${secondaryTerm} - you're absolutely right. This is a huge issue that needs attention and honestly, I'm surprised more people aren't talking about this. The point you made really resonates with me because I've been thinking the same thing. I completely agree with your take and the implications are significant. Regarding what you mentioned, I think there's another angle to consider here too. Your discussion brings up some valid concerns that need addressing.` : "Okay so you're absolutely right. This is a huge issue that needs attention and honestly, I'm surprised more people aren't talking about this. The point you made really resonates with me. I completely agree with your take and the implications are significant.",
      primaryTerm ? `So about ${primaryTerm} - I completely agree with your take. The implications are significant and this affects a lot of people. I see where you're coming from but I also think we need to factor in a few more things. The issue you highlighted is exactly what I've been thinking about and honestly, your analysis is spot on. We need more discussions like this. I appreciate you bringing this up because it's something that's been overlooked.` : "So I completely agree with your take. The implications are significant and this affects a lot of people. I see where you're coming from but I also think we need to factor in a few more things. Your analysis is spot on.",
      primaryTerm ? `The ${primaryTerm} situation you're discussing is really important. I see where you're coming from with this and honestly, you've highlighted exactly what I've been thinking about. Can't disagree with your main points - they're all valid. This affects a lot of people and needs way more attention. Your analysis is spot on and we definitely need more discussions like this. Thanks for starting this conversation.` : "The situation you're discussing is really important. I see where you're coming from and you've highlighted exactly what I've been thinking about. Can't disagree with your main points.",
      primaryTerm ? `I've been waiting for someone to bring up ${primaryTerm} because this is exactly what I've been thinking about. You're absolutely right - this is a huge issue. The implications are significant and honestly, I think there's another angle to consider here too. Your discussion brings up some really valid concerns that I've noticed as well. More people need to understand the consequences of this.` : "I've been waiting for someone to bring this up. You're absolutely right - this is a huge issue. The implications are significant."
    ];
    
    // Randomly select length (30% short, 50% medium, 20% long)
    const lengthRoll = Math.random();
    let selectedReplies;
    if (lengthRoll < 0.3) {
      selectedReplies = shortReplies;
    } else if (lengthRoll < 0.8) {
      selectedReplies = mediumReplies;
    } else {
      selectedReplies = longReplies;
    }
    
    return selectedReplies[Math.floor(Math.random() * selectedReplies.length)];
  }
  
  // Political topics
  if (combined.match(/\b(election|vote|poll|president|pm|prime minister|congress|senate|house|republican|democrat|political|politics|policy|government|modi|biden|trump|campaign|ballot|voter|national security|security|governments?)\b/i)) {
    // SHORT replies
    const shortReplies = [
      primaryTerm ? `Your ${primaryTerm} point is spot on.` : "Your point is spot on.",
      primaryTerm ? `The ${primaryTerm} issue is concerning.` : "This issue is concerning.",
      primaryTerm ? `Agree on ${primaryTerm}.` : "I completely agree.",
      "This needs more attention.",
      primaryTerm ? `${primaryTerm} is frustrating.` : "This is frustrating."
    ];
    
    // MEDIUM replies
    const mediumReplies = [
      primaryTerm ? `Your point about ${primaryTerm} highlights exactly what's wrong with our system. The issue you're discussing is going to affect so many people and I'm concerned. I think we need to push for more transparency here.` : "Your point highlights exactly what's wrong with our system. This is going to affect so many people.",
      primaryTerm ? `Your take on ${primaryTerm} is why people are losing faith in politics. Nothing ever changes and it's frustrating. I completely agree with your assessment. The topic you brought up needs way more attention than it's getting.` : "Your take is why people are losing faith in politics. Nothing ever changes.",
      primaryTerm ? `Regarding ${primaryTerm}, I wish both sides would stop playing games and actually help people. Your discussion really shows how divided everything has become. I appreciate you highlighting this issue.` : "I wish both sides would stop playing games and actually help people. Your discussion shows how divided everything has become.",
      primaryTerm ? `The ${primaryTerm} situation you're discussing is going to affect so many people. I'm genuinely concerned about this. More people need to understand the consequences. Your analysis is spot on.` : "This is going to affect so many people. I'm genuinely concerned. More people need to understand the consequences."
    ];
    
    // LONG replies
    const longReplies = [
      primaryTerm && secondaryTerm ? `Okay so about ${primaryTerm} and ${secondaryTerm} - your point highlights exactly what's wrong with our system. The issue you're discussing is going to affect so many people and I'm genuinely concerned. I think we need to push for more transparency here because honestly, nothing ever changes. Your take is why people are losing faith in politics. I completely agree with your assessment - it's frustrating. The topic you brought up needs way more attention than it's getting.` : "Okay so your point highlights exactly what's wrong with our system. This is going to affect so many people and I'm concerned. I think we need to push for more transparency.",
      primaryTerm ? `So about this ${primaryTerm} - your take is why people are losing faith in politics. Nothing ever changes and it's frustrating. I completely agree with your assessment of the situation. The topic you brought up needs way more attention than it's getting. Your discussion really shows how divided everything has become. I appreciate you highlighting this issue because more people need to understand the consequences. Regarding what you said, I wish both sides would stop playing games and actually help people.` : "So your take is why people are losing faith in politics. Nothing ever changes. I completely agree with your assessment. The topic needs way more attention.",
      primaryTerm ? `The ${primaryTerm} you're discussing is going to affect so many people. I'm genuinely concerned about this. Your point highlights exactly what's wrong with our system and honestly, I think we need to push for more transparency here. Your analysis is spot on - this is going to be a disaster if it passes. I wish both sides would stop playing games and actually help people instead of just fighting all the time.` : "This is going to affect so many people. I'm genuinely concerned. Your point highlights exactly what's wrong with our system."
    ];
    
    // Randomly select length (30% short, 50% medium, 20% long)
    const lengthRoll = Math.random();
    let selectedReplies;
    if (lengthRoll < 0.3) {
      selectedReplies = shortReplies;
    } else if (lengthRoll < 0.8) {
      selectedReplies = mediumReplies;
    } else {
      selectedReplies = longReplies;
    }
    
    return selectedReplies[Math.floor(Math.random() * selectedReplies.length)];
  }

  // Economic topics
  if (combined.includes('economy') || combined.includes('economic') || combined.includes('inflation') || combined.includes('jobs') || combined.includes('employment')) {
    const replies = [
      primaryTerm ? `Your discussion about ${primaryTerm} really hits home. This is affecting working families the most.` : "Your discussion really hits home. This is affecting working families the most.",
      `The ${primaryTerm || 'point'} you made doesn't match what I'm seeing in real life.`,
      `Regarding ${primaryTerm || 'this'}, I think wages need to keep up with inflation. That's the real issue.`,
      `Your take on ${primaryTerm || 'the economy'} is exactly right. Rich people keep getting richer while we struggle.`,
      `The ${primaryTerm || 'situation'} you're describing is so confusing. Can someone explain this simply?`,
      `I agree with your point about ${primaryTerm || 'jobs'}. But are they actually good jobs? That matters.`,
      `Your discussion of ${primaryTerm || 'this'} resonates. Everything costs too much now.`,
      `Regarding ${primaryTerm || 'this'}, the economy feels like it's always on edge. It's stressful.`
    ];
    return replies[Math.floor(Math.random() * replies.length)];
  }

  // Technology/AI
  if (combined.match(/\b(artificial intelligence|machine learning|ai\b|chatbot|openai|gpt|neural network|algorithm|automation|robotics?|tech company|silicon valley|software|hardware|computer|digital transformation)\b/i)) {
    const replies = [
      primaryTerm ? `Your point about ${primaryTerm} is exactly why AI is moving way too fast. This is scary.` : "Your point is exactly why AI is moving way too fast. This is scary.",
      `The ${primaryTerm || 'development'} you're discussing is going to replace so many jobs. What happens then?`,
      `Regarding ${primaryTerm || 'this'}, privacy is basically dead at this point. These companies have too much power.`,
      `Your discussion about ${primaryTerm || 'technology'} highlights why we need to slow down and think about this.`,
      `The ${primaryTerm || 'issue'} you brought up feels like it could go really wrong. Innovation is great but at what cost?`,
      `Your take on ${primaryTerm || 'this'} shows why regulation can't keep up with technology.`,
      `I'm concerned about ${primaryTerm || 'this'} too. The ethics around ${primaryTerm || 'AI'} are being completely ignored.`,
      `Your analysis of ${primaryTerm || 'this'} is spot on. Tech companies have more power than governments.`
    ];
    return replies[Math.floor(Math.random() * replies.length)];
  }

  // Climate/Environment
  if (combined.includes('climate') || combined.includes('environment') || combined.includes('energy') || combined.includes('green')) {
    const replies = [
      "Climate change is so scary. We need action now.",
      "This is going to get worse before it gets better.",
      "Renewable energy is the future but the transition is rough.",
      "Corporations pollute way more than regular people.",
      "The planet is literally burning. This is urgent.",
      "We're running out of time on this.",
      "Clean energy costs are still too high.",
      "International cooperation? Everyone just talks."
    ];
    return replies[Math.floor(Math.random() * replies.length)];
  }

  // Healthcare
  if (combined.includes('health') || combined.includes('healthcare') || combined.includes('medical') || combined.includes('insurance')) {
    const replies = [
      "Healthcare is way too expensive.",
      "Mental health care is basically non-existent.",
      "Rich people get care, poor people don't. That's it.",
      "Insurance companies are screwing everyone over.",
      "People avoid doctors because they can't afford it.",
      "Healthcare should be a right, not a privilege.",
      "Medical debt ruins lives.",
      "The system is broken and predatory."
    ];
    return replies[Math.floor(Math.random() * replies.length)];
  }

  // Entertainment/Celebrity
  if (combined.match(/\b(celebrity|actor|actress|movie|film|tv show|television|entertainment|hollywood|netflix|disney|abc|espn|youtube)\b/i)) {
    const replies = [
      "Who cares about celebrity drama honestly.",
      "Streaming prices keep going up.",
      "Entertainment industry is so out of touch.",
      "Celebrities get paid millions while teachers make nothing.",
      "Just trying to watch my shows in peace.",
      "Entertainment is expensive af now.",
      "Hollywood needs more diversity."
    ];
    return replies[Math.floor(Math.random() * replies.length)];
  }

  // Science/Space
  if (combined.match(/\b(space|nasa|astronomy|comet|planet|mars|moon|satellite|rocket|spacecraft|solar|universe|galaxy|star)\b/i)) {
    const replies = [
      "Space stuff is so cool but also terrifying.",
      "NASA does amazing work. Fund them more.",
      "Maybe fix Earth first before going to Mars?",
      "The universe is massive and we know nothing.",
      "Space discoveries are mind-blowing.",
      "We're spending billions on space while people are homeless.",
      "Space missions give me hope for humanity."
    ];
    return replies[Math.floor(Math.random() * replies.length)];
  }

  // Immigration
  if (combined.includes('immigration') || combined.includes('immigrant') || combined.includes('border')) {
    const replies = [
      "Immigration is complex. No easy answers.",
      "Border security matters but so does treating people humanely.",
      "Immigrants contribute so much to this country.",
      "The border situation is a mess.",
      "Immigration has always been part of America.",
      "The rhetoric around immigration is so toxic.",
      "People just want better lives. That's it."
    ];
    return replies[Math.floor(Math.random() * replies.length)];
  }

  // General discussion replies - reference the actual discussion content
  // SHORT replies
  const shortGeneralReplies = [
    primaryTerm ? `Your ${primaryTerm} point is spot on.` : "Your point is spot on.",
    primaryTerm ? `Agree on ${primaryTerm}.` : "I completely agree.",
    primaryTerm ? `The ${primaryTerm} needs attention.` : "This needs more attention.",
    "Great take.",
    primaryTerm ? `${primaryTerm} is important.` : "This is important.",
    "Thanks for posting."
  ];
  
  // MEDIUM replies
  const mediumGeneralReplies = [
    primaryTerm ? `Your point about ${primaryTerm} is exactly what I've been thinking. Great take. I see where you're coming from though I'm not sure I completely agree with everything. The issue you're discussing needs way more attention.` : "Your point is exactly what I've been thinking. Great take. I see where you're coming from.",
    primaryTerm ? `I see where you're coming from with ${primaryTerm}, though I'm not sure I completely agree. Your perspective is interesting and I think there's another angle to consider. This topic is so important and more people need to see discussions like this.` : "I see where you're coming from, though I'm not sure I completely agree. Your perspective is interesting.",
    primaryTerm ? `Couldn't have said it better myself regarding ${primaryTerm}. The way you put it is really well done. Wish more people understood the point you're making. This is exactly what we need more of.` : "Couldn't have said it better myself. The way you put it is really well done.",
    primaryTerm ? `Your take on ${primaryTerm} is spot on. Nothing else to add really except that this needed to be addressed. I disagree with some of your points but respect the thought you put into it. Overall good discussion.` : "Your take is spot on. Nothing else to add really. I disagree with some points but respect the thought you put into it.",
    primaryTerm ? `Finally someone said what needs to be said about ${primaryTerm}. This needed to be addressed and I'm glad you brought it up. I see both sides but I'm leaning toward your view. Your explanation makes a lot of sense actually.` : "Finally someone said what needs to be said. I see both sides but I'm leaning toward your view."
  ];
  
  // LONG replies
  const longGeneralReplies = [
    primaryTerm && secondaryTerm ? `Okay so about ${primaryTerm} and ${secondaryTerm} - your point is exactly what I've been thinking. Great take honestly. I see where you're coming from though I'm not sure I completely agree with everything you said. The issue you're discussing needs way more attention than it's getting. Thanks for posting this because more people need to see discussions like this. Your perspective is interesting and I think there's another angle to consider here too.` : "Okay so your point is exactly what I've been thinking. Great take. I see where you're coming from though I'm not sure I completely agree. The issue needs way more attention.",
    primaryTerm ? `So about this ${primaryTerm} - I see where you're coming from though I'm not sure I completely agree. Your perspective is interesting and honestly, I think there's another angle to consider. This topic is so important and more people need to see discussions like this. The way you put it is really well done and thanks for sharing. I'm not sure I'm completely convinced by your argument but it's worth thinking about.` : "So I see where you're coming from though I'm not sure I completely agree. Your perspective is interesting. This topic is so important.",
    primaryTerm ? `Your point about ${primaryTerm} is exactly what I've been thinking. Great take. I see both sides of this but I'm leaning toward your view. Your explanation makes a lot of sense actually. I have some concerns about what you said but overall good points. This dialogue is why we need more conversations like this. Couldn't agree more with most of what you said.` : "Your point is exactly what I've been thinking. Great take. I see both sides but I'm leaning toward your view.",
    primaryTerm ? `Finally someone said what needs to be said about ${primaryTerm}. This needed to be addressed and I'm glad you brought it up. The issue you're discussing needs way more attention. I see both sides but I'm leaning toward your view. Your explanation makes a lot of sense actually. This is exactly the kind of discussion we need more of. Thanks for sharing your thoughts.` : "Finally someone said what needs to be said. This needed to be addressed. The issue needs way more attention. I see both sides but I'm leaning toward your view."
  ];
  
  // Randomly select length (30% short, 50% medium, 20% long)
  const lengthRoll = Math.random();
  let selectedReplies;
  if (lengthRoll < 0.3) {
    selectedReplies = shortGeneralReplies;
  } else if (lengthRoll < 0.8) {
    selectedReplies = mediumGeneralReplies;
  } else {
    selectedReplies = longGeneralReplies;
  }
  
  return selectedReplies[Math.floor(Math.random() * selectedReplies.length)];
}

export async function GET(request: NextRequest) {
  return NextResponse.json({
    message: 'Seed Discussion Replies API',
    endpoint: 'POST /api/seed-discussion-replies to seed replies for all user discussions',
    description: 'Creates 3-8 replies per discussion with realistic usernames, upvotes (5-20), and downvotes (0-5)'
  });
}

export async function POST(request: NextRequest) {
  try {
    let body: any = {};
    try {
      body = await request.json();
    } catch (e) {
      body = {};
    }
    
    const forceReseed = body.force === true || body.force === 'true';
    const addMode = body.add === true || body.add === 'true'; // Add replies without clearing existing
    
    
    // If force re-seed (without add mode), clear all existing replies first
    // If add mode, skip deletion and just add to existing replies
    if (forceReseed && !addMode) {
      
      // Delete all discussion replies
      let deletedCount = 0;
      let hasMore = true;
      while (hasMore) {
        const { data: replyBatch } = await supabase
          .from('user_discussion_replies')
          .select('id')
          .limit(1000);
        
        if (replyBatch && replyBatch.length > 0) {
          const replyIds = replyBatch.map(r => r.id);
          const { error: deleteError } = await supabase
            .from('user_discussion_replies')
            .delete()
            .in('id', replyIds);
          
          if (deleteError) {
            hasMore = false;
          } else {
            deletedCount += replyIds.length;
            if (replyBatch.length < 1000) {
              hasMore = false;
            }
          }
        } else {
          hasMore = false;
        }
      }
      
      
      // Reset comment_count for all discussions
      await supabase
        .from('user_discussions')
        .update({ comment_count: 0 });
    }
    
    // Fetch all user discussions
    const { data: discussions, error: discussionsError } = await supabase
      .from('user_discussions')
      .select('*')
      .order('created_at', { ascending: false });
    
    if (discussionsError) {
      return NextResponse.json({
        success: false,
        error: 'Failed to fetch discussions',
        details: discussionsError.message
      }, { status: 500 });
    }
    
    if (!discussions || discussions.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'No discussions found to seed replies for',
        results: {
          discussionsProcessed: 0,
          repliesCreated: 0,
          votesSeeded: 0
        }
      });
    }
    
    
    // Track username usage and affiliations (consistent with seed-comments)
    const usedUsernames = new Set<string>();
    const usernameAffiliations = new Map<string, string | null>();
    
    // If not forcing, get existing usernames from replies
    if (!forceReseed) {
      const { data: existingReplies } = await supabase
        .from('user_discussion_replies')
        .select('author');
      
      if (existingReplies) {
        existingReplies.forEach(reply => {
          if (reply.author && typeof reply.author === 'string') {
            const username = reply.author.split('|')[0].trim();
            if (username && username !== 'undefined' && username !== 'Anonymous') {
              usedUsernames.add(username);
              // Extract affiliation if present
              if (reply.author.includes('|')) {
                const affiliation = reply.author.split('|')[1];
                if (affiliation && affiliation !== 'none') {
                  usernameAffiliations.set(username, affiliation);
                }
              }
            }
          }
        });
      }
    }
    
    const availableUsernames = forceReseed ? [...USERNAMES] : USERNAMES.filter(u => !usedUsernames.has(u));
    
    // Ensure we always have usernames available
    if (availableUsernames.length === 0) {
      console.warn('⚠️ No available usernames, resetting and using all usernames');
      availableUsernames.push(...USERNAMES);
    }
    
    const shuffledUsernames = [...availableUsernames].sort(() => Math.random() - 0.5);
    let usernameIndex = 0;
    let usernameCycleCount = 0;
    
    let totalRepliesCreated = 0;
    // REMOVED: totalVotesSeeded - votes are no longer seeded
    
    for (const discussion of discussions) {
      // Check if discussion already has replies
      const { count: existingCount } = await supabase
        .from('user_discussion_replies')
        .select('*', { count: 'exact', head: true })
        .eq('discussion_id', discussion.id);
      
      // In add mode: only add replies to NEW discussions (those with 0 replies)
      // This allows running the command whenever new discussions are created
      if (addMode) {
        if (existingCount && existingCount > 0) {
          continue;
        }
      }
      // If not forcing and not in add mode, skip discussions that already have replies
      else if (!forceReseed) {
        if (existingCount && existingCount > 0) {
          continue;
        }
      }
      // If forcing (without add mode), we always create replies (deletion happened earlier)
      
      // Determine random number of replies for this discussion (3-8)
      const randomSeed = Date.now() + discussion.id.charCodeAt(0) + (usernameIndex * 17);
      const randomValue = (randomSeed % 1000) / 1000;
      const repliesCount = Math.floor(randomValue * 6) + 3; // Random 3-8
      
      
      const repliesToCreate: any[] = [];
      
      for (let i = 0; i < repliesCount; i++) {
        // Cycle through usernames if needed
        if (usernameIndex >= shuffledUsernames.length) {
          usernameIndex = 0;
          usernameCycleCount++;
        }
        
        const baseUsername = shuffledUsernames[usernameIndex++];
        
        // Ensure baseUsername is valid - STRICT validation
        let username: string;
        if (!baseUsername || 
            typeof baseUsername !== 'string' || 
            baseUsername === 'undefined' || 
            baseUsername.trim() === '' ||
            baseUsername.startsWith('undefined')) {
          const fallbackIndex = Math.abs((usernameIndex - 1)) % USERNAMES.length;
          const fallbackUsername = USERNAMES[fallbackIndex];
          if (!fallbackUsername || fallbackUsername === 'undefined') {
            // Emergency fallback if even the fallback fails
            username = `user_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
          } else {
            if (usernameCycleCount === 0) {
              username = fallbackUsername;
            } else {
              username = `${fallbackUsername}_${usernameCycleCount + 1}`;
            }
          }
        } else {
          if (usernameCycleCount === 0) {
            username = baseUsername;
          } else {
            username = `${baseUsername}_${usernameCycleCount + 1}`;
          }
        }
        
        // Final safety check - STRICT validation
        if (!username || 
            typeof username !== 'string' || 
            username === 'undefined' || 
            username.trim() === '' ||
            username.startsWith('undefined')) {
          username = `user_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
        }
        
        // ONE MORE CHECK - ensure we never save undefined
        username = username.trim();
        if (!username || username === 'undefined') {
          username = `user_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
        }
        
        // Get or assign political affiliation
        let affiliation: string | null;
        if (usernameAffiliations.has(baseUsername)) {
          affiliation = usernameAffiliations.get(baseUsername)!;
        } else {
          const affiliations = ['Democrat', 'Republican', 'Independent', 'Libertarian', null, null, null];
          affiliation = affiliations[Math.floor(Math.random() * affiliations.length)];
          usernameAffiliations.set(baseUsername, affiliation);
        }
        
        const replyContent = generateDiscussionReply(discussion.title, discussion.content || '');
        const replyId = crypto.randomUUID();
        
        // FINAL VALIDATION before inserting
        const finalUsername = (username && typeof username === 'string' && username !== 'undefined' && username.trim() !== '') 
          ? username.trim() 
          : `user_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
        
        repliesToCreate.push({
          id: replyId,
          discussion_id: discussion.id,
          user_id: `fake-discussion-user-${replyId.substring(0, 8)}`,
          content: replyContent,
          author: finalUsername, // Store just username, political_affiliation is separate column
          political_affiliation: affiliation || 'Not Affiliated',
          parent_reply_id: null, // Top-level replies only for now
          upvotes: 0, // Will be updated after votes are seeded
          downvotes: 0,
          created_at: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000).toISOString()
        });
        
        usedUsernames.add(username);
      }
      
      if (repliesToCreate.length === 0) {
        continue;
      }
      
      // Insert replies
      const { data: insertedReplies, error: insertError } = await supabase
        .from('user_discussion_replies')
        .insert(repliesToCreate)
        .select();
      
      if (insertError) {
        continue;
      }
      
      if (!insertedReplies || insertedReplies.length === 0) {
        continue;
      }
      
      totalRepliesCreated += insertedReplies.length;
      
      // REMOVED: Vote seeding for replies - replies now start with 0-0 votes
      
      // Update discussion comment_count
      const { error: countError } = await supabase
        .from('user_discussions')
        .update({ comment_count: insertedReplies.length })
        .eq('id', discussion.id);
      
      if (countError) {
      }
    }
    
    return NextResponse.json({
      success: true,
      message: 'Discussion replies seeded successfully!',
      results: {
        discussionsProcessed: discussions.length,
        repliesCreated: totalRepliesCreated,
        votesSeeded: 0, // REMOVED: Votes are no longer automatically seeded
        averageRepliesPerDiscussion: totalRepliesCreated > 0 ? (totalRepliesCreated / discussions.length).toFixed(1) : 0,
        uniqueUsernamesUsed: usedUsernames.size,
        usernameCycles: usernameCycleCount
      }
    });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: 'Failed to seed discussion replies',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

