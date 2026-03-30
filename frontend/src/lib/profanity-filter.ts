// Profanity filter for usernames
// Common profanity words and patterns to filter

const profanityWords = [
  // Explicit words (common profanity)
  'fuck', 'shit', 'damn', 'bitch', 'asshole', 'bastard', 'cunt', 'dick', 'pussy',
  'cock', 'tits', 'boobs', 'whore', 'slut', 'nigger', 'nigga', 'fag', 'faggot',
  'retard', 'retarded', 'gay', 'lesbian', 'homo', 'tranny', 'dyke',
  
  // Variations and common misspellings
  'fuk', 'fuc', 'sh1t', 'sh!t', 'b1tch', 'b!tch', 'a$$', 'a55', 'a$$hole',
  'd1ck', 'd!ck', 'puss', 'puss1', 'wh0re', 'wh0r3', 'slu7', 'slu+',
  
  // Offensive terms
  'kys', 'kill yourself', 'kms', 'kill myself',
  
  // Common bypass attempts
  'f u c k', 'f-u-c-k', 'f.u.c.k', 's h i t', 's-h-i-t', 's.h.i.t',
];

// Additional patterns to check
const profanityPatterns = [
  /f+u+c+k+/i,
  /s+h+i+t+/i,
  /b+i+t+c+h+/i,
  /a+s+s+h+o+l+e+/i,
  /d+i+c+k+/i,
  /p+u+s+s+y+/i,
  /n+i+g+(e|a)+r+/i,
];

/**
 * Checks if a username contains profanity
 * @param username - The username to check
 * @returns true if the username contains profanity, false otherwise
 */
export function containsProfanity(username: string): boolean {
  if (!username || typeof username !== 'string') {
    return false;
  }

  const normalized = username.toLowerCase().trim();
  
  // Check against profanity word list
  for (const word of profanityWords) {
    // Check if the word appears as a whole word or as part of the username
    if (normalized.includes(word.toLowerCase())) {
      return true;
    }
  }
  
  // Check against profanity patterns
  for (const pattern of profanityPatterns) {
    if (pattern.test(normalized)) {
      return true;
    }
  }
  
  return false;
}

/**
 * Validates a username for guest joining
 * @param username - The username to validate
 * @returns An object with isValid boolean and error message if invalid
 */
export function validateGuestUsername(username: string): { isValid: boolean; error?: string } {
  if (!username || typeof username !== 'string') {
    return { isValid: false, error: 'Username is required' };
  }

  const trimmed = username.trim();
  
  // Check length
  if (trimmed.length < 2) {
    return { isValid: false, error: 'Username must be at least 2 characters long' };
  }
  
  if (trimmed.length > 30) {
    return { isValid: false, error: 'Username must be 30 characters or less' };
  }
  
  // Check for profanity
  if (containsProfanity(trimmed)) {
    return { isValid: false, error: 'Username contains inappropriate language. Please choose a different username.' };
  }
  
  // Check for only whitespace
  if (trimmed.length === 0) {
    return { isValid: false, error: 'Username cannot be empty' };
  }
  
  // Check for only special characters (must have at least one letter or number)
  if (!/[a-zA-Z0-9]/.test(trimmed)) {
    return { isValid: false, error: 'Username must contain at least one letter or number' };
  }
  
  return { isValid: true };
}







