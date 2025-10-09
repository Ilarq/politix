"use client";

import { useEffect } from 'react';

/**
 * AriaEliminator - Completely eliminates aria-hidden from problematic elements
 * 
 * This component takes the most direct approach by:
 * 1. Completely removing aria-hidden from any element that contains focusable elements
 * 2. Preventing the attribute from being set in the first place
 * 3. Using a more aggressive approach to stop violations at the source
 */
export function AriaEliminator() {
  useEffect(() => {
    let animationFrameId: number;
    
    const eliminateAriaViolations = () => {
      // Find all elements with aria-hidden="true"
      const ariaHiddenElements = document.querySelectorAll('[aria-hidden="true"]');
      
      ariaHiddenElements.forEach((element) => {
        // Check if this element contains any focusable elements
        const focusableElements = element.querySelectorAll(
          'button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])'
        );
        
        if (focusableElements.length > 0) {
          // This element has aria-hidden="true" but contains focusable elements
          console.log('ARIA ELIMINATOR: Removing aria-hidden from element with focusable children');
          
          // Completely remove the aria-hidden attribute
          element.removeAttribute('aria-hidden');
          
          // Mark this element to prevent future violations
          element.setAttribute('data-aria-eliminated', 'true');
          element.classList.add('aria-hidden-eliminated');
          
          // Set up a permanent fix for this element
          if (!(element as any)._ariaEliminated) {
            // Override any attempt to set aria-hidden on this element
            const originalSetAttribute = element.setAttribute;
            element.setAttribute = function(name: string, value: string) {
              if (name === 'aria-hidden' && value === 'true') {
                console.log('ARIA ELIMINATOR: Blocked attempt to set aria-hidden="true"');
                return; // Block the setting
              }
              return originalSetAttribute.call(this, name, value);
            };
            
            // Mark as eliminated
            (element as any)._ariaEliminated = true;
          }
        }
      });
      
      // Schedule next check
      animationFrameId = requestAnimationFrame(eliminateAriaViolations);
    };
    
    // Start the elimination loop
    eliminateAriaViolations();
    
    // Set up MutationObserver for new elements
    const observer = new MutationObserver(() => {
      // Reset the animation frame to check new elements
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
      eliminateAriaViolations();
    });
    
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-hidden']
    });
    
    // Cleanup
    return () => {
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
      observer.disconnect();
    };
  }, []);

  return null;
}
