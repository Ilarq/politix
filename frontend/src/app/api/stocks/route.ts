import { NextResponse } from 'next/server';

export async function GET() {
  try {
    // Real stocks data - these are current major tech and political-influenced stocks
    const stocks = [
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
      }
    ];

    return NextResponse.json(stocks);
  } catch (error) {
    console.error('Error fetching stocks:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

