"use client";

import { useState, useRef } from 'react';
import { useScrollIntoViewWhenToggled } from '@/hooks/use-scroll-into-view-when-toggled';
import Image from 'next/image';
import { ChevronDown, ChevronUp, ExternalLink, ArrowUpDown, Filter } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { presidents, President } from '@/data/presidents';

type SortOrder = 'asc' | 'desc';
type PartyFilter = 'All' | 'Democratic' | 'Republican' | 'Democratic-Republican' | 'Federalist' | 'Whig' | 'Independent';

// Add TimelineView component
function TimelineView({ presidents, onPresidentSelect }: { presidents: President[], onPresidentSelect: (president: President) => void }) {
  const startYear = 1789;
  const endYear = 2024;

  const getPartyColor = (party: string) => {
    switch (party) {
      case 'Democratic':
        return 'bg-blue-500';
      case 'Republican':
        return 'bg-red-500';
      case 'Democratic-Republican':
        return 'bg-green-500';
      case 'Federalist':
        return 'bg-purple-500';
      case 'Whig':
        return 'bg-yellow-500';
      case 'Independent':
        return 'bg-gray-500';
      default:
        return 'bg-gray-500';
    }
  };

  // Approval ratings data
  const approvalRatings: { [key: string]: number } = {
    'Harry S. Truman': 32,
    'Dwight D. Eisenhower': 59,
    'John F. Kennedy': 58,
    'Lyndon B. Johnson': 49,
    'Richard Nixon': 24,
    'Gerald Ford': 53,
    'Jimmy Carter': 34,
    'Ronald Reagan': 63,
    'George H. W. Bush': 56,
    'Bill Clinton': 66,
    'George W. Bush': 34,
    'Barack Obama': 59,
    'Donald Trump': 34,
    'Joe Biden': 40
  };

  const getColumnHeight = (president: President) => {
    const rating = approvalRatings[president.name];
    if (rating === undefined) return 'h-4'; // Default height for presidents without data
    // Scale height based on approval rating (20% to 80% of max height)
    const heightPercentage = 20 + (rating / 100) * 60;
    return `h-[${heightPercentage}%]`;
  };

  return (
    <div className="w-full mb-12">
      <div className="relative h-32">
        {/* Timeline line */}
        <div className="absolute top-1/2 left-0 w-full h-1 bg-gray-300 -translate-y-1/2" />
        
        {/* Year markers */}
        <div className="absolute top-1/2 left-0 w-full flex justify-between -translate-y-1/2">
          {Array.from({ length: 8 }, (_, i) => startYear + i * 30).map((year) => (
            <div key={year} className="relative">
              <div className="absolute -top-6 left-1/2 -translate-x-1/2 text-sm text-gray-600">
                {year}
              </div>
            </div>
          ))}
        </div>

        {/* President columns */}
        <div className="absolute top-1/2 left-0 w-full -translate-y-1/2">
          {presidents.map((president, index) => {
            const [startYear, endYear] = president.term.split('-').map(year => 
              year === 'Present' ? 2024 : parseInt(year)
            );
            const left = ((startYear - 1789) / (2024 - 1789)) * 100;
            const width = ((endYear - startYear) / (2024 - 1789)) * 100;
            const height = getColumnHeight(president);

            return (
              <div key={president.id} className="relative group">
                <motion.div
                  className={`absolute ${height} ${getPartyColor(president.party)} rounded cursor-pointer`}
                  style={{
                    left: `${left}%`,
                    width: `${width}%`,
                  }}
                  whileHover={{ 
                    scale: 1.1,
                    backgroundColor: getPartyColor(president.party).replace('500', '600')
                  }}
                  onClick={() => onPresidentSelect(president)}
                />
                {/* Hover tooltip */}
                <div 
                  className="absolute opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none z-10"
                  style={{
                    left: `${left + (width / 2)}%`,
                    transform: 'translateX(-50%)',
                    top: '-2rem'
                  }}
                >
                  <div className="bg-gray-800 text-white text-sm px-2 py-1 rounded whitespace-nowrap">
                    {president.name}
                    {approvalRatings[president.name] && (
                      <span className="ml-1 text-gray-300">
                        ({approvalRatings[president.name]}%)
                      </span>
                    )}
                  </div>
                  <div className="w-2 h-2 bg-gray-800 transform rotate-45 absolute left-1/2 -translate-x-1/2 -bottom-1" />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function PresidentsPage() {
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [partyFilter, setPartyFilter] = useState<PartyFilter>('All');
  const [showFilters, setShowFilters] = useState(false);
  const [selectedPresident, setSelectedPresident] = useState<President | null>(null);

  // Toggle function for expanding/collapsing presidents
  const togglePresident = (presidentId: number) => {
    setExpandedIds(prev => {
      const newSet = new Set(prev);
      if (newSet.has(presidentId)) {
        newSet.delete(presidentId);
      } else {
        newSet.add(presidentId);
      }
      return newSet;
    });
  };

  // Get unique parties for filter options
  const uniqueParties = Array.from(new Set(presidents.map(p => p.party)));
  const parties = ['All', ...uniqueParties] as PartyFilter[];

  // Find the current president (term includes 'Present')
  const currentPresident = presidents.find(p => p.term.includes('Present'));
  // Past presidents (exclude current)
  const pastPresidents = presidents.filter(p => !p.term.includes('Present'));

  // Sort and filter past presidents
  const filteredAndSortedPresidents = [...pastPresidents]
    .filter(president => partyFilter === 'All' || president.party === partyFilter)
    .sort((a, b) => {
      const aYear = parseInt(a.term.split('-')[0]);
      const bYear = parseInt(b.term.split('-')[0]);
      return sortOrder === 'asc' ? aYear - bYear : bYear - aYear;
    });

  return (
    <div className="container mx-auto px-4 py-8 overflow-x-hidden">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <h1 className="text-3xl font-bold">U.S. Presidents</h1>
        <div className="flex flex-col md:flex-row gap-4">
          <button
            onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
            className="flex items-center gap-2 px-4 py-2 bg-white rounded-lg shadow hover:bg-gray-50 transition-colors"
          >
            <ArrowUpDown size={16} />
            <span>{sortOrder === 'asc' ? 'Earliest First' : 'Latest First'}</span>
          </button>
          <div className="relative">
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="flex items-center gap-2 px-4 py-2 bg-white rounded-lg shadow hover:bg-gray-50 transition-colors"
            >
              <Filter size={16} />
              <span>Filter by Party</span>
            </button>
            {showFilters && (
              <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg py-2 z-10">
                {parties.map((party) => (
                  <button
                    key={party}
                    onClick={() => {
                      setPartyFilter(party);
                      setShowFilters(false);
                    }}
                    className={`w-full text-left px-4 py-2 hover:bg-gray-50 transition-colors ${
                      partyFilter === party ? 'bg-blue-50 text-blue-600' : ''
                    }`}
                  >
                    {party}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add Timeline View */}
      {/* Timeline removed as requested */}

      {/* Current President Section */}
      {currentPresident && (
        <div className="mb-10">
          <h2 className="text-2xl font-bold mb-4">Current President</h2>
          <CurrentPresidentCard
            president={currentPresident}
            isExpanded={expandedIds.has(currentPresident.id)}
            onToggle={() => togglePresident(currentPresident.id)}
          />
        </div>
      )}

      {/* Past Presidents Section */}
      <h2 className="text-2xl font-bold mb-4">Past Presidents</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredAndSortedPresidents.map((president) => (
          <PresidentCard
            key={president.id}
            president={president}
            isExpanded={expandedIds.has(president.id)}
            onToggle={() => togglePresident(president.id)}
          />
        ))}
      </div>

      {/* Credits and Attribution Footer */}
      <footer className="bg-gray-50 border-t border-gray-200 py-8 mt-16">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center">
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
                © 2024 Politix. All rights reserved. This platform aggregates news and facilitates political discussions. 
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

      <div className="mt-12 text-center text-sm text-gray-500">
        <p>All images and biographical information sourced from Wikipedia</p>
        <p className="mt-1">© Wikipedia contributors. Licensed under Creative Commons Attribution-ShareAlike License.</p>
      </div>
    </div>
  );
}

function CurrentPresidentCard({ president, isExpanded, onToggle }: { president: President; isExpanded: boolean; onToggle: () => void }) {
  const [imageError, setImageError] = useState(false);
  const [imageLoading, setImageLoading] = useState(true);
  const cardRef = useRef<HTMLDivElement>(null);
  useScrollIntoViewWhenToggled(isExpanded, cardRef, { delayMs: 220 });

  return (
    <motion.div
      ref={cardRef}
      layout
      className="bg-white border-4 border-blue-600 rounded-xl shadow-2xl overflow-hidden flex flex-col md:flex-row items-center p-8 mb-6 relative"
      style={{ minHeight: 220 }}
    >
      <span className="absolute top-4 left-4 bg-blue-600 text-white text-xs font-bold px-3 py-1 rounded-full shadow">Current President</span>
      <div className="relative w-32 h-32 flex-shrink-0 mr-8">
        {!imageError ? (
          <>
            {imageLoading && (
              <div className="absolute inset-0 bg-gray-200 rounded-full animate-pulse" />
            )}
            <Image
              src={president.imageUrl}
              alt={president.name}
              fill
              className={`rounded-full object-cover ${imageLoading ? 'opacity-0' : 'opacity-100'} transition-opacity duration-300`}
              onError={() => setImageError(true)}
              onLoad={() => setImageLoading(false)}
              sizes="(max-width: 768px) 128px, 256px"
              priority
              quality={90}
            />
          </>
        ) : (
          <div className="w-full h-full rounded-full bg-gray-200 flex items-center justify-center">
            <span className="text-gray-500 text-2xl">{president.name.split(' ')[0][0]}{president.name.split(' ')[1][0]}</span>
          </div>
        )}
      </div>
      <div className="flex-1">
        <h2 className="text-2xl font-bold">{president.name}</h2>
        <p className="text-lg text-gray-600">{president.term}</p>
        <p className="text-md text-gray-500 mb-2">{president.party}</p>
        <div className="mt-2">
          <div className="flex items-center gap-2">
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-blue-600 h-2 rounded-full"
                style={{ width: `${president.acceptanceRate}%` }}
              />
            </div>
            <span className="text-sm font-medium">{president.acceptanceRate}%</span>
          </div>
          <div className="flex items-center justify-between mt-1">
            <p className="text-xs text-gray-500">Approval Rating</p>
            <p className="text-xs text-gray-500">Updated Weekly</p>
          </div>
        </div>
        <button
          onClick={onToggle}
          className="flex items-center gap-2 text-blue-600 hover:text-blue-800 transition-colors mt-4"
        >
          {isExpanded ? (
            <>
              <ChevronUp size={16} />
              <span>Show Less</span>
            </>
          ) : (
            <>
              <ChevronDown size={16} />
              <span>Show More</span>
            </>
          )}
        </button>
        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <p className="mt-4 text-gray-700">{president.biography}</p>
              <a
                href={president.wikiUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 mt-4 text-blue-600 hover:text-blue-800 transition-colors"
              >
                <span>Read more on Wikipedia</span>
                <ExternalLink size={14} />
              </a>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

function PresidentCard({ president, isExpanded, onToggle }: { president: President; isExpanded: boolean; onToggle: () => void }) {
  const cardRef = useRef<HTMLDivElement>(null);
  useScrollIntoViewWhenToggled(isExpanded, cardRef, { delayMs: 220 });

  return (
    <motion.div
      ref={cardRef}
      layout
      className="bg-white rounded-lg shadow-lg overflow-hidden"
    >
      <div className="p-6">
        <div className="flex items-center">
          <div className="flex-1">
            <h2 className="text-xl font-semibold">{president.name}</h2>
            <p className="text-gray-600">{president.term}</p>
            <p className="text-sm text-gray-500">{president.party}</p>
          </div>
        </div>

        <div className="mt-4">
          <button
            onClick={onToggle}
            className="flex items-center gap-2 text-blue-600 hover:text-blue-800 transition-colors"
          >
            {isExpanded ? (
              <>
                <ChevronUp size={16} />
                <span>Show Less</span>
              </>
            ) : (
              <>
                <ChevronDown size={16} />
                <span>Show More</span>
              </>
            )}
          </button>

          <AnimatePresence>
            {isExpanded && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden"
              >
                <p className="mt-4 text-gray-700">{president.biography}</p>
                <a
                  href={president.wikiUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 mt-4 text-blue-600 hover:text-blue-800 transition-colors"
                >
                  <span>Read more on Wikipedia</span>
                  <ExternalLink size={14} />
                </a>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
} 