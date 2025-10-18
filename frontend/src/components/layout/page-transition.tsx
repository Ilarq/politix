"use client";

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

interface PageTransitionProps {
  children: React.ReactNode;
}

export function PageTransition({ children }: PageTransitionProps) {
  const pathname = usePathname();
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [displayChildren, setDisplayChildren] = useState(children);

  useEffect(() => {
    // Start transition
    setIsTransitioning(true);
    
    // After a short delay, update the content and end transition
    const timer = setTimeout(() => {
      setDisplayChildren(children);
      setIsTransitioning(false);
    }, 100); // Shorter delay for smoother transition

    return () => clearTimeout(timer);
  }, [pathname, children]);

  return (
    <div 
      className={`transition-all duration-200 ease-out ${
        isTransitioning 
          ? 'opacity-0 transform scale-98' 
          : 'opacity-100 transform scale-100'
      }`}
    >
      {displayChildren}
    </div>
  );
}
