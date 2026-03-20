const cron = require('node-cron');
const config = require('../../config');
const logger = require('../../utils/logger');
const { runPipeline } = require('../pipeline');

function getCronExpression() {
  const { frequency, dailyHour } = config.schedule;

  if (frequency === 'hourly') {
    return '0 * * * *'; // Every hour at minute 0
  }

  // Default: daily at the configured hour
  return `0 ${dailyHour} * * *`;
}

function start() {
  const cronExpr = getCronExpression();
  logger.info(`Scheduler started with frequency: ${config.schedule.frequency}`);
  logger.info(`Cron expression: ${cronExpr}`);

  const task = cron.schedule(cronExpr, async () => {
    logger.info('Scheduled job triggered');
    try {
      await runPipeline();
    } catch (err) {
      logger.error(`Pipeline execution failed: ${err.message}`);
    }
  }, {
    scheduled: true,
    timezone: 'UTC',
  });

  // Run immediately on startup
  logger.info('Running initial pipeline execution...');
  runPipeline().catch(err => {
    logger.error(`Initial pipeline execution failed: ${err.message}`);
  });

  return task;
}

module.exports = { start, getCronExpression };
