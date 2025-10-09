"use client";

import { useEffect } from 'react';

/**
 * ClerkModalFix - Fixes ARIA accessibility issues with all modals and elements
 * 
 * This component addresses the common issue where elements have aria-hidden="true" 
 * but contain focusable elements, violating accessibility guidelines.
 */
export function ClerkModalFix() {
  useEffect(() => {
    const fixAllAriaHiddenAccessibility = () => {
      // Find all elements with aria-hidden="true" that might contain focusable elements
      const ariaHiddenElements = document.querySelectorAll('[aria-hidden="true"]');
      
      ariaHiddenElements.forEach((element) => {
        // Check if this element contains any focusable elements
        const focusableElements = element.querySelectorAll(
          'button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])'
        );
        
        if (focusableElements.length > 0) {
          // This element has aria-hidden="true" but contains focusable elements
          console.warn('ARIA accessibility issue detected:', {
            element: element,
            focusableElements: focusableElements.length,
            classes: element.className
          });
          
          // Fix: Remove aria-hidden when any focusable element receives focus
          const handleFocusIn = () => {
            element.removeAttribute('aria-hidden');
            element.setAttribute('aria-hidden', 'false');
            console.log('Fixed ARIA: Removed aria-hidden from', element.className);
          };
          
          const handleFocusOut = (e: Event) => {
            const focusEvent = e as FocusEvent;
            // Only set aria-hidden if focus is moving outside the element
            if (!element.contains(focusEvent.relatedTarget as Node)) {
              // Add a longer delay and check if focus is still outside
              setTimeout(() => {
                // Double-check that no element within this container has focus
                const focusedElement = element.querySelector(':focus');
                if (!focusedElement) {
                  element.setAttribute('aria-hidden', 'true');
                  console.log('Restored ARIA: Set aria-hidden on', element.className);
                } else {
                  console.log('ARIA Fix: Focus still within element, keeping aria-hidden=false');
                }
              }, 200);
            }
          };
          
          // Add event listeners to all focusable elements
          focusableElements.forEach((focusableElement) => {
            focusableElement.addEventListener('focusin', handleFocusIn);
            focusableElement.addEventListener('focusout', handleFocusOut);
          });
          
          // Also add event listeners to the element itself for focus-within
          element.addEventListener('focusin', handleFocusIn);
          element.addEventListener('focusout', handleFocusOut);
          
          // Store cleanup function on the element
          (element as any)._ariaFixCleanup = () => {
            focusableElements.forEach((focusableElement) => {
              focusableElement.removeEventListener('focusin', handleFocusIn);
              focusableElement.removeEventListener('focusout', handleFocusOut);
            });
            element.removeEventListener('focusin', handleFocusIn);
            element.removeEventListener('focusout', handleFocusOut);
          };
        }
      });
    };

    // Run the fix immediately
    fixAllAriaHiddenAccessibility();

    // Set up a MutationObserver to watch for dynamically added elements
    const observer = new MutationObserver((mutations) => {
      let shouldRefix = false;
      
      mutations.forEach((mutation) => {
        if (mutation.type === 'childList') {
          mutation.addedNodes.forEach((node) => {
            if (node.nodeType === Node.ELEMENT_NODE) {
              const element = node as Element;
              // Check if the added element has aria-hidden or contains elements with aria-hidden
              if (element.hasAttribute('aria-hidden') || 
                  element.querySelector('[aria-hidden="true"]')) {
                shouldRefix = true;
              }
            }
          });
        } else if (mutation.type === 'attributes' && 
                   mutation.attributeName === 'aria-hidden') {
          shouldRefix = true;
        }
      });
      
      if (shouldRefix) {
        // Debounce the fix to prevent excessive calls
        setTimeout(fixAllAriaHiddenAccessibility, 50);
      }
    });

    // Start observing
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-hidden']
    });

    // Cleanup function
    return () => {
      observer.disconnect();
      
      // Clean up any stored cleanup functions
      const elementsWithCleanup = document.querySelectorAll('[data-aria-fix-cleanup]');
      elementsWithCleanup.forEach((element) => {
        if ((element as any)._ariaFixCleanup) {
          (element as any)._ariaFixCleanup();
        }
      });
    };
  }, []);

  return null; // This component doesn't render anything
}

/**
 * Alternative approach: Use the inert attribute when supported
 * This is a more modern approach that prevents focus entirely
 */
export function ClerkModalInertFix() {
  useEffect(() => {
    const fixWithInert = () => {
      const backdrops = document.querySelectorAll('.cl-modalBackdrop[aria-hidden="true"]');
      
      backdrops.forEach((backdrop) => {
        const modalContent = backdrop.querySelector('.cl-modalContent');
        
        if (modalContent && 'inert' in HTMLElement.prototype) {
          // Use inert attribute to prevent focus
          backdrop.setAttribute('inert', '');
          
          // Remove inert when modal should be interactive
          const handleModalOpen = () => {
            backdrop.removeAttribute('inert');
          };
          
          // Add inert back when modal is closed
          const handleModalClose = () => {
            backdrop.setAttribute('inert', '');
          };
          
          // Listen for modal state changes
          modalContent.addEventListener('focus', handleModalOpen);
          backdrop.addEventListener('click', handleModalClose);
          
          return () => {
            modalContent.removeEventListener('focus', handleModalOpen);
            backdrop.removeEventListener('click', handleModalClose);
          };
        }
      });
    };

    fixWithInert();

    const observer = new MutationObserver(fixWithInert);
    observer.observe(document.body, {
      childList: true,
      subtree: true
    });

    return () => observer.disconnect();
  }, []);

  return null;
}
