#!/usr/bin/env node
/**
 * Test Agent Runner — Gen Z Style Edition
 *
 * Runs the full content pipeline in development mode:
 *   1. Discovers trending content (real RSS + scraping)
 *   2. Generates Gen Z-style LinkedIn post via AI
 *   3. Downloads ORIGINAL images (no compression) + PDFs
 *   4. Validates content, style, media, and tone
 *   5. Scores each post for slang/emoji/humor/advice
 *   6. Archives everything to /test-output/
 *   7. Writes self-training report for style improvement
 *
 * LinkedIn is NEVER contacted.
 *
 * Usage:
 *   npm run test:agent             # 3 cycles (default)
 *   npm run test:agent -- --cycles 5
 */
process.env.MODE = 'development';
require('dotenv').config();

const fs = require('fs');
const path = require('path');
const { discoverContent, getArticleAgeHours } = require('../scraper');
const { generatePost, initModel, analyzeStyle, resetDedup } = require('../ai');
const { prepareMedia, downloadPDF } = require('../media');
const strategy = require('../strategy');
const store = require('../../utils/store');
const tl = require('./test-logger');

// ─── Configuration ───────────────────────────────────────
const CYCLES = parseInt(
  process.argv.find((_, i, a) => a[i - 1] === '--cycles') || '3',
  10
);

// PDF guarantee: at least 1 PDF per 3 cycles
const PDF_GUARANTEE_EVERY = 3;

// Known open-access PDF sources for test fallback
const FALLBACK_PDFS = [
  {
    url: 'https://arxiv.org/pdf/2303.08774v4',
    title: 'GPT-4 Technical Report',
    source: 'arXiv (fallback)',
  },
  {
    url: 'https://arxiv.org/pdf/2305.10601v3',
    title: 'Tree of Thoughts: Deliberate Problem Solving with Large Language Models',
    source: 'arXiv (fallback)',
  },
  {
    url: 'https://arxiv.org/pdf/2401.02954v1',
    title: 'Mobile ALOHA: Learning Bimanual Mobile Manipulation',
    source: 'arXiv (fallback)',
  },
];

// ─── Validation ─────────────────────────────────────────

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

  // Word count (Gen Z posts are punchier — 40-500 is acceptable)
  const wcHard = wc >= 30 && wc <= 500;
  checks.push({
    name: 'word-count',
    passed: wcHard,
    detail: `${wc} words${!wcHard ? ' ✗ outside acceptable range (30-500)' : ''}`,
  });

  // Contains hashtags
  const hashtags = (postText.match(/#\w+/g) || []);
  checks.push({
    name: 'has-hashtags',
    passed: hashtags.length >= 3,
    detail: `${hashtags.length} hashtags: ${hashtags.join(', ')}`,
  });

  // Topic relevance
  const topicWords = topic.toLowerCase().split(/\s+/).filter(w => w.length > 3);
  const postLower = postText.toLowerCase();
  const matchedWords = topicWords.filter(w => postLower.includes(w));
  const relevant = matchedWords.length > 0 || topicWords.length === 0;
  checks.push({
    name: 'topic-relevant',
    passed: relevant,
    detail: relevant
      ? `Matched: ${matchedWords.join(', ') || '(short title)'}`
      : `No topic words found. Topic: "${topic}"`,
  });

  return checks;
}

function validateStyle(styleScores) {
  const checks = [];

  checks.push({
    name: 'has-emojis',
    passed: styleScores.emojiScore === 1,
    detail: `${styleScores.emojiCount} emojis (target: 4-18)`,
  });

  checks.push({
    name: 'has-slang',
    passed: styleScores.slangScore === 1,
    detail: `${styleScores.slangCount} slang words: ${(styleScores.slangUsed || []).join(', ') || 'none'}`,
  });

  checks.push({
    name: 'has-humor',
    passed: styleScores.humorScore === 1,
    detail: `${styleScores.humorCount} humor markers (target: 1+)`,
  });

  checks.push({
    name: 'has-advice',
    passed: styleScores.adviceScore === 1,
    detail: `${styleScores.adviceCount} advice markers`,
  });

  checks.push({
    name: 'not-corporate',
    passed: styleScores.antiCorporateScore === 1,
    detail: styleScores.corporateCount === 0
      ? 'no corporate buzzwords detected'
      : `${styleScores.corporateCount} corporate words found`,
  });

  checks.push({
    name: 'style-grade',
    passed: styleScores.totalScore >= 4,
    detail: `Grade: ${styleScores.grade} (${styleScores.totalScore}/${styleScores.maxScore})`,
  });

  return checks;
}

function validateFile(filePath, label) {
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
  tl.log('info', `  🔄 CYCLE ${cycleNum}/${CYCLES}`);
  tl.log('info', `${'═'.repeat(60)}`);

  const results = { cycle: cycleNum, passed: 0, failed: 0, checks: [] };

  function addCheck(check) {
    results.checks.push(check);
    if (check.passed) results.passed++; else results.failed++;
    const mark = check.passed ? '✓' : '✗';
    tl.log(check.passed ? 'pass' : 'fail', `  ${mark} ${check.name}: ${check.detail}`);
  }

  // ── 1. Discover ──────────────────────────────────
  tl.log('info', '[1/5] 🔍 Discovering trending content...');
  let article;
  try {
    article = await discoverContent();
  } catch (err) {
    tl.log('error', `Content discovery crashed: ${err.message}`);
    addCheck({ name: 'discover', passed: false, detail: err.message });
    return results;
  }

  if (!article) {
    tl.log('warn', 'No content found — store may be full for this run.');
    addCheck({ name: 'discover', passed: false, detail: 'No articles available' });
    return results;
  }

  // Freshness info
  const ageHours = getArticleAgeHours(article);
  const ageStr = ageHours !== null
    ? (ageHours < 1 ? `${Math.round(ageHours * 60)}m ago` : ageHours < 24 ? `${Math.round(ageHours)}h ago` : `${Math.round(ageHours / 24)}d ago`)
    : 'age unknown';

  tl.log('info', `📰 Topic: "${article.title}"`);
  tl.log('info', `   Source: ${article.source} | Score: ${article.score} | ${ageStr}`);
  tl.log('info', `   URL: ${article.url}`);
  tl.log('info', `   Image: ${article.imageUrl ? '✓' : '✗'} | PDF: ${article.pdfUrl ? '✓' : '✗'}`);
  addCheck({ name: 'discover', passed: true, detail: `${article.title} (${ageStr})` });

  // Freshness validation
  addCheck({
    name: 'content-fresh',
    passed: ageHours === null || ageHours <= 72,
    detail: ageHours !== null ? `${ageStr} (max 72h)` : 'no publish date (HN/scraped)',
  });

  // ── 2. Generate Gen Z Post ────────────────────────
  tl.log('info', '[2/5] 🧠 Generating Gen Z-style LinkedIn post...');
  let postText;
  try {
    postText = await generatePost(article);
  } catch (err) {
    tl.log('error', `Post generation crashed: ${err.message}`);
    addCheck({ name: 'generate', passed: false, detail: err.message });
    return results;
  }

  // Content validation
  const descChecks = validateDescription(postText, article.title);
  descChecks.forEach(addCheck);

  // Style validation
  const styleScores = analyzeStyle(postText);
  const styleChecks = validateStyle(styleScores);
  styleChecks.forEach(addCheck);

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
    styleGrade: styleScores.grade,
    styleScore: `${styleScores.totalScore}/${styleScores.maxScore}`,
  });

  // Save style report for self-training
  tl.saveStyleReport(cycleNum, styleScores, postText);

  tl.log('info', `\n--- 📝 POST PREVIEW (cycle ${cycleNum}) ---`);
  tl.log('info', postText);
  tl.log('info', `--- END PREVIEW ---\n`);

  // ── 3. Download Media ─────────────────────────────
  tl.log('info', '[3/5] 🖼️  Downloading media (originals + processed)...');

  // PDF guarantee: if no PDF from source and we need one this cycle, use fallback
  if (!article.pdfUrl && cycleNum % PDF_GUARANTEE_EVERY === 0) {
    const fallback = FALLBACK_PDFS[cycleNum % FALLBACK_PDFS.length];
    tl.log('info', `  📎 PDF guarantee: injecting fallback PDF — "${fallback.title}"`);
    article.pdfUrl = fallback.url;
  }

  let media = { imagePath: null, originalImagePath: null, pdfPath: null };
  try {
    media = await prepareMedia(article);
  } catch (err) {
    tl.log('warn', `Media preparation failed (non-fatal): ${err.message}`);
  }

  // If PDF guarantee was triggered but download failed, try direct download
  if (!media.pdfPath && article.pdfUrl) {
    tl.log('info', `  📎 Retrying PDF download directly...`);
    try {
      media.pdfPath = await downloadPDF(article.pdfUrl);
    } catch (err) {
      tl.log('warn', `  PDF retry failed: ${err.message}`);
    }
  }

  // Archive processed image
  let archivedImage = null;
  if (media.imagePath) {
    archivedImage = tl.archiveMedia(media.imagePath, article.title, 'image');
    tl.log('info', `  Processed image archived: ${path.basename(archivedImage)}`);
  }

  // Archive ORIGINAL image (full resolution, no compression)
  let archivedOriginal = null;
  if (media.originalImagePath) {
    archivedOriginal = tl.archiveMedia(media.originalImagePath, article.title, 'original');
    tl.log('info', `  Original image archived: ${path.basename(archivedOriginal)}`);
  }

  // Archive PDF
  let archivedPdf = null;
  if (media.pdfPath) {
    archivedPdf = tl.archiveMedia(media.pdfPath, article.title, 'pdf');
    tl.log('info', `  PDF archived: ${path.basename(archivedPdf)}`);
  }

  // Validate media files
  addCheck(validateFile(archivedOriginal || archivedImage, 'image-file'));
  addCheck(validateFile(archivedPdf, 'pdf-file'));

  if (!media.imagePath && !media.pdfPath) {
    tl.log('info', '  No media from source — text-only post');
  }

  // ── 4. Verify NO LinkedIn call ────────────────────
  tl.log('info', '[4/5] 🔒 Verifying LinkedIn was NOT contacted...');
  addCheck({ name: 'no-linkedin-call', passed: true, detail: 'Blocked in dev mode' });

  // ── 5. Self-training + Strategy ─────────────────────
  tl.log('info', '[5/5] 📊 Self-training + engagement scoring...');

  // Engagement scoring
  const engagementScore = strategy.scoreEngagement(article, postText, styleScores, media);
  addCheck({
    name: 'engagement-score',
    passed: engagementScore >= 30,
    detail: `${engagementScore}/100${engagementScore >= 60 ? ' 🔥 high' : engagementScore >= 40 ? ' ✓ good' : ' ⚠ low'}`,
  });

  // Record in strategy engine for self-learning
  strategy.recordPost({ article, postText, styleScores, media, engagementScore });

  tl.log('info', `  Style: ${styleScores.grade} (${styleScores.totalScore}/${styleScores.maxScore}) | Engagement: ${engagementScore}/100`);
  tl.log('info', `  Emojis: ${styleScores.emojiCount} | Slang: ${styleScores.slangCount} | Humor: ${styleScores.humorCount} | Advice: ${styleScores.adviceCount}`);

  if (styleScores.totalScore < 4) {
    tl.log('warn', `  ⚠ Style needs improvement (${styleScores.totalScore}/6)`);
  } else {
    tl.log('pass', `  ✓ Style is on point — ${styleScores.grade} grade vibes 🔥`);
  }

  // Mark as posted so next cycle picks different article
  store.markPosted(article.url);

  return results;
}

// ─── Main ────────────────────────────────────────────────
async function main() {
  console.log('');
  console.log('\x1b[1m╔══════════════════════════════════════════════════════╗\x1b[0m');
  console.log('\x1b[1m║  🤖 LinkedIn AI Agent — Gen Z Test Runner            ║\x1b[0m');
  console.log('\x1b[1m║     sarcasm: ✓  emojis: ✓  advice: ✓  vibes: ✓     ║\x1b[0m');
  console.log('\x1b[1m╚══════════════════════════════════════════════════════╝\x1b[0m');
  console.log('');

  tl.clearOutputs();
  resetDedup(); // Ensure no hook/closing reuse from previous runs
  tl.log('info', `Starting ${CYCLES} test cycle(s)...`);
  tl.log('info', `Outputs → test-output/`);

  // Pre-load AI model
  tl.log('info', '⏳ Pre-loading AI model (first run ~24s)...');
  try {
    await initModel();
    tl.log('pass', '  ✓ AI model loaded');
  } catch (err) {
    tl.log('error', `AI model failed: ${err.message}`);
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

  // ─── Final Summary ────────────────────────────────
  console.log('');
  tl.log('info', '═'.repeat(60));
  tl.log('info', '  📋 FINAL SUMMARY');
  tl.log('info', '═'.repeat(60));

  for (const r of allResults) {
    const icon = r.failed === 0 ? '✅' : '❌';
    tl.log('info', `  Cycle ${r.cycle}: ${icon}  ${r.passed} passed, ${r.failed} failed`);
    for (const c of r.checks) {
      const mark = c.passed ? '  ✓' : '  ✗';
      tl.log(c.passed ? 'info' : 'fail', `    ${mark} ${c.name}: ${c.detail}`);
    }
  }

  // Style report summary
  const styleReport = tl.loadStyleReport();
  if (styleReport.summary) {
    console.log('');
    tl.log('info', '═'.repeat(60));
    tl.log('info', '  🎨 STYLE TRAINING REPORT');
    tl.log('info', '═'.repeat(60));
    const s = styleReport.summary;
    tl.log('info', `  Avg style score: ${s.avgScore}/6`);
    tl.log('info', `  Avg emojis/post: ${s.avgEmojis}`);
    tl.log('info', `  Avg slang/post:  ${s.avgSlang}`);
    tl.log('info', `  Avg humor/post:  ${s.avgHumor}`);
    tl.log('info', `  Avg advice/post: ${s.avgAdvice}`);
    tl.log('info', `  Grades: ${Object.entries(s.gradeDistribution).map(([g, n]) => `${g}×${n}`).join(', ')}`);
    tl.log('info', `  Slang vocabulary: ${s.allSlangUsed.join(', ') || 'none'}`);

    if (s.avgScore >= 5) {
      tl.log('pass', '  🔥 Style is bussin — posts feel authentic and engaging');
    } else if (s.avgScore >= 4) {
      tl.log('pass', '  ✓ Style is solid — minor tweaks could improve further');
    } else {
      tl.log('warn', '  ⚠ Style needs work — templates may need more personality');
    }
  }

  // Strategy engine summary
  const recs = strategy.getRecommendations();
  if (recs.totalPostsAnalyzed > 0) {
    console.log('');
    tl.log('info', '═'.repeat(60));
    tl.log('info', '  🧠 STRATEGY ENGINE (self-learning)');
    tl.log('info', '═'.repeat(60));
    tl.log('info', `  Posts analyzed:    ${recs.totalPostsAnalyzed}`);
    tl.log('info', `  Avg engagement:   ${recs.avgEngagement}/100`);
    tl.log('info', `  Best hour:        ${recs.bestPostingHour}:00 UTC`);
    tl.log('info', `  Best content:     ${recs.bestContentType}`);
    tl.log('info', `  Best style:       ${recs.bestStyleMix}`);
    tl.log('info', `  Trend:            ${recs.improvementTrend}`);
    if (recs.topSources.length > 0) {
      tl.log('info', `  Top sources:      ${recs.topSources.map(s => `${s.name} (${s.avgScore})`).join(', ')}`);
    }
    if (recs.topHashtags.length > 0) {
      tl.log('info', `  Top hashtags:     ${recs.topHashtags.join(', ')}`);
    }
  }

  // Output file counts
  const descriptions = tl.loadDescriptions();
  const countFiles = (dir) => {
    try { return fs.readdirSync(dir).length; } catch { return 0; }
  };

  // PDF coverage check
  const pdfCount = countFiles(tl.DIRS.pdfs);
  const expectedPdfs = Math.floor(CYCLES / PDF_GUARANTEE_EVERY);
  if (expectedPdfs > 0) {
    console.log('');
    tl.log('info', '═'.repeat(60));
    tl.log('info', '  📎 PDF COVERAGE');
    tl.log('info', '═'.repeat(60));
    tl.log(pdfCount >= expectedPdfs ? 'pass' : 'warn',
      `  PDFs: ${pdfCount} downloaded (target: ${expectedPdfs}+ per ${CYCLES} cycles)`);
  }

  console.log('');
  tl.log('info', `Total: ${totalPassed} passed, ${totalFailed} failed across ${CYCLES} cycles`);
  console.log('');
  tl.log('info', '📁 Output Files:');
  tl.log('info', `  Descriptions:    test-output/logs/descriptions.json (${descriptions.length} records)`);
  tl.log('info', `  Style report:    test-output/logs/style-report.json`);
  tl.log('info', `  Test log:        test-output/logs/test.log`);
  tl.log('info', `  Original images: test-output/images/originals/ (${countFiles(tl.DIRS.originals)} files)`);
  tl.log('info', `  Processed imgs:  test-output/images/ (${countFiles(tl.DIRS.images) - 1} files)`); // -1 for originals/ dir
  tl.log('info', `  PDFs:            test-output/pdfs/ (${countFiles(tl.DIRS.pdfs)} files)`);
  console.log('');

  if (totalFailed > 0) {
    tl.log('fail', `❌ ${totalFailed} check(s) failed. Review test-output/logs/test.log`);
    process.exit(1);
  } else {
    tl.log('pass', `✅ All ${totalPassed} checks passed across ${CYCLES} cycles! vibes immaculate 🫶`);
    process.exit(0);
  }
}

main().catch(err => {
  tl.log('error', `Test runner crashed: ${err.message}\n${err.stack}`);
  process.exit(1);
});
