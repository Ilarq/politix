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

// Generate topic-relevant comments based on article title/description (more realistic and human-like)
// This function now includes more variation to reduce duplicates and length variety
function generateTopicRelevantComment(title: string, description: string = ''): string {
  const titleLower = title.toLowerCase();
  const descLower = description.toLowerCase();
  const combined = `${titleLower} ${descLower}`;
  
  // Add slight random variation based on timestamp to increase uniqueness
  const randomSeed = Date.now() % 1000;
  
  // Extract key words/phrases from title for more direct relevance
  const extractArticleKeywords = (text: string): string[] => {
    const words = text.toLowerCase().match(/\b\w{4,}\b/g) || [];
    const filtered = words.filter(w => 
      !['this', 'that', 'with', 'from', 'what', 'when', 'where', 'will', 'have', 'been', 'they', 'them', 'their', 'about', 'would', 'could', 'should', 'more', 'most', 'some', 'such', 'only', 'just', 'also', 'than', 'then', 'there', 'these', 'those', 'which', 'while', 'until', 'since', 'after', 'before', 'during', 'through', 'between', 'among'].includes(w)
    );
    return filtered.slice(0, 3);
  };
  
  const articleKeywords = extractArticleKeywords(`${title} ${description}`);
  const keyword1 = articleKeywords[0] || '';
  const keyword2 = articleKeywords[1] || '';

  // Sports topics (check first as it's very specific)
  if (combined.match(/\b(sports?|football|basketball|soccer|baseball|hockey|tennis|golf|nfl|nba|mlb|nhl|ufc|boxing|olympics?|athlete|player|game|match|team|coach|quarterback|stadium|championship|tournament|race|racing|ronda rousey|lebron|brady|nadal)\b/i)) {
    // SHORT comments (1-2 sentences)
    const shortComments = [
      keyword1 ? `Wow, ${keyword1} was incredible! 🔥` : "OMG that was insane! Can't believe they pulled that off 🔥",
      keyword1 ? `The ${keyword1} play was unreal.` : "That play was absolutely unreal.",
      keyword1 ? `What a ${keyword1}! Legendary stuff.` : "Legendary game. Respect.",
      "That was wild! 🔥",
      "Sports at its finest.",
      keyword1 ? `${keyword1} completely changed the game.` : "Game changer right there.",
      "Damn what a game!",
      "Still processing that play."
    ];
    
    // MEDIUM comments (2-3 sentences)
    const mediumComments = [
      keyword1 && keyword2 ? `The ${keyword1} and ${keyword2} were both incredible. This is why I watch sports, moments like these are unforgettable.` : "This is why I watch sports. Moments like these are unforgettable.",
      keyword1 ? `That ${keyword1} was absolutely insane. How do they even do that? The intensity was off the charts and I couldn't look away.` : "That was absolutely insane. How do they even do that? Couldn't look away.",
      keyword1 ? `The ${keyword1} play was unreal. Props to both sides, what a game. Sportsmanship at its finest right here.` : "That play was unreal. Props to both sides. Sportsmanship at its finest.",
      "That was a wild ride from start to finish. The crowd was electric and you could feel the energy through the screen. Amazing game.",
      keyword1 ? `I'm still not over that ${keyword1}. This is the kind of game that makes sports worth watching. These players are on another level.` : "I'm still not over that play. This is the kind of game that makes sports worth watching.",
      "The refs made some questionable calls but overall solid game. That comeback was legendary, never count them out.",
      keyword1 ? `The ${keyword1} had everything. Drama, skill, heart... perfect example of what sports should be.` : "This game had everything. Drama, skill, heart... perfect.",
      keyword1 ? `Bro that ${keyword1} was absolutely wild. Still processing it. They really came through when it mattered most and honestly, respect to both teams.` : "Bro that play was absolutely wild. Still processing it. They really came through when it mattered most."
    ];
    
    // LONG comments (paragraph-length, 4+ sentences, detailed thoughts)
    const longComments = [
      keyword1 && keyword2 ? `Okay so about ${keyword1} and ${keyword2}, this whole thing was absolutely incredible. I mean, the level of talent on display here is just ridiculous. These players are on another level and moments like these are exactly why I watch sports. The intensity was off the charts, the crowd was electric, and honestly I couldn't look away even for a second. This is sports at its absolute finest. The way they executed those plays, the precision, the timing... it's just mind-blowing to watch. Props to both teams because they gave it everything they had. I'm still processing what I just saw and honestly, this is the kind of game that makes me want to actually follow the season more closely.` : "Okay so this whole thing was absolutely incredible. I mean, the level of talent on display here is just ridiculous. These players are on another level and moments like these are exactly why I watch sports. The intensity was off the charts, the crowd was electric, and honestly I couldn't look away even for a second. The way they executed those plays, the precision, the timing... it's just mind-blowing to watch. Props to both teams because they gave it everything they had.",
      keyword1 ? `I don't usually watch sports but holy shit, ${keyword1} got me hooked from the start. That was a wild ride from beginning to end, like seriously, how do they even do that? The way they executed that play, the precision, the timing... it's just mind-blowing. Props to both teams because they gave it everything. This is the kind of game that makes me want to actually follow the season. The comeback was absolutely legendary and it shows why you should never count them out. The crowd was absolutely electric and you could feel the energy even through the screen. This game had everything: drama, skill, heart, everything that makes sports worth watching. I'm still not over what I saw.` : "I don't usually watch sports but holy shit, this game had me hooked from the start. That was a wild ride from beginning to end, like seriously, how do they even do that? The way they executed that play, the precision, the timing... it's just mind-blowing. Props to both teams because they gave it everything. This is the kind of game that makes me want to actually follow the season. The comeback was absolutely legendary and it shows why you should never count them out.",
      keyword1 ? `The ${keyword1} completely changed everything. I'm still not over that play, like seriously, how did they even pull that off? The comeback was legendary and honestly, it shows why you should never count them out. The crowd was absolutely electric and you could feel the energy even through the screen. This game had everything: drama, skill, heart, everything that makes sports worth watching. The refs made some questionable calls throughout the game, but overall it was solid. What really stood out to me was the sportsmanship, both teams were respectful, played hard, and gave it everything. Moments like these remind me why I love sports. The drama, the skill, the heart... it's all there.` : "That play completely changed everything. I'm still not over it, like seriously, how did they even pull that off? The comeback was legendary and honestly, it shows why you should never count them out. The crowd was absolutely electric and you could feel the energy even through the screen. This game had everything: drama, skill, heart, everything that makes sports worth watching. The refs made some questionable calls throughout the game, but overall it was solid.",
      keyword1 ? `Okay but can we talk about ${keyword1}? Because that was absolutely insane. The refs made some questionable calls throughout the game, but overall it was solid. What really stood out to me was the sportsmanship, both teams were respectful, played hard, and gave it everything. Moments like these remind me why I love sports. The drama, the skill, the heart... it's all there. The way they executed those plays under pressure was incredible. Honestly, watching this live was a whole experience. The energy was insane and you could tell everyone was fully invested in what was happening. This is exactly the kind of content that makes sports worth following.` : "Okay but can we talk about that game? Because that was absolutely insane. The refs made some questionable calls throughout the game, but overall it was solid. What really stood out to me was the sportsmanship, both teams were respectful, played hard, and gave it everything. Moments like these remind me why I love sports. The drama, the skill, the heart... it's all there. The way they executed those plays under pressure was incredible.",
      keyword1 ? `Watching ${keyword1} live was incredible. The energy was insane! Okay someone tell me why I'm so invested in this rn 😂 Like honestly, that chemistry between them is crazy. When you're in sync like that, it changes everything. This changes everything for the season and I'm actually excited now. That's gotta hurt but what a game. The way they came back from that deficit was unbelievable. I mean, most teams would have given up but they kept fighting. That's what I love about sports, the unpredictability, the passion, the heart. These players put everything out there and it showed.` : "Watching this live was incredible. The energy was insane! Okay someone tell me why I'm so invested in this rn 😂 Like honestly, that chemistry between them is crazy. When you're in sync like that, it changes everything. This changes everything for the season and I'm actually excited now. The way they came back from that deficit was unbelievable. I mean, most teams would have given up but they kept fighting.",
      keyword1 ? `So I was just casually watching ${keyword1} and honestly didn't expect much, but wow. This game completely exceeded all my expectations. The level of skill on display was just incredible. Every single play mattered and you could see how much both teams wanted this win. The intensity never dropped, not even for a second. What really got me was the way they executed under pressure, like when everything was on the line, they delivered. That's what separates good teams from great teams. The crowd was absolutely electric too, you could feel the energy even through the screen. This is exactly the kind of game that makes sports worth watching. I'm honestly still processing what I saw.` : "So I was just casually watching this game and honestly didn't expect much, but wow. This game completely exceeded all my expectations. The level of skill on display was just incredible. Every single play mattered and you could see how much both teams wanted this win. The intensity never dropped, not even for a second. What really got me was the way they executed under pressure.",
      keyword1 ? `Man, ${keyword1} was something else. I've been watching sports for years and this was one of those games that just sticks with you. The back and forth was incredible, the tension was palpable, and honestly? I couldn't look away. The way both teams adapted to each other's strategies was fascinating to watch. Every time you thought you knew what was coming, they'd surprise you. That's what makes this so exciting, the unpredictability. The players were giving it their all, you could see it in every play. This is the kind of game that reminds you why you fell in love with sports in the first place. Absolutely incredible stuff.` : "Man, this game was something else. I've been watching sports for years and this was one of those games that just sticks with you. The back and forth was incredible, the tension was palpable, and honestly? I couldn't look away. The way both teams adapted to each other's strategies was fascinating to watch."
    ];
    
    // Randomly select length (20% short, 40% medium, 40% long) - more long comments
    const lengthRoll = Math.random();
    let selectedComments;
    if (lengthRoll < 0.2) {
      selectedComments = shortComments;
    } else if (lengthRoll < 0.6) {
      selectedComments = mediumComments;
    } else {
      selectedComments = longComments;
    }
    
    const index = (Math.floor(Math.random() * selectedComments.length) + randomSeed) % selectedComments.length;
    return selectedComments[index];
  }
  
  // Political topics
  if (combined.match(/\b(election|vote|poll|president|pm|prime minister|congress|senate|house|republican|democrat|political|politics|policy|government|modi|biden|trump|campaign|ballot|voter|modi|national security|security|governments?)\b/i)) {
    // SHORT comments
    const shortComments = [
      keyword1 ? `Ugh, ${keyword1} drama again.` : "Ugh here we go again with the election season drama",
      keyword1 ? `This ${keyword1} stuff is sketchy.` : "Okay but this feels sketchy.",
      keyword1 ? `${keyword1} is going to screw people over.` : "This is going to screw people over.",
      "God the polls are unreliable.",
      "When do we get real solutions?",
      keyword1 ? `The ${keyword1} timing is suspicious.` : "The timing is very suspicious.",
      "This is exhausting.",
      keyword1 ? `${keyword1} needs transparency.` : "We need transparency."
    ];
    
    // MEDIUM comments
    const mediumComments = [
      keyword1 && keyword2 ? `Okay so about ${keyword1} and ${keyword2}, this is actually kind of worrying ngl. Need to pay attention to this because it's going to affect so many people. I hope they're actually thinking this through.` : "This is actually kind of worrying ngl. Need to pay attention to this because it's going to affect so many people.",
      keyword1 ? `Why is everyone so divided over ${keyword1}? Can we just have normal discourse for once? I'm so tired of the same political BS and honestly, when do we get real solutions?` : "Why is everyone so divided? Can we just have normal discourse for once? I'm so tired of the same political BS.",
      keyword1 ? `The ${keyword1} policy is going to screw over a lot of people. Just saying. I don't trust any of them but someone's gotta be in charge I guess. Can we stop with the partisan nonsense?` : "This policy is going to screw over a lot of people. I don't trust any of them but someone's gotta be in charge.",
      keyword1 ? `National security around ${keyword1} is important but this seems like fear-mongering. Everyone needs to actually vote, like actually show up. That's the only way things change.` : "National security is important but this seems like fear-mongering. Everyone needs to actually vote.",
      keyword1 ? `This ${keyword1} is why people are losing faith in the system. It's exhausting. Honestly this might be the most important thing to happen this year and I'm genuinely concerned about what this means for everyday people.` : "This is why people are losing faith in the system. It's exhausting and I'm genuinely concerned about what this means for everyday people.",
      "This is going to dominate the news cycle for weeks. The timing of this announcement is very suspicious and it feels like it's being rushed through without proper consideration. Can we get some transparency for once?"
    ];
    
    // LONG comments (paragraph-length, detailed thoughts)
    const longComments = [
      keyword1 && keyword2 ? `Okay so let me break this down: ${keyword1} and ${keyword2} are both happening and honestly? This is actually really concerning. Like what the hell is going on here? This is going to affect so many people and I hope they're actually thinking this through before making decisions. The consequences could be massive and I don't like where this is heading. At all. This is going to create so much division, it always does. When will politicians actually listen to what people want instead of their own agendas? The timing of this announcement is very suspicious and it feels like it's being rushed through without proper consideration. We need transparency for once, but I'm not holding my breath. This is why people are losing faith in the system. It's exhausting dealing with the same political BS over and over.` : "Okay so let me break this down: this is actually really concerning. Like what the hell is going on here? This is going to affect so many people and I hope they're actually thinking this through. The consequences could be massive and I don't like where this is heading. At all. This is going to create so much division, it always does. When will politicians actually listen to what people want instead of their own agendas? The timing of this announcement is very suspicious.",
      keyword1 ? `So about this ${keyword1} situation, I'm genuinely concerned. This is why people are losing faith in the system. It's exhausting dealing with the same political BS over and over. They're all the same, just different flavors of the same shit. Can we stop with the partisan nonsense and just fix things? This is going to dominate the news cycle for weeks and honestly, the timing of this announcement is very suspicious. It feels like it's being rushed through without proper consideration. We need transparency for once. The consequences of this could be massive and it's going to affect way more people than they're letting on. I don't trust any of them but someone's gotta be in charge I guess. Everyone needs to actually vote, like actually show up. That's the only way things change.` : "So about this situation, I'm genuinely concerned. This is why people are losing faith in the system. It's exhausting dealing with the same political BS over and over. They're all the same, just different flavors of the same shit. Can we stop with the partisan nonsense and just fix things? This is going to dominate the news cycle for weeks and honestly, the timing of this announcement is very suspicious.",
      keyword1 ? `The ${keyword1} is going to screw over so many people. Just saying. I don't trust any of them but someone's gotta be in charge I guess. National security is important but this seems like fear-mongering to me. Everyone needs to actually vote, like actually show up. That's the only way things change. This feels like it's being rushed through without proper consideration and the consequences could be massive. I don't like where this is heading. The system is broken and this proves it. Why is everyone so divided? Can we just have normal discourse for once? I'm so tired of the same political BS. When do we get real solutions? This might be the most important thing to happen this year and I'm genuinely concerned about what this means for everyday people.` : "This is going to screw over so many people. I don't trust any of them but someone's gotta be in charge. National security is important but this seems like fear-mongering. Everyone needs to actually vote. This feels rushed and the consequences could be massive. I don't like where this is heading. The system is broken and this proves it.",
      keyword1 ? `God, the ${keyword1} polls are so unreliable. Just vote and see what happens. But honestly? Why is everyone so divided? Can we just have normal discourse for once? I'm so tired of the same political BS. When do we get real solutions? This might be the most important thing to happen this year and I'm genuinely concerned about what this means for everyday people. The system is broken and this proves it. The timing of this announcement is very suspicious and it feels like it's being rushed through without proper consideration. We need transparency for once, but I'm not holding my breath. This is going to affect way more people than they're letting on and that's what frustrates me the most.` : "God, the polls are so unreliable. Just vote and see what happens. But honestly? Why is everyone so divided? Can we just have normal discourse? I'm so tired of the same political BS. When do we get real solutions? This might be the most important thing to happen this year and I'm genuinely concerned about what this means for everyday people.",
      keyword1 ? `I've been following ${keyword1} closely and honestly, I'm worried. This is going to have ripple effects for years to come. The way they're handling this is just... concerning. Like, have they thought about the actual impact on regular people? Because it doesn't seem like it. This feels like it's being rushed through without proper consideration and that's always a red flag. The consequences could be massive and I don't like where this is heading. This is why people are losing faith in the system, it's exhausting dealing with the same political BS over and over. Can we stop with the partisan nonsense and just fix things? We need transparency for once, but I'm not holding my breath.` : "I've been following this closely and honestly, I'm worried. This is going to have ripple effects for years to come. The way they're handling this is just... concerning. Like, have they thought about the actual impact on regular people? Because it doesn't seem like it. This feels like it's being rushed through without proper consideration.",
      keyword1 ? `So let me get this straight about ${keyword1}, we're supposed to just accept this without any real explanation? That's not how this should work. This is going to affect so many people and I hope they're actually thinking this through before making decisions. The consequences could be massive and honestly, I don't like where this is heading. At all. This is going to create so much division, it always does. When will politicians actually listen to what people want instead of their own agendas? The timing of this announcement is very suspicious. It feels like it's being rushed through without proper consideration. We need transparency for once, but I'm not holding my breath. This is why people are losing faith in the system.` : "So let me get this straight, we're supposed to just accept this without any real explanation? That's not how this should work. This is going to affect so many people and I hope they're actually thinking this through. The consequences could be massive and honestly, I don't like where this is heading."
    ];
    
    // Randomly select length (20% short, 40% medium, 40% long) - more long comments
    const lengthRoll = Math.random();
    let selectedComments;
    if (lengthRoll < 0.2) {
      selectedComments = shortComments;
    } else if (lengthRoll < 0.6) {
      selectedComments = mediumComments;
    } else {
      selectedComments = longComments;
    }
    
    const index = (Math.floor(Math.random() * selectedComments.length) + randomSeed) % selectedComments.length;
    return selectedComments[index];
  }

  // Economic topics
  if (combined.includes('economy') || combined.includes('economic') || combined.includes('inflation') || combined.includes('jobs') || combined.includes('employment')) {
    // SHORT comments
    const shortComments = [
      keyword1 ? `Great, more ${keyword1} news. 🙄` : "Great, more inflation news. Just what I needed to hear 🙄",
      keyword1 ? `${keyword1} is killing working families.` : "This is going to hurt working families.",
      keyword1 ? `The ${keyword1} numbers don't match reality.` : "These numbers don't match what I'm seeing.",
      "Oh fantastic, more economic uncertainty.",
      keyword1 ? `${keyword1} affects everything.` : "This affects everything.",
      "Something's gotta give.",
      keyword1 ? `${keyword1} is out of control.` : "The economy is out of control.",
      "Everything is so expensive."
    ];
    
    // MEDIUM comments
    const mediumComments = [
      keyword1 ? `Okay so about ${keyword1} - this is going to hurt working families. They're already struggling and this makes it worse. Jobs numbers might look good but wages still aren't keeping up. Something's wrong.` : "This is going to hurt working families. They're already struggling. Jobs numbers look good but wages still aren't keeping up.",
      keyword1 ? `The ${keyword1} is so confusing. Like what does this actually mean for me? Can someone explain this in normal people terms? I'm lost. Economic news is always doom and gloom.` : "The economy is so confusing. Like what does this actually mean for me? Can someone explain this in normal people terms?",
      keyword1 ? `${keyword1} affects everything. Housing, groceries, gas... it all adds up. I know people are getting jobs but are they good jobs? That matters too. The economy feels like it's always on the edge and it's stressful.` : "This affects everything. Housing, groceries, gas... it all adds up. I know people are getting jobs but are they good jobs?",
      keyword1 ? `These ${keyword1} numbers don't match what I'm seeing in my everyday life. Rich people keep getting richer while regular people struggle. Same old story. The gap between rich and poor keeps getting wider.` : "These numbers don't match what I'm seeing in my everyday life. Rich people keep getting richer while regular people struggle.",
      keyword1 ? `The ${keyword1} situation is rough. The housing market is completely out of control now. Gas prices are killing me. I don't understand how people are supposed to survive this. The cost of living crisis is real.` : "The housing market is completely out of control. Gas prices are killing me. I don't understand how people are supposed to survive this."
    ];
    
    // LONG comments (paragraph-length)
    const longComments = [
      keyword1 && keyword2 ? `Okay so let me talk about ${keyword1} and ${keyword2}. This is going to hurt working families - they're already struggling and this makes it so much worse. Jobs numbers might look good on paper but wages still aren't keeping up with inflation. Something's fundamentally wrong here. The economy feels like it's always on the edge and it's stressful. These numbers don't match what I'm seeing in my everyday life. Rich people keep getting richer while regular people struggle. Same old story. The gap between rich and poor keeps getting wider and honestly, when do we get actual relief? Not just promises, but real help. This affects literally everything - housing, groceries, gas, utilities... it all adds up. I'm working harder but making less and it makes no sense. The economic system feels rigged against regular people.` : "Okay so this is going to hurt working families - they're already struggling and this makes it worse. Jobs numbers might look good but wages still aren't keeping up with inflation. Something's fundamentally wrong here. The economy feels like it's always on the edge. These numbers don't match what I'm seeing in my everyday life. Rich people keep getting richer while regular people struggle.",
      keyword1 ? `The ${keyword1} is so confusing and honestly, what does this actually mean for me? Can someone explain this in normal people terms? I'm trying to understand but it's all so complicated. Economic news is always doom and gloom. When's the good news? The housing market is completely out of control now, gas prices are killing me, and everything is so expensive. I don't understand how people are supposed to survive this. The cost of living crisis is real and it's affecting everyone I know. Something's gotta give because this isn't sustainable. I know people are getting jobs but are they actually good jobs? That matters too. The economic system feels rigged against regular people and honestly, I'm exhausted.` : "The economy is so confusing. What does this actually mean for me? Can someone explain this in normal people terms? I'm trying to understand but it's all so complicated. Economic news is always doom and gloom. When's the good news? The housing market is completely out of control now.",
      keyword1 ? `${keyword1} affects literally everything. Housing, groceries, gas, utilities... it all adds up. I know people are getting jobs but are they actually good jobs? That matters too. I'm working harder but making less. Makes no sense. The economic system feels rigged against regular people. The gap between rich and poor keeps getting wider and when do we get actual relief? Not just promises, but real help. This is exhausting. These numbers don't match what I'm seeing in my everyday life. Rich people keep getting richer while regular people struggle. Same old story. Something's gotta give because this isn't sustainable.` : "This affects everything. Housing, groceries, gas, utilities... it all adds up. I know people are getting jobs but are they good jobs? I'm working harder but making less. The economic system feels rigged against regular people. The gap between rich and poor keeps getting wider.",
      keyword1 ? `So about this ${keyword1} situation - I've been watching the numbers and honestly? They don't match what I'm seeing in real life. Jobs might be increasing but are they actually good jobs? That's what matters. I know so many people who are working multiple jobs just to make ends meet. The cost of living crisis is real and it's affecting everyone I know. Housing is completely out of control, gas prices are killing me, and everything just keeps getting more expensive. I'm working harder but making less and it makes no sense. The economic system feels rigged against regular people. When do we get actual relief? Not just promises, but real help.` : "So about this situation - I've been watching the numbers and honestly? They don't match what I'm seeing in real life. Jobs might be increasing but are they actually good jobs? That's what matters. I know so many people who are working multiple jobs just to make ends meet.",
      keyword1 ? `The ${keyword1} news is always the same - doom and gloom. But what does this actually mean for me and my family? Can someone explain this in normal people terms? I'm trying to understand but it's all so complicated. The housing market is completely out of control now. Gas prices are killing me. Everything is so expensive. I don't understand how people are supposed to survive this. The cost of living crisis is real and it's affecting everyone I know. Something's gotta give because this isn't sustainable. The gap between rich and poor keeps getting wider and honestly, I'm exhausted.` : "The economic news is always the same - doom and gloom. But what does this actually mean for me and my family? Can someone explain this in normal people terms? I'm trying to understand but it's all so complicated. The housing market is completely out of control now."
    ];
    
    // Randomly select length (20% short, 40% medium, 40% long) - more long comments
    const lengthRoll = Math.random();
    let selectedComments;
    if (lengthRoll < 0.2) {
      selectedComments = shortComments;
    } else if (lengthRoll < 0.6) {
      selectedComments = mediumComments;
    } else {
      selectedComments = longComments;
    }
    
    const index = (Math.floor(Math.random() * selectedComments.length) + randomSeed) % selectedComments.length;
    return selectedComments[index];
  }

  // Climate/Environment
  if (combined.includes('climate') || combined.includes('environment') || combined.includes('energy') || combined.includes('green')) {
    const comments = [
      "Climate action is urgent, but we need solutions that are both effective and economically feasible.",
      "Transitioning to renewable energy is important, but we need to ensure energy security during the transition.",
      "Environmental policies should balance economic growth with sustainability goals.",
      "We need international cooperation to address climate challenges effectively.",
      "Clean energy innovation is key to addressing both environmental and economic concerns.",
      "We're running out of time to take meaningful action.",
      "Climate change is real and it's happening faster than predicted.",
      "Future generations will judge us harshly if we don't act now.",
      "The environment should be a bipartisan issue but here we are.",
      "Extreme weather events are becoming the new normal. It's terrifying.",
      "Renewable energy is the future whether people like it or not.",
      "Corporate greed is destroying the planet. It's that simple.",
      "Individual actions matter but systemic change is what's needed.",
      "The science is clear. Why are we still debating this?"
    ];
    
    const index = (Math.floor(Math.random() * comments.length) + randomSeed) % comments.length;
    return comments[index];
  }

  // Healthcare
  if (combined.includes('health') || combined.includes('healthcare') || combined.includes('medical') || combined.includes('insurance')) {
    const comments = [
      "Healthcare accessibility and affordability are critical issues that affect millions of Americans.",
      "We need to find ways to reduce healthcare costs while maintaining quality of care.",
      "Mental health services need more funding and attention in our healthcare system.",
      "Healthcare policy should prioritize patient outcomes and cost-effectiveness.",
      "The healthcare system needs reform, but changes should be carefully considered and implemented.",
      "Healthcare should be a right, not a privilege.",
      "People are dying because they can't afford medication. That's unacceptable.",
      "The pharmaceutical industry is exploiting people's health for profit.",
      "Mental health care access is abysmal in this country.",
      "I know people who skip doctor visits because of the cost.",
      "Medical debt is a leading cause of bankruptcy. How is that okay?",
      "The insurance companies are making record profits while denying claims.",
      "We need universal healthcare. Other countries figured it out.",
      "The current system prioritizes profits over patient care."
    ];
    
    const index = (Math.floor(Math.random() * comments.length) + randomSeed) % comments.length;
    return comments[index];
  }

  // Technology/AI (make this more specific so it doesn't catch everything)
  if (combined.match(/\b(artificial intelligence|machine learning|ai\b|chatbot|openai|gpt|neural network|algorithm|automation|robotics?|tech company|silicon valley|software|hardware|computer|digital transformation)\b/i)) {
    // SHORT comments
    const shortComments = [
      keyword1 ? `AI and ${keyword1} are moving too fast.` : "AI is getting scary fast.",
      keyword1 ? `${keyword1} is going to replace jobs.` : "This is going to replace so many jobs.",
      keyword1 ? `The ${keyword1} privacy implications are concerning.` : "Privacy implications are concerning.",
      "Tech companies have too much power.",
      "I'm trying to be optimistic but this feels dystopian.",
      keyword1 ? `${keyword1} ethics are being ignored.` : "Ethics are being ignored."
    ];
    
    // MEDIUM comments
    const mediumComments = [
      keyword1 && keyword2 ? `Okay so about ${keyword1} and ${keyword2} - AI is getting scary fast. Like are we sure this is a good idea? This is going to replace so many jobs and what are people supposed to do? Have we thought about the privacy implications? Because that's concerning.` : "AI is getting scary fast. Like are we sure this is a good idea? This is going to replace so many jobs. What are people supposed to do?",
      keyword1 ? `Tech companies keep doing whatever they want with ${keyword1} and there are no consequences. It's messed up. I'm all for innovation but this feels like it's moving too fast. AI is cool and all but the ethics around it are super murky.` : "Tech companies keep doing whatever they want with no consequences. It's messed up. I'm all for innovation but this feels like it's moving too fast.",
      keyword1 ? `They're not regulating ${keyword1} fast enough. We're gonna regret this. This could be amazing or absolutely terrible - no in-between. Privacy is basically dead at this point and AI just made it worse. The future of work is looking bleak if this keeps up.` : "They're not regulating this fast enough. We're gonna regret this. Privacy is basically dead at this point.",
      keyword1 ? `The ${keyword1} situation shows why tech regulation is decades behind. They've had free rein for too long. The AI race is going to create winners and losers and most of us will be losers. Data privacy is a joke at this point - we're all being tracked.` : "Tech regulation is decades behind. They've had free rein for too long. Data privacy is a joke at this point."
    ];
    
    // LONG comments (paragraph-length)
    const longComments = [
      keyword1 && keyword2 ? `Okay so let me break down ${keyword1} and ${keyword2} - AI is getting scary fast and honestly, are we sure this is a good idea? This is going to replace so many jobs and what are people supposed to do? Have we thought about the privacy implications? Because that's really concerning. Tech companies keep doing whatever they want with no consequences and it's messed up. I'm all for innovation but this feels like it's moving too fast. AI is cool and all but the ethics around it are super murky. They're not regulating this fast enough and we're gonna regret this. The future of work is looking bleak if this keeps up. These companies have more power than governments and that's dangerous. We're building a surveillance state and calling it innovation.` : "Okay so AI is getting scary fast and honestly, are we sure this is a good idea? This is going to replace so many jobs. What are people supposed to do? Have we thought about the privacy implications? Tech companies keep doing whatever they want with no consequences. I'm all for innovation but this feels like it's moving too fast. AI is cool and all but the ethics around it are super murky.",
      keyword1 ? `The ${keyword1} situation is concerning. Privacy is basically dead at this point and AI just made it worse. The future of work is looking bleak if this keeps up. Tech bros are going to ruin everything with their 'disruption'. I'm trying to be optimistic but this feels dystopian. Can we slow down and think about the consequences first? This is going to benefit the rich and screw over everyone else. Same as always. These companies have more power than governments and that's dangerous. Data privacy is a joke at this point - we're all being tracked. The ethics around AI development are being completely ignored. We're building a surveillance state and calling it innovation.` : "Privacy is basically dead at this point and AI just made it worse. The future of work is looking bleak. Tech bros are going to ruin everything with their 'disruption'. I'm trying to be optimistic but this feels dystopian. Can we slow down and think about the consequences first? This is going to benefit the rich and screw over everyone else.",
      keyword1 ? `Tech regulation around ${keyword1} is decades behind. They've had free rein for too long. The AI race is going to create winners and losers and most of us will be losers. Data privacy is a joke at this point - we're all being tracked. These companies have more power than governments and that's dangerous. I'm worried about what this means for jobs in the future. The ethics around AI development are being completely ignored. We're building a surveillance state and calling it innovation. Tech monopolies need to be broken up. Competition is dead. Silicon Valley thinks they're solving problems but they're creating new ones. This could be amazing or absolutely terrible. There's no in-between.` : "Tech regulation is decades behind. They've had free rein for too long. The AI race is going to create winners and losers. Data privacy is a joke - we're all being tracked. These companies have more power than governments and that's dangerous.",
      keyword1 ? `So about this ${keyword1} - tech monopolies need to be broken up. Competition is dead. Silicon Valley thinks they're solving problems but they're creating new ones. I'm worried about what this means for jobs in the future because automation is replacing everything. The ethics around AI development are being completely ignored and we're building a surveillance state while calling it innovation. This could be amazing or absolutely terrible. There's no in-between. Privacy is basically dead at this point and AI just made it worse. The future of work is looking bleak if this keeps up. Can we slow down and think about the consequences first?` : "Tech monopolies need to be broken up. Competition is dead. Silicon Valley thinks they're solving problems but they're creating new ones. I'm worried about what this means for jobs in the future because automation is replacing everything. The ethics around AI development are being completely ignored.",
      keyword1 ? `I've been watching the ${keyword1} developments closely and honestly? I'm scared. AI is getting scary fast and are we sure this is a good idea? This is going to replace so many jobs and what are people supposed to do? Have we thought about the privacy implications? Because that's really concerning. Tech companies keep doing whatever they want with no consequences. I'm all for innovation but this feels like it's moving too fast. The ethics around AI are super murky and they're not regulating this fast enough. We're gonna regret this. The future of work is looking bleak if this keeps up.` : "I've been watching the developments closely and honestly? I'm scared. AI is getting scary fast and are we sure this is a good idea? This is going to replace so many jobs. What are people supposed to do? Have we thought about the privacy implications? Tech companies keep doing whatever they want with no consequences."
    ];
    
    // Randomly select length (20% short, 40% medium, 40% long) - more long comments
    const lengthRoll = Math.random();
    let selectedComments;
    if (lengthRoll < 0.2) {
      selectedComments = shortComments;
    } else if (lengthRoll < 0.6) {
      selectedComments = mediumComments;
    } else {
      selectedComments = longComments;
    }
    
    const index = (Math.floor(Math.random() * selectedComments.length) + randomSeed) % selectedComments.length;
    return selectedComments[index];
  }
  
  // Entertainment/Celebrity
  if (combined.match(/\b(celebrity|actor|actress|movie|film|tv show|television|entertainment|hollywood|netflix|disney|abc|espn|youtube)\b/i)) {
    const comments = [
      "Lol who cares about celebrity drama when the world is on fire",
      "Streaming prices keep going up. Can't afford everything anymore.",
      "The entertainment industry is so out of touch with regular people.",
      "Content creators deserve better deals. Studios are greedy.",
      "Why do celebrities get paid millions while teachers make nothing?",
      "I'm just trying to watch my shows in peace. That's all I ask.",
      "Entertainment is expensive af. Movies, streaming, everything.",
      "Hollywood needs to diversify more. Still way too white.",
      "Celebrities need to stop pretending they understand normal people's struggles.",
      "The entertainment industry needs a complete overhaul.",
      "Streaming services are becoming as expensive as cable. What's the point?",
      "I'm tired of reboots and sequels. Where's the original content?",
      "Celebrity culture is toxic and we're all complicit.",
      "The pay disparity in entertainment is absolutely insane.",
      "Why do we care so much about celebrity opinions on politics?",
      "Entertainment news is just gossip masquerading as journalism.",
      "The industry needs to do better with representation across the board.",
      "I just want quality content without all the corporate meddling."
    ];
    
    const index = (Math.floor(Math.random() * comments.length) + randomSeed) % comments.length;
    return comments[index];
  }
  
  // Science/Space
  if (combined.match(/\b(space|nasa|astronomy|comet|planet|mars|moon|satellite|rocket|spacecraft|solar|universe|galaxy|star)\b/i)) {
    const comments = [
      "Space stuff is so cool but also kind of terrifying. We're so small.",
      "NASA does amazing work. Wish we funded them more.",
      "Space exploration is awesome but maybe fix Earth first?",
      "Mars missions are cool and all but the cost is insane.",
      "The universe is massive and we know nothing. It's wild.",
      "Space discoveries are mind-blowing. Love reading about this stuff.",
      "We're spending billions on space while people are homeless. Priorities?",
      "Astronomy is fascinating. Always makes me feel small in the best way.",
      "Space missions give me hope. Like maybe humanity isn't all bad.",
      "Space exploration inspires the next generation of scientists.",
      "The discoveries being made are rewriting textbooks constantly.",
      "Space is the final frontier and we're barely scratching the surface.",
      "I love how space exploration brings countries together.",
      "The engineering behind space missions is mind-boggling.",
      "Space research benefits life on Earth in so many ways.",
      "The universe is expanding and we're exploring it. That's beautiful.",
      "I wish we'd spend more on space but less on weapons.",
      "Every space mission teaches us something new about our place in the cosmos."
    ];
    
    const index = (Math.floor(Math.random() * comments.length) + randomSeed) % comments.length;
    return comments[index];
  }

  // Immigration
  if (combined.includes('immigration') || combined.includes('immigrant') || combined.includes('border')) {
    const comments = [
      "Immigration is such a complex issue. No easy answers here.",
      "Border security matters but so does treating people humanely.",
      "We need better immigration policies. The current system is broken.",
      "Immigrants contribute so much to this country. People forget that.",
      "The border situation is a mess. Both sides are using it for politics.",
      "Comprehensive reform is needed but no one can agree on what that means.",
      "Immigration has always been part of America. It's what makes us strong.",
      "The rhetoric around immigration is so toxic. Can we have a real conversation?",
      "People just want better lives. Is that so hard to understand?",
      "Immigration reform is long overdue. The system is broken.",
      "The border crisis is being used as a political football.",
      "Comprehensive reform is needed but politicians keep kicking the can.",
      "Dreamers deserve a path to citizenship. Period.",
      "Immigration policy should be humane and efficient.",
      "The rhetoric on both sides is divisive and unhelpful.",
      "Legal immigration needs to be streamlined, not gutted.",
      "Families are being separated at the border. That's inhumane.",
      "We're a nation of immigrants. Let's act like it."
    ];
    
    const index = (Math.floor(Math.random() * comments.length) + randomSeed) % comments.length;
    return comments[index];
  }

  // General political commentary (more realistic reactions)
  // SHORT comments
  const shortGeneralComments = [
    keyword1 ? `${keyword1} is concerning.` : "This is actually really concerning.",
    keyword1 ? `${keyword1} is going to be a disaster.` : "This is going to be a disaster.",
    keyword1 ? `The ${keyword1} timing is sketchy.` : "This is sketchy.",
    "I'm so tired of this shit.",
    "Same old story.",
    keyword1 ? `${keyword1} is going to impact people.` : "This is going to impact people.",
    "Can we just fix things?",
    "Why is everything so divided?",
    keyword1 ? `${keyword1} is confusing.` : "I'm so confused by all this."
  ];
  
  // MEDIUM comments
  const mediumGeneralComments = [
    keyword1 && keyword2 ? `Okay so about ${keyword1} and ${keyword2} - this is actually really concerning. Like what the hell is going on? This is going to be a disaster and I'm calling it now. Has anyone thought about the actual impact on regular people?` : "This is actually really concerning. Like what the hell is going on? Has anyone thought about the actual impact on regular people?",
    keyword1 ? `Why does ${keyword1} have to be so complicated? Just be straightforward. I don't trust anyone involved in this because they all have agendas. This affects way more people than they're letting on and it's unfair.` : "Why does everything have to be so complicated? I don't trust anyone involved. They all have agendas.",
    keyword1 ? `This ${keyword1} situation is why people are losing faith in institutions. It's exhausting. Same old story - nothing ever changes. Can we get some actual solutions instead of just arguing?` : "This is why people are losing faith in institutions. It's exhausting. Same old story - nothing ever changes.",
    keyword1 ? `I'm so confused by ${keyword1}. Can someone explain it simply? This is sketchy - like what are they not telling us? I'm trying to stay informed but it's all so overwhelming.` : "I'm so confused by all this. Can someone explain it simply? This is sketchy.",
    keyword1 ? `The ${keyword1} is going to impact a lot of people. I hope they know that. This might actually be important so we need to pay attention. I wish I could just ignore this but it's going to affect me.` : "This is going to impact a lot of people. I hope they know that. This might actually be important."
  ];
  
  // LONG comments (paragraph-length, detailed thoughts)
  const longGeneralComments = [
    keyword1 && keyword2 ? `Okay so let me break this down: ${keyword1} and ${keyword2} are both happening and this is actually really concerning. Like what the hell is going on here? This is going to be a disaster and I'm calling it now. Has anyone thought about the actual impact on regular people? Because it seems like they're just making decisions without considering the consequences. I don't trust anyone involved in this - they all have agendas. This affects way more people than they're letting on and it's unfair. Can we get some actual solutions instead of just arguing? The timing of this announcement is very suspicious and it feels like it's being rushed through without proper consideration. This is why people are losing faith in institutions. It's exhausting dealing with the same political BS over and over. Same old story, nothing ever changes.` : "Okay so this is actually really concerning. Like what the hell is going on here? This is going to be a disaster. Has anyone thought about the actual impact on regular people? I don't trust anyone involved - they all have agendas. This affects way more people than they're letting on. Can we get some actual solutions instead of just arguing? The timing of this announcement is very suspicious.",
    keyword1 ? `So about this ${keyword1} situation - I'm so tired of this shit. Can we just fix things for once? Why does everything have to be so complicated? Just be straightforward. This is why people are losing faith in institutions because it's exhausting. Same old story, nothing ever changes. This is going to have ripple effects for years to come and I'm skeptical but willing to hear the full story. The media coverage on this is going to be insane and honestly, I wish we could just have honest conversations about this. The timing of this announcement is very calculated and I'm not sure I understand all the implications yet. This is going to create a lot of heated debates and honestly, I just want the facts without all the spin. This is actually a bigger deal than people realize.` : "So about this situation - I'm so tired of this shit. Can we just fix things? Why does everything have to be so complicated? This is why people are losing faith in institutions. It's exhausting. Same old story, nothing ever changes. This is going to have ripple effects for years to come.",
    keyword1 ? `Okay but ${keyword1} - has anyone thought about the actual impact on regular people? This is going to be a disaster and I'm calling it now. Why does everything have to be so complicated? I'm so confused by all this and can someone explain it simply? This is sketchy - like what are they not telling us? I'm trying to stay informed but it's all so overwhelming. This is going to impact a lot of people and I hope they know that. The consequences of this decision will be far-reaching. The timing of this announcement is very suspicious and it feels like it's being rushed through without proper consideration. We need transparency for once, but I'm not holding my breath.` : "Okay but has anyone thought about the actual impact on regular people? This is going to be a disaster. Why does everything have to be so complicated? I'm so confused by all this. This is sketchy - like what are they not telling us? I'm trying to stay informed but it's all so overwhelming.",
    keyword1 ? `The ${keyword1} is concerning because it affects way more people than they're letting on. This is going to have ripple effects for years to come. I'm skeptical but willing to hear the full story. The timing of this announcement is very calculated and I'm not sure I understand all the implications yet. This is going to create a lot of heated debates and honestly, I just want the facts without all the spin. This is actually a bigger deal than people realize. Has anyone thought about the actual impact on regular people? Because it seems like they're just making decisions without considering the consequences. I don't trust anyone involved in this - they all have agendas. This is why people are losing faith in institutions.` : "This is concerning because it affects way more people than they're letting on. This is going to have ripple effects for years to come. I'm skeptical but willing to hear the full story. The timing of this announcement is very calculated. This is going to create a lot of heated debates.",
    keyword1 ? `I've been following ${keyword1} closely and honestly, I'm worried. This is going to have ripple effects for years to come. The way they're handling this is just... concerning. Like, have they thought about the actual impact on regular people? Because it doesn't seem like it. This feels like it's being rushed through without proper consideration and that's always a red flag. The consequences could be massive and I don't like where this is heading. This is why people are losing faith in the system - it's exhausting dealing with the same political BS over and over. Can we stop with the partisan nonsense and just fix things? We need transparency for once, but I'm not holding my breath.` : "I've been following this closely and honestly, I'm worried. This is going to have ripple effects for years to come. The way they're handling this is just... concerning. Like, have they thought about the actual impact on regular people? This feels like it's being rushed through without proper consideration."
  ];
  
  // Randomly select length (20% short, 40% medium, 40% long) - more long comments
  const lengthRoll = Math.random();
  let selectedComments;
  if (lengthRoll < 0.2) {
    selectedComments = shortGeneralComments;
  } else if (lengthRoll < 0.6) {
    selectedComments = mediumGeneralComments;
  } else {
    selectedComments = longGeneralComments;
  }
  
  const index = (Math.floor(Math.random() * selectedComments.length) + randomSeed) % selectedComments.length;
  return selectedComments[index];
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
    let body: any = {};
    try {
      body = await request.json();
    } catch (e) {
      // Body might be empty or invalid JSON - that's okay
      body = {};
    }
    
    const forceReseed = body.force === true || body.force === 'true';
    const addMode = body.add === true || body.add === 'true'; // Add comments without clearing existing
    
    
    // If force re-seed, clear all existing comments first (and their votes)
    // If add mode, skip deletion and just add to existing comments
    if (forceReseed && !addMode) {
      
      // First, delete all comment votes (they have foreign key to comments)
      const { count: votesBefore } = await supabase
        .from('comment_votes')
        .select('*', { count: 'exact', head: true });
      
      // Delete comment votes in batches by getting comment IDs
      const { data: allCommentIds } = await supabase
        .from('comments')
        .select('id')
        .limit(10000);
      
      if (allCommentIds && allCommentIds.length > 0) {
        const commentIdList = allCommentIds.map(c => c.id);
        // Delete votes in batches of 500
        for (let i = 0; i < commentIdList.length; i += 500) {
          const batch = commentIdList.slice(i, i + 500);
          await supabase
            .from('comment_votes')
            .delete()
            .in('comment_id', batch);
        }
      }
      
      // Now delete all comments - use a more aggressive approach
      const { count: beforeCount } = await supabase
        .from('comments')
        .select('*', { count: 'exact', head: true });
      
      // Delete all comments in batches (more reliable than by article_id)
      let deletedCount = 0;
      let hasMore = true;
      while (hasMore) {
        // Get a batch of comment IDs
        const { data: commentBatch } = await supabase
          .from('comments')
          .select('id')
          .limit(1000);
        
        if (commentBatch && commentBatch.length > 0) {
          const commentIds = commentBatch.map(c => c.id);
          const { error: deleteError } = await supabase
            .from('comments')
            .delete()
            .in('id', commentIds);
          
          if (deleteError) {
            hasMore = false;
          } else {
            deletedCount += commentIds.length;
            // If we got less than 1000, we're done
            if (commentBatch.length < 1000) {
              hasMore = false;
            }
          }
        } else {
          hasMore = false;
        }
      }
      
      
      // Verify deletion
      const { count: afterCount } = await supabase
        .from('comments')
        .select('*', { count: 'exact', head: true });
      const { count: votesAfter } = await supabase
        .from('comment_votes')
        .select('*', { count: 'exact', head: true });
      
      if (afterCount && afterCount > 0) {
        console.warn(`⚠️  WARNING: ${afterCount} comments still exist after deletion attempt!`);
      }
    }
    
    // Always fetch from news API (same as frontend) to ensure article IDs match
    const protocol = request.headers.get('x-forwarded-proto') || 
                     (request.url.startsWith('https') ? 'https' : 'http');
    const host = request.headers.get('host') || 'localhost:3000';
    const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || `${protocol}://${host}`;
    
    
    const newsResponse = await fetch(`${baseUrl}/api/news-cache/cached`, {
      cache: 'no-store',
      headers: {
        'User-Agent': 'Politix-Seed-Comments/1.0'
      }
    });
    
    if (!newsResponse.ok) {
      const errorText = await newsResponse.text();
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

    const articles = newsData.data.articles.filter((article: any) => !article.isMessageCard);
    

    let totalCommentsCreated = 0;
    // REMOVED: totalVotesSeeded - votes are no longer seeded
    
    // Track comment counts per username to create top commenters
    // Some users will have many comments (top commenters), others fewer
    const usernameCommentCounts = new Map<string, number>();
    
    // Create a weighted distribution: some usernames will comment more frequently
    // We'll create "top commenters" by allowing certain usernames to be selected more often
    const shuffledUsernames = [...USERNAMES].sort(() => Math.random() - 0.5);
    
    // Create a weighted username pool where some usernames appear multiple times
    // This allows for natural variation: some users comment 1-2 times, others 5-15+ times
    const weightedUsernamePool: string[] = [];
    
    // First 20% of usernames = "top commenters" (appear 8-15 times in pool)
    const topCommenterCount = Math.floor(USERNAMES.length * 0.2);
    const topCommenters = shuffledUsernames.slice(0, topCommenterCount);
    topCommenters.forEach(username => {
      const occurrences = Math.floor(Math.random() * 8) + 8; // 8-15 times
      for (let i = 0; i < occurrences; i++) {
        weightedUsernamePool.push(username);
      }
    });
    
    // Next 30% of usernames = "active commenters" (appear 3-7 times in pool)
    const activeCommenterCount = Math.floor(USERNAMES.length * 0.3);
    const activeCommenters = shuffledUsernames.slice(topCommenterCount, topCommenterCount + activeCommenterCount);
    activeCommenters.forEach(username => {
      const occurrences = Math.floor(Math.random() * 5) + 3; // 3-7 times
      for (let i = 0; i < occurrences; i++) {
        weightedUsernamePool.push(username);
      }
    });
    
    // Remaining 50% = "occasional commenters" (appear 1-3 times in pool)
    const occasionalCommenters = shuffledUsernames.slice(topCommenterCount + activeCommenterCount);
    occasionalCommenters.forEach(username => {
      const occurrences = Math.floor(Math.random() * 3) + 1; // 1-3 times
      for (let i = 0; i < occurrences; i++) {
        weightedUsernamePool.push(username);
      }
    });
    
    // Shuffle the weighted pool to randomize selection
    const finalWeightedPool = weightedUsernamePool.sort(() => Math.random() - 0.5);
    let usernamePoolIndex = 0;
    
    // Track political affiliations per base username (so variations keep same affiliation)
    const usernameAffiliations = new Map<string, string | null>(); // baseUsername -> affiliation

    for (const article of articles) {
      // Use article.id directly if it's already a UUID, otherwise convert it
      // NOTE: article_id column is TEXT, not UUID (per migrate-schema.sql)
      let articleUUID: string;
      if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(article.id)) {
        articleUUID = article.id;
      } else {
        // Convert to UUID format for consistency with comments API
        articleUUID = articleIdToUUID(article.id);
      }
      
      
      const title = article.title || '';
      const description = article.description || article.content || '';

      // CRITICAL: Ensure the article exists in the articles table (for foreign key constraint)
      // Articles table schema: id, title, content, source, url, published_at, created_at
      // NOTE: No 'description' column - use 'content' instead
      const { error: upsertError } = await supabase
        .from('articles')
        .upsert({
          id: articleUUID,
          title: title || 'Untitled Article',
          content: description || article.content || '',
          source: typeof article.source === 'string' ? article.source : article.source?.name || 'Unknown',
          url: article.url || '',
          published_at: article.publishedAt ? new Date(article.publishedAt).toISOString() : new Date().toISOString()
        }, {
          onConflict: 'id'
        });

      if (upsertError) {
        // Continue anyway - might still work if article exists
      }

      // Determine random number of comments for this article (3-8)
      // Use a more varied distribution to ensure real variation
      // Add some entropy based on article ID and current time to ensure randomness
      const randomSeed = Date.now() + article.id.charCodeAt(0) + (usernamePoolIndex * 17);
      const randomValue = (randomSeed % 1000) / 1000; // Normalize to 0-1
      let commentsCount = Math.floor(randomValue * 6) + 3; // Random 3-8
      
      // Log the count for debugging
      
      // Allow username reuse with variations to create more comments
      // If we run out of base usernames, we'll cycle through with numeric suffixes

      // Check if article already has comments
      const { count: existingCount, error: countError } = await supabase
        .from('comments')
        .select('*', { count: 'exact', head: true })
        .eq('article_id', articleUUID);
      
      if (countError) {
      }
      
      const hasComments = existingCount && existingCount > 0;

      // In add mode: only add comments to NEW articles (those with 0 comments)
      // This allows running the command whenever new articles appear
      if (addMode) {
        if (hasComments) {
          continue;
        }
      }
      // If not forcing and not in add mode, skip articles that already have comments
      else if (!forceReseed) {
        if (hasComments) {
          continue;
        }
      }
      // If forcing (without add mode), we always create comments (deletion happened earlier)
      

      // Check for existing comments to avoid duplicates
      const { data: existingComments } = await supabase
        .from('comments')
        .select('content')
        .eq('article_id', articleUUID);
      
      const existingCommentTexts = new Set((existingComments || []).map(c => c.content?.toLowerCase().trim()));
      
      // Track used comments for THIS article to ensure no duplicates within the same seeding batch
      const usedCommentTexts = new Set<string>();

      // Create variable number of comments (3-8) for this article
      // Usernames can repeat to create top commenters
      const commentsToCreate = [];
      
      for (let i = 0; i < commentsCount; i++) {
        // Cycle through the weighted username pool (which allows repeats)
        if (usernamePoolIndex >= finalWeightedPool.length) {
          usernamePoolIndex = 0; // Reset to start of pool
        }

        // Get username from weighted pool (same username can appear multiple times)
        const baseUsername = finalWeightedPool[usernamePoolIndex++];
        
        // Use base username directly (no suffixes needed since we allow repeats)
        const username = baseUsername;
        
        // Track comment count for this username
        const currentCount = usernameCommentCounts.get(username) || 0;
        usernameCommentCounts.set(username, currentCount + 1);

        // Generate topic-relevant comment - ensure it's unique
        let commentContent: string;
        let attempts = 0;
        const maxAttempts = 50; // Prevent infinite loop
        
        do {
          commentContent = generateTopicRelevantComment(title, description);
          
          // Add variation to ensure uniqueness (include article-specific keywords or random elements)
          const normalized = commentContent.toLowerCase().trim();
          
          // Check if this exact comment already exists (either in DB or in current batch)
          if (!existingCommentTexts.has(normalized) && !usedCommentTexts.has(normalized)) {
            usedCommentTexts.add(normalized);
            break; // Found a unique comment
          }
          
          attempts++;
          
          // If we've tried many times, add a unique variation
          if (attempts >= maxAttempts) {
            // Add a unique suffix or variation to make it unique
            const variations = [' 🤔', ' tbh', ' fr', ' ngl', ' imo', ' 🤷', ' 💭', ' 📝', ' 🎯', ' ✨'];
            const randomVariation = variations[Math.floor(Math.random() * variations.length)];
            commentContent = generateTopicRelevantComment(title, description) + randomVariation;
            const normalizedWithVariation = commentContent.toLowerCase().trim();
            
            // Final check
            if (!existingCommentTexts.has(normalizedWithVariation) && !usedCommentTexts.has(normalizedWithVariation)) {
              usedCommentTexts.add(normalizedWithVariation);
              break;
            }
            
            // If still duplicate, add timestamp-based suffix as last resort
            commentContent = generateTopicRelevantComment(title, description) + ` (${Date.now().toString().slice(-6)})`;
            break; // Force it through at this point
          }
        } while (attempts < maxAttempts);
        
        const commentId = crypto.randomUUID();

        // Get or assign political affiliation for this base username (consistent across all cycles)
        let affiliation: string | null;
        if (usernameAffiliations.has(baseUsername)) {
          // Reuse the same affiliation for this username (even if it's a variation)
          affiliation = usernameAffiliations.get(baseUsername)!;
        } else {
          // Assign a new affiliation for this base username
          const affiliations = ['Democrat', 'Republican', 'Independent', 'Libertarian', null, null, null]; // More nulls for variety
          affiliation = affiliations[Math.floor(Math.random() * affiliations.length)];
          usernameAffiliations.set(baseUsername, affiliation); // Store for future reuse
        }
        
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

        // Username tracking is done above - no need to prevent duplicates
      }

      if (commentsToCreate.length === 0) {
        continue;
      }

      
      // Insert comments
      const { data: insertedComments, error: insertError } = await supabase
        .from('comments')
        .insert(commentsToCreate)
        .select();

      if (insertError) {
        continue;
      }

      if (!insertedComments || insertedComments.length === 0) {
        
        // Verify article exists in articles table
        const { data: articleData, error: articleCheckError } = await supabase
          .from('articles')
          .select('id, title')
          .eq('id', articleUUID)
          .single();
        if (articleCheckError) {
        }
        continue;
      }

      totalCommentsCreated += insertedComments.length;

      // Create nested replies for some comments (30% chance per comment to have 1-2 replies)
      const repliesToCreate: any[] = [];
      for (const comment of insertedComments) {
        // 30% chance this comment gets replies
        if (Math.random() < 0.3 && insertedComments.length > 1) {
          const replyCount = Math.floor(Math.random() * 2) + 1; // 1-2 replies
          
          for (let r = 0; r < replyCount; r++) {
            // Cycle through weighted username pool for replies too
            if (usernamePoolIndex >= finalWeightedPool.length) {
              usernamePoolIndex = 0;
            }
            
            const baseUsername = finalWeightedPool[usernamePoolIndex++];
            const replyUsername = baseUsername;
            
            // Track comment count for reply username
            const replyCurrentCount = usernameCommentCounts.get(replyUsername) || 0;
            usernameCommentCounts.set(replyUsername, replyCurrentCount + 1);
            
            // Get affiliation for this username (consistent across all uses)
            let replyAffiliation: string | null;
            if (usernameAffiliations.has(baseUsername)) {
              replyAffiliation = usernameAffiliations.get(baseUsername)!;
            } else {
              const affiliations = ['Democrat', 'Republican', 'Independent', 'Libertarian', null, null, null];
              replyAffiliation = affiliations[Math.floor(Math.random() * affiliations.length)];
              usernameAffiliations.set(baseUsername, replyAffiliation);
            }
            
            // Generate reply content that actually responds to the parent comment
            const generateContextualReply = (parentComment: string): string => {
              const parentLower = parentComment.toLowerCase();
              
              // Extract key points from parent comment
              const hasConcern = parentLower.includes('concern') || parentLower.includes('worried') || parentLower.includes('scary') || parentLower.includes('problem');
              const hasAgreement = parentLower.includes('exactly') || parentLower.includes('agree') || parentLower.includes('right');
              const hasCriticism = parentLower.includes('screw') || parentLower.includes('wrong') || parentLower.includes('sketchy') || parentLower.includes('exhausting');
              const hasQuestion = parentComment.includes('?');
              const hasSports = parentLower.includes('game') || parentLower.includes('play') || parentLower.includes('team') || parentLower.includes('player');
              const hasPolitics = parentLower.includes('election') || parentLower.includes('vote') || parentLower.includes('politic') || parentLower.includes('government');
              const hasEconomy = parentLower.includes('economy') || parentLower.includes('inflation') || parentLower.includes('jobs') || parentLower.includes('price');
              const hasTech = parentLower.includes('ai') || parentLower.includes('tech') || parentLower.includes('privacy') || parentLower.includes('data');
              
              // Agreement replies
              const agreementReplies = [
                "Exactly what I was thinking.",
                "Couldn't have said it better myself.",
                "This right here. This is it.",
                "You nailed it.",
                "Spot on. This is exactly the problem.",
                "This is the take I needed to see.",
                "Finally someone gets it.",
                "Perfect summary of how I feel.",
                "You're absolutely right about this.",
                "This is so accurate it hurts."
              ];
              
              // Disagreement/pushback replies
              const disagreementReplies = [
                "I see where you're coming from but I have to disagree.",
                "Not sure I buy that argument tbh.",
                "I think you're missing the bigger picture here.",
                "That's one way to look at it, but consider this...",
                "Hard disagree on this one.",
                "I don't think that's the full story.",
                "Respectfully, I think you're wrong about that.",
                "We'll have to agree to disagree on this.",
                "I see your point but that doesn't add up for me.",
                "That's a valid perspective but I see it differently."
              ];
              
              // Expansion/clarification replies
              const expansionReplies = [
                "Good point. Also worth noting that most people don't realize how much this affects them.",
                "Exactly, and on top of that we have to deal with the long-term consequences too.",
                "That's true. Another thing people aren't talking about is how this impacts everyday workers.",
                "You're right. I'd add that this is going to create more problems down the line.",
                "Good point. Don't forget that there are multiple angles to consider here.",
                "Exactly. This also ties into what happened last year with similar issues.",
                "True. This reminds me of other situations where they rushed things and it backfired.",
                "Right, and it's even worse when you consider the impact on families.",
                "That's a big part of it. The other issue is that they're not being transparent.",
                "You nailed it. What's also concerning is how quickly they're pushing this through."
              ];
              
              // Question responses
              const questionReplies = [
                "Good question. From what I understand...",
                "I've been wondering the same thing tbh.",
                "I don't think anyone really knows the answer to that.",
                "That's the million dollar question right there.",
                "I wish I had an answer for you but honestly...",
                "That's what I've been trying to figure out too.",
                "I'm not sure but my guess is...",
                "If I had to guess, probably...",
                "That's been bugging me too. No idea.",
                "I've seen people say it's about... but who knows."
              ];
              
              // Topic-specific replies
              let topicReplies: string[] = [];
              if (hasSports) {
                topicReplies = [
                  "That game was wild. Can't believe how it ended.",
                  "Yeah the intensity was insane. Both teams wanted it bad.",
                  "You're right about that play. Changed everything.",
                  "The refs were questionable but overall solid game.",
                  "That comeback was legendary. Never count them out."
                ];
              } else if (hasPolitics) {
                topicReplies = [
                  "The timing of this is super suspicious tbh.",
                  "This is going to affect way more people than they're letting on.",
                  "Why can't we just have normal discourse for once?",
                  "I'm so tired of the same political BS.",
                  "When do we get actual solutions instead of arguing?",
                  "This feels like it's being rushed through.",
                  "Transparency would be nice but I'm not holding my breath."
                ];
              } else if (hasEconomy) {
                topicReplies = [
                  "These numbers don't match what I'm seeing in real life.",
                  "Working harder but making less. Makes no sense.",
                  "Housing is completely out of control now.",
                  "The gap between rich and poor keeps getting wider.",
                  "When do we get actual relief? Not just promises."
                ];
              } else if (hasTech) {
                topicReplies = [
                  "Privacy is basically dead at this point.",
                  "They're not regulating this fast enough.",
                  "Tech companies have too much power.",
                  "The ethics around AI are super murky.",
                  "Data privacy is a joke. We're all being tracked."
                ];
              }
              
              // Determine reply type based on parent comment
              let replyOptions: string[] = [];
              
              if (hasQuestion) {
                replyOptions = [...questionReplies];
              } else if (hasAgreement || parentLower.includes('exactly') || parentLower.includes('right')) {
                replyOptions = [...agreementReplies];
              } else if (hasCriticism || hasConcern) {
                // Mix of agreement and expansion
                replyOptions = [...agreementReplies, ...expansionReplies, ...topicReplies];
              } else {
                // Mix of all types
                replyOptions = [...agreementReplies, ...disagreementReplies, ...expansionReplies, ...topicReplies];
              }
              
              // Ensure we have options
              if (replyOptions.length === 0) {
                replyOptions = agreementReplies;
              }
              
              return replyOptions[Math.floor(Math.random() * replyOptions.length)];
            };
            
            const replyContent = generateContextualReply(comment.content);
            const replyId = crypto.randomUUID();
            const replyAuthor = replyAffiliation ? `${replyUsername}|${replyAffiliation}` : `${replyUsername}|none`;
            
            repliesToCreate.push({
              id: replyId,
              article_id: articleUUID,
              parent_id: comment.id, // This makes it a reply
              content: replyContent,
              author: replyAuthor,
              upvotes: 0,
              downvotes: 0,
              created_at: new Date(Date.now() - Math.random() * 5 * 24 * 60 * 60 * 1000).toISOString() // Replies are more recent
            });
          }
        }
      }
      
      // Insert replies if any
      if (repliesToCreate.length > 0) {
        const { data: insertedReplies, error: repliesError } = await supabase
          .from('comments')
          .insert(repliesToCreate)
          .select();
        
        if (repliesError) {
        } else if (insertedReplies) {
          totalCommentsCreated += insertedReplies.length;
          
          // REMOVED: Vote seeding for reply comments - replies now start with 0-0 votes
        }
      }

      // REMOVED: Vote seeding for comments - comments now start with 0-0 votes
    }

    const calculatedAvgComments = totalCommentsCreated > 0 ? (totalCommentsCreated / articles.length).toFixed(1) : 0;

    return NextResponse.json({
      success: true,
      message: 'Comments seeded successfully!',
      results: {
        totalArticles: articles.length,
        commentsCreated: totalCommentsCreated,
        averageCommentsPerArticle: calculatedAvgComments,
        votesSeeded: 0, // REMOVED: Votes are no longer automatically seeded
        uniqueUsernamesUsed: usernameCommentCounts.size,
        topCommenters: Array.from(usernameCommentCounts.entries())
          .filter(([_, count]) => count >= 8)
          .map(([username, count]) => ({ username, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 10), // Top 10 commenters
        note: totalCommentsCreated > 0 
          ? `✅ Created ${totalCommentsCreated} comments using ${usernameCommentCounts.size} unique usernames (variable 3-8 per article, allowing repeats to create top commenters)`
          : '⚠️ No comments created - check if articles already have comments'
      }
    });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: 'Failed to seed comments',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
