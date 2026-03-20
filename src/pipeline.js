const { discoverContent } = require('./scraper');
const { generatePost, analyzeStyle } = require('./ai');
const { prepareMedia } = require('./media');
const publisher = require('./publisher');
const strategy = require('./strategy');
const config = require('../config');
const store = require('../utils/store');
const logger = require('../utils/logger');

let lockStartedAt = null;
const LOCK_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes

function acquireLock() {
  if (lockStartedAt) {
    const elapsed = Date.now() - lockStartedAt;
    if (elapsed < LOCK_TIMEOUT_MS) {
      return false;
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

  // Log current strategy recommendations
  const recs = strategy.getRecommendations();
  logger.info('=== Pipeline started ===');
  if (recs.totalPostsAnalyzed > 0) {
    logger.info(`Strategy: ${recs.totalPostsAnalyzed} posts analyzed, best hour=${recs.bestPostingHour}, trend=${recs.improvementTrend}`);
  }
  updateStatus({ lastRunAt: new Date().toISOString(), lastRunStatus: 'running' });

  try {
    // Step 1: Discover content (RSS + web + trends)
    const article = await discoverContent();
    if (!article) {
      logger.warn('No suitable content found. Skipping this cycle.');
      updateStatus({ lastRunStatus: 'skipped_no_content', totalRuns: undefined });
      return;
    }

    // Step 2: Generate post text
    const postText = await generatePost(article);
    const styleScores = analyzeStyle(postText);
    logger.info(`Generated post: ${postText.length} chars, style grade: ${styleScores.grade}`);

    // Step 3: Prepare media
    const media = await prepareMedia(article);

    // Step 4: Score engagement potential
    const engagementScore = strategy.scoreEngagement(article, postText, styleScores, media);
    logger.info(`Engagement prediction: ${engagementScore}/100`);

    // Step 5: Publish to LinkedIn (only in production mode)
    if (config.mode === 'production') {
      try {
        const postId = await publisher.publish(postText, media);
        store.markPosted(article.url);
        logger.info(`=== Pipeline completed. Post ID: ${postId}, engagement: ${engagementScore}/100 ===`);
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
      logger.info('[DEV MODE] LinkedIn publishing skipped.');
      logger.info(`\n--- POST PREVIEW ---\n${postText}\n--- END PREVIEW ---`);
      store.markPosted(article.url);
      updateStatus({ lastRunStatus: 'dev_preview', lastError: null });
    }

    // Step 6: Record in strategy engine (self-learning)
    strategy.recordPost({ article, postText, styleScores, media, engagementScore });

  } catch (err) {
    logger.error(`Pipeline failed: ${err.message}`, err);
    updateStatus({ lastRunStatus: 'failed', lastError: err.message });
    try {
      const { status } = require('./index');
      status.totalErrors = (status.totalErrors || 0) + 1;
    } catch { /* ignore */ }
  } finally {
    try {
      const { status } = require('./index');
      status.totalRuns = (status.totalRuns || 0) + 1;
    } catch { /* ignore */ }
    releaseLock();
  }
}

module.exports = { runPipeline };
