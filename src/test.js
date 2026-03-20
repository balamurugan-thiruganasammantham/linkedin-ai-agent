/**
 * Smoke tests — verify all modules load and function correctly.
 * Run with: npm test
 */
require('dotenv').config();

const logger = require('../utils/logger');

let passed = 0;
let failed = 0;

function pass(name, detail) {
  passed++;
  console.log(`[PASS] ${name}`);
  if (detail) console.log(`  - ${detail}`);
}

function fail(name, err) {
  failed++;
  console.log(`[FAIL] ${name}: ${err}`);
}

async function test() {
  logger.info('=== Running smoke tests ===');

  // Test 1: Config loads
  try {
    const config = require('../config');
    pass('Config loaded', `Frequency: ${config.schedule.frequency}, RSS feeds: ${config.rssFeeds.length}`);
  } catch (err) {
    fail('Config', err.message);
  }

  // Test 2: Config validation
  try {
    const config = require('../config');
    const validate = require('../config/validate');
    validate(config);
    pass('Config validation');
  } catch (err) {
    fail('Config validation', err.message);
  }

  // Test 3: Store works
  try {
    const store = require('../utils/store');
    store.markPosted('test-url');
    const posted = store.hasBeenPosted('test-url');
    if (posted) pass('Store read/write');
    else fail('Store read/write', 'hasBeenPosted returned false');
  } catch (err) {
    fail('Store', err.message);
  }

  // Test 4: Scraper discovers content
  try {
    const { discoverContent } = require('./scraper');
    const article = await discoverContent();
    if (article) {
      pass('Content discovery', `"${article.title}" from ${article.source} (score: ${article.score})`);
    } else {
      console.log('[WARN] Content discovery returned null (no articles found)');
    }
  } catch (err) {
    fail('Content discovery', err.message);
  }

  // Test 5: AI module loads and generates post
  try {
    const { generatePost } = require('./ai');
    const mockArticle = {
      title: 'New AI Breakthrough in Natural Language Processing',
      summary: 'Researchers have developed a new approach to NLP that significantly improves performance on multiple benchmarks.',
      fullText: 'Researchers at a leading university have developed a groundbreaking new approach to natural language processing that significantly improves performance across multiple established benchmarks. The new method uses a novel architecture that combines transformer models with graph neural networks, enabling better understanding of context and relationships between words. Early results show improvements of up to 15% on standard NLP tasks.',
      source: 'Test Source',
      url: 'https://example.com/test',
    };
    const post = await generatePost(mockArticle);
    pass('AI post generation', `${post.length} chars`);
  } catch (err) {
    fail('AI post generation', err.message);
  }

  // Test 6: Scheduler cron expression
  try {
    const { getCronExpression } = require('./scheduler');
    const expr = getCronExpression();
    pass('Scheduler cron', expr);
  } catch (err) {
    fail('Scheduler', err.message);
  }

  // Test 7: Retry utility
  try {
    const retry = require('../utils/retry');
    let attempts = 0;
    const result = await retry(() => {
      attempts++;
      if (attempts < 3) throw new Error('transient');
      return 'ok';
    }, { maxAttempts: 3, delayMs: 100, label: 'test-retry' });
    if (result === 'ok' && attempts === 3) pass('Retry utility', `succeeded on attempt ${attempts}`);
    else fail('Retry utility', 'unexpected behavior');
  } catch (err) {
    fail('Retry utility', err.message);
  }

  // Summary
  console.log('');
  console.log(`=== Results: ${passed} passed, ${failed} failed ===`);
  logger.info('=== Smoke tests complete ===');

  if (failed > 0) process.exit(1);
}

test().catch(err => {
  console.error(`Test runner crashed: ${err.message}`);
  process.exit(1);
});
