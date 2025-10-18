"use client";

import { useEffect, useState } from 'react';

interface AnimatedSectionProps {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}

export function AnimatedSection({ children, delay = 0, className = "" }: AnimatedSectionProps) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsVisible(true);
    }, delay);

    return () => clearTimeout(timer);
  }, [delay]);

  return (
    <div 
      className={`transition-all duration-400 ease-out ${
        isVisible 
          ? 'transform scale-100 translate-y-0' 
          : 'transform scale-95 translate-y-2'
      } ${className}`}
    >
      {children}
    </div>
  );
}
