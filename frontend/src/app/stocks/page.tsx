"use client";
import { useState, useEffect, useMemo, useCallback, useRef, useLayoutEffect } from 'react';
import { scrollIntoViewComfortably } from '@/lib/scroll-into-view';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ExternalLink, Search, TrendingUp, TrendingDown } from 'lucide-react';
import { StockSectorBadge } from '@/components/ui/stock-sector-badge';
import { LoadingSpinner } from '@/components/ui/loading-spinner';

interface Stock {
  symbol: string;
  name: string;
  price: number;
  change: number;
  changePercent: number;
  volume?: number;
  marketCap?: number;
  pe?: number;
  sector?: string;
}

interface StockNews {
  id: string;
  title: string;
  description: string;
  url: string;
  publishedAt: string;
  source: { name: string };
  category: string;
  imageUrl: string;
  sentiment?: 'positive' | 'negative' | 'neutral';
}

export default function StocksPage() {
  // UI State for stocks and interactions
  const [stocks, setStocks] = useState<Stock[]>([])
  const [stockNews, setStockNews] = useState<Record<string, StockNews[]>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [expandedStocks, setExpandedStocks] = useState<Set<string>>(new Set())
  const stockCardRefs = useRef<Map<string, HTMLDivElement>>(new Map())
  const pendingStockScrollRef = useRef<string | null>(null)
  const [loadingNews, setLoadingNews] = useState<Set<string>>(new Set())
  const [sortBy, setSortBy] = useState<'symbol' | 'name' | 'price' | 'change' | 'changePercent' | 'alphabetical' | 'sector'>('symbol')
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc')
  const [searchQuery, setSearchQuery] = useState('')

  // Fetch news for a specific stock
  const fetchStockNews = async (symbol: string, change?: number, changePercent?: number) => {
    // Don't fetch if already have data
    if (stockNews[symbol]) {
      return;
    }

    // Only set loading state if not already set
    if (!loadingNews.has(symbol)) {
      setLoadingNews(prev => new Set(prev).add(symbol));
    }
    
    try {
      // Build URL with stock performance parameters
      const url = new URL(`/api/stocks/${symbol}/news`, window.location.origin);
      if (change !== undefined) {
        url.searchParams.append('change', change.toString());
      }
      if (changePercent !== undefined) {
        url.searchParams.append('changePercent', changePercent.toString());
      }
      
      const response = await fetch(url.toString());
      if (response.ok) {
        const news = await response.json();
        setStockNews(prev => ({ ...prev, [symbol]: news }));
      }
    } catch (error) {
    } finally {
      setLoadingNews(prev => {
        const newSet = new Set(prev);
        newSet.delete(symbol);
        return newSet;
      });
    }
  };

  // Toggle expanded state for a stock
  const toggleExpanded = (symbol: string, change?: number, changePercent?: number) => {
    pendingStockScrollRef.current = symbol;
    const newExpanded = new Set(expandedStocks);
    if (newExpanded.has(symbol)) {
      newExpanded.delete(symbol);
    } else {
      newExpanded.add(symbol);
      // Always fetch news when expanding if not already fetched
      if (!stockNews[symbol]) {
        // Set loading state immediately for better UX
        setLoadingNews(prev => new Set(prev).add(symbol));
        // Fetch news immediately for faster response
        fetchStockNews(symbol, change, changePercent);
      }
    }
    setExpandedStocks(newExpanded);
  };

  useLayoutEffect(() => {
    const sym = pendingStockScrollRef.current;
    if (!sym) return;
    pendingStockScrollRef.current = null;
    const el = stockCardRefs.current.get(sym);
    if (!el) return;
    const delayMs = expandedStocks.has(sym) ? 400 : 80;
    scrollIntoViewComfortably(el, { delayMs, block: 'nearest' });
  }, [expandedStocks]);

  // Sort stocks based on current sort settings
  const sortStocks = useCallback(
    (stocksToSort: Stock[]) => {
      return [...stocksToSort].sort((a, b) => {
        let comparison = 0;

        switch (sortBy) {
          case 'symbol':
            comparison = a.symbol.localeCompare(b.symbol);
            break;
          case 'price':
            comparison = a.price - b.price;
            break;
          case 'change':
            comparison = a.changePercent - b.changePercent;
            break;
          case 'alphabetical':
            comparison = a.symbol.localeCompare(b.symbol);
            return comparison;
          case 'sector':
            comparison = a.sector?.localeCompare(b.sector || '') || 0;
            break;
          default:
            comparison = a.price - b.price;
        }

        return sortOrder === 'asc' ? comparison : -comparison;
      });
    },
    [sortBy, sortOrder]
  );

  const filteredStocks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const base = q
      ? stocks.filter(
          (s) =>
            s.symbol.toLowerCase().includes(q) ||
            s.name.toLowerCase().includes(q) ||
            (s.sector || '').toLowerCase().includes(q)
        )
      : stocks;
    return sortStocks(base);
  }, [stocks, searchQuery, sortStocks]);

  useEffect(() => {
    const fetchStocks = async () => {
      try {
        const response = await fetch('/api/stocks', { cache: 'no-store' });
        if (!response.ok) throw new Error('Failed to fetch stocks');
        const data = await response.json();
        setStocks(data);
        
        // Preload news for the first 8 stocks to improve perceived performance
        const topStocks = data.slice(0, 8);
        topStocks.forEach((stock: Stock, index: number) => {
          setTimeout(() => fetchStockNews(stock.symbol, stock.change, stock.changePercent), index * 100); // Staggered loading with much shorter delays
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch stocks');
      } finally {
        setLoading(false);
      }
    };

    fetchStocks();
    // Set up polling for real-time updates
    const interval = setInterval(fetchStocks, 30000); // Update every 30 seconds
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="w-full min-w-0">
      <main className="container mx-auto px-4 py-8">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-bold">Most Popular Stocks</h1>
          <p className="text-muted-foreground">
            Live quotes for major U.S. mega-caps, popular tech & growth names, and broad market ETFs (SPY, QQQ, IWM).
          </p>
        </div>
        
        {/* Filter Controls */}
        <div className="flex flex-wrap gap-4 items-center bg-gray-50 p-4 rounded-lg">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              type="search"
              placeholder="Search symbol, company, or sector…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-9 border-gray-300 bg-white"
              aria-label="Search stocks"
            />
          </div>
          <div className="flex items-center gap-2">
            <span id="sortBy-label" className="text-sm font-medium text-gray-700">Sort by:</span>
            <Select
              value={sortBy}
              onValueChange={(v) =>
                setSortBy(v as 'symbol' | 'name' | 'price' | 'change' | 'changePercent' | 'alphabetical' | 'sector')
              }
            >
              <SelectTrigger className="w-[180px] h-9 border-gray-300 bg-white" aria-labelledby="sortBy-label">
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="symbol">Symbol</SelectItem>
                <SelectItem value="price">Price</SelectItem>
                <SelectItem value="change">Change %</SelectItem>
                <SelectItem value="alphabetical">Alphabetical</SelectItem>
                <SelectItem value="sector">Sector</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <div className="flex items-center gap-2">
            <span id="sortOrder-label" className="text-sm font-medium text-gray-700">Order:</span>
            <Select value={sortOrder} onValueChange={(v) => setSortOrder(v as 'asc' | 'desc')}>
              <SelectTrigger className="w-[160px] h-9 border-gray-300 bg-white" aria-labelledby="sortOrder-label">
                <SelectValue placeholder="Order" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="desc">High to Low</SelectItem>
                <SelectItem value="asc">Low to High</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <div className="text-sm text-gray-600 whitespace-nowrap">
            {searchQuery.trim()
              ? `Showing ${filteredStocks.length} of ${stocks.length} stocks`
              : `Showing ${filteredStocks.length} stocks`}
          </div>
        </div>
        {loading ? (
          <div>Loading stocks...</div>
        ) : error ? (
          <div className="text-red-500">{error}</div>
        ) : stocks.length === 0 ? (
          <div className="text-muted-foreground">No stock data.</div>
        ) : filteredStocks.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground">
              No stocks match &quot;{searchQuery}&quot;. Try a different symbol, company name, or sector.
            </p>
          </div>
        ) : (
          <ScrollArea className="h-[600px] rounded-md border p-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredStocks.map((stock) => (
                <Card
                  key={stock.symbol}
                  ref={(el) => {
                    if (el) stockCardRefs.current.set(stock.symbol, el);
                    else stockCardRefs.current.delete(stock.symbol);
                  }}
                  className="hover:shadow-lg transition-shadow"
                >
                  <CardHeader>
                    <CardTitle className="flex justify-between items-center">
                      <span>{stock.symbol}</span>
                      <div className="flex items-center gap-2">
                        {stock.change >= 0 ? (
                          <TrendingUp className="w-4 h-4 text-green-500" />
                        ) : (
                          <TrendingDown className="w-4 h-4 text-red-500" />
                        )}
                        <span className={`text-sm font-medium ${stock.change >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                          {stock.change >= 0 ? '+' : ''}{stock.changePercent.toFixed(2)}%
                        </span>
                      </div>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="mb-3 space-y-1">
                      <div className="text-2xl font-bold tabular-nums tracking-tight">
                        ${(stock.price || 0).toFixed(2)}
                      </div>
                      <p
                        className="text-xs text-muted-foreground leading-snug line-clamp-2 text-left"
                        title={stock.name}
                      >
                        {stock.name}
                      </p>
                    </div>
                    
                    {/* Sector — same chip shape as political affiliation badges */}
                    <div className="flex justify-start items-center mb-4">
                      <StockSectorBadge sector={stock.sector} />
                    </div>
                    
                    {/* Toggle button for news */}
                    <button
                      onClick={() => toggleExpanded(stock.symbol, stock.change || 0, stock.changePercent || 0)}
                      className="w-full text-left text-sm text-blue-600 hover:text-blue-800 font-medium py-2 border-t border-gray-100"
                    >
                      {expandedStocks.has(stock.symbol) ? 'Hide' : `Why is ${stock.symbol} ${(stock.change || 0) >= 0 ? 'up' : 'down'}?`}
                    </button>

                    {/* News articles section */}
                    {expandedStocks.has(stock.symbol) && (
                      <div className="mt-4 max-h-64 overflow-y-auto space-y-3">
                        {loadingNews.has(stock.symbol) ? (
                          <div className="space-y-3">
                            <div className="text-center py-2">
                              <div className="inline-flex items-center gap-2 text-gray-500 text-sm">
                                <LoadingSpinner size="sm" />
                                Loading news...
                              </div>
                            </div>
                            {/* Skeleton loaders */}
                            {[1, 2, 3].map((i) => (
                              <div key={i} className="p-3 bg-gray-50 rounded-lg border animate-pulse">
                                <div className="h-4 bg-gray-200 rounded mb-2"></div>
                                <div className="h-3 bg-gray-200 rounded mb-2 w-3/4"></div>
                                <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                              </div>
                            ))}
                          </div>
                        ) : stockNews[stock.symbol] ? (
                          stockNews[stock.symbol].length > 0 ? (
                            stockNews[stock.symbol].slice(0, 3).map((article, index) => (
                              <div key={index} className="p-3 bg-gray-50 rounded-lg border">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex-1 min-w-0">
                                    <h4 className="text-sm font-medium text-gray-900 line-clamp-2 mb-1">
                                      {article.title}
                                    </h4>
                                    <p className="text-xs text-gray-600 line-clamp-2 mb-2">
                                      {article.description}
                                    </p>
                                    <div className="flex items-center justify-between text-xs text-gray-500">
                                      <span>{article.source?.name || 'Unknown Source'}</span>
                                      <span>{new Date(article.publishedAt).toLocaleDateString()}</span>
                                    </div>
                                  </div>
                                  <a
                                    href={article.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex-shrink-0 p-1 hover:bg-gray-200 rounded"
                                  >
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                </div>
                                {article.sentiment && (
                                  <div className="mt-2">
                                    <span className={`inline-block px-2 py-1 text-xs rounded-full capitalize ${
                                      article.sentiment === 'positive' ? 'bg-green-100 text-green-800' :
                                      article.sentiment === 'negative' ? 'bg-red-100 text-red-800' :
                                      'bg-gray-100 text-gray-800'
                                    }`}>
                                      {article.sentiment}
                                    </span>
                                  </div>
                                )}
                              </div>
                            ))
                          ) : (
                            <div className="text-center py-4 text-gray-500 text-sm">
                              No recent news found for {stock.symbol}
                            </div>
                          )
                        ) : (
                          <div className="text-center py-4 text-gray-500 text-sm">
                            <div className="inline-flex items-center gap-2">
                              <LoadingSpinner size="sm" />
                              Loading news...
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </ScrollArea>
        )}
      </div>
      </main>

      {/* Full-bleed within page column so gray background isn’t clipped by the container */}
      <footer className="w-full bg-gray-50 border-t border-gray-200 py-8 mt-16">
        <div className="container mx-auto px-4">
          <div className="text-center max-w-6xl mx-auto">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">Data Sources & Credits</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 text-sm text-gray-600">
              <div>
                <h4 className="font-medium text-gray-800 mb-2">News Sources</h4>
                <p>News data provided by various news APIs and RSS feeds. Content is sourced from reputable news organizations and is used for informational purposes only.</p>
              </div>
              <div>
                <h4 className="font-medium text-gray-800 mb-2">Stock Data</h4>
                <p>Stock market data and financial information is provided by third-party financial data providers for educational and informational purposes.</p>
              </div>
              <div>
                <h4 className="font-medium text-gray-800 mb-2">User Authentication</h4>
                <p>User authentication and account management powered by Clerk. All user data is handled in accordance with our privacy policy.</p>
              </div>
            </div>
            <div className="mt-6 pt-4 border-t border-gray-200">
              <p className="text-xs text-gray-500">
                © 2026 Politix. All rights reserved. This platform aggregates news and facilitates political discussions. 
                We do not claim ownership of the news content displayed. All trademarks and copyrights belong to their respective owners.
              </p>
              <p className="text-xs text-gray-500 mt-2">
                <strong>Disclaimer:</strong> The information provided on this platform is for educational and discussion purposes only. 
                It should not be considered as financial, legal, or professional advice. Users are encouraged to verify information from original sources.
              </p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
} 