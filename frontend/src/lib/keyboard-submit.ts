import * as React from 'react';

/** Enter without Shift (and not during IME composition). */
export function isPlainEnter(e: React.KeyboardEvent): boolean {
  if (e.key !== 'Enter' || e.shiftKey) return false;
  const ne = e.nativeEvent as KeyboardEvent;
  if (ne.isComposing) return false;
  return true;
}

/**
 * Textarea: Enter submits; Shift+Enter inserts a newline.
 * If the textarea is inside a `<form>`, submits that form (same as clicking primary submit).
 * Otherwise calls `onSubmit` when provided.
 */
export function handleTextareaEnterSubmit(
  e: React.KeyboardEvent<HTMLTextAreaElement>,
  onSubmit?: () => void
): void {
  if (!isPlainEnter(e)) return;
  const form = e.currentTarget.closest('form');
  if (form) {
    e.preventDefault();
    form.requestSubmit();
    return;
  }
  if (onSubmit) {
    e.preventDefault();
    onSubmit();
  }
}

/**
 * Single-line input: Enter submits parent form (browser usually does this; use when preventing defaults elsewhere).
 */
export function handleInputEnterSubmit(e: React.KeyboardEvent<HTMLInputElement>): void {
  if (!isPlainEnter(e)) return;
  const form = e.currentTarget.closest('form');
  if (!form) return;
  e.preventDefault();
  form.requestSubmit();
}
