import { Request, Response } from 'express';

// Extend Express Request type
declare global {
  namespace Express {
    interface Request {
      sessionID?: string;
    }
  }
}

interface ActiveUser {
  userId: string;
  username: string;
  lastSeen: Date;
  sessionId: string;
}

interface ActiveDiscussion {
  postId: string;
  title: string;
  lastActivity: Date;
  participantCount: number;
}

export class RealtimeTracker {
  private static instance: RealtimeTracker;
  private activeUsers: Map<string, ActiveUser> = new Map();
  private activeDiscussions: Map<string, ActiveDiscussion> = new Map();
  private cleanupInterval: NodeJS.Timeout | null = null;

  private constructor() {
    // Clean up inactive users every 30 seconds
    this.cleanupInterval = setInterval(() => {
      this.cleanupInactiveUsers();
    }, 30000);
  }

  public static getInstance(): RealtimeTracker {
    if (!RealtimeTracker.instance) {
      RealtimeTracker.instance = new RealtimeTracker();
    }
    return RealtimeTracker.instance;
  }

  // Track user activity
  public trackUserActivity(userId: string, username: string, sessionId: string) {
    this.activeUsers.set(userId, {
      userId,
      username,
      lastSeen: new Date(),
      sessionId
    });
    console.log(`User activity tracked: ${username} (${userId}) - Total active users: ${this.activeUsers.size}`);
  }

  // Track discussion activity
  public trackDiscussionActivity(postId: string, title: string, participantCount: number = 1) {
    this.activeDiscussions.set(postId, {
      postId,
      title,
      lastActivity: new Date(),
      participantCount
    });
  }

  // Update user's last seen time
  public updateUserActivity(userId: string) {
    const user = this.activeUsers.get(userId);
    if (user) {
      user.lastSeen = new Date();
    }
  }

  // Update discussion activity
  public updateDiscussionActivity(postId: string, participantCount?: number) {
    const discussion = this.activeDiscussions.get(postId);
    if (discussion) {
      discussion.lastActivity = new Date();
      if (participantCount !== undefined) {
        discussion.participantCount = participantCount;
      }
    }
  }

  // Remove user when they disconnect
  public removeUser(userId: string) {
    this.activeUsers.delete(userId);
  }

  // Remove discussion when it becomes inactive
  public removeDiscussion(postId: string) {
    this.activeDiscussions.delete(postId);
  }

  // Get current active users count
  public getActiveUsersCount(): number {
    return this.activeUsers.size;
  }

  // Get current active discussions count
  public getActiveDiscussionsCount(): number {
    return this.activeDiscussions.size;
  }

  // Get active users list
  public getActiveUsers(): ActiveUser[] {
    return Array.from(this.activeUsers.values());
  }

  // Get active discussions list
  public getActiveDiscussions(): ActiveDiscussion[] {
    return Array.from(this.activeDiscussions.values());
  }

  // Clean up users who haven't been active for 10 minutes
  private cleanupInactiveUsers() {
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
    
    for (const [userId, user] of Array.from(this.activeUsers.entries())) {
      if (user.lastSeen < tenMinutesAgo) {
        console.log(`Removing inactive user: ${user.username} (last seen: ${user.lastSeen})`);
        this.activeUsers.delete(userId);
      }
    }

    // Clean up discussions that haven't been active for 15 minutes
    const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);
    
    for (const [postId, discussion] of Array.from(this.activeDiscussions.entries())) {
      if (discussion.lastActivity < fifteenMinutesAgo) {
        this.activeDiscussions.delete(postId);
      }
    }
  }

  // Middleware to track user activity on each request
  public trackUserMiddleware() {
    return (req: Request, _res: Response, next: Function) => {
      const userId = (req as any).userId || (req as any).user?.id;
      const username = (req as any).username || (req as any).user?.username;
      const sessionId = req.sessionID || req.ip || 'unknown';

      if (userId && username) {
        this.trackUserActivity(userId, username, sessionId);
      }

      next();
    };
  }

  // Get real-time stats
  public getRealtimeStats() {
    return {
      activeUsers: this.getActiveUsersCount(),
      activeDiscussions: this.getActiveDiscussionsCount(),
      usersList: this.getActiveUsers().slice(0, 10), // Top 10 active users
      discussionsList: this.getActiveDiscussions().slice(0, 10) // Top 10 active discussions
    };
  }

  // Cleanup on shutdown
  public destroy() {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
    this.activeUsers.clear();
    this.activeDiscussions.clear();
  }
}

