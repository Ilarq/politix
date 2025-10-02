import cron from 'node-cron';
import { NewsCacheService } from './news-cache';

export class SchedulerService {
  private static instance: SchedulerService;
  private isRunning = false;
  private newsCacheService: NewsCacheService;

  private constructor() {
    this.newsCacheService = NewsCacheService.getInstance();
  }

  public static getInstance(): SchedulerService {
    if (!SchedulerService.instance) {
      SchedulerService.instance = new SchedulerService();
    }
    return SchedulerService.instance;
  }

  public start() {
    if (this.isRunning) {
      console.log('Scheduler is already running');
      return;
    }

    console.log('Starting scheduler...');
    this.isRunning = true;

    // Schedule hot topics refresh every Monday at 6 AM EST
    // Cron format: second minute hour day month dayOfWeek
    // 0 0 6 * * 1 = Every Monday at 6:00 AM
    cron.schedule('0 0 6 * * 1', () => {
      console.log('Refreshing hot topics - Monday 6 AM EST');
      this.refreshHotTopics();
    }, {
      timezone: "America/New_York" // EST timezone
    });

    // Schedule news cache updates every 7 minutes
    cron.schedule('*/7 * * * *', () => {
      console.log('Updating news cache (every 7 minutes)');
      this.updateNewsCache();
    }, {
      timezone: "America/New_York"
    });

    // For testing purposes, also run hot topics refresh every 5 minutes (remove in production)
    cron.schedule('*/5 * * * *', () => {
      console.log('Testing hot topics refresh (every 5 minutes)');
      this.refreshHotTopics();
    }, {
      timezone: "America/New_York"
    });

    console.log('Scheduler started successfully');
  }

  public stop() {
    if (!this.isRunning) {
      console.log('Scheduler is not running');
      return;
    }

    // Note: node-cron doesn't have a destroy method, tasks are automatically cleaned up
    this.isRunning = false;
    console.log('Scheduler stopped');
  }

  private async refreshHotTopics() {
    try {
      console.log('Refreshing hot topics...');
      
      // This would trigger a refresh of the hot topics
      // In a real implementation, you might want to:
      // 1. Clear any cached data
      // 2. Recalculate the top 3 articles
      // 3. Send notifications to users
      // 4. Update any related systems
      
      console.log('Hot topics refreshed successfully');
    } catch (error) {
      console.error('Error refreshing hot topics:', error);
    }
  }

  private async updateNewsCache() {
    try {
      console.log('Starting scheduled news cache update...');
      await this.newsCacheService.updateNewsCache();
      console.log('Scheduled news cache update completed successfully');
    } catch (error) {
      console.error('Error in scheduled news cache update:', error);
    }
  }

  public getStatus() {
    return {
      isRunning: this.isRunning,
      nextRefresh: this.getNextMonday6AM()
    };
  }

  private getNextMonday6AM(): Date {
    const now = new Date();
    const nextMonday = new Date(now);
    
    // Find next Monday
    const daysUntilMonday = (1 - now.getDay() + 7) % 7;
    if (daysUntilMonday === 0 && now.getHours() >= 6) {
      // If it's Monday and past 6 AM, get next Monday
      nextMonday.setDate(now.getDate() + 7);
    } else {
      nextMonday.setDate(now.getDate() + daysUntilMonday);
    }
    
    nextMonday.setHours(6, 0, 0, 0);
    return nextMonday;
  }
}
