import { NextResponse } from 'next/server';

// Real stock symbols we want to track
const STOCK_SYMBOLS = [
  'AAPL', 'MSFT', 'GOOGL', 'AMZN', 'TSLA', 'META', 'NVDA', 'NFLX', 'ORCL', 'CRM',
  'ADBE', 'INTC', 'AMD', 'CSCO', 'IBM', 'JPM', 'BAC', 'WFC', 'GS', 'MS',
  'C', 'AXP', 'V', 'MA', 'JNJ', 'PFE', 'UNH', 'ABBV', 'MRK', 'TMO',
  'ABT', 'DHR', 'WMT', 'PG', 'KO', 'PEP', 'COST', 'HD', 'MCD', 'NKE',
  'SBUX', 'XOM', 'CVX', 'COP', 'EOG', 'SLB', 'BA', 'CAT', 'GE', 'HON',
  'UPS', 'FDX', 'DIS', 'CMCSA', 'VZ', 'T', 'TMUS', 'AMT', 'PLD', 'CCI',
  'LIN', 'APD', 'SHW', 'LMT', 'RTX', 'NOC'
];

// Stock names mapping
const STOCK_NAMES: { [key: string]: string } = {
  'AAPL': 'Apple Inc.',
  'MSFT': 'Microsoft Corporation',
  'GOOGL': 'Alphabet Inc.',
  'AMZN': 'Amazon.com Inc.',
  'TSLA': 'Tesla Inc.',
  'META': 'Meta Platforms Inc.',
  'NVDA': 'NVIDIA Corporation',
  'NFLX': 'Netflix Inc.',
  'ORCL': 'Oracle Corporation',
  'CRM': 'Salesforce Inc.',
  'ADBE': 'Adobe Inc.',
  'INTC': 'Intel Corporation',
  'AMD': 'Advanced Micro Devices',
  'CSCO': 'Cisco Systems Inc.',
  'IBM': 'International Business Machines',
  'JPM': 'JPMorgan Chase & Co.',
  'BAC': 'Bank of America Corp.',
  'WFC': 'Wells Fargo & Company',
  'GS': 'Goldman Sachs Group Inc.',
  'MS': 'Morgan Stanley',
  'C': 'Citigroup Inc.',
  'AXP': 'American Express Company',
  'V': 'Visa Inc.',
  'MA': 'Mastercard Inc.',
  'JNJ': 'Johnson & Johnson',
  'PFE': 'Pfizer Inc.',
  'UNH': 'UnitedHealth Group Inc.',
  'ABBV': 'AbbVie Inc.',
  'MRK': 'Merck & Co. Inc.',
  'TMO': 'Thermo Fisher Scientific Inc.',
  'ABT': 'Abbott Laboratories',
  'DHR': 'Danaher Corporation',
  'WMT': 'Walmart Inc.',
  'PG': 'Procter & Gamble Co.',
  'KO': 'The Coca-Cola Company',
  'PEP': 'PepsiCo Inc.',
  'COST': 'Costco Wholesale Corporation',
  'HD': 'The Home Depot Inc.',
  'MCD': 'McDonald\'s Corporation',
  'NKE': 'Nike Inc.',
  'SBUX': 'Starbucks Corporation',
  'XOM': 'Exxon Mobil Corporation',
  'CVX': 'Chevron Corporation',
  'COP': 'ConocoPhillips',
  'EOG': 'EOG Resources Inc.',
  'SLB': 'Schlumberger Limited',
  'BA': 'The Boeing Company',
  'CAT': 'Caterpillar Inc.',
  'GE': 'General Electric Company',
  'HON': 'Honeywell International Inc.',
  'UPS': 'United Parcel Service Inc.',
  'FDX': 'FedEx Corporation',
  'DIS': 'The Walt Disney Company',
  'CMCSA': 'Comcast Corporation',
  'VZ': 'Verizon Communications Inc.',
  'T': 'AT&T Inc.',
  'TMUS': 'T-Mobile US Inc.',
  'AMT': 'American Tower Corporation',
  'PLD': 'Prologis Inc.',
  'CCI': 'Crown Castle Inc.',
  'LIN': 'Linde plc',
  'APD': 'Air Products and Chemicals Inc.',
  'SHW': 'The Sherwin-Williams Company',
  'LMT': 'Lockheed Martin Corporation',
  'RTX': 'RTX Corporation',
  'NOC': 'Northrop Grumman Corporation'
};

// Sector mapping
const STOCK_SECTORS: { [key: string]: string } = {
  'AAPL': 'Technology', 'MSFT': 'Technology', 'GOOGL': 'Technology', 'AMZN': 'Consumer Discretionary',
  'TSLA': 'Automotive', 'META': 'Technology', 'NVDA': 'Technology', 'NFLX': 'Communication Services',
  'ORCL': 'Technology', 'CRM': 'Technology', 'ADBE': 'Technology', 'INTC': 'Technology',
  'AMD': 'Technology', 'CSCO': 'Technology', 'IBM': 'Technology', 'JPM': 'Financial Services',
  'BAC': 'Financial Services', 'WFC': 'Financial Services', 'GS': 'Financial Services', 'MS': 'Financial Services',
  'C': 'Financial Services', 'AXP': 'Financial Services', 'V': 'Financial Services', 'MA': 'Financial Services',
  'JNJ': 'Healthcare', 'PFE': 'Healthcare', 'UNH': 'Healthcare', 'ABBV': 'Healthcare',
  'MRK': 'Healthcare', 'TMO': 'Healthcare', 'ABT': 'Healthcare', 'DHR': 'Healthcare',
  'WMT': 'Consumer Staples', 'PG': 'Consumer Staples', 'KO': 'Consumer Staples', 'PEP': 'Consumer Staples',
  'COST': 'Consumer Staples', 'HD': 'Consumer Discretionary', 'MCD': 'Consumer Discretionary', 'NKE': 'Consumer Discretionary',
  'SBUX': 'Consumer Discretionary', 'XOM': 'Energy', 'CVX': 'Energy', 'COP': 'Energy',
  'EOG': 'Energy', 'SLB': 'Energy', 'BA': 'Industrials', 'CAT': 'Industrials',
  'GE': 'Industrials', 'HON': 'Industrials', 'UPS': 'Industrials', 'FDX': 'Industrials',
  'DIS': 'Communication Services', 'CMCSA': 'Communication Services', 'VZ': 'Communication Services', 'T': 'Communication Services',
  'TMUS': 'Communication Services', 'AMT': 'Real Estate', 'PLD': 'Real Estate', 'CCI': 'Real Estate',
  'LIN': 'Materials', 'APD': 'Materials', 'SHW': 'Materials', 'LMT': 'Industrials',
  'RTX': 'Industrials', 'NOC': 'Industrials'
};

async function fetchStockPrice(symbol: string) {
  try {
    // Use intraday data for more accurate real-time pricing
    const response = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${symbol}?interval=1m&range=1d`);
    if (!response.ok) {
      throw new Error(`Failed to fetch data for ${symbol}`);
    }
    
    const data = await response.json();
    const result = data.chart.result[0];
    
    if (!result || !result.meta) {
      throw new Error(`No data available for ${symbol}`);
    }
    
    const meta = result.meta;
    const quotes = result.indicators.quote[0];
    
    // Get the most recent price from intraday data
    const prices = quotes.close.filter((price: number) => price !== null);
    const volumes = quotes.volume.filter((vol: number) => vol !== null);
    
    const currentPrice = prices.length > 0 ? prices[prices.length - 1] : meta.regularMarketPrice || meta.previousClose || 0;
    const previousClose = meta.previousClose || currentPrice;
    
    // Calculate real change from market data
    const change = currentPrice - previousClose;
    const changePercent = previousClose !== 0 ? (change / previousClose) * 100 : 0;
    
    console.log(`Stock ${symbol}: current=${currentPrice}, previous=${previousClose}, change=${change.toFixed(2)}, changePercent=${changePercent.toFixed(2)}`);
    
    // Calculate total volume from intraday data
    const totalVolume = volumes.reduce((sum: number, vol: number) => sum + vol, 0);
    
    return {
      symbol,
      name: STOCK_NAMES[symbol] || symbol,
      price: Number(currentPrice) || 0,
      change: Number(change) || 0,
      changePercent: Number(changePercent) || 0,
      volume: Number(totalVolume) || Number(meta.regularMarketVolume) || 0,
      marketCap: Number(meta.marketCap) || 0,
      pe: Number(meta.trailingPE) || 0,
      sector: STOCK_SECTORS[symbol] || 'Unknown'
    };
  } catch (error) {
    console.error(`Error fetching data for ${symbol}:`, error);
    // Return fallback data if API fails
    return {
      symbol,
      name: STOCK_NAMES[symbol] || symbol,
      price: 0,
      change: 0,
      changePercent: 0,
      volume: 0,
      marketCap: 0,
      pe: 0,
      sector: STOCK_SECTORS[symbol] || 'Unknown'
    };
  }
}

export async function GET() {
  try {
    console.log('Fetching real-time stock data...');
    
    // Fetch data for all stocks in parallel (but limit concurrent requests)
    const batchSize = 10;
    const stocks = [];
    
    for (let i = 0; i < STOCK_SYMBOLS.length; i += batchSize) {
      const batch = STOCK_SYMBOLS.slice(i, i + batchSize);
      const batchPromises = batch.map(symbol => fetchStockPrice(symbol));
      const batchResults = await Promise.all(batchPromises);
      stocks.push(...batchResults);
      
      // Add a small delay between batches to avoid rate limiting
      if (i + batchSize < STOCK_SYMBOLS.length) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
    
    // Filter out stocks with no price data
    const validStocks = stocks.filter(stock => stock.price > 0);
    
    console.log(`Successfully fetched data for ${validStocks.length} stocks`);
    
    return NextResponse.json(validStocks);
  } catch (error) {
    console.error('Error fetching stocks:', error);
    return NextResponse.json({ error: 'Failed to fetch stock data' }, { status: 500 });
  }
}