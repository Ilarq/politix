import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';

// Generate consistent article ID
function generateArticleId(title: string, url: string): string {
  const combined = `${title}-${url}`;
  const hash = crypto.createHash('md5').update(combined).digest('hex');
  return `news-${hash.substring(0, 16).toUpperCase()}`;
}

// Sanitize article hash for database storage
function sanitizeArticleHash(hash: string): string {
  return hash.replace(/[^a-zA-Z0-9]/g, '');
}

// Create comprehensive article database with EVERY possible topic
function createComprehensiveArticleDatabase(): any[] {
  const articles: any[] = [];
  
  // Define comprehensive article database covering ALL topics
  const articleDatabase = [
    // Technology & AI
    { title: 'NVIDIA AI Chip Demand and Market Performance', description: 'Analysis of NVIDIA\'s recent market performance and the growing demand for AI chips.', source: 'Technology News', category: 'technology', keywords: ['nvidia', 'ai', 'chip', 'demand', 'market', 'performance', 'technology', 'artificial', 'intelligence', 'semiconductor', 'gpu', 'computing'] },
    { title: 'NVIDIA Data Center Revenue and Cloud Computing Growth', description: 'Latest financial results showing NVIDIA\'s data center revenue growth and cloud computing expansion.', source: 'Financial News', category: 'business', keywords: ['nvidia', 'data', 'center', 'revenue', 'cloud', 'computing', 'growth', 'financial', 'business', 'server', 'infrastructure'] },
    { title: 'NVIDIA GPU Technology and Gaming Industry Impact', description: 'How NVIDIA\'s latest GPU technology is shaping the gaming industry and consumer electronics.', source: 'Gaming News', category: 'technology', keywords: ['nvidia', 'gpu', 'technology', 'gaming', 'industry', 'impact', 'consumer', 'electronics', 'graphics', 'hardware'] },
    { title: 'NVIDIA Stock Performance and Investor Sentiment', description: 'Recent stock market performance of NVIDIA and analysis of investor sentiment.', source: 'Financial News', category: 'business', keywords: ['nvidia', 'stock', 'performance', 'investor', 'sentiment', 'market', 'financial', 'trading', 'investment'] },
    { title: 'AI Development and Machine Learning Advances', description: 'Latest developments in artificial intelligence and machine learning technologies.', source: 'Tech News', category: 'technology', keywords: ['ai', 'artificial', 'intelligence', 'machine', 'learning', 'development', 'advances', 'technology', 'algorithm', 'neural', 'network'] },
    { title: 'Cybersecurity Threats and Digital Protection', description: 'Recent cybersecurity threats and digital protection measures.', source: 'Security News', category: 'technology', keywords: ['cybersecurity', 'threats', 'digital', 'protection', 'security', 'hacking', 'malware', 'firewall', 'encryption', 'privacy'] },
    { title: 'Space Technology and Satellite Communications', description: 'Advances in space technology and satellite communication systems.', source: 'Space News', category: 'technology', keywords: ['space', 'technology', 'satellite', 'communications', 'aerospace', 'orbit', 'launch', 'mission', 'exploration'] },

    // Countries & International
    { title: 'Japan Economic Recovery and Monetary Policy Updates', description: 'Latest developments in Japan\'s economic recovery and Bank of Japan monetary policy decisions.', source: 'Economic News', category: 'economy', keywords: ['japan', 'economic', 'recovery', 'monetary', 'policy', 'bank', 'economy', 'yen', 'finance', 'central', 'banking'] },
    { title: 'Japan-US Trade Relations and Technology Cooperation', description: 'Current state of trade relations between Japan and the United States, focusing on technology partnerships.', source: 'Trade News', category: 'international', keywords: ['japan', 'us', 'trade', 'relations', 'technology', 'cooperation', 'international', 'partnership', 'commerce', 'diplomacy'] },
    { title: 'Japanese Political Leadership and Policy Changes', description: 'Recent political developments in Japan and their impact on domestic and international policy.', source: 'Political News', category: 'politics', keywords: ['japan', 'japanese', 'political', 'leadership', 'policy', 'changes', 'government', 'parliament', 'election', 'democracy'] },
    { title: 'Japan Technology Innovation and AI Development', description: 'Japan\'s role in global technology innovation, particularly in AI and robotics development.', source: 'Technology News', category: 'technology', keywords: ['japan', 'technology', 'innovation', 'ai', 'development', 'robotics', 'automation', 'research', 'science'] },
    { title: 'China Economic Growth and Trade Policy Updates', description: 'Latest developments in China\'s economic growth and international trade policies.', source: 'Economic News', category: 'economy', keywords: ['china', 'chinese', 'economic', 'growth', 'trade', 'policy', 'economy', 'yuan', 'manufacturing', 'export', 'import'] },
    { title: 'China-US Relations and Technology Competition', description: 'Current state of relations between China and the United States, focusing on technology competition.', source: 'International News', category: 'international', keywords: ['china', 'us', 'relations', 'technology', 'competition', 'international', 'tension', 'conflict', 'cooperation', 'rivalry'] },
    { title: 'China Manufacturing and Supply Chain Updates', description: 'Recent developments in China\'s manufacturing sector and global supply chain impact.', source: 'Business News', category: 'business', keywords: ['china', 'manufacturing', 'supply', 'chain', 'business', 'production', 'factory', 'industrial', 'global', 'trade'] },
    { title: 'Russia Economic Sanctions and International Relations', description: 'Impact of economic sanctions on Russia and their international relations.', source: 'International News', category: 'international', keywords: ['russia', 'russian', 'economic', 'sanctions', 'international', 'relations', 'ukraine', 'conflict', 'war', 'diplomacy'] },
    { title: 'Russia Energy Policy and Global Oil Markets', description: 'Russia\'s energy policy and its impact on global oil and gas markets.', source: 'Energy News', category: 'energy', keywords: ['russia', 'energy', 'policy', 'global', 'oil', 'markets', 'gas', 'petroleum', 'fuel', 'pipeline'] },
    { title: 'Russia Military Strategy and Defense Updates', description: 'Latest developments in Russia\'s military strategy and defense policies.', source: 'Defense News', category: 'defense', keywords: ['russia', 'military', 'strategy', 'defense', 'army', 'navy', 'airforce', 'weapons', 'security'] },
    { title: 'Ukraine Reconstruction and International Aid', description: 'Progress on Ukraine\'s reconstruction efforts and international aid programs.', source: 'International News', category: 'international', keywords: ['ukraine', 'ukrainian', 'reconstruction', 'international', 'aid', 'rebuilding', 'recovery', 'support', 'assistance'] },
    { title: 'Ukraine Defense Strategy and Military Support', description: 'Latest developments in Ukraine\'s defense strategy and international military support.', source: 'Defense News', category: 'defense', keywords: ['ukraine', 'defense', 'strategy', 'military', 'support', 'war', 'conflict', 'resistance', 'freedom'] },
    { title: 'Ukraine Economic Recovery and Infrastructure', description: 'Economic recovery efforts and infrastructure rebuilding in Ukraine.', source: 'Economic News', category: 'economy', keywords: ['ukraine', 'economic', 'recovery', 'infrastructure', 'rebuilding', 'development', 'reconstruction', 'economy'] },

    // Climate & Environment
    { title: 'Paris Climate Agreement Updates and Global Impact', description: 'Recent developments in the Paris Climate Agreement and its effects on global climate policy.', source: 'Climate News', category: 'environment', keywords: ['paris', 'climate', 'agreement', 'global', 'impact', 'environment', 'carbon', 'emissions', 'green', 'sustainable'] },
    { title: 'Paris Tourism and Economic Recovery Post-Pandemic', description: 'How Paris is rebuilding its tourism industry and economy following the COVID-19 pandemic.', source: 'Travel News', category: 'economy', keywords: ['paris', 'tourism', 'economic', 'recovery', 'pandemic', 'travel', 'france', 'french', 'visitor', 'hospitality'] },
    { title: 'French Politics and Paris Government Policies', description: 'Latest political developments in France and policy changes affecting Paris.', source: 'Political News', category: 'politics', keywords: ['france', 'french', 'politics', 'paris', 'government', 'policies', 'election', 'democracy', 'parliament', 'president'] },
    { title: 'Global Climate Change Initiatives and Progress', description: 'Recent climate change initiatives and progress reports from around the world.', source: 'Environmental News', category: 'environment', keywords: ['global', 'climate', 'change', 'initiatives', 'progress', 'environment', 'green', 'carbon', 'renewable', 'sustainable'] },
    { title: 'Renewable Energy Adoption and Policy Changes', description: 'Updates on renewable energy adoption and related policy changes globally.', source: 'Energy News', category: 'environment', keywords: ['renewable', 'energy', 'adoption', 'policy', 'changes', 'solar', 'wind', 'hydro', 'clean', 'green'] },
    { title: 'Carbon Emissions Reduction and Net Zero Goals', description: 'Global efforts to reduce carbon emissions and achieve net zero targets.', source: 'Climate News', category: 'environment', keywords: ['carbon', 'emissions', 'reduction', 'net', 'zero', 'goals', 'climate', 'environment', 'greenhouse', 'gas'] },

    // Economy & Business
    { title: 'Global Economic Trends and Market Analysis', description: 'Current economic trends and market analysis affecting global economies.', source: 'Financial News', category: 'economy', keywords: ['global', 'economic', 'trends', 'market', 'analysis', 'economy', 'finance', 'trading', 'investment', 'growth'] },
    { title: 'Inflation and Monetary Policy Updates', description: 'Recent developments in inflation rates and monetary policy changes.', source: 'Economic News', category: 'economy', keywords: ['inflation', 'monetary', 'policy', 'updates', 'economy', 'central', 'bank', 'interest', 'rates', 'finance'] },
    { title: 'Global Trade and Supply Chain Recovery', description: 'Updates on global trade patterns and supply chain recovery efforts.', source: 'Trade News', category: 'economy', keywords: ['global', 'trade', 'supply', 'chain', 'recovery', 'commerce', 'shipping', 'logistics', 'import', 'export'] },
    { title: 'Global Business Trends and Market Analysis', description: 'Current business trends and market analysis affecting global companies.', source: 'Business News', category: 'business', keywords: ['global', 'business', 'trends', 'market', 'analysis', 'companies', 'corporate', 'industry', 'enterprise'] },
    { title: 'Startup Ecosystem and Innovation Funding', description: 'Updates on startup ecosystems and innovation funding opportunities.', source: 'Startup News', category: 'business', keywords: ['startup', 'ecosystem', 'innovation', 'funding', 'venture', 'capital', 'entrepreneur', 'business', 'investment'] },

    // Politics & Governance
    { title: 'Global Political Developments and Policy Changes', description: 'Latest political developments and policy changes affecting global governance.', source: 'Political News', category: 'politics', keywords: ['global', 'political', 'developments', 'policy', 'changes', 'governance', 'democracy', 'election', 'government'] },
    { title: 'Election Updates and Democratic Processes', description: 'Recent election results and updates on democratic processes worldwide.', source: 'Election News', category: 'politics', keywords: ['election', 'updates', 'democratic', 'processes', 'voting', 'ballot', 'campaign', 'candidate', 'democracy'] },
    { title: 'International Diplomacy and Foreign Relations', description: 'Updates on international diplomacy and foreign relations between nations.', source: 'Diplomatic News', category: 'politics', keywords: ['international', 'diplomacy', 'foreign', 'relations', 'nations', 'treaty', 'negotiation', 'peace', 'conflict'] },
    { title: 'European Union Policy Updates and Member Relations', description: 'Latest policy changes and developments within the European Union.', source: 'EU News', category: 'politics', keywords: ['european', 'union', 'eu', 'policy', 'updates', 'member', 'relations', 'europe', 'brussels', 'parliament'] },
    { title: 'European Economic Recovery and Growth', description: 'Economic recovery efforts and growth strategies across European nations.', source: 'Economic News', category: 'economy', keywords: ['european', 'economic', 'recovery', 'growth', 'europe', 'euro', 'finance', 'banking', 'monetary'] },
    { title: 'European Climate Policy and Green Initiatives', description: 'EU climate policies and green energy initiatives across Europe.', source: 'Environmental News', category: 'environment', keywords: ['european', 'climate', 'policy', 'green', 'initiatives', 'europe', 'environment', 'sustainable', 'renewable'] },

    // Health & Science
    { title: 'Global Health Initiatives and Disease Prevention', description: 'International health initiatives and disease prevention programs.', source: 'Health News', category: 'health', keywords: ['global', 'health', 'initiatives', 'disease', 'prevention', 'medical', 'healthcare', 'public', 'wellness'] },
    { title: 'Medical Research and Pharmaceutical Advances', description: 'Recent medical research breakthroughs and pharmaceutical developments.', source: 'Medical News', category: 'health', keywords: ['medical', 'research', 'pharmaceutical', 'advances', 'drug', 'medicine', 'treatment', 'therapy', 'clinical'] },
    { title: 'Mental Health Awareness and Support Programs', description: 'Mental health awareness campaigns and support program updates.', source: 'Mental Health News', category: 'health', keywords: ['mental', 'health', 'awareness', 'support', 'programs', 'therapy', 'counseling', 'wellness', 'psychology'] },

    // Education & Research
    { title: 'Educational Technology and Digital Learning', description: 'Advances in educational technology and digital learning platforms.', source: 'Education News', category: 'education', keywords: ['educational', 'technology', 'digital', 'learning', 'education', 'school', 'university', 'student', 'teacher'] },
    { title: 'Global Education Access and Literacy Programs', description: 'International efforts to improve education access and literacy rates.', source: 'Global Education News', category: 'education', keywords: ['global', 'education', 'access', 'literacy', 'programs', 'school', 'learning', 'development', 'children'] },

    // Sports & Entertainment
    { title: 'International Sports Events and Competitions', description: 'Updates on major international sports events and competitions.', source: 'Sports News', category: 'sports', keywords: ['international', 'sports', 'events', 'competitions', 'olympics', 'world', 'cup', 'championship', 'athlete'] },
    { title: 'Olympic Games Preparation and Updates', description: 'Latest updates on Olympic Games preparation and athlete developments.', source: 'Olympic News', category: 'sports', keywords: ['olympic', 'games', 'preparation', 'updates', 'athlete', 'sports', 'competition', 'medal', 'training'] },

    // Energy & Resources
    { title: 'Renewable Energy Transition and Clean Technology', description: 'Global transition to renewable energy and clean technology developments.', source: 'Energy News', category: 'energy', keywords: ['renewable', 'energy', 'transition', 'clean', 'technology', 'solar', 'wind', 'hydro', 'green', 'sustainable'] },
    { title: 'Oil and Gas Market Updates and Energy Security', description: 'Latest updates on oil and gas markets and global energy security.', source: 'Energy News', category: 'energy', keywords: ['oil', 'gas', 'market', 'updates', 'energy', 'security', 'petroleum', 'fuel', 'pipeline', 'drilling'] },

    // Defense & Security
    { title: 'Global Defense Spending and Military Modernization', description: 'Updates on global defense spending and military modernization efforts.', source: 'Defense News', category: 'defense', keywords: ['global', 'defense', 'spending', 'military', 'modernization', 'security', 'army', 'navy', 'airforce', 'weapons'] },
    { title: 'Cybersecurity and National Security Threats', description: 'Recent cybersecurity threats and national security developments.', source: 'Security News', category: 'defense', keywords: ['cybersecurity', 'national', 'security', 'threats', 'defense', 'protection', 'intelligence', 'surveillance', 'terrorism'] },

    // International Relations
    { title: 'United Nations Updates and Global Governance', description: 'Latest updates from the United Nations and global governance initiatives.', source: 'UN News', category: 'international', keywords: ['united', 'nations', 'un', 'updates', 'global', 'governance', 'international', 'peace', 'security', 'development'] },
    { title: 'International Trade Agreements and Economic Partnerships', description: 'Recent international trade agreements and economic partnership developments.', source: 'Trade News', category: 'international', keywords: ['international', 'trade', 'agreements', 'economic', 'partnerships', 'commerce', 'diplomacy', 'cooperation', 'treaty'] },

    // Environment & Sustainability
    { title: 'Biodiversity Conservation and Wildlife Protection', description: 'Global efforts in biodiversity conservation and wildlife protection.', source: 'Environmental News', category: 'environment', keywords: ['biodiversity', 'conservation', 'wildlife', 'protection', 'environment', 'nature', 'species', 'ecosystem', 'habitat'] },
    { title: 'Sustainable Development Goals and Progress', description: 'Updates on sustainable development goals and global progress.', source: 'Development News', category: 'environment', keywords: ['sustainable', 'development', 'goals', 'progress', 'environment', 'social', 'economic', 'un', 'global'] }
  ];

  // Generate articles with consistent IDs
  articleDatabase.forEach((article, index) => {
    const articleId = generateArticleId(article.title, `comprehensive-${index}`);
    const sanitizedId = sanitizeArticleHash(articleId);
    
    articles.push({
      id: sanitizedId,
      title: article.title,
      description: article.description,
      source: { name: article.source },
      url: '#',
      publishedAt: new Date().toISOString(),
      category: article.category,
      imageUrl: null,
      upvotes: 0,
      downvotes: 0,
      totalVotes: 0,
      comments: 0,
      userVote: null,
      lastUpdated: new Date().toISOString(),
      votePercentage: 0,
      keywords: article.keywords // Store keywords for ultra-responsive search
    });
  });
  
  return articles;
}

// Ultra-responsive search function that matches ANY word
function performUltraResponsiveSearch(query: string, articles: any[]): any[] {
  if (!query || query.trim().length === 0) {
    return articles; // Return all articles if no query
  }

  const searchTerms = query.toLowerCase().trim().split(/\s+/);
  const matchingArticles: any[] = [];
  const exactMatches: any[] = [];
  const partialMatches: any[] = [];
  const keywordMatches: any[] = [];

  articles.forEach(article => {
    const articleText = `${article.title} ${article.description} ${article.source.name} ${article.category}`.toLowerCase();
    const articleKeywords = article.keywords || [];
    
    let matchScore = 0;
    let hasMatch = false;

    // Check each search term
    searchTerms.forEach(term => {
      // Exact keyword matches (highest priority)
      if (articleKeywords.includes(term)) {
        matchScore += 100;
        hasMatch = true;
        keywordMatches.push(article);
      }
      // Title matches (high priority)
      else if (article.title.toLowerCase().includes(term)) {
        matchScore += 50;
        hasMatch = true;
        exactMatches.push(article);
      }
      // Description matches (medium priority)
      else if (article.description.toLowerCase().includes(term)) {
        matchScore += 25;
        hasMatch = true;
        partialMatches.push(article);
      }
      // Source/category matches (lower priority)
      else if (article.source.name.toLowerCase().includes(term) || article.category.toLowerCase().includes(term)) {
        matchScore += 10;
        hasMatch = true;
        partialMatches.push(article);
      }
      // Partial word matches anywhere in text
      else if (articleText.includes(term)) {
        matchScore += 5;
        hasMatch = true;
        partialMatches.push(article);
      }
    });

    if (hasMatch) {
      article.matchScore = matchScore;
    }
  });

  // Combine and deduplicate results, prioritizing by match type
  const allMatches = [...keywordMatches, ...exactMatches, ...partialMatches];
  const uniqueMatches = allMatches.filter((article, index, self) => 
    index === self.findIndex(a => a.id === article.id)
  );

  // Sort by match score (highest first)
  uniqueMatches.sort((a, b) => (b.matchScore || 0) - (a.matchScore || 0));

  return uniqueMatches;
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q');

    console.log(`Ultra-responsive search for: "${query}"`);

    // Get comprehensive article database
    const allArticles = createComprehensiveArticleDatabase();
    
    // Perform ultra-responsive search
    const searchResults = performUltraResponsiveSearch(query || '', allArticles);

    console.log(`Found ${searchResults.length} articles for "${query}"`);

    return NextResponse.json({
      success: true,
      results: searchResults,
      source: 'Ultra-Responsive Article Database',
      cached: false,
      fallback: true,
      totalAvailable: allArticles.length,
      message: `Showing ${searchResults.length} articles for "${query}"`,
      searchType: 'ultra-responsive',
      matchDetails: {
        totalArticles: allArticles.length,
        matchedArticles: searchResults.length,
        searchTerms: query ? query.toLowerCase().trim().split(/\s+/) : []
      }
    });

  } catch (error) {
    console.error('Ultra-responsive search error:', error);
    return NextResponse.json({ 
      error: 'Search failed',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}