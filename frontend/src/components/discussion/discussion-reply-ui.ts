/**
 * Shared classes for reply composers and thread UI across discussion detail,
 * discussions list, news cards, and article modal — keep visual cohesion.
 */
export const discussionReplyComposerClass =
  'rounded-lg border border-gray-200 bg-gray-50 p-4 dark:border-border dark:bg-muted/30';

export const discussionReplyTextareaClass =
  'w-full rounded-lg border border-gray-300 bg-white p-3 text-sm text-gray-900 placeholder:text-muted-foreground resize-none focus:border-transparent focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-input dark:bg-background dark:text-foreground';

/** Primary actions row: Cancel + Post Reply aligned end (same order everywhere) */
export const discussionReplyFormActionsClass = 'flex justify-end gap-2 mt-3';

export const discussionReplyCancelButtonClass =
  'rounded-md px-4 py-2 text-sm text-gray-600 transition-colors hover:text-gray-800 dark:text-muted-foreground dark:hover:text-foreground';

export const discussionMainReplyComposerClass = 'mb-6 ' + discussionReplyComposerClass;

/** Vertical thread line for nested reply stacks */
export const discussionNestedThreadIndentClass =
  'mt-4 ml-6 border-l-2 border-gray-200 pl-4 sm:ml-8 dark:border-border';

/** Single nested reply row — no extra left border here; the collapsible thread line in discussion detail is the only vertical rule. */
export const discussionReplyThreadRowClass = 'py-3';

/** “replied to” + parent name — parent has no badge; same tone as the label */
export const repliedToRowClass =
  'text-xs text-gray-500 inline-flex flex-wrap items-center gap-1 dark:text-muted-foreground';
