/**
 * Shared seed content: usernames, article/discussion context, and human-shaped
 * reply threads (quotes, callbacks, pushback) for API seed routes.
 */

const STOPWORDS = new Set([
  'the', 'that', 'this', 'with', 'from', 'what', 'when', 'where', 'will', 'have', 'been', 'they', 'them',
  'their', 'about', 'would', 'could', 'should', 'more', 'most', 'some', 'such', 'only', 'just', 'also',
  'than', 'then', 'there', 'these', 'those', 'which', 'while', 'until', 'since', 'after', 'before', 'during',
  'through', 'between', 'among', 'into', 'over', 'under', 'again', 'here', 'your', 'you', 'are', 'was',
  'were', 'for', 'and', 'but', 'not', 'all', 'can', 'may', 'out', 'our', 'who', 'how', 'its', 'his', 'her',
  'has', 'had', 'did', 'does', 'get', 'got', 'new', 'now', 'way', 'day', 'say', 'said', 'like', 'just',
  'being', 'both', 'each', 'few', 'other', 'such', 'very', 'than', 'then', 'them', 'these', 'those',
]);

export function extractKeywords(title: string, body: string, max = 6): string[] {
  const text = `${title} ${body}`.toLowerCase();
  const words = text.match(/\b[a-z][a-z0-9'-]{2,}\b/g) || [];
  const out: string[] = [];
  for (const w of words) {
    const lw = w.replace(/^'+|'+$/g, '');
    if (STOPWORDS.has(lw)) continue;
    if (!out.includes(lw)) out.push(lw);
    if (out.length >= max) break;
  }
  return out;
}

/** First chunk of body text for natural callbacks (not the whole article). */
export function clipLead(text: string, maxLen: number): string {
  const t = text.replace(/\s+/g, ' ').trim();
  if (!t) return '';
  const slice = t.slice(0, maxLen);
  const cut = slice.replace(/\s+\S*$/, '').trim();
  return cut.length < t.length ? `${cut}…` : cut;
}

export type ThreadContext = {
  title: string;
  body: string;
  keywords: string[];
  lead: string;
  titleClip: string;
};

export function buildThreadContext(title: string, body: string): ThreadContext {
  const keywords = extractKeywords(title, body, 6);
  const lead = clipLead(body, 130) || clipLead(title, 90);
  const titleClip = title.length > 72 ? `${title.slice(0, 69)}…` : title;
  return { title, body, keywords, lead, titleClip };
}

/** Deterministic 0..1 PRNG from an integer seed (same inputs → same picks). */
export function rng(seed: number): () => number {
  let s = seed % 2147483646;
  if (s <= 0) s += 2147483645;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function pick<T>(arr: T[], r: () => number): T {
  return arr[Math.floor(r() * arr.length)]!;
}

/** Short excerpt from a comment for "when you said …" style replies. */
export function extractQuoteFragment(text: string, maxWords: number): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'what you wrote';
  const words = cleaned.split(' ');
  const n = Math.min(maxWords, Math.max(4, Math.ceil(words.length * 0.22)));
  let frag = words.slice(0, n).join(' ');
  frag = frag.replace(/[.,;:!?…]+$/g, '');
  return words.length > n ? `${frag}…` : frag;
}

/** Optional opener that ties the comment to the article body/headline. */
export function weaveArticleHook(comment: string, ctx: ThreadContext, seed: number): string {
  const r = rng(seed);
  if (r() > 0.44) return comment;
  const k1 = ctx.keywords[0];
  const k2 = ctx.keywords[1];
  const leadShort = ctx.lead.length > 95 ? `${ctx.lead.slice(0, 92)}…` : ctx.lead;
  const hooks: string[] = [];
  if (ctx.lead) hooks.push(`The bit about "${leadShort}" is what jumped out — `);
  if (k1) hooks.push(`Reading this with ${k1} in mind — `);
  if (k1 && k2) hooks.push(`Between ${k1} and ${k2} in the piece, `);
  hooks.push(`Given "${ctx.titleClip}", `);
  hooks.push(`Off the headline alone I expected fluff, but `);
  const h = pick(hooks, r);
  return `${h}${comment}`.replace(/\s+/g, ' ').trim();
}

/** Same idea for user discussions (question body + title). */
export function weaveDiscussionHook(reply: string, ctx: ThreadContext, seed: number): string {
  const r = rng(seed);
  if (r() > 0.4) return reply;
  const k1 = ctx.keywords[0];
  const leadShort = ctx.lead.length > 92 ? `${ctx.lead.slice(0, 89)}…` : ctx.lead;
  const hooks: string[] = [];
  if (ctx.lead) hooks.push(`On your note about "${leadShort}" — `);
  if (k1) hooks.push(`Re the ${k1} part of your question — `);
  hooks.push(`"${ctx.titleClip}" is a good frame — `);
  hooks.push(`Thanks for posting this — `);
  const h = pick(hooks, r);
  return `${h}${reply}`.replace(/\s+/g, ' ').trim();
}

/** Direct reply to another comment: agrees, pushes back, or extends — always echoes a fragment. */
export function generateReplyToParent(parentContent: string, ctx: ThreadContext, seed: number): string {
  const r = rng(seed);
  const frag = extractQuoteFragment(parentContent, 12);
  const k = ctx.keywords[0] || 'this';
  const k2 = ctx.keywords[1] || 'the rest of it';
  const roll = r();
  if (roll < 0.3) {
    return pick(
      [
        `Yeah when you said "${frag}" — that's the part that's been stuck in my head too.`,
        `Hard same on "${frag}". I've been trying to explain that to people irl and failing.`,
        `"${frag}" is basically the line I'd screenshot and send to my group chat.`,
        `This — "${frag}" — is what makes the whole thing feel concrete instead of abstract noise.`,
      ],
      r
    );
  }
  if (roll < 0.55) {
    return pick(
      [
        `I hear you on "${frag}" but I think ${k} has another side the article barely touches.`,
        `Respectfully: "${frag}" isn't crazy, but it skips who pays the price first.`,
        `Interesting. I'd argue ${k} matters less than the incentive structure behind ${k2}.`,
        `"${frag}" assumes people are acting in good faith. I'm not sure that's the world we're in.`,
      ],
      r
    );
  }
  if (roll < 0.75) {
    return pick(
      [
        `Honest question after "${frag}" — what would you actually do next week if you had to decide?`,
        `So if we take "${frag}" at face value, what's the failure mode? What breaks first?`,
        `Not fighting you — does ${k} change your read if you imagine a different administration?`,
      ],
      r
    );
  }
  return pick(
    [
      `Building on "${frag}": the piece also nods at ${k2} and that's where the tradeoffs get ugly.`,
      `I'll add to "${frag}" — locally, people are already behaving like this is settled law.`,
      `^^^^ ${k} is the hinge. Everything else in the thread hangs off that sentence.`,
    ],
    r
  );
}

/** Reply-to-reply: references both the immediate parent and the root of the thread. */
export function generateNestedReply(
  parentReplyContent: string,
  rootContentPreview: string,
  ctx: ThreadContext,
  seed: number
): string {
  const r = rng(seed);
  const p = extractQuoteFragment(parentReplyContent, 10);
  const root = extractQuoteFragment(rootContentPreview, 9);
  const k = ctx.keywords[0] || 'the original post';
  return pick(
    [
      `I read "${root}" as mostly about ${k}, so "${p}" feels like a bigger leap than I'm comfortable with.`,
      `Fair on "${p}", but OP's "${root}" was a narrower question — we're halfway to a different debate.`,
      `lol "${p}" is spicy. I half-agree but you're reading the piece more cynically than I would.`,
      `We might be talking past each other — "${root}" and "${p}" aren't really the same claim.`,
      `Stronger than I'd go. "${p}" might track on Twitter but people I know just sound exhausted.`,
      `Nested nit: OP said "${root}" and you're extrapolating — I'm not sure that extension holds everywhere.`,
    ],
    r
  );
}

const BASE_USERNAMES = [
  'mx3', 'j4m', 'lxr', 'tina92', 'aj7', 'sam', 'k8y', 'zoe',
  'nate48', 'marc', 'jin', 'ray5', 'pam', 'dave', 'kim2',
  'jsmith819', 'nbernard', 'ellamarie', 'andrewjones', 'theodore_x',
  'mariebaker03', 'mitch_ross', 'lucaswrites', 'samuelT', 'hannahcole',
  'alexcarter', 'kevinlaw', 'zoemarx', 'ryderby', 'danielb',
  'mattjournalist', 'emmaprogress', 'aaronsmith', 'lylabee', 'georgereacts',
  'kylereads', 'tarapolls', 'maxwinston', 'clairemod', 'edwardb',
  'civicwatcher22', 'voteaware', 'policynerd', 'bluerightnow', 'factchecked',
  'swingdistrictkid', 'urbanlefty', 'centrismexplained', 'debateaddict', 'politicaljunkie',
  'campusconservative', 'pollingdatenerd', 'redtide2020', 'libertarianlatte', 'thegreenballot',
  'moderatethinker', 'factfindr', 'mediabiasaware', 'wokeandbroke', 'genzforchange',
  'unregisteredvoter', 'ballotwatch', 'bipartisanblues', 'libertyrising', 'poliscigeek',
  'throwaway_932', 'ironicpeanut', 'justhere4chaos', 'latecapybara', 'okbutlisten',
  'sarcasticowl', 'sleepdeprived', 'mildlyupset', 'usernameideas', 'deleteduser99',
  'notanalttrustme', 'intellectualpotato', 'unverifiedsource', 'loweffort', 'wokeintraining',
  'datanotdrama', 'banmepls', 'smolgovernment', 'thealgorithmknows', 'disassociated',
  'modmaildenied', 'upvoteforclarity', 'user404found', 'factsoverfeels', 'questionabletake',
  'jdoe95', 'ashlynnmichelle', 'tommystats', 'readingpolitix', 'cyberdebater',
  'coldbrewmod', 'verifiednot', 'timmyohio', 'claireincrisis', 'chillpolicydude',
  'dataguru', 'nobias', 'anticlickbait', 'jackhills', 'catsofreedom',
  'willvotepizza', 'modernpundit', 'late2forum', 'neutralbutnosleep', 'politicsncoffee',
  'anonfreethinker', 'subredditcitizen', 'rationalleft', 'ideapeddler', 'newsfeedwanderer',
  'newsreader', 'voter2024', 'politicslover', 'debatesenjoyer', 'opinionated_user',
  'thinker99', 'analysis_guy', 'factchecker', 'truthseeker', 'informed_citizen',
  'politicalgeek', 'newsjunkie', 'discussionfan', 'policynerd',
  'currentevents', 'worldnews_fan', 'politics_watcher', 'election_follower', 'govt_observer',
];

/** Additional handles — same vibe, more variety (regions, jobs, tone). */
const EXTRA_USERNAMES = [
  'midwest_mara', 'philly_suburbs_dad', 'nurse_j_t', 'smallbiz_sarah', 'union_steve_412',
  'rural_route_reader', 'suburb_mom_of_3', 'firstgen_voter', 'army_brat_lex', 'teacher_off_hours',
  'public_def_mike', 'planning_board_jen', 'council_watch_eric', 'zoning_wonk', 'transit_rider_mia',
  'skeptical_engineer', 'history_grad_chris', 'soccer_coach_dan', 'church_basement_betty',
  'night_shift_nick', 'gig_worker_t', 'student_loan_sam', 'HOA_rebel', 'HOA_president_karen',
  'local_paper_sub', 'scanner_headlines', 'coffee_shop_arguer', 'barbershop_politics',
  'quiet_independent', 'split_ticket_voter', 'never_trumper_ed', 'blue_dog_memories',
  'red_county_blue_dot', 'blue_state_red_zip', 'apolitical_spouse', 'political_spouse_sighs',
  'boomer_on_ipad', 'genx_lurker', 'millennial_mad', 'zoomer_skeptic', 'xennial_tired',
  'duped_once_shame', 'reads_the_bill', 'skimmed_the_summary', 'listens_to_both_pods',
  'ex_facebook_only', 'threads_refugee', 'bluesky_tryout', 'mastodon_weekly',
  'dataviz_hannah', 'spreadsheet_brad', 'cites_sources_or_bust', 'primary_voter_always',
  'general_election_only', 'write_in_weirdo', 'third_party_curious', 'ranked_choice_fan',
  'dogpark_debates', 'pickup_hoops_politics', 'bookclub_troublemaker', 'thanksgiving_prepper',
  'block_walk_veteran', 'phone_bank_escapee', 'donor_small_change', 'volunteer_oneSaturday',
  'immigrant_kid_votes', 'naturalized_2016', 'green_card_waiting', 'dual_citizen_hot_take',
  'climate_guilt_trip', 'nuclear_yes_plz', 'solar_roof_karen', 'ev_roadtripper',
  'gun_range_liberal', 'hunter_who_votes_blue', 'vet_for_peace', 'cop_neighbor_chris',
];

export const SEED_USERNAMES = [...BASE_USERNAMES, ...EXTRA_USERNAMES];
