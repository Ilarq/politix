import { NextResponse } from 'next/server';

export async function GET() {
  try {
    // Comprehensive stocks data - major stocks across all sectors
    const stocks = [
      // Technology Giants
      {
        symbol: 'AAPL',
        name: 'Apple Inc.',
        price: 175.43,
        change: 2.15,
        changePercent: 1.24,
        volume: 45678900,
        marketCap: 2750000000000,
        pe: 28.5,
        sector: 'Technology'
      },
      {
        symbol: 'MSFT',
        name: 'Microsoft Corporation',
        price: 378.85,
        change: -1.23,
        changePercent: -0.32,
        volume: 23456700,
        marketCap: 2810000000000,
        pe: 32.1,
        sector: 'Technology'
      },
      {
        symbol: 'GOOGL',
        name: 'Alphabet Inc.',
        price: 142.56,
        change: 3.45,
        changePercent: 2.48,
        volume: 34567800,
        marketCap: 1780000000000,
        pe: 25.8,
        sector: 'Technology'
      },
      {
        symbol: 'AMZN',
        name: 'Amazon.com Inc.',
        price: 155.23,
        change: -0.87,
        changePercent: -0.56,
        volume: 12345600,
        marketCap: 1620000000000,
        pe: 45.2,
        sector: 'Consumer Discretionary'
      },
      {
        symbol: 'TSLA',
        name: 'Tesla Inc.',
        price: 248.50,
        change: 12.30,
        changePercent: 5.20,
        volume: 67890100,
        marketCap: 789000000000,
        pe: 65.3,
        sector: 'Automotive'
      },
      {
        symbol: 'META',
        name: 'Meta Platforms Inc.',
        price: 485.67,
        change: 8.90,
        changePercent: 1.87,
        volume: 15678900,
        marketCap: 1230000000000,
        pe: 22.4,
        sector: 'Technology'
      },
      {
        symbol: 'NVDA',
        name: 'NVIDIA Corporation',
        price: 875.23,
        change: 45.67,
        changePercent: 5.51,
        volume: 45678900,
        marketCap: 2150000000000,
        pe: 68.9,
        sector: 'Technology'
      },
      {
        symbol: 'NFLX',
        name: 'Netflix Inc.',
        price: 612.34,
        change: -5.67,
        changePercent: -0.92,
        volume: 2345670,
        marketCap: 267000000000,
        pe: 35.6,
        sector: 'Communication Services'
      },
      {
        symbol: 'ORCL',
        name: 'Oracle Corporation',
        price: 108.45,
        change: 1.23,
        changePercent: 1.15,
        volume: 12345600,
        marketCap: 298000000000,
        pe: 18.7,
        sector: 'Technology'
      },
      {
        symbol: 'CRM',
        name: 'Salesforce Inc.',
        price: 245.67,
        change: -2.34,
        changePercent: -0.94,
        volume: 8765430,
        marketCap: 245000000000,
        pe: 42.3,
        sector: 'Technology'
      },
      {
        symbol: 'ADBE',
        name: 'Adobe Inc.',
        price: 567.89,
        change: 8.45,
        changePercent: 1.51,
        volume: 2345670,
        marketCap: 267000000000,
        pe: 35.2,
        sector: 'Technology'
      },
      {
        symbol: 'INTC',
        name: 'Intel Corporation',
        price: 45.67,
        change: -0.89,
        changePercent: -1.91,
        volume: 34567800,
        marketCap: 189000000000,
        pe: 12.4,
        sector: 'Technology'
      },
      {
        symbol: 'AMD',
        name: 'Advanced Micro Devices',
        price: 123.45,
        change: 3.21,
        changePercent: 2.67,
        volume: 45678900,
        marketCap: 198000000000,
        pe: 28.9,
        sector: 'Technology'
      },
      {
        symbol: 'CSCO',
        name: 'Cisco Systems Inc.',
        price: 56.78,
        change: 0.45,
        changePercent: 0.80,
        volume: 23456700,
        marketCap: 234000000000,
        pe: 15.6,
        sector: 'Technology'
      },
      {
        symbol: 'IBM',
        name: 'International Business Machines',
        price: 145.67,
        change: -1.23,
        changePercent: -0.84,
        volume: 12345600,
        marketCap: 128000000000,
        pe: 14.2,
        sector: 'Technology'
      },

      // Financial Sector
      {
        symbol: 'JPM',
        name: 'JPMorgan Chase & Co.',
        price: 156.78,
        change: 2.34,
        changePercent: 1.51,
        volume: 12345600,
        marketCap: 456000000000,
        pe: 11.8,
        sector: 'Financial Services'
      },
      {
        symbol: 'BAC',
        name: 'Bank of America Corp.',
        price: 34.56,
        change: 0.67,
        changePercent: 1.97,
        volume: 45678900,
        marketCap: 267000000000,
        pe: 12.3,
        sector: 'Financial Services'
      },
      {
        symbol: 'WFC',
        name: 'Wells Fargo & Company',
        price: 45.67,
        change: -0.23,
        changePercent: -0.50,
        volume: 23456700,
        marketCap: 156000000000,
        pe: 10.9,
        sector: 'Financial Services'
      },
      {
        symbol: 'GS',
        name: 'Goldman Sachs Group Inc.',
        price: 345.67,
        change: 5.67,
        changePercent: 1.67,
        volume: 1234560,
        marketCap: 118000000000,
        pe: 9.8,
        sector: 'Financial Services'
      },
      {
        symbol: 'MS',
        name: 'Morgan Stanley',
        price: 89.45,
        change: 1.23,
        changePercent: 1.39,
        volume: 8765430,
        marketCap: 145000000000,
        pe: 11.2,
        sector: 'Financial Services'
      },
      {
        symbol: 'C',
        name: 'Citigroup Inc.',
        price: 56.78,
        change: 0.89,
        changePercent: 1.59,
        volume: 23456700,
        marketCap: 112000000000,
        pe: 8.7,
        sector: 'Financial Services'
      },
      {
        symbol: 'AXP',
        name: 'American Express Company',
        price: 178.90,
        change: 2.45,
        changePercent: 1.39,
        volume: 3456780,
        marketCap: 134000000000,
        pe: 16.8,
        sector: 'Financial Services'
      },
      {
        symbol: 'V',
        name: 'Visa Inc.',
        price: 245.67,
        change: 3.45,
        changePercent: 1.42,
        volume: 4567890,
        marketCap: 512000000000,
        pe: 28.4,
        sector: 'Financial Services'
      },
      {
        symbol: 'MA',
        name: 'Mastercard Inc.',
        price: 456.78,
        change: 5.67,
        changePercent: 1.26,
        volume: 1234560,
        marketCap: 398000000000,
        pe: 32.1,
        sector: 'Financial Services'
      },

      // Healthcare & Pharmaceuticals
      {
        symbol: 'JNJ',
        name: 'Johnson & Johnson',
        price: 156.78,
        change: 1.23,
        changePercent: 0.79,
        volume: 8765430,
        marketCap: 412000000000,
        pe: 15.6,
        sector: 'Healthcare'
      },
      {
        symbol: 'PFE',
        name: 'Pfizer Inc.',
        price: 28.45,
        change: -0.45,
        changePercent: -1.56,
        volume: 23456700,
        marketCap: 156000000000,
        pe: 12.3,
        sector: 'Healthcare'
      },
      {
        symbol: 'UNH',
        name: 'UnitedHealth Group Inc.',
        price: 523.45,
        change: 8.90,
        changePercent: 1.73,
        volume: 3456780,
        marketCap: 489000000000,
        pe: 24.7,
        sector: 'Healthcare'
      },
      {
        symbol: 'ABBV',
        name: 'AbbVie Inc.',
        price: 156.78,
        change: 2.34,
        changePercent: 1.51,
        volume: 4567890,
        marketCap: 278000000000,
        pe: 14.8,
        sector: 'Healthcare'
      },
      {
        symbol: 'MRK',
        name: 'Merck & Co. Inc.',
        price: 123.45,
        change: 1.67,
        changePercent: 1.37,
        volume: 8765430,
        marketCap: 312000000000,
        pe: 16.2,
        sector: 'Healthcare'
      },
      {
        symbol: 'TMO',
        name: 'Thermo Fisher Scientific Inc.',
        price: 456.78,
        change: 5.67,
        changePercent: 1.26,
        volume: 1234560,
        marketCap: 198000000000,
        pe: 28.9,
        sector: 'Healthcare'
      },
      {
        symbol: 'ABT',
        name: 'Abbott Laboratories',
        price: 112.34,
        change: 1.23,
        changePercent: 1.11,
        volume: 2345670,
        marketCap: 196000000000,
        pe: 18.7,
        sector: 'Healthcare'
      },
      {
        symbol: 'DHR',
        name: 'Danaher Corporation',
        price: 245.67,
        change: 3.45,
        changePercent: 1.42,
        volume: 1234560,
        marketCap: 178000000000,
        pe: 25.8,
        sector: 'Healthcare'
      },

      // Consumer & Retail
      {
        symbol: 'WMT',
        name: 'Walmart Inc.',
        price: 156.78,
        change: 1.23,
        changePercent: 0.79,
        volume: 8765430,
        marketCap: 523000000000,
        pe: 28.4,
        sector: 'Consumer Staples'
      },
      {
        symbol: 'PG',
        name: 'Procter & Gamble Co.',
        price: 145.67,
        change: 0.89,
        changePercent: 0.61,
        volume: 4567890,
        marketCap: 345000000000,
        pe: 24.7,
        sector: 'Consumer Staples'
      },
      {
        symbol: 'KO',
        name: 'The Coca-Cola Company',
        price: 56.78,
        change: 0.45,
        changePercent: 0.80,
        volume: 12345600,
        marketCap: 245000000000,
        pe: 22.1,
        sector: 'Consumer Staples'
      },
      {
        symbol: 'PEP',
        name: 'PepsiCo Inc.',
        price: 167.89,
        change: 1.67,
        changePercent: 1.00,
        volume: 2345670,
        marketCap: 231000000000,
        pe: 26.8,
        sector: 'Consumer Staples'
      },
      {
        symbol: 'COST',
        name: 'Costco Wholesale Corporation',
        price: 678.90,
        change: 8.90,
        changePercent: 1.33,
        volume: 1234560,
        marketCap: 301000000000,
        pe: 38.2,
        sector: 'Consumer Staples'
      },
      {
        symbol: 'HD',
        name: 'The Home Depot Inc.',
        price: 345.67,
        change: 3.45,
        changePercent: 1.01,
        volume: 2345670,
        marketCap: 345000000000,
        pe: 22.4,
        sector: 'Consumer Discretionary'
      },
      {
        symbol: 'MCD',
        name: 'McDonald\'s Corporation',
        price: 278.90,
        change: 2.34,
        changePercent: 0.85,
        volume: 1234560,
        marketCap: 201000000000,
        pe: 24.3,
        sector: 'Consumer Discretionary'
      },
      {
        symbol: 'NKE',
        name: 'Nike Inc.',
        price: 98.76,
        change: 1.23,
        changePercent: 1.26,
        volume: 4567890,
        marketCap: 156000000000,
        pe: 28.9,
        sector: 'Consumer Discretionary'
      },
      {
        symbol: 'SBUX',
        name: 'Starbucks Corporation',
        price: 89.45,
        change: -0.67,
        changePercent: -0.74,
        volume: 2345670,
        marketCap: 102000000000,
        pe: 26.7,
        sector: 'Consumer Discretionary'
      },

      // Energy & Utilities
      {
        symbol: 'XOM',
        name: 'Exxon Mobil Corporation',
        price: 112.34,
        change: 1.67,
        changePercent: 1.51,
        volume: 8765430,
        marketCap: 467000000000,
        pe: 12.8,
        sector: 'Energy'
      },
      {
        symbol: 'CVX',
        name: 'Chevron Corporation',
        price: 156.78,
        change: 2.34,
        changePercent: 1.51,
        volume: 4567890,
        marketCap: 298000000000,
        pe: 13.2,
        sector: 'Energy'
      },
      {
        symbol: 'COP',
        name: 'ConocoPhillips',
        price: 123.45,
        change: 1.89,
        changePercent: 1.56,
        volume: 2345670,
        marketCap: 145000000000,
        pe: 11.7,
        sector: 'Energy'
      },
      {
        symbol: 'EOG',
        name: 'EOG Resources Inc.',
        price: 134.56,
        change: 2.12,
        changePercent: 1.60,
        volume: 1234560,
        marketCap: 78.9,
        pe: 10.4,
        sector: 'Energy'
      },
      {
        symbol: 'SLB',
        name: 'Schlumberger Limited',
        price: 45.67,
        change: 0.78,
        changePercent: 1.74,
        volume: 2345670,
        marketCap: 64.2,
        pe: 15.6,
        sector: 'Energy'
      },

      // Industrial & Manufacturing
      {
        symbol: 'BA',
        name: 'The Boeing Company',
        price: 234.56,
        change: 3.45,
        changePercent: 1.49,
        volume: 4567890,
        marketCap: 145000000000,
        pe: 18.7,
        sector: 'Industrials'
      },
      {
        symbol: 'CAT',
        name: 'Caterpillar Inc.',
        price: 345.67,
        change: 4.56,
        changePercent: 1.34,
        volume: 1234560,
        marketCap: 178000000000,
        pe: 16.2,
        sector: 'Industrials'
      },
      {
        symbol: 'GE',
        name: 'General Electric Company',
        price: 156.78,
        change: 2.34,
        changePercent: 1.51,
        volume: 8765430,
        marketCap: 167000000000,
        pe: 14.8,
        sector: 'Industrials'
      },
      {
        symbol: 'HON',
        name: 'Honeywell International Inc.',
        price: 198.90,
        change: 2.67,
        changePercent: 1.36,
        volume: 1234560,
        marketCap: 134000000000,
        pe: 22.4,
        sector: 'Industrials'
      },
      {
        symbol: 'UPS',
        name: 'United Parcel Service Inc.',
        price: 167.89,
        change: 1.89,
        changePercent: 1.14,
        volume: 2345670,
        marketCap: 145000000000,
        pe: 18.9,
        sector: 'Industrials'
      },
      {
        symbol: 'FDX',
        name: 'FedEx Corporation',
        price: 245.67,
        change: 3.21,
        changePercent: 1.32,
        volume: 1234560,
        marketCap: 67.8,
        pe: 15.6,
        sector: 'Industrials'
      },

      // Communication & Media
      {
        symbol: 'DIS',
        name: 'The Walt Disney Company',
        price: 89.45,
        change: 1.23,
        changePercent: 1.39,
        volume: 4567890,
        marketCap: 162000000000,
        pe: 18.7,
        sector: 'Communication Services'
      },
      {
        symbol: 'CMCSA',
        name: 'Comcast Corporation',
        price: 45.67,
        change: 0.45,
        changePercent: 1.00,
        volume: 8765430,
        marketCap: 178000000000,
        pe: 12.3,
        sector: 'Communication Services'
      },
      {
        symbol: 'VZ',
        name: 'Verizon Communications Inc.',
        price: 34.56,
        change: 0.23,
        changePercent: 0.67,
        volume: 23456700,
        marketCap: 145000000000,
        pe: 8.9,
        sector: 'Communication Services'
      },
      {
        symbol: 'T',
        name: 'AT&T Inc.',
        price: 16.78,
        change: 0.12,
        changePercent: 0.72,
        volume: 45678900,
        marketCap: 120000000000,
        pe: 7.8,
        sector: 'Communication Services'
      },
      {
        symbol: 'TMUS',
        name: 'T-Mobile US Inc.',
        price: 156.78,
        change: 2.34,
        changePercent: 1.51,
        volume: 1234560,
        marketCap: 198000000000,
        pe: 24.7,
        sector: 'Communication Services'
      },

      // Real Estate & REITs
      {
        symbol: 'AMT',
        name: 'American Tower Corporation',
        price: 198.90,
        change: 2.67,
        changePercent: 1.36,
        volume: 1234560,
        marketCap: 89.4,
        pe: 18.7,
        sector: 'Real Estate'
      },
      {
        symbol: 'PLD',
        name: 'Prologis Inc.',
        price: 123.45,
        change: 1.67,
        changePercent: 1.37,
        volume: 2345670,
        marketCap: 78.9,
        pe: 22.4,
        sector: 'Real Estate'
      },
      {
        symbol: 'CCI',
        name: 'Crown Castle Inc.',
        price: 112.34,
        change: 1.23,
        changePercent: 1.11,
        volume: 1234560,
        marketCap: 56.7,
        pe: 26.8,
        sector: 'Real Estate'
      },

      // Materials & Chemicals
      {
        symbol: 'LIN',
        name: 'Linde plc',
        price: 456.78,
        change: 5.67,
        changePercent: 1.26,
        volume: 1234560,
        marketCap: 234000000000,
        pe: 28.9,
        sector: 'Materials'
      },
      {
        symbol: 'APD',
        name: 'Air Products and Chemicals Inc.',
        price: 278.90,
        change: 3.21,
        changePercent: 1.16,
        volume: 1234560,
        marketCap: 123000000000,
        pe: 24.3,
        sector: 'Materials'
      },
      {
        symbol: 'SHW',
        name: 'The Sherwin-Williams Company',
        price: 245.67,
        change: 2.34,
        changePercent: 0.96,
        volume: 1234560,
        marketCap: 78.9,
        pe: 26.7,
        sector: 'Materials'
      },

      // Transportation & Logistics
      {
        symbol: 'LMT',
        name: 'Lockheed Martin Corporation',
        price: 456.78,
        change: 5.67,
        changePercent: 1.26,
        volume: 1234560,
        marketCap: 112000000000,
        pe: 18.7,
        sector: 'Industrials'
      },
      {
        symbol: 'RTX',
        name: 'RTX Corporation',
        price: 89.45,
        change: 1.23,
        changePercent: 1.39,
        volume: 2345670,
        marketCap: 134000000000,
        pe: 16.2,
        sector: 'Industrials'
      },
      {
        symbol: 'NOC',
        name: 'Northrop Grumman Corporation',
        price: 456.78,
        change: 5.67,
        changePercent: 1.26,
        volume: 1234560,
        marketCap: 67.8,
        pe: 14.8,
        sector: 'Industrials'
      }
    ];

    return NextResponse.json(stocks);
  } catch (error) {
    console.error('Error fetching stocks:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

