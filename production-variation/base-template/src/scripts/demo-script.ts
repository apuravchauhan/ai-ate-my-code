import { ServiceFactory } from '../factories/ServiceFactory.js';
import { ActivityType } from '../models/ActivityType.js';
import { Logger } from '../impls/common/Logger.js';

async function main() {
  const serviceFactory = new ServiceFactory();

  try {
    Logger.debug('DemoScript', '\n=== Activity Report Demo ===\n');

    const activityService = serviceFactory.getActivityService();
    const userId = 'user-123';

    Logger.debug('DemoScript', '1. Logging activities...');
    await activityService.log(userId, ActivityType.LOGIN);
    await activityService.log(userId, ActivityType.LOGOUT);
    await activityService.log(userId, ActivityType.LOGIN);
    await activityService.log(userId, ActivityType.LOGIN);
    await activityService.log(userId, ActivityType.LOGOUT);
    Logger.debug('DemoScript', '   ✓ Logged 5 activities\n');

    Logger.debug('DemoScript', '2. Generating PDF report (CPU-intensive work offloaded to worker)...');
    const startDate = '2020-01-01';
    const endDate = '2030-12-31';

    const startTime = Date.now();
    const reportPath = await activityService.generateReport(userId, startDate, endDate);
    const duration = Date.now() - startTime;

    Logger.debug('DemoScript', '   ✓ Report generated in [duration]ms', duration);
    Logger.debug('DemoScript', '   ✓ Report saved to: [reportPath]\n', reportPath);

    Logger.debug('DemoScript', '3. Listing all activities:');
    const activities = await activityService.list(userId, startDate, endDate);
    activities.forEach((activity) => {
      Logger.debug('DemoScript', '   - [activity_name] at [created_at]', activity.activity_name, activity.created_at);
    });

    Logger.debug('DemoScript', '\n=== Demo Complete ===\n');
    Logger.debug('DemoScript', 'View the PDF at: [reportPath]\n', reportPath);
  } catch (error) {
    Logger.error('DemoScript', 'Demo failed', error as Error);
  } finally {
    Logger.debug('DemoScript', 'Cleaning up and shutting down worker...');
    await serviceFactory.cleanup();
    Logger.debug('DemoScript', 'Cleanup complete!');
  }
}

main();
