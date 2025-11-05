import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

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

export async function POST(request: NextRequest) {
  try {
    
    let fixedCount = 0;
    let usernameIndex = 0;
    
    // Fix user_discussion_replies
    
    let hasMore = true;
    let batchNum = 0;
    
    while (hasMore) {
      const { data: replies, error: fetchError } = await supabase
        .from('user_discussion_replies')
        .select('id, author')
        .limit(1000);
      
      if (fetchError) {
        break;
      }
      
      if (!replies || replies.length === 0) {
        hasMore = false;
        break;
      }
      
      const updates: Array<{ id: string; author: string }> = [];
      
      for (const reply of replies) {
        const currentAuthor = reply.author;
        
        // Check if author is undefined or invalid
        if (!currentAuthor || 
            currentAuthor === 'undefined' || 
            currentAuthor === 'null' ||
            currentAuthor.startsWith('undefined') ||
            currentAuthor.trim() === '') {
          
          // Assign a valid username
          const newUsername = USERNAMES[usernameIndex % USERNAMES.length];
          usernameIndex++;
          
          updates.push({
            id: reply.id,
            author: newUsername
          });
        }
      }
      
      if (updates.length > 0) {
        // Update in batches
        for (const update of updates) {
          const { error: updateError } = await supabase
            .from('user_discussion_replies')
            .update({ author: update.author })
            .eq('id', update.id);
          
          if (updateError) {
          } else {
            fixedCount++;
          }
        }
        
      }
      
      if (replies.length < 1000) {
        hasMore = false;
      } else {
        batchNum++;
      }
    }
    
    // Also fix comments table
    
    hasMore = true;
    batchNum = 0;
    let commentsFixed = 0;
    
    while (hasMore) {
      const { data: comments, error: fetchError } = await supabase
        .from('comments')
        .select('id, author')
        .limit(1000);
      
      if (fetchError) {
        break;
      }
      
      if (!comments || comments.length === 0) {
        hasMore = false;
        break;
      }
      
      const updates: Array<{ id: string; author: string }> = [];
      
      for (const comment of comments) {
        const currentAuthor = comment.author;
        
        // Check if author is undefined or invalid
        if (!currentAuthor || 
            currentAuthor === 'undefined' || 
            currentAuthor === 'null' ||
            currentAuthor.startsWith('undefined') ||
            currentAuthor.trim() === '') {
          
          // Assign a valid username
          const newUsername = USERNAMES[usernameIndex % USERNAMES.length];
          usernameIndex++;
          
          updates.push({
            id: comment.id,
            author: newUsername
          });
        }
      }
      
      if (updates.length > 0) {
        // Update in batches
        for (const update of updates) {
          const { error: updateError } = await supabase
            .from('comments')
            .update({ author: update.author })
            .eq('id', update.id);
          
          if (updateError) {
          } else {
            commentsFixed++;
          }
        }
        
      }
      
      if (comments.length < 1000) {
        hasMore = false;
      } else {
        batchNum++;
      }
    }
    
    
    return NextResponse.json({
      success: true,
      message: 'Fixed undefined usernames successfully',
      results: {
        repliesFixed: fixedCount,
        commentsFixed: commentsFixed,
        totalFixed: fixedCount + commentsFixed
      }
    });
    
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: 'Failed to fix undefined usernames',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

