import { motion, AnimatePresence } from 'framer-motion'
import { formatTimeAgo } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { useVote } from '@/hooks/use-vote'
import { useAuth } from '@clerk/nextjs'
import toast from 'react-hot-toast'

interface NewsCardProps {
  title: string
  content: string
  source: string
  url: string
  publishedAt: string
  upvotes: number
  downvotes: number
  id?: string
}

export function NewsCard({
  title,
  content,
  source,
  url,
  publishedAt,
  upvotes: initialUpvotes,
  downvotes: initialDownvotes,
  id,
}: NewsCardProps) {
  const { isSignedIn } = useAuth()
  const { upvotes, downvotes, isVoting, handleVote } = useVote({
    initialUpvotes,
    initialDownvotes,
    postId: id || '',
  })

  const onVote = async (type: 'up' | 'down') => {
    if (!isSignedIn) {
      toast.error('Please sign in to vote')
      return
    }
    if (!id) return
    handleVote(type)
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card rounded-lg shadow-lg p-6 space-y-4"
    >
      <div className="flex items-start justify-between">
        <div className="space-y-2">
          <h3 className="text-xl font-semibold">{title}</h3>
          <p className="text-sm text-muted-foreground">
            {source} • {formatTimeAgo(new Date(publishedAt))}
          </p>
        </div>
        <div className="flex flex-col items-center space-y-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onVote('up')}
            disabled={isVoting}
            className="hover:bg-gray-100 dark:hover:bg-gray-150 transition-colors"
          >
            <AnimatePresence initial={false}>
              <motion.span
                key={upvotes}
                initial={{ y: 20, opacity: 0 }}
                animate={{ 
                  y: 0, 
                  opacity: 1,
                  color: '#000000'
                }}
                exit={{ y: -20, opacity: 0 }}
                transition={{ 
                  type: 'spring', 
                  stiffness: 300, 
                  damping: 20 
                }}
                className="inline-block min-w-[2ch]"
              >
                ↑ {upvotes}
              </motion.span>
            </AnimatePresence>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onVote('down')}
            disabled={isVoting}
            className="hover:bg-gray-100 dark:hover:bg-gray-150 transition-colors"
          >
            <AnimatePresence initial={false}>
              <motion.span
                key={downvotes}
                initial={{ y: 20, opacity: 0 }}
                animate={{ 
                  y: 0, 
                  opacity: 1,
                  color: '#000000'
                }}
                exit={{ y: -20, opacity: 0 }}
                transition={{ 
                  type: 'spring', 
                  stiffness: 300, 
                  damping: 20 
                }}
                className="inline-block min-w-[2ch]"
              >
                ↓ {downvotes}
              </motion.span>
            </AnimatePresence>
          </Button>
        </div>
      </div>
      <p className="text-muted-foreground">{content}</p>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="text-primary hover:underline inline-block"
      >
        Read more →
      </a>
    </motion.div>
  )
} 