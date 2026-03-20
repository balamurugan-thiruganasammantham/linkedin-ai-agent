const http = require('http');
const fs = require('fs');
const path = require('path');
const config = require('../config');
const validate = require('../config/validate');
const logger = require('../utils/logger');
const scheduler = require('./scheduler');
const { initModel } = require('./ai');

// Pipeline status tracking for health endpoint
const status = {
  startedAt: new Date().toISOString(),
  lastRunAt: null,
  lastRunStatus: null,
  lastError: null,
  totalRuns: 0,
  totalErrors: 0,
};

// Expose status for pipeline to update
module.exports.status = status;

// Health check server for Render
const server = http.createServer((req, res) => {
  if (req.url === '/health' || req.url === '/') {
    const healthy = status.totalErrors < status.totalRuns || status.totalRuns === 0;
    res.writeHead(healthy ? 200 : 503, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      status: healthy ? 'healthy' : 'degraded',
      uptime: Math.floor(process.uptime()),
      frequency: config.schedule.frequency,
      timestamp: new Date().toISOString(),
      pipeline: {
        lastRunAt: status.lastRunAt,
        lastRunStatus: status.lastRunStatus,
        lastError: status.lastError,
        totalRuns: status.totalRuns,
        totalErrors: status.totalErrors,
      },
      memory: {
        rss: Math.round(process.memoryUsage().rss / 1024 / 1024) + 'MB',
        heap: Math.round(process.memoryUsage().heapUsed / 1024 / 1024) + 'MB',
      },
    }));
  } else {
    res.writeHead(404);
    res.end('Not Found');
  }
});

async function main() {
  // Ensure logs directory exists before any logging to files
  const logsDir = path.join(__dirname, '..', 'logs');
  if (!fs.existsSync(logsDir)) fs.mkdirSync(logsDir, { recursive: true });

  logger.info('LinkedIn AI Agent starting...');
  logger.info(`Post frequency: ${config.schedule.frequency}`);
  logger.info(`Environment: ${process.env.NODE_ENV || 'development'}`);

  // Validate configuration (fail fast on bad config)
  validate(config);

  // Pre-load AI model
  try {
    await initModel();
  } catch (err) {
    logger.warn(`AI model pre-loading failed (will retry on first use): ${err.message}`);
  }

  // Start health check server
  server.listen(config.port, () => {
    logger.info(`Health check server listening on port ${config.port}`);
  });

  // Start scheduler
  scheduler.start();

  // Graceful shutdown
  const shutdown = (signal) => {
    logger.info(`Received ${signal}. Shutting down gracefully...`);
    server.close(() => {
      logger.info('Server closed');
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('unhandledRejection', (err) => {
    logger.error(`Unhandled rejection: ${err.message}`, err);
  });
  process.on('uncaughtException', (err) => {
    logger.error(`Uncaught exception: ${err.message}`, err);
    process.exit(1);
  });
}

main().catch(err => {
  logger.error(`Fatal error: ${err.message}`, err);
  process.exit(1);
});
