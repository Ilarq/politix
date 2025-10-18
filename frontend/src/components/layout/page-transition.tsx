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
    }, 50); // Very short delay for immediate bounce

    return () => clearTimeout(timer);
  }, [pathname, children]);

  return (
    <div 
      className={`transition-all duration-300 ease-out ${
        isTransitioning 
          ? 'transform scale-95 translate-y-1' 
          : 'transform scale-100 translate-y-0'
      }`}
    >
      {displayChildren}
    </div>
  );
}
