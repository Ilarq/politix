"use client";

import { useEffect } from 'react';

/**
 * AriaViolationPreventer - Actively prevents ARIA violations by managing aria-hidden attributes
 * 
 * This component takes a more aggressive approach by:
 * 1. Actively removing aria-hidden from elements when they contain focused elements
 * 2. Using requestAnimationFrame for smooth updates
 * 3. Providing immediate fixes without waiting for focus events
 */
export function AriaViolationPreventer() {
  useEffect(() => {
    let animationFrameId: number;
    
    const preventAriaViolations = () => {
      // Find all elements with aria-hidden="true"
      const ariaHiddenElements = document.querySelectorAll('[aria-hidden="true"]');
      
      ariaHiddenElements.forEach((element) => {
        // Check if this element contains any focused elements
        const focusedElement = element.querySelector(':focus');
        
        if (focusedElement) {
          // This element has aria-hidden="true" but contains a focused element
          console.log('Preventing ARIA violation: Removing aria-hidden from focused element container');
          element.removeAttribute('aria-hidden');
          element.setAttribute('aria-hidden', 'false');
        }
        
        // Also check for focusable elements that might receive focus
        const focusableElements = element.querySelectorAll(
          'button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])'
        );
        
        if (focusableElements.length > 0) {
          // Add a class to mark this element as having focusable children
          element.classList.add('has-focusable-children');
          
          // Set up focus event listeners if not already set up
          if (!(element as any)._ariaFixApplied) {
            const handleFocusIn = () => {
              element.removeAttribute('aria-hidden');
              element.setAttribute('aria-hidden', 'false');
              console.log('ARIA Fix: Removed aria-hidden on focus');
            };
            
            const handleFocusOut = (e: Event) => {
              const focusEvent = e as FocusEvent;
              // Only restore aria-hidden if focus is moving outside the element
              if (!element.contains(focusEvent.relatedTarget as Node)) {
                setTimeout(() => {
                  // Check if any child is still focused before restoring aria-hidden
                  const stillFocused = element.querySelector(':focus');
                  if (!stillFocused) {
                    // Additional check: make sure no element within has focus
                    const allFocusable = element.querySelectorAll('button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])');
                    let hasFocus = false;
                    allFocusable.forEach((el) => {
                      if (document.activeElement === el) {
                        hasFocus = true;
                      }
                    });
                    
                    if (!hasFocus) {
                      element.setAttribute('aria-hidden', 'true');
                      console.log('ARIA Fix: Restored aria-hidden on focus out');
                    } else {
                      console.log('ARIA Fix: Focus still present, keeping aria-hidden=false');
                    }
                  }
                }, 150);
              }
            };
            
            // Add event listeners to all focusable elements
            focusableElements.forEach((focusableElement) => {
              focusableElement.addEventListener('focusin', handleFocusIn);
              focusableElement.addEventListener('focusout', handleFocusOut);
            });
            
            // Mark as applied to prevent duplicate listeners
            (element as any)._ariaFixApplied = true;
            (element as any)._ariaFixCleanup = () => {
              focusableElements.forEach((focusableElement) => {
                focusableElement.removeEventListener('focusin', handleFocusIn);
                focusableElement.removeEventListener('focusout', handleFocusOut);
              });
            };
          }
        }
      });
      
      // Schedule next check
      animationFrameId = requestAnimationFrame(preventAriaViolations);
    };
    
    // Start the prevention loop
    preventAriaViolations();
    
    // Set up MutationObserver for new elements
    const observer = new MutationObserver(() => {
      // Reset the animation frame to check new elements
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
      preventAriaViolations();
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
      const elementsWithCleanup = document.querySelectorAll('[data-aria-fix-cleanup]');
      elementsWithCleanup.forEach((element) => {
        if ((element as any)._ariaFixCleanup) {
          (element as any)._ariaFixCleanup();
        }
      });
    };
  }, []);

  return null;
}
