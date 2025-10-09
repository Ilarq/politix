"use client";

import { useEffect } from 'react';

/**
 * AriaBlocker - Completely blocks ARIA violations by preventing aria-hidden on focused elements
 * 
 * This component takes the most aggressive approach by:
 * 1. Completely removing aria-hidden from any element that contains focused elements
 * 2. Using a continuous loop to ensure violations never occur
 * 3. Providing immediate, permanent fixes
 */
export function AriaBlocker() {
  useEffect(() => {
    let animationFrameId: number;
    
    const blockAriaViolations = () => {
      // Find all elements with aria-hidden="true"
      const ariaHiddenElements = document.querySelectorAll('[aria-hidden="true"]');
      
      ariaHiddenElements.forEach((element) => {
        // Check if this element contains any focused elements
        const focusedElement = element.querySelector(':focus');
        
        if (focusedElement) {
          // This element has aria-hidden="true" but contains a focused element
          console.log('ARIA BLOCKER: Removing aria-hidden from element with focused child');
          element.removeAttribute('aria-hidden');
          element.setAttribute('aria-hidden', 'false');
          
          // Mark this element to prevent future violations
          element.setAttribute('data-aria-blocked', 'true');
        }
        
        // Also check for elements that might receive focus soon
        const focusableElements = element.querySelectorAll(
          'button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])'
        );
        
        if (focusableElements.length > 0) {
          // Add a permanent class to mark this element
          element.classList.add('has-focusable-children');
          
          // Set up a more aggressive focus management
          if (!(element as any)._ariaBlockerApplied) {
            const handleAnyFocus = () => {
              element.removeAttribute('aria-hidden');
              element.setAttribute('aria-hidden', 'false');
              element.setAttribute('data-aria-blocked', 'true');
              console.log('ARIA BLOCKER: Focus detected, permanently removing aria-hidden');
            };
            
            // Add focus listeners to all focusable elements
            focusableElements.forEach((focusableElement) => {
              focusableElement.addEventListener('focus', handleAnyFocus);
              focusableElement.addEventListener('focusin', handleAnyFocus);
            });
            
            // Also listen on the element itself
            element.addEventListener('focusin', handleAnyFocus);
            
            // Mark as applied
            (element as any)._ariaBlockerApplied = true;
            (element as any)._ariaBlockerCleanup = () => {
              focusableElements.forEach((focusableElement) => {
                focusableElement.removeEventListener('focus', handleAnyFocus);
                focusableElement.removeEventListener('focusin', handleAnyFocus);
              });
              element.removeEventListener('focusin', handleAnyFocus);
            };
          }
        }
      });
      
      // Schedule next check
      animationFrameId = requestAnimationFrame(blockAriaViolations);
    };
    
    // Start the blocking loop
    blockAriaViolations();
    
    // Set up MutationObserver for new elements
    const observer = new MutationObserver(() => {
      // Reset the animation frame to check new elements
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
      blockAriaViolations();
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
      
      // Clean up event listeners
      const elementsWithCleanup = document.querySelectorAll('[data-aria-blocker-cleanup]');
      elementsWithCleanup.forEach((element) => {
        if ((element as any)._ariaBlockerCleanup) {
          (element as any)._ariaBlockerCleanup();
        }
      });
    };
  }, []);

  return null;
}
