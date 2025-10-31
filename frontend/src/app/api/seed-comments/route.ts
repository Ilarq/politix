import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';

export const dynamic = 'force-dynamic';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

// Provided usernames list
const USERNAMES = [
  'jsm.ith819', 'nate_bernard22', 'ella.m92', 'andrewj_2024', 'theo.rex17',
  'marie.baker03', 'mitch_ross_47', 'lucas_writes91', 'samuelT94', 'hannah.coleman_19',
  'alex.carter22', 'kev_lawson04', 'zoe.marx77', 'ry.derby_08', 'dan.iel_b92',
  'matt_journalist14', 'emma4progress_', 'aaron_smith07', 'lyla.bee_101', 'george.reacts33',
  'kyle.readsnews12', 'tara.polls95', 'maxwinston99', 'claire_moderate04', 'edward.b_13',
  'civic_watcher22', 'voteaware88', 'policynerd42', 'blue_right_now_17', 'factchecked.me09',
  'swingdistrictkid', 'urban_lefty91', 'centrism_explained7', 'debate.addict03', 'politicaljunkie92',
  'campus_conservative1', 'polling_data_nerd', 'red.tide2020', 'libertarian_latte33', 'thegreenballot_',
  'moderatethinker05', 'factfindr97', 'media_bias_aware', 'wokeandbroke19', 'genZforchange01',
  'unregistered_voter', 'ballotwatch23', 'bipartisan_blues11', 'liberty_rising77', 'poliscigeek_04',
  'throwaway93284', 'ironic_peanut_9', 'justhere4chaos22', 'latecapybara07', 'ok_but_listen91',
  'sarcastic_owl42', 'sleepdeprivedgrad', 'mildly_upset_guy77', 'username_ideas_gone', 'deleteduser_9001',
  'notanalttrustme33', 'intellectualpotato_8', 'unverifiedsource_', 'low_effort_opinion', 'wokeintraining09',
  'data_not_drama44', 'ban_me_pls02', 'smol_government01', 'thealgorithmknows_', 'disassociatedvoter7',
  'modmaildenied22', 'upvoteforclarity', '404_userfound', 'factsoverfeels19', 'questionable.take_',
  'j_doe_95', 'ashlynn.michelle2', 'tommy.stats92', 'readingpolitix_12', 'cyberdebater_04',
  'coldbrewmoderate17', 'verifiednotreally09', 'timmyfromohio', 'claireincrisis03', 'chill_policy_dude88',
  'data_guru88', 'no_bias_intended', 'anti_clickbait19', 'jackfromthehills_', 'catsofreedom07',
  'willvote4pizza', 'modern_pundit21', 'late2theforum_17', 'neutralbutnosleep', 'politicsncoffee77',
  'anon_freethinker02', 'subredditcitizen', 'rational_left09', 'ideapeddler21', 'newsfeedwanderer_4'
];

// Generate topic-relevant comments based on article title/description
function generateTopicRelevantComment(title: string, description: string = ''): string {
  const titleLower = title.toLowerCase();
  const descLower = description.toLowerCase();
  const combined = `${titleLower} ${descLower}`;

  // Political topics
  if (combined.includes('election') || combined.includes('vote') || combined.includes('poll')) {
    const comments = [
      "This election cycle is showing some interesting trends. Voter turnout seems to be the key factor here.",
      "We need to ensure fair and transparent elections. Every vote counts and should be properly counted.",
      "The polling data is interesting, but we should remember polls can shift significantly before election day.",
      "Voter engagement is crucial. Making sure people understand the issues and candidates is essential.",
      "The electoral process needs constant improvement to maintain public trust and confidence."
    ];
    return comments[Math.floor(Math.random() * comments.length)];
  }

  // Economic topics
  if (combined.includes('economy') || combined.includes('economic') || combined.includes('inflation') || combined.includes('jobs') || combined.includes('employment')) {
    const comments = [
      "The economic indicators are showing mixed signals. We need to see more data to understand the full picture.",
      "Inflation impacts everyone differently. We need policies that address the concerns of working families.",
      "Job growth is positive, but wage growth needs to keep pace with the cost of living.",
      "Economic policies should focus on long-term stability and growth, not just short-term gains.",
      "The economy is complex and interconnected. We need comprehensive solutions, not quick fixes."
    ];
    return comments[Math.floor(Math.random() * comments.length)];
  }

  // Climate/Environment
  if (combined.includes('climate') || combined.includes('environment') || combined.includes('energy') || combined.includes('green')) {
    const comments = [
      "Climate action is urgent, but we need solutions that are both effective and economically feasible.",
      "Transitioning to renewable energy is important, but we need to ensure energy security during the transition.",
      "Environmental policies should balance economic growth with sustainability goals.",
      "We need international cooperation to address climate challenges effectively.",
      "Clean energy innovation is key to addressing both environmental and economic concerns."
    ];
    return comments[Math.floor(Math.random() * comments.length)];
  }

  // Healthcare
  if (combined.includes('health') || combined.includes('healthcare') || combined.includes('medical') || combined.includes('insurance')) {
    const comments = [
      "Healthcare accessibility and affordability are critical issues that affect millions of Americans.",
      "We need to find ways to reduce healthcare costs while maintaining quality of care.",
      "Mental health services need more funding and attention in our healthcare system.",
      "Healthcare policy should prioritize patient outcomes and cost-effectiveness.",
      "The healthcare system needs reform, but changes should be carefully considered and implemented."
    ];
    return comments[Math.floor(Math.random() * comments.length)];
  }

  // Technology/AI
  if (combined.includes('technology') || combined.includes('tech') || combined.includes('ai') || combined.includes('artificial intelligence') || combined.includes('digital')) {
    const comments = [
      "Technology is advancing rapidly. We need thoughtful regulation to balance innovation with safety.",
      "AI development raises important questions about ethics, privacy, and the future of work.",
      "We should embrace technological progress while ensuring it benefits everyone, not just a few.",
      "Digital privacy and security are becoming increasingly important as technology becomes more integrated into our lives.",
      "Technology can solve many problems, but we need to address the social and economic impacts thoughtfully."
    ];
    return comments[Math.floor(Math.random() * comments.length)];
  }

  // Immigration
  if (combined.includes('immigration') || combined.includes('immigrant') || combined.includes('border')) {
    const comments = [
      "Immigration policy needs to balance border security with humanitarian concerns and economic needs.",
      "We need comprehensive immigration reform that addresses multiple aspects of the system.",
      "Immigration has always been part of America's strength, but we need a fair and orderly process.",
      "Border security and legal immigration pathways should work together, not against each other.",
      "Immigration policy is complex and requires careful consideration of various stakeholders' needs."
    ];
    return comments[Math.floor(Math.random() * comments.length)];
  }

  // General political commentary
  const generalComments = [
    "Interesting perspective. We need more thoughtful dialogue on these issues rather than partisan talking points.",
    "This highlights the importance of staying informed and engaging with diverse viewpoints.",
    "Policy decisions have real-world consequences. We need leaders who consider all perspectives.",
    "Transparency and accountability are essential in governance. The public deserves honest information.",
    "These are complex issues that require nuanced understanding, not oversimplification.",
    "We need data-driven policy making, but also empathy for how policies affect real people.",
    "Democracy works best when citizens stay engaged and hold leaders accountable.",
    "There are rarely simple solutions to complex problems. We need comprehensive approaches.",
    "This shows why civic engagement matters. Every voice should be heard in our democracy.",
    "We should focus on finding common ground and practical solutions rather than ideological purity."
  ];
  
  return generalComments[Math.floor(Math.random() * generalComments.length)];
}

// Convert article ID to UUID format (same as used in comments API)
function articleIdToUUID(articleId: string): string {
  const hash = crypto.createHash('md5').update(articleId).digest('hex');
  return `${hash.substring(0, 8)}-${hash.substring(8, 12)}-${hash.substring(12, 16)}-${hash.substring(16, 20)}-${hash.substring(20, 32)}`;
}

export async function GET(request: NextRequest) {
  return NextResponse.json({
    message: 'Seed Comments API',
    endpoint: 'POST /api/seed-comments to seed comments for all articles',
    description: 'Creates 5 unique comments per article with realistic usernames and topic-relevant content, plus votes (10-30 upvotes, 0-10 downvotes per comment)'
  });
}

export async function POST(request: NextRequest) {
  try {
    console.log('Starting to seed comments for articles...');
    
    // Fetch all articles directly from Supabase articles table or from the news API
    // First, try to get articles from Supabase
    const { data: dbArticles } = await supabase
      .from('articles')
      .select('id, title, content, description')
      .not('id', 'eq', '00000000-0000-0000-0000-000000000001') // Skip approval rating
      .order('created_at', { ascending: false })
      .limit(100);
    
    let articles: any[] = [];
    
    // If we have articles in DB, use them
    if (dbArticles && dbArticles.length > 0) {
      console.log(`Found ${dbArticles.length} articles in database`);
      articles = dbArticles.map(article => ({
        id: article.id,
        title: article.title || '',
        description: article.description || article.content || '',
        content: article.content || article.description || ''
      }));
    } else {
      // Otherwise, fetch from news API
      const protocol = request.headers.get('x-forwarded-proto') || 
                       (request.url.startsWith('https') ? 'https' : 'http');
      const host = request.headers.get('host') || 'localhost:3000';
      const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || `${protocol}://${host}`;
      
      console.log(`Fetching articles from API: ${baseUrl}/api/news-cache/cached`);
      
      const newsResponse = await fetch(`${baseUrl}/api/news-cache/cached`, {
        cache: 'no-store',
        headers: {
          'User-Agent': 'Politix-Seed-Comments/1.0'
        }
      });
      
      if (!newsResponse.ok) {
        const errorText = await newsResponse.text();
        console.error(`Failed to fetch articles: ${newsResponse.status} - ${errorText}`);
        return NextResponse.json({
          success: false,
          error: `Failed to fetch articles: ${newsResponse.status}`,
          details: errorText.substring(0, 200)
        }, { status: 500 });
      }
      
      const newsData = await newsResponse.json();
      
      if (!newsData.success || !newsData.data?.articles) {
        return NextResponse.json({
          success: false,
          error: 'Failed to fetch articles from news API'
        }, { status: 500 });
      }

      articles = newsData.data.articles.filter((article: any) => !article.isMessageCard);
    }
    
    console.log(`Found ${articles.length} articles to seed comments for`);

    let totalCommentsCreated = 0;
    let totalVotesSeeded = 0;
    const usedUsernames = new Set<string>();
    
    // Get all existing usernames from comments to avoid duplicates
    const { data: existingComments } = await supabase
      .from('comments')
      .select('author');
    
    if (existingComments) {
      existingComments.forEach(comment => {
        // Extract username from author field (format: "username|affiliation" or just "username")
        const username = comment.author.split('|')[0];
        usedUsernames.add(username);
      });
    }

    console.log(`Found ${usedUsernames.size} already-used usernames`);

    // Available usernames pool
    const availableUsernames = USERNAMES.filter(u => !usedUsernames.has(u));
    
    if (availableUsernames.length < articles.length * 5) {
      console.warn(`Warning: Only ${availableUsernames.length} usernames available, but need ${articles.length * 5} for ${articles.length} articles`);
    }

    let usernameIndex = 0;

    for (const article of articles) {
      // Use article.id directly if it's already a UUID, otherwise convert it
      let articleUUID: string;
      if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(article.id)) {
        articleUUID = article.id;
      } else {
        articleUUID = articleIdToUUID(article.id);
      }
      
      const title = article.title || '';
      const description = article.description || article.content || '';

      // Check if article already has comments
      const { data: existingArticleComments } = await supabase
        .from('comments')
        .select('id')
        .eq('article_id', articleUUID)
        .limit(1);

      // Skip if article already has comments
      if (existingArticleComments && existingArticleComments.length > 0) {
        console.log(`Skipping article ${article.id} (UUID: ${articleUUID}) - already has comments`);
        continue;
      }

      // Create 5 comments for this article
      const commentsToCreate = [];
      
      for (let i = 0; i < 5; i++) {
        if (usernameIndex >= availableUsernames.length) {
          console.warn(`Ran out of usernames! Only created ${commentsToCreate.length} comments for article ${article.id}`);
          break;
        }

        const username = availableUsernames[usernameIndex++];
        const commentContent = generateTopicRelevantComment(title, description);
        const commentId = crypto.randomUUID();

        // Generate a random political affiliation (some comments will have it, some won't)
        const affiliations = ['Democrat', 'Republican', 'Independent', 'Libertarian', null, null, null]; // More nulls for variety
        const affiliation = affiliations[Math.floor(Math.random() * affiliations.length)];
        const author = affiliation ? `${username}|${affiliation}` : `${username}|none`;

        commentsToCreate.push({
          id: commentId,
          article_id: articleUUID,
          content: commentContent,
          author: author,
          upvotes: 0, // Will be updated after votes are seeded
          downvotes: 0,
          created_at: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000).toISOString() // Random time within last 7 days
        });

        usedUsernames.add(username);
      }

      if (commentsToCreate.length === 0) {
        continue;
      }

      // Insert comments
      const { error: insertError } = await supabase
        .from('comments')
        .insert(commentsToCreate);

      if (insertError) {
        console.error(`Error inserting comments for article ${article.id}:`, insertError);
        continue;
      }

      console.log(`Created ${commentsToCreate.length} comments for article: ${title.substring(0, 50)}...`);

      // Seed votes for each comment
      for (const comment of commentsToCreate) {
        const upvotes = Math.floor(Math.random() * 21) + 10; // 10-30
        const downvotes = Math.floor(Math.random() * 11); // 0-10

        // Create vote records
        const voteRecords = [];
        
        // Add upvotes
        for (let i = 0; i < upvotes; i++) {
          voteRecords.push({
            comment_id: comment.id,
            user_id: `fake-comment-${comment.id.substring(0, 8)}-upvote-${i}`,
            vote_type: 'upvote'
          });
        }

        // Add downvotes
        for (let i = 0; i < downvotes; i++) {
          voteRecords.push({
            comment_id: comment.id,
            user_id: `fake-comment-${comment.id.substring(0, 8)}-downvote-${i}`,
            vote_type: 'downvote'
          });
        }

        if (voteRecords.length > 0) {
          const { error: votesError } = await supabase
            .from('comment_votes')
            .insert(voteRecords);

          if (votesError) {
            console.error(`Error inserting votes for comment ${comment.id}:`, votesError);
          } else {
            // Update comment with vote counts
            await supabase
              .from('comments')
              .update({
                upvotes: upvotes,
                downvotes: downvotes
              })
              .eq('id', comment.id);

            totalVotesSeeded += voteRecords.length;
          }
        }
      }

      totalCommentsCreated += commentsToCreate.length;
    }

    return NextResponse.json({
      success: true,
      message: 'Comments seeded successfully!',
      results: {
        articlesProcessed: articles.length,
        commentsCreated: totalCommentsCreated,
        votesSeeded: totalVotesSeeded,
        uniqueUsernamesUsed: usedUsernames.size
      }
    });
  } catch (error) {
    console.error('Error seeding comments:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to seed comments',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
