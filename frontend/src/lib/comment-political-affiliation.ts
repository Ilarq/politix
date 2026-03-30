/**
 * Sentinel returned when the viewer is the author but Supabase prefs are not loaded yet.
 * {@link PoliticalAffiliationBadge} renders a loading chip instead of "Unaffiliated".
 */
export const AFFILIATION_PREFS_PENDING = '__politix_affiliation_prefs_pending__';

/**
 * Resolve political affiliation for a comment/question row (stored author string, API fields, or current user's prefs).
 */
export function getCommentPoliticalAffiliation(
  comment: any,
  currentUser: any,
  getPreference: (key: string, defaultValue?: string) => string,
  affiliationPrefsPending = false
): string | null {
  if (comment.author && typeof comment.author === 'string' && comment.author.includes('|')) {
    const parts = comment.author.split('|');
    const politicalAffiliation = parts[1]?.trim();
    if (
      politicalAffiliation &&
      politicalAffiliation !== 'none' &&
      politicalAffiliation !== 'Not Affiliated' &&
      politicalAffiliation !== ''
    ) {
      return politicalAffiliation;
    }
  }

  if (
    comment.politicalAffiliation &&
    comment.politicalAffiliation !== 'Not Affiliated' &&
    comment.politicalAffiliation !== 'none' &&
    comment.politicalAffiliation !== ''
  ) {
    return comment.politicalAffiliation;
  }

  if (
    comment.user?.politicalAffiliation &&
    comment.user.politicalAffiliation !== 'Not Affiliated' &&
    comment.user.politicalAffiliation !== 'none'
  ) {
    return comment.user.politicalAffiliation;
  }

  if (currentUser && comment.author) {
    const cleanAuthor = comment.author.split('|')[0];
    const currentUsername =
      currentUser.username ||
      (currentUser.firstName && currentUser.lastName
        ? `${currentUser.firstName} ${currentUser.lastName}`
        : '') ||
      currentUser.firstName ||
      (currentUser.emailAddresses?.[0]?.emailAddress
        ? currentUser.emailAddresses[0].emailAddress.split('@')[0]
        : '');

    if (
      cleanAuthor === currentUsername ||
      comment.author === currentUsername ||
      comment.author.startsWith(`${currentUsername}|`)
    ) {
      if (affiliationPrefsPending) {
        return AFFILIATION_PREFS_PENDING;
      }
      const savedAffiliation = getPreference('politicalAffiliation', 'Not Affiliated');
      if (
        savedAffiliation &&
        savedAffiliation !== 'Not Affiliated' &&
        savedAffiliation !== 'none'
      ) {
        return savedAffiliation;
      }
    }
  }

  return null;
}
