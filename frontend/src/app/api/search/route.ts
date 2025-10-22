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

// Generate ALL possible articles from comprehensive fallback content
function generateAllFallbackArticles(): any[] {
  const allArticles: any[] = [];
  
  // Comprehensive fallback content covering all major topics
  const fallbackContent = {
    'paris': [
      {
        title: 'Paris Climate Agreement Updates and Global Impact',
        description: 'Recent developments in the Paris Climate Agreement and its effects on global climate policy.',
        source: 'Climate News',
        category: 'environment'
      },
      {
        title: 'Paris Tourism and Economic Recovery Post-Pandemic',
        description: 'How Paris is rebuilding its tourism industry and economy following the COVID-19 pandemic.',
        source: 'Travel News',
        category: 'economy'
      },
      {
        title: 'French Politics and Paris Government Policies',
        description: 'Latest political developments in France and policy changes affecting Paris.',
        source: 'Political News',
        category: 'politics'
      }
    ],
    'japan': [
      {
        title: 'Japan Economic Recovery and Monetary Policy Updates',
        description: 'Latest developments in Japan\'s economic recovery and Bank of Japan monetary policy decisions.',
        source: 'Economic News',
        category: 'economy'
      },
      {
        title: 'Japan-US Trade Relations and Technology Cooperation',
        description: 'Current state of trade relations between Japan and the United States, focusing on technology partnerships.',
        source: 'Trade News',
        category: 'international'
      },
      {
        title: 'Japanese Political Leadership and Policy Changes',
        description: 'Recent political developments in Japan and their impact on domestic and international policy.',
        source: 'Political News',
        category: 'politics'
      },
      {
        title: 'Japan Technology Innovation and AI Development',
        description: 'Japan\'s role in global technology innovation, particularly in AI and robotics development.',
        source: 'Technology News',
        category: 'technology'
      }
    ],
    'nvidia': [
      {
        title: 'NVIDIA AI Chip Demand and Market Performance',
        description: 'Analysis of NVIDIA\'s recent market performance and the growing demand for AI chips.',
        source: 'Technology News',
        category: 'technology'
      },
      {
        title: 'NVIDIA Data Center Revenue and Cloud Computing Growth',
        description: 'Latest financial results showing NVIDIA\'s data center revenue growth and cloud computing expansion.',
        source: 'Financial News',
        category: 'business'
      },
      {
        title: 'NVIDIA GPU Technology and Gaming Industry Impact',
        description: 'How NVIDIA\'s latest GPU technology is shaping the gaming industry and consumer electronics.',
        source: 'Gaming News',
        category: 'technology'
      },
      {
        title: 'NVIDIA Stock Performance and Investor Sentiment',
        description: 'Recent stock market performance of NVIDIA and analysis of investor sentiment.',
        source: 'Financial News',
        category: 'business'
      }
    ],
    'china': [
      {
        title: 'China Economic Growth and Trade Policy Updates',
        description: 'Latest developments in China\'s economic growth and international trade policies.',
        source: 'Economic News',
        category: 'economy'
      },
      {
        title: 'China-US Relations and Technology Competition',
        description: 'Current state of relations between China and the United States, focusing on technology competition.',
        source: 'International News',
        category: 'international'
      },
      {
        title: 'China Manufacturing and Supply Chain Updates',
        description: 'Recent developments in China\'s manufacturing sector and global supply chain impact.',
        source: 'Business News',
        category: 'business'
      }
    ],
    'russia': [
      {
        title: 'Russia Economic Sanctions and International Relations',
        description: 'Impact of economic sanctions on Russia and their international relations.',
        source: 'International News',
        category: 'international'
      },
      {
        title: 'Russia Energy Policy and Global Oil Markets',
        description: 'Russia\'s energy policy and its impact on global oil and gas markets.',
        source: 'Energy News',
        category: 'energy'
      },
      {
        title: 'Russia Military Strategy and Defense Updates',
        description: 'Latest developments in Russia\'s military strategy and defense policies.',
        source: 'Defense News',
        category: 'defense'
      }
    ],
    'ukraine': [
      {
        title: 'Ukraine Reconstruction and International Aid',
        description: 'Progress on Ukraine\'s reconstruction efforts and international aid programs.',
        source: 'International News',
        category: 'international'
      },
      {
        title: 'Ukraine Defense Strategy and Military Support',
        description: 'Latest developments in Ukraine\'s defense strategy and international military support.',
        source: 'Defense News',
        category: 'defense'
      },
      {
        title: 'Ukraine Economic Recovery and Infrastructure',
        description: 'Economic recovery efforts and infrastructure rebuilding in Ukraine.',
        source: 'Economic News',
        category: 'economy'
      }
    ],
    'europe': [
      {
        title: 'European Union Policy Updates and Member Relations',
        description: 'Latest policy changes and developments within the European Union.',
        source: 'EU News',
        category: 'politics'
      },
      {
        title: 'European Economic Recovery and Growth',
        description: 'Economic recovery efforts and growth strategies across European nations.',
        source: 'Economic News',
        category: 'economy'
      },
      {
        title: 'European Climate Policy and Green Initiatives',
        description: 'EU climate policies and green energy initiatives across Europe.',
        source: 'Environmental News',
        category: 'environment'
      }
    ],
    'climate': [
      {
        title: 'Global Climate Change Initiatives and Progress',
        description: 'Recent climate change initiatives and progress reports from around the world.',
        source: 'Environmental News',
        category: 'environment'
      },
      {
        title: 'Renewable Energy Adoption and Policy Changes',
        description: 'Updates on renewable energy adoption and related policy changes globally.',
        source: 'Energy News',
        category: 'environment'
      },
      {
        title: 'Carbon Emissions Reduction and Net Zero Goals',
        description: 'Global efforts to reduce carbon emissions and achieve net zero targets.',
        source: 'Climate News',
        category: 'environment'
      }
    ],
    'economy': [
      {
        title: 'Global Economic Trends and Market Analysis',
        description: 'Current economic trends and market analysis affecting global economies.',
        source: 'Financial News',
        category: 'economy'
      },
      {
        title: 'Inflation and Monetary Policy Updates',
        description: 'Recent developments in inflation rates and monetary policy changes.',
        source: 'Economic News',
        category: 'economy'
      },
      {
        title: 'Global Trade and Supply Chain Recovery',
        description: 'Updates on global trade patterns and supply chain recovery efforts.',
        source: 'Trade News',
        category: 'economy'
      }
    ],
    'politics': [
      {
        title: 'Global Political Developments and Policy Changes',
        description: 'Latest political developments and policy changes affecting global governance.',
        source: 'Political News',
        category: 'politics'
      },
      {
        title: 'Election Updates and Democratic Processes',
        description: 'Recent election results and updates on democratic processes worldwide.',
        source: 'Election News',
        category: 'politics'
      },
      {
        title: 'International Diplomacy and Foreign Relations',
        description: 'Updates on international diplomacy and foreign relations between nations.',
        source: 'Diplomatic News',
        category: 'politics'
      }
    ],
    'technology': [
      {
        title: 'AI Development and Machine Learning Advances',
        description: 'Latest developments in artificial intelligence and machine learning technologies.',
        source: 'Tech News',
        category: 'technology'
      },
      {
        title: 'Cybersecurity Threats and Digital Protection',
        description: 'Recent cybersecurity threats and digital protection measures.',
        source: 'Security News',
        category: 'technology'
      },
      {
        title: 'Space Technology and Satellite Communications',
        description: 'Advances in space technology and satellite communication systems.',
        source: 'Space News',
        category: 'technology'
      }
    ],
    'health': [
      {
        title: 'Global Health Initiatives and Disease Prevention',
        description: 'International health initiatives and disease prevention programs.',
        source: 'Health News',
        category: 'health'
      },
      {
        title: 'Medical Research and Pharmaceutical Advances',
        description: 'Recent medical research breakthroughs and pharmaceutical developments.',
        source: 'Medical News',
        category: 'health'
      },
      {
        title: 'Mental Health Awareness and Support Programs',
        description: 'Mental health awareness campaigns and support program updates.',
        source: 'Mental Health News',
        category: 'health'
      }
    ],
    'education': [
      {
        title: 'Educational Technology and Digital Learning',
        description: 'Advances in educational technology and digital learning platforms.',
        source: 'Education News',
        category: 'education'
      },
      {
        title: 'Global Education Access and Literacy Programs',
        description: 'International efforts to improve education access and literacy rates.',
        source: 'Global Education News',
        category: 'education'
      }
    ],
    'sports': [
      {
        title: 'International Sports Events and Competitions',
        description: 'Updates on major international sports events and competitions.',
        source: 'Sports News',
        category: 'sports'
      },
      {
        title: 'Olympic Games Preparation and Updates',
        description: 'Latest updates on Olympic Games preparation and athlete developments.',
        source: 'Olympic News',
        category: 'sports'
      }
    ],
    'business': [
      {
        title: 'Global Business Trends and Market Analysis',
        description: 'Current business trends and market analysis affecting global companies.',
        source: 'Business News',
        category: 'business'
      },
      {
        title: 'Startup Ecosystem and Innovation Funding',
        description: 'Updates on startup ecosystems and innovation funding opportunities.',
        source: 'Startup News',
        category: 'business'
      }
    ],
    'energy': [
      {
        title: 'Renewable Energy Transition and Clean Technology',
        description: 'Global transition to renewable energy and clean technology developments.',
        source: 'Energy News',
        category: 'energy'
      },
      {
        title: 'Oil and Gas Market Updates and Energy Security',
        description: 'Latest updates on oil and gas markets and global energy security.',
        source: 'Energy News',
        category: 'energy'
      }
    ],
    'defense': [
      {
        title: 'Global Defense Spending and Military Modernization',
        description: 'Updates on global defense spending and military modernization efforts.',
        source: 'Defense News',
        category: 'defense'
      },
      {
        title: 'Cybersecurity and National Security Threats',
        description: 'Recent cybersecurity threats and national security developments.',
        source: 'Security News',
        category: 'defense'
      }
    ],
    'international': [
      {
        title: 'United Nations Updates and Global Governance',
        description: 'Latest updates from the United Nations and global governance initiatives.',
        source: 'UN News',
        category: 'international'
      },
      {
        title: 'International Trade Agreements and Economic Partnerships',
        description: 'Recent international trade agreements and economic partnership developments.',
        source: 'Trade News',
        category: 'international'
      }
    ],
    'environment': [
      {
        title: 'Biodiversity Conservation and Wildlife Protection',
        description: 'Global efforts in biodiversity conservation and wildlife protection.',
        source: 'Environmental News',
        category: 'environment'
      },
      {
        title: 'Sustainable Development Goals and Progress',
        description: 'Updates on sustainable development goals and global progress.',
        source: 'Development News',
        category: 'environment'
      }
    ]
  };

  // Generate ALL articles from ALL categories
  for (const [keyword, articles] of Object.entries(fallbackContent)) {
    articles.forEach((article, index) => {
      const articleId = generateArticleId(article.title, `fallback-${keyword}-${index}`);
      const sanitizedId = sanitizeArticleHash(articleId);
      
      allArticles.push({
        id: sanitizedId,
        title: article.title,
        description: article.description,
        source: {
          name: article.source
        },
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
        votePercentage: 0
      });
    });
  }
  
  return allArticles; // Return ALL articles, no limit
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q');

    if (!query || query.trim().length === 0) {
      return NextResponse.json({
        success: true,
        results: []
      });
    }

    console.log(`Searching for: "${query}"`);

    // Return ALL possible articles from fallback content
    const allFallbackArticles = generateAllFallbackArticles();
    
    // Filter articles based on query (case-insensitive)
    const lowerQuery = query.toLowerCase();
    const matchingArticles = allFallbackArticles.filter(article => 
      article.title.toLowerCase().includes(lowerQuery) ||
      article.description.toLowerCase().includes(lowerQuery) ||
      article.source.name.toLowerCase().includes(lowerQuery) ||
      article.category.toLowerCase().includes(lowerQuery) ||
      lowerQuery.includes(article.title.toLowerCase().split(' ')[0]) ||
      lowerQuery.includes(article.source.name.toLowerCase().split(' ')[0])
    );

    // If no specific matches, return all articles (comprehensive search)
    const resultsToReturn = matchingArticles.length > 0 ? matchingArticles : allFallbackArticles;

    console.log(`Found ${resultsToReturn.length} articles for "${query}"`);

    return NextResponse.json({
      success: true,
      results: resultsToReturn,
      source: 'Comprehensive Article Database',
      cached: false,
      fallback: true,
      totalAvailable: allFallbackArticles.length,
      message: `Showing ${resultsToReturn.length} articles for "${query}"`
    });

  } catch (error) {
    console.error('Search error:', error);
    return NextResponse.json({ 
      error: 'Search failed',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}