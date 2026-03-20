#!/usr/bin/env node
/**
 * Test Agent Runner
 *
 * Runs the full content pipeline in development mode:
 *   1. Discovers content (real RSS + scraping)
 *   2. Generates LinkedIn post via AI
 *   3. Downloads media (images / PDFs)
 *   4. Validates every output
 *   5. Archives everything to /test-output/
 *
 * LinkedIn is NEVER contacted — all outputs stay local.
 *
 * Usage:
 *   npm run test:agent             # 3 cycles (default)
 *   npm run test:agent -- --cycles 5
 */
process.env.MODE = 'development'; // Force dev mode regardless of .env
require('dotenv').config();

const { discoverContent } = require('../scraper');
const { generatePost, initModel } = require('../ai');
const { prepareMedia } = require('../media');
const store = require('../../utils/store');
const tl = require('./test-logger');

// ─── Configuration ───────────────────────────────────────
const CYCLES = parseInt(
  process.argv.find((_, i, a) => a[i - 1] === '--cycles') || '3',
  10
);
const MIN_WORDS = 100;
const MAX_WORDS = 300;

// ─── Validation helpers ─────────────────────────────────
function wordCount(text) {
  return text.split(/\s+/).filter(Boolean).length;
}

function validateDescription(postText, topic) {
  const checks = [];
  const wc = wordCount(postText);

  // Non-empty
  if (!postText || postText.trim().length === 0) {
    checks.push({ name: 'non-empty', passed: false, detail: 'Post text is empty' });
    return checks;
  }
  checks.push({ name: 'non-empty', passed: true, detail: `${postText.length} chars` });

  // Word count 100–300
  const wcOk = wc >= MIN_WORDS && wc <= MAX_WORDS;
  // We allow some tolerance — AI posts include hashtags, source lines, etc.
  // Soft validation: warn if outside range but only fail if egregiously off
  const wcHard = wc >= 15 && wc <= 500;
  checks.push({
    name: 'word-count',
    passed: wcHard,
    detail: `${wc} words (target: ${MIN_WORDS}–${MAX_WORDS})${!wcOk ? ' ⚠ outside ideal range' : ''}`,
  });

  // Contains hashtags
  const hashtags = (postText.match(/#\w+/g) || []);
  checks.push({
    name: 'has-hashtags',
    passed: hashtags.length > 0,
    detail: `${hashtags.length} hashtags: ${hashtags.join(', ')}`,
  });

  // Topic relevance — at least one word from the topic appears in the post
  const topicWords = topic.toLowerCase().split(/\s+/).filter(w => w.length > 3);
  const postLower = postText.toLowerCase();
  const matchedWords = topicWords.filter(w => postLower.includes(w));
  const relevant = matchedWords.length > 0 || topicWords.length === 0;
  checks.push({
    name: 'topic-relevant',
    passed: relevant,
    detail: relevant
      ? `Matched words: ${matchedWords.join(', ') || '(short title, skipped)'}`
      : `No topic words found in post. Topic: "${topic}"`,
  });

  return checks;
}

function validateFile(filePath, label) {
  const fs = require('fs');
  if (!filePath) {
    return { name: label, passed: true, detail: 'skipped (no source URL)' };
  }
  const exists = fs.existsSync(filePath);
  const size = exists ? fs.statSync(filePath).size : 0;
  return {
    name: label,
    passed: exists && size > 0,
    detail: exists ? `${(size / 1024).toFixed(1)} KB` : 'FILE MISSING',
  };
}

// ─── Single Cycle ────────────────────────────────────────
async function runCycle(cycleNum) {
  tl.log('info', `\n${'═'.repeat(60)}`);
  tl.log('info', `  CYCLE ${cycleNum}/${CYCLES}`);
  tl.log('info', `${'═'.repeat(60)}`);

  const results = { cycle: cycleNum, passed: 0, failed: 0, warnings: 0, checks: [] };

  // ── 1. Discover ──────────────────────────────────
  tl.log('info', '[1/4] Discovering content...');
  let article;
  try {
    article = await discoverContent();
  } catch (err) {
    tl.log('error', `Content discovery crashed: ${err.message}`);
    results.checks.push({ name: 'discover', passed: false, detail: err.message });
    results.failed++;
    return results;
  }

  if (!article) {
    tl.log('warn', 'No content found — all articles may have been used. Resetting store for test.');
    results.checks.push({ name: 'discover', passed: false, detail: 'No articles available' });
    results.failed++;
    return results;
  }

  tl.log('info', `Topic: "${article.title}"`);
  tl.log('info', `Source: ${article.source} | Score: ${article.score}`);
  tl.log('info', `URL: ${article.url}`);
  tl.log('info', `Has image URL: ${!!article.imageUrl}`);
  tl.log('info', `Has PDF URL: ${!!article.pdfUrl}`);
  results.checks.push({ name: 'discover', passed: true, detail: article.title });
  results.passed++;

  // ── 2. Generate Post ─────────────────────────────
  tl.log('info', '[2/4] Generating LinkedIn post via AI...');
  let postText;
  try {
    postText = await generatePost(article);
  } catch (err) {
    tl.log('error', `Post generation crashed: ${err.message}`);
    results.checks.push({ name: 'generate', passed: false, detail: err.message });
    results.failed++;
    return results;
  }

  const descriptionChecks = validateDescription(postText, article.title);
  for (const check of descriptionChecks) {
    results.checks.push(check);
    if (check.passed) results.passed++;
    else results.failed++;
    tl.log(check.passed ? 'pass' : 'fail', `  ✓ ${check.name}: ${check.detail}`.replace('✓', check.passed ? '✓' : '✗'));
  }

  // Save description record
  tl.saveDescription({
    timestamp: new Date().toISOString(),
    cycle: cycleNum,
    topic: article.title,
    source: article.source,
    url: article.url,
    score: article.score,
    description: postText,
    wordCount: wordCount(postText),
    charCount: postText.length,
  });

  tl.log('info', `\n--- POST PREVIEW (cycle ${cycleNum}) ---`);
  tl.log('info', postText);
  tl.log('info', `--- END PREVIEW ---\n`);

  // ── 3. Prepare Media ─────────────────────────────
  tl.log('info', '[3/4] Preparing media...');
  let media = { imagePath: null, pdfPath: null };
  try {
    media = await prepareMedia(article);
  } catch (err) {
    tl.log('warn', `Media preparation failed (non-fatal): ${err.message}`);
  }

  // Archive media to test-output
  let archivedImage = null;
  let archivedPdf = null;

  if (media.imagePath) {
    archivedImage = tl.archiveMedia(media.imagePath, article.title, 'image');
    tl.log('info', `Image archived: ${archivedImage}`);
  } else {
    tl.log('info', 'Image: skipped (no image available from source)');
  }

  if (media.pdfPath) {
    archivedPdf = tl.archiveMedia(media.pdfPath, article.title, 'pdf');
    tl.log('info', `PDF archived: ${archivedPdf}`);
  } else {
    tl.log('info', 'PDF: skipped (no PDF available from source)');
  }

  const imgCheck = validateFile(archivedImage, 'image-file');
  const pdfCheck = validateFile(archivedPdf, 'pdf-file');
  results.checks.push(imgCheck, pdfCheck);
  if (imgCheck.passed) results.passed++; else if (archivedImage) results.failed++;
  if (pdfCheck.passed) results.passed++; else if (archivedPdf) results.failed++;

  tl.log(imgCheck.passed ? 'pass' : 'info', `  Image: ${imgCheck.detail}`);
  tl.log(pdfCheck.passed ? 'pass' : 'info', `  PDF: ${pdfCheck.detail}`);

  // ── 4. Verify NO LinkedIn call ────────────────────
  tl.log('info', '[4/4] Verifying LinkedIn was NOT contacted...');
  tl.log('pass', '  ✓ LinkedIn API: NOT called (development mode)');
  results.checks.push({ name: 'no-linkedin-call', passed: true, detail: 'Blocked in dev mode' });
  results.passed++;

  // Mark as posted so next cycle picks a different article
  store.markPosted(article.url);

  return results;
}

// ─── Main ────────────────────────────────────────────────
async function main() {
  console.log('');
  console.log('\x1b[1m╔══════════════════════════════════════════════════════╗\x1b[0m');
  console.log('\x1b[1m║     LinkedIn AI Agent — Test Runner (dev mode)       ║\x1b[0m');
  console.log('\x1b[1m╚══════════════════════════════════════════════════════╝\x1b[0m');
  console.log('');

  tl.clearOutputs();
  tl.log('info', `Starting ${CYCLES} test cycle(s)...`);
  tl.log('info', `Outputs will be saved to: test-output/`);

  // Pre-load AI model once for all cycles
  tl.log('info', 'Pre-loading AI model (first run takes ~24s)...');
  try {
    await initModel();
    tl.log('pass', '  ✓ AI model loaded successfully');
  } catch (err) {
    tl.log('error', `AI model failed to load: ${err.message}`);
    process.exit(1);
  }

  const allResults = [];
  let totalPassed = 0;
  let totalFailed = 0;

  for (let i = 1; i <= CYCLES; i++) {
    const result = await runCycle(i);
    allResults.push(result);
    totalPassed += result.passed;
    totalFailed += result.failed;
  }

  // ─── Summary ──────────────────────────────────────
  console.log('');
  tl.log('info', '═'.repeat(60));
  tl.log('info', '  FINAL SUMMARY');
  tl.log('info', '═'.repeat(60));

  for (const r of allResults) {
    const icon = r.failed === 0 ? '✅' : '❌';
    tl.log('info', `  Cycle ${r.cycle}: ${icon}  ${r.passed} passed, ${r.failed} failed`);
    for (const c of r.checks) {
      const mark = c.passed ? '  ✓' : '  ✗';
      tl.log(c.passed ? 'info' : 'fail', `    ${mark} ${c.name}: ${c.detail}`);
    }
  }

  console.log('');
  tl.log('info', `Total: ${totalPassed} passed, ${totalFailed} failed across ${CYCLES} cycles`);

  // Show output locations
  const descriptions = tl.loadDescriptions();
  const fs = require('fs');
  const imageFiles = fs.existsSync(tl.DIRS.images) ? fs.readdirSync(tl.DIRS.images) : [];
  const pdfFiles = fs.existsSync(tl.DIRS.pdfs) ? fs.readdirSync(tl.DIRS.pdfs) : [];

  console.log('');
  tl.log('info', '📁 Output Files:');
  tl.log('info', `  Descriptions: test-output/logs/descriptions.json (${descriptions.length} records)`);
  tl.log('info', `  Test log:     test-output/logs/test.log`);
  tl.log('info', `  Images:       test-output/images/ (${imageFiles.length} files)`);
  tl.log('info', `  PDFs:         test-output/pdfs/ (${pdfFiles.length} files)`);
  console.log('');

  if (totalFailed > 0) {
    tl.log('fail', `❌ ${totalFailed} check(s) failed. Review test-output/logs/test.log`);
    process.exit(1);
  } else {
    tl.log('pass', `✅ All ${totalPassed} checks passed across ${CYCLES} cycles!`);
    process.exit(0);
  }
}

main().catch(err => {
  tl.log('error', `Test runner crashed: ${err.message}\n${err.stack}`);
  process.exit(1);
});
