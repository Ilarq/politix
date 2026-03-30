import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDate(date: Date): string {
  // Check if date is null or undefined
  if (!date) {
    return 'Unknown date'
  }
  
  const dateObj = typeof date === 'string' ? new Date(date) : date
  
  // Check if the date is valid
  if (isNaN(dateObj.getTime())) {
    return 'Unknown date'
  }
  
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(dateObj)
}

export function formatTimeAgo(date: Date | string): string {
  // Check if date is null or undefined
  if (!date) {
    return 'Unknown date'
  }
  
  const now = new Date()
  const dateObj = typeof date === 'string' ? new Date(date) : date
  
  // Check if the date is valid
  if (isNaN(dateObj.getTime())) {
    return 'Unknown date'
  }
  
  const diffInSeconds = Math.floor((now.getTime() - dateObj.getTime()) / 1000)

  if (diffInSeconds < 60) {
    return 'just now'
  }

  const diffInMinutes = Math.floor(diffInSeconds / 60)
  if (diffInMinutes < 60) {
    return `${diffInMinutes}m ago`
  }

  const diffInHours = Math.floor(diffInMinutes / 60)
  if (diffInHours < 24) {
    return `${diffInHours}h ago`
  }

  const diffInDays = Math.floor(diffInHours / 24)
  if (diffInDays < 7) {
    return `${diffInDays}d ago`
  }

  const diffInWeeks = Math.floor(diffInDays / 7)
  if (diffInWeeks < 4) {
    return `${diffInWeeks}w ago`
  }

  // If we're showing months, ensure we're at least 30 days (1 month)
  // This prevents showing "0mo ago" for items between 28-29 days
  if (diffInDays < 30) {
    // Still show as weeks if less than 30 days
    return `${diffInWeeks}w ago`
  }

  const diffInMonths = Math.floor(diffInDays / 30)
  // Ensure months start at 1, not 0 (for edge cases)
  if (diffInMonths < 12) {
    return `${Math.max(1, diffInMonths)}mo ago`
  }

  const diffInYears = Math.floor(diffInDays / 365)
  // Ensure years start at 1, not 0 (for edge cases)
  return `${Math.max(1, diffInYears)}y ago`
}

// Safe render function to prevent React error #31
export function safeRender(value: any): string {
  if (value === null || value === undefined) {
    return ''
  }
  
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return String(value)
  }
  
  if (typeof value === 'object') {
    // Handle Date objects
    if (value instanceof Date) {
      return value.toISOString()
    }
    
    // Handle arrays
    if (Array.isArray(value)) {
      return value.map(safeRender).join(', ')
    }
    
    // For other objects, try to extract meaningful data
    if (value.name) return String(value.name)
    if (value.title) return String(value.title)
    if (value.id) return String(value.id)
    if (value.username) return String(value.username)
    if (value.email) return String(value.email)
    
    // Last resort: JSON stringify with error handling
    try {
      return JSON.stringify(value)
    } catch {
      return '[Object]'
    }
  }
  
  return String(value)
}

// Capitalize first letter of each word for author names (e.g., "fox sports" -> "Fox Sports")
export function capitalizeAuthorName(name: string | null | undefined): string {
  if (!name) return '';
  
  const str = String(name);
  return str
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
} 