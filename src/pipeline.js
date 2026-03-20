const { discoverContent } = require('./scraper');
const { generatePost } = require('./ai');
const { prepareMedia } = require('./media');
const publisher = require('./publisher');
const config = require('../config');
const store = require('../utils/store');
const logger = require('../utils/logger');

let lockStartedAt = null;
const LOCK_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes

function acquireLock() {
  if (lockStartedAt) {
    const elapsed = Date.now() - lockStartedAt;
    if (elapsed < LOCK_TIMEOUT_MS) {
      return false; // Still locked
    }
    logger.warn(`Pipeline lock expired after ${Math.round(elapsed / 1000)}s — forcing release`);
  }
  lockStartedAt = Date.now();
  return true;
}

function releaseLock() {
  lockStartedAt = null;
}

function updateStatus(fields) {
  try {
    const { status } = require('./index');
    Object.assign(status, fields);
  } catch {
    // Status tracking is optional — index.js may not be loaded in test mode
  }
}

async function runPipeline() {
  if (!acquireLock()) {
    logger.warn('Pipeline already running, skipping this execution');
    return;
  }

  logger.info('=== Pipeline started ===');
  updateStatus({ lastRunAt: new Date().toISOString(), lastRunStatus: 'running' });

  try {
    // Step 1: Discover content
    const article = await discoverContent();
    if (!article) {
      logger.warn('No suitable content found. Skipping this cycle.');
      updateStatus({ lastRunStatus: 'skipped_no_content', totalRuns: undefined });
      return;
    }

    // Step 2: Generate post text
    const postText = await generatePost(article);
    logger.info(`Generated post preview:\n${postText.substring(0, 200)}...`);

    // Step 3: Prepare media
    const media = await prepareMedia(article);

    // Step 4: Publish to LinkedIn (only in production mode)
    if (config.mode === 'production') {
      try {
        const postId = await publisher.publish(postText, media);
        store.markPosted(article.url);
        logger.info(`=== Pipeline completed successfully. Post ID: ${postId} ===`);
        updateStatus({ lastRunStatus: 'success', lastError: null });
      } catch (err) {
        if (err.message === 'LinkedIn access token not configured') {
          logger.warn('LinkedIn publishing skipped (no access token). Post content:');
          logger.info(`\n--- POST PREVIEW ---\n${postText}\n--- END PREVIEW ---`);
          store.markPosted(article.url);
          updateStatus({ lastRunStatus: 'preview_mode', lastError: null });
        } else {
          throw err;
        }
      }
    } else {
      logger.info('[DEV MODE] LinkedIn publishing skipped. Generated post:');
      logger.info(`\n--- POST PREVIEW ---\n${postText}\n--- END PREVIEW ---`);
      store.markPosted(article.url);
      updateStatus({ lastRunStatus: 'dev_preview', lastError: null });
    }
  } catch (err) {
    logger.error(`Pipeline failed: ${err.message}`, err);
    updateStatus({ lastRunStatus: 'failed', lastError: err.message });
    // Increment error count
    try {
      const { status } = require('./index');
      status.totalErrors = (status.totalErrors || 0) + 1;
    } catch { /* ignore */ }
  } finally {
    // Increment total runs
    try {
      const { status } = require('./index');
      status.totalRuns = (status.totalRuns || 0) + 1;
    } catch { /* ignore */ }
    releaseLock();
  }
}

module.exports = { runPipeline };
