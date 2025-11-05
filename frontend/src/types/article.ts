export interface Article {
  title: string;
  description: string;
  source: { name: string };
  url: string;
  publishedAt: string;
  id?: string;
  totalVotes?: number;
  upvotes?: number;
  downvotes?: number;
  commentCount?: number;
  imageUrl?: string;
} 