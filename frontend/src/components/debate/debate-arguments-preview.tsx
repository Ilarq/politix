'use client';

import { useMemo, useState, useEffect, useCallback, useRef, useLayoutEffect } from 'react';
import { scrollIntoViewComfortably } from '@/lib/scroll-into-view';
import { motion } from 'framer-motion';
import { MessageSquarePlus, Inbox, ChevronDown, Flag, Trash2 } from 'lucide-react';
import { useUser } from '@clerk/nextjs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { iconActionMuted } from '@/lib/icon-action-classes';
import { useAuthSafe, useClerkSafe } from '@/hooks/use-auth-safe';
import { useUserPreferences } from '@/hooks/use-user-preferences';
import { PoliticalAffiliationBadge } from '@/components/ui/political-affiliation-badge';
import { AFFILIATION_PREFS_PENDING } from '@/lib/comment-political-affiliation';
import { formatTimeAgo, safeRender } from '@/lib/utils';
import { handleTextareaEnterSubmit, isPlainEnter } from '@/lib/keyboard-submit';
import { SignInPrompt } from '@/components/ui/signin-prompt';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { VoteUpIcon, VoteDownIcon } from '@/components/ui/vote-triangle-icons';

/** ~1 line at card width; offer expand when text likely wraps past one line */
const EXPAND_THRESHOLD_CHARS = 52;
/** Same slide timing as the “Create submission” panel (grid-template-rows) */
const SUBMISSION_SLIDE_CLASS =
  'grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none';

export type DebateArgument = {
  id: string;
  title: string;
  description: string;
  authorName: string;
  affiliation: string;
  upvotes: number;
  downvotes: number;
  createdAt: string;
  /** Clerk user ids (client-only; persisted with submission) */
  upvoterIds?: string[];
  downvoterIds?: string[];
  /** Author’s Clerk id when submitted while signed in (for delete ownership) */
  authorUserId?: string;
};

function shouldOfferExpand(description: string): boolean {
  if (description.includes('\n')) return true;
  if (description.trim().length > EXPAND_THRESHOLD_CHARS) return true;
  return false;
}

export function DebateArgumentsPreview() {
  const { user } = useUser();
  const { isSignedIn, isLoaded, getToken } = useAuthSafe();
  const { openSignIn } = useClerkSafe();
  const { getPreference, affiliationPrefsPending } = useUserPreferences();

  const [sortBy, setSortBy] = useState<'upvotes' | 'recent'>('upvotes');
  const [submissions, setSubmissions] = useState<DebateArgument[]>([]);
  const [isLoadingSubmissions, setIsLoadingSubmissions] = useState(true);
  const [submissionsError, setSubmissionsError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [submitOpen, setSubmitOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  /** Expanded argument body (full description) */
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const argumentCardRefs = useRef<Map<string, HTMLLIElement>>(new Map());
  const pendingArgumentScrollRef = useRef<string | null>(null);
  const [voteFlash, setVoteFlash] = useState<{ id: string; dir: 'up' | 'down' } | null>(null);
  const [showVoteSignIn, setShowVoteSignIn] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const fetchSubmissions = useCallback(async () => {
    try {
      setIsLoadingSubmissions(true);
      setSubmissionsError(null);
      const response = await fetch('/api/debate/arguments');
      const data = (await response.json().catch(() => ({}))) as {
        submissions?: DebateArgument[];
        error?: string;
        code?: string;
      };
      if (!response.ok) {
        const msg =
          typeof data.error === 'string' && data.error.length > 0
            ? data.error
            : `Failed to load submissions (${response.status})`;
        setSubmissionsError(msg);
        setSubmissions([]);
        return;
      }
      setSubmissions(Array.isArray(data.submissions) ? data.submissions : []);
    } catch (err) {
      console.error('Failed to fetch debate submissions', err);
      setSubmissionsError('Could not load submissions. Check your connection and try again.');
      setSubmissions([]);
    } finally {
      setIsLoadingSubmissions(false);
    }
  }, []);

  useEffect(() => {
    void fetchSubmissions();
  }, [fetchSubmissions]);

  // Keep community submissions fresh for users already on the page.
  useEffect(() => {
    const interval = setInterval(() => {
      void fetchSubmissions();
    }, 10000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void fetchSubmissions();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [fetchSubmissions]);

  const sorted = useMemo(() => {
    const copy = [...submissions];
    if (sortBy === 'upvotes') {
      copy.sort((a, b) => b.upvotes - a.upvotes);
    } else {
      copy.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }
    return copy;
  }, [submissions, sortBy]);

  const resetForm = useCallback(() => {
    setTitle('');
    setDescription('');
  }, []);

  const handleToggleSubmit = () => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      const url = typeof window !== 'undefined' ? `${window.location.origin}/debate` : '/debate';
      openSignIn({ redirectUrl: url });
      return;
    }
    setSubmitOpen((open) => {
      if (open) {
        resetForm();
        return false;
      }
      resetForm();
      return true;
    });
  };

  const handleSubmitArgument = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    const t = title.trim();
    const d = description.trim();
    if (!t || !d || !user) return;
    if (!isSignedIn) return;

    const displayName =
      user.username ||
      [user.firstName, user.lastName].filter(Boolean).join(' ') ||
      user.primaryEmailAddress?.emailAddress ||
      'Member';

    /** Same source as Settings / discussions (Supabase user_preferences), not the stub political-affiliation API */
    const authorAffiliation = getPreference('politicalAffiliation', 'Not Affiliated') || 'Not Affiliated';

    try {
      let token: string | null = await getToken();
      if (!token) {
        token = await getToken({ skipCache: true });
      }
      const response = await fetch('/api/debate/arguments', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          title: t,
          description: d,
          affiliation: authorAffiliation,
          authorName: displayName,
        }),
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        const msg =
          typeof data.error === 'string' && data.error.length > 0
            ? data.error
            : `Failed to create submission (${response.status})`;
        throw new Error(msg);
      }

      setSubmitOpen(false);
      resetForm();
      await fetchSubmissions();
    } catch (err) {
      console.error('Failed to create debate submission', err);
      setSubmitError(err instanceof Error ? err.message : 'Could not create submission.');
    }
  };

  const toggleExpanded = (id: string) => {
    pendingArgumentScrollRef.current = id;
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  useLayoutEffect(() => {
    const id = pendingArgumentScrollRef.current;
    if (!id) return;
    pendingArgumentScrollRef.current = null;
    const el = argumentCardRefs.current.get(id);
    scrollIntoViewComfortably(el, { delayMs: 120, block: 'nearest' });
  }, [expandedIds]);

  const confirmDeleteSubmission = useCallback(() => {
    const id = deleteTargetId;
    if (!id) return;

    // Optimistic UI so the modal feels instant.
    setDeleteTargetId(null);
    setSubmissions((prev) => prev.filter((a) => a.id !== id));
    setExpandedIds((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });

    void (async () => {
      try {
        if (!isSignedIn || !user?.id) return;
        let token: string | null = await getToken();
        if (!token) token = await getToken({ skipCache: true });
        const response = await fetch(`/api/debate/arguments/${id}`, {
          method: 'DELETE',
          credentials: 'include',
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        });

        if (!response.ok) {
          throw new Error(`Failed to delete submission (${response.status})`);
        }

        await fetchSubmissions();
      } catch (err) {
        console.error('Failed to delete debate submission', err);
        // Re-sync in case optimistic update drifted.
        await fetchSubmissions();
      }
    })();
  }, [deleteTargetId, fetchSubmissions, getToken, isSignedIn, user?.id]);

  const handleDebateVote = useCallback(
    (argumentId: string, value: 1 | -1) => {
      if (!isLoaded) return;
      if (!isSignedIn || !user?.id) {
        setShowVoteSignIn(true);
        return;
      }
      setVoteFlash({ id: argumentId, dir: value === 1 ? 'up' : 'down' });
      setTimeout(() => setVoteFlash((f) => (f?.id === argumentId ? null : f)), 200);

      void (async () => {
        try {
          let token: string | null = await getToken();
          if (!token) token = await getToken({ skipCache: true });
          const response = await fetch(`/api/debate/arguments/${argumentId}/vote`, {
            method: 'POST',
            credentials: 'include',
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({ value }),
          });

          if (!response.ok) {
            throw new Error(`Failed to vote (${response.status})`);
          }

          await fetchSubmissions();
        } catch (err) {
          console.error('Failed to vote on debate submission', err);
          await fetchSubmissions();
        }
      })();
    },
    [fetchSubmissions, getToken, isLoaded, isSignedIn, user?.id]
  );

  const outlineCtaClass =
    'gap-2 font-medium border border-input bg-background text-neutral-900 hover:bg-accent hover:text-accent-foreground dark:text-foreground';

  return (
    <section
      className="w-full max-w-6xl mx-auto px-4 py-10"
      aria-labelledby="debate-arguments-heading"
    >
      <div className="rounded-lg border border-border bg-card text-card-foreground shadow-sm overflow-hidden">
        <div className="border-b border-border bg-muted/30">
          <div className="p-6 sm:p-8">
            <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-center lg:gap-8">
              <div className="text-center lg:text-left min-w-0 lg:min-w-0">
                <h2
                  id="debate-arguments-heading"
                  className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground"
                >
                  Get involved in the debate
                </h2>
                <p className="mt-2 text-muted-foreground max-w-2xl mx-auto lg:mx-0 text-sm sm:text-base">
                  Share your perspective, or browse what others submit here. Top ideas can feed future live debates.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="md"
                className={cn(
                  outlineCtaClass,
                  'h-10 w-full shrink-0 justify-center whitespace-nowrap self-center lg:w-full'
                )}
                onClick={handleToggleSubmit}
                aria-expanded={submitOpen}
                aria-controls="debate-submission-panel"
              >
                <MessageSquarePlus className="h-4 w-4 shrink-0" aria-hidden />
                {submitOpen ? 'Hide form' : 'Create submission'}
                <ChevronDown
                  className={cn('h-4 w-4 shrink-0 transition-transform duration-300', submitOpen && 'rotate-180')}
                  aria-hidden
                />
              </Button>
            </div>
          </div>

          {/* Slides open under the intro; grid row animation — full width inside card */}
          <div
            className={cn(
              'grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none',
              submitOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
            )}
          >
            <div className="min-h-0 overflow-hidden">
              <div
                id="debate-submission-panel"
                className="w-full border-t border-gray-200 bg-gray-50/80 px-6 py-6 sm:px-8 sm:py-6 dark:border-border dark:bg-muted/15"
              >
                {/* Nested card — matches Discussions &quot;Start a Discussion&quot; */}
                <div className="rounded-lg border border-gray-200 bg-white p-6 shadow-none dark:border-border dark:bg-card">
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <h3 className="text-lg font-semibold text-foreground">New submission</h3>
                  </div>
                  <p className="text-sm text-gray-600 dark:text-muted-foreground mb-4">
                    Your post will show up in Community submissions below.
                  </p>
                  {submitError && (
                    <div
                      role="alert"
                      className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-100"
                    >
                      {submitError}
                    </div>
                  )}
                  <form onSubmit={handleSubmitArgument} className="space-y-4 w-full">
                    <div>
                      <label htmlFor="debate-arg-title" className="sr-only">
                        Headline
                      </label>
                      <input
                        id="debate-arg-title"
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (!isPlainEnter(e)) return;
                          e.preventDefault();
                          e.currentTarget.form?.requestSubmit();
                        }}
                        placeholder="Headline (required)"
                        maxLength={200}
                        required
                        autoComplete="off"
                        className="w-full p-3 border border-gray-300 rounded-lg bg-white text-foreground placeholder:text-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:border-border dark:bg-background dark:placeholder:text-muted-foreground"
                      />
                    </div>
                    <div>
                      <label htmlFor="debate-arg-desc" className="sr-only">
                        Argument
                      </label>
                      <textarea
                        id="debate-arg-desc"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        onKeyDown={(e) => handleTextareaEnterSubmit(e)}
                        placeholder="Share your argument with the community..."
                        rows={4}
                        required
                        className="w-full p-3 border border-gray-300 rounded-lg bg-white text-foreground placeholder:text-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-y dark:border-border dark:bg-background dark:placeholder:text-muted-foreground min-h-[100px]"
                      />
                    </div>
                    <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 pt-1">
                      <button
                        type="button"
                        className="text-sm text-gray-600 hover:text-gray-900 py-2 sm:py-0 sm:mr-2 dark:text-muted-foreground dark:hover:text-foreground"
                        onClick={() => {
                          resetForm();
                          setSubmitOpen(false);
                        }}
                      >
                        Cancel
                      </button>
                      <Button
                        type="submit"
                        variant="submit"
                        size="md"
                        disabled={!title.trim() || !description.trim()}
                        className="w-full sm:w-auto px-4 py-2 h-auto min-h-10 rounded-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Post submission
                      </Button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide shrink-0">
              Community submissions
            </h3>
            <div className="flex items-center gap-2 justify-end sm:justify-start w-full sm:w-auto">
              <span id="argument-sort-label" className="text-sm text-muted-foreground whitespace-nowrap">
                Sort by
              </span>
              <Select value={sortBy} onValueChange={(v) => setSortBy(v as 'upvotes' | 'recent')}>
                <SelectTrigger
                  className="w-[180px] h-10 text-neutral-900 dark:text-foreground"
                  aria-labelledby="argument-sort-label"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="upvotes">Most upvotes</SelectItem>
                  <SelectItem value="recent">Most recent</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {submissionsError && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-100"
            >
              <p className="font-medium">Couldn’t load community submissions</p>
              <p className="mt-1 text-red-800/90 dark:text-red-200/90">{submissionsError}</p>
              <button
                type="button"
                onClick={() => void fetchSubmissions()}
                className="mt-2 text-sm font-medium underline underline-offset-2 hover:no-underline"
              >
                Try again
              </button>
            </div>
          )}

          {isLoadingSubmissions ? (
            <div
              className="rounded-lg border border-dashed border-border bg-muted/30 px-6 py-12 text-center"
              role="status"
            >
              <Inbox className="mx-auto h-10 w-10 text-muted-foreground/70 mb-3" aria-hidden />
              <p className="text-sm font-medium text-foreground">Loading submissions...</p>
              <p className="mt-1 text-sm text-muted-foreground max-w-md mx-auto">One moment.</p>
            </div>
          ) : sorted.length === 0 ? (
            <div
              className="rounded-lg border border-dashed border-border bg-muted/30 px-6 py-12 text-center"
              role="status"
            >
              <Inbox className="mx-auto h-10 w-10 text-muted-foreground/70 mb-3" aria-hidden />
              <p className="text-sm font-medium text-foreground">No submissions yet</p>
              <p className="mt-1 text-sm text-muted-foreground max-w-md mx-auto">
                Be the first to share an opinion.
              </p>
            </div>
          ) : (
            <ul className="space-y-4" role="list">
              {sorted.map((item) => {
                const expanded = !!expandedIds[item.id];
                const canExpand = shouldOfferExpand(item.description);
                const myNameVariants = user
                  ? [
                      user.username,
                      [user.firstName, user.lastName].filter(Boolean).join(' '),
                      user.primaryEmailAddress?.emailAddress,
                    ].filter(Boolean) as string[]
                  : [];
                const isMine =
                  (!!user?.id && item.authorUserId === user.id) ||
                  (!item.authorUserId && myNameVariants.some((n) => n && item.authorName === n));
                const affiliationToShow = isMine
                  ? affiliationPrefsPending
                    ? AFFILIATION_PREFS_PENDING
                    : getPreference('politicalAffiliation', 'Not Affiliated') || 'Not Affiliated'
                  : item.affiliation;
                const isUpvoted = !!(user?.id && (item.upvoterIds ?? []).includes(user.id));
                const isDownvoted = !!(user?.id && (item.downvoterIds ?? []).includes(user.id));
                const flashUp = voteFlash?.id === item.id && voteFlash.dir === 'up';
                const flashDown = voteFlash?.id === item.id && voteFlash.dir === 'down';

                return (
                  <li
                    key={item.id}
                    ref={(el) => {
                      if (el) argumentCardRefs.current.set(item.id, el);
                      else argumentCardRefs.current.delete(item.id);
                    }}
                    className="relative rounded-lg border border-gray-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md dark:border-border dark:bg-card"
                  >
                    <div className="mb-3 flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <h4
                          className={cn(
                            'text-lg font-semibold text-gray-900 dark:text-foreground',
                            !(canExpand && expanded) && 'line-clamp-1'
                          )}
                          title={item.title}
                        >
                          {safeRender(item.title)}
                        </h4>
                      </div>
                      {isSignedIn && (
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              const params = new URLSearchParams({
                                username: item.authorName,
                                title: item.title,
                                content: item.description,
                                type: 'debate_submission',
                                returnTo: '/debate',
                              });
                              window.location.href = `/report?${params.toString()}`;
                            }}
                            className={cn('rounded p-1 transition-colors', iconActionMuted)}
                            aria-label="Report submission"
                          >
                            <Flag size={16} />
                          </button>
                          {isMine && (
                            <button
                              type="button"
                              onClick={() => setDeleteTargetId(item.id)}
                              className={cn('rounded p-1 transition-colors', iconActionMuted)}
                              aria-label="Delete submission"
                            >
                              <Trash2 size={16} />
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    <p className="mb-3 text-sm text-gray-500 dark:text-muted-foreground">
                      <span>Submitted by </span>
                      <span>{safeRender(item.authorName)}</span>
                      <PoliticalAffiliationBadge
                        affiliation={affiliationToShow}
                        className="mx-0 ml-1.5 align-middle"
                      />
                      <span className="ml-2">• {formatTimeAgo(item.createdAt)}</span>
                    </p>

                    {canExpand ? (
                      <div
                        className={cn(
                          'relative mb-4',
                          !expanded && 'min-h-[1.75rem]'
                        )}
                      >
                        {/* Full body: slides open like the submission form (0fr → 1fr) */}
                        <div
                          className={cn(
                            SUBMISSION_SLIDE_CLASS,
                            expanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                          )}
                        >
                          <div className="min-h-0 overflow-hidden">
                            <p className="text-sm leading-relaxed text-gray-700 break-words whitespace-pre-wrap dark:text-foreground">
                              {item.description}
                            </p>
                          </div>
                        </div>
                        {/* One-line preview while collapsed (grid row is 0fr; full text is hidden) */}
                        {!expanded && (
                          <div
                            className="pointer-events-none absolute inset-x-0 top-0 z-10 bg-white dark:bg-card"
                            aria-hidden
                          >
                            <p className="line-clamp-1 text-sm leading-relaxed text-gray-700 break-words dark:text-foreground">
                              {item.description}
                            </p>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="mb-4">
                        <p className="text-sm leading-relaxed text-gray-700 break-words whitespace-pre-wrap dark:text-foreground">
                          {item.description}
                        </p>
                      </div>
                    )}

                    <div
                      className={cn(
                        'flex flex-col gap-3 sm:flex-row sm:items-center',
                        canExpand && 'sm:justify-between'
                      )}
                    >
                      <div className="flex flex-wrap items-center gap-1 text-sm">
                        <div className="flex items-center gap-1">
                          <motion.button
                            type="button"
                            onClick={() => handleDebateVote(item.id, 1)}
                            animate={{ scale: flashUp ? 1.1 : 1 }}
                            transition={{ scale: { duration: 0.1 } }}
                            className={cn(
                              'flex cursor-pointer items-center gap-1 rounded p-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                              isUpvoted
                                ? 'text-green-600 dark:text-green-500'
                                : 'text-gray-600 hover:text-green-600 dark:text-muted-foreground dark:hover:text-green-500'
                            )}
                            aria-pressed={isUpvoted}
                            aria-label={isUpvoted ? 'Remove upvote' : 'Upvote'}
                          >
                            <VoteUpIcon className="h-3.5 w-3.5 shrink-0" />
                            <span className="min-w-[1.25rem] text-xs font-medium tabular-nums">{item.upvotes}</span>
                          </motion.button>
                          <motion.button
                            type="button"
                            onClick={() => handleDebateVote(item.id, -1)}
                            animate={{ scale: flashDown ? 1.1 : 1 }}
                            transition={{ scale: { duration: 0.1 } }}
                            className={cn(
                              'flex cursor-pointer items-center gap-1 rounded p-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                              isDownvoted
                                ? 'text-red-600 dark:text-red-500'
                                : 'text-gray-600 hover:text-red-600 dark:text-muted-foreground dark:hover:text-red-500'
                            )}
                            aria-pressed={isDownvoted}
                            aria-label={isDownvoted ? 'Remove downvote' : 'Downvote'}
                          >
                            <VoteDownIcon className="h-3.5 w-3.5 shrink-0" />
                            <span className="min-w-[1.25rem] text-xs font-medium tabular-nums">{item.downvotes}</span>
                          </motion.button>
                        </div>
                      </div>
                      {canExpand && (
                        <button
                          type="button"
                          onClick={() => toggleExpanded(item.id)}
                          className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 sm:w-auto"
                          aria-expanded={expanded}
                        >
                          {expanded ? 'Show less' : 'Read Submission →'}
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <SignInPrompt action="vote" isOpen={showVoteSignIn} onClose={() => setShowVoteSignIn(false)} />

      <ConfirmationModal
        isOpen={deleteTargetId !== null}
        onClose={() => setDeleteTargetId(null)}
        onConfirm={confirmDeleteSubmission}
        title="Delete submission"
        message="This removes your submission from community submissions. This cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        variant="danger"
      />
    </section>
  );
}
