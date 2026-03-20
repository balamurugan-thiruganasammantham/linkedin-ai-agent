/**
 * Test Logger — writes structured logs, description records,
 * and style analysis reports to /test-output/.
 */
const fs = require('fs');
const path = require('path');

const BASE_DIR = path.join(__dirname, '..', '..', 'test-output');
const DIRS = {
  root: BASE_DIR,
  images: path.join(BASE_DIR, 'images'),
  originals: path.join(BASE_DIR, 'images', 'originals'),
  pdfs: path.join(BASE_DIR, 'pdfs'),
  logs: path.join(BASE_DIR, 'logs'),
};

const LOG_FILE = path.join(DIRS.logs, 'test.log');
const DESCRIPTIONS_FILE = path.join(DIRS.logs, 'descriptions.json');
const STYLE_REPORT_FILE = path.join(DIRS.logs, 'style-report.json');

function ensureDirs() {
  for (const dir of Object.values(DIRS)) {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  }
}

function timestamp() {
  return new Date().toISOString();
}

/** Append a line to test.log */
function log(level, message) {
  ensureDirs();
  const line = `${timestamp()} [${level.toUpperCase()}] ${message}\n`;
  fs.appendFileSync(LOG_FILE, line);
  const color = { info: '\x1b[36m', warn: '\x1b[33m', error: '\x1b[31m', pass: '\x1b[32m', fail: '\x1b[31m' };
  const c = color[level] || '';
  process.stdout.write(`${c}${line}\x1b[0m`);
}

/** Load existing descriptions array from disk */
function loadDescriptions() {
  try {
    if (fs.existsSync(DESCRIPTIONS_FILE)) {
      return JSON.parse(fs.readFileSync(DESCRIPTIONS_FILE, 'utf-8'));
    }
  } catch { /* fresh start */ }
  return [];
}

/** Save a new description record and persist to disk */
function saveDescription(record) {
  ensureDirs();
  const descriptions = loadDescriptions();
  descriptions.push(record);
  fs.writeFileSync(DESCRIPTIONS_FILE, JSON.stringify(descriptions, null, 2));
  return descriptions;
}

/** Load existing style reports */
function loadStyleReport() {
  try {
    if (fs.existsSync(STYLE_REPORT_FILE)) {
      return JSON.parse(fs.readFileSync(STYLE_REPORT_FILE, 'utf-8'));
    }
  } catch { /* fresh start */ }
  return { cycles: [], summary: null };
}

/** Save a style analysis entry and update aggregate summary */
function saveStyleReport(cycleNum, styleScores, postText) {
  ensureDirs();
  const report = loadStyleReport();

  report.cycles.push({
    cycle: cycleNum,
    timestamp: timestamp(),
    grade: styleScores.grade,
    totalScore: styleScores.totalScore,
    maxScore: styleScores.maxScore,
    emojiCount: styleScores.emojiCount,
    slangCount: styleScores.slangCount,
    slangUsed: styleScores.slangUsed,
    humorCount: styleScores.humorCount,
    adviceCount: styleScores.adviceCount,
    corporateCount: styleScores.corporateCount,
    hashtagCount: styleScores.hashtagCount,
    charCount: postText.length,
    wordCount: postText.split(/\s+/).filter(Boolean).length,
  });

  // Compute aggregate summary
  const cycles = report.cycles;
  const avg = (key) => +(cycles.reduce((s, c) => s + c[key], 0) / cycles.length).toFixed(1);
  report.summary = {
    totalCycles: cycles.length,
    avgScore: avg('totalScore'),
    avgEmojis: avg('emojiCount'),
    avgSlang: avg('slangCount'),
    avgHumor: avg('humorCount'),
    avgAdvice: avg('adviceCount'),
    avgCorporate: avg('corporateCount'),
    gradeDistribution: cycles.reduce((d, c) => { d[c.grade] = (d[c.grade] || 0) + 1; return d; }, {}),
    allSlangUsed: [...new Set(cycles.flatMap(c => c.slangUsed || []))],
  };

  fs.writeFileSync(STYLE_REPORT_FILE, JSON.stringify(report, null, 2));
  return report;
}

/** Copy a media file into the test-output folder with a readable name */
function archiveMedia(srcPath, topic, type) {
  if (!srcPath || !fs.existsSync(srcPath)) return null;

  ensureDirs();
  const slug = topic
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .substring(0, 60);
  const ts = Date.now();

  if (type === 'original') {
    // Preserve original extension
    const srcExt = path.extname(srcPath) || '.jpg';
    const destName = `${slug}-${ts}${srcExt}`;
    const destPath = path.join(DIRS.originals, destName);
    fs.copyFileSync(srcPath, destPath);
    return destPath;
  }

  const ext = type === 'image' ? '.jpg' : '.pdf';
  const destDir = type === 'image' ? DIRS.images : DIRS.pdfs;
  const destName = `${slug}-${ts}${ext}`;
  const destPath = path.join(destDir, destName);
  fs.copyFileSync(srcPath, destPath);
  return destPath;
}

/** Clear test-output directory for a fresh run */
function clearOutputs() {
  if (fs.existsSync(BASE_DIR)) {
    fs.rmSync(BASE_DIR, { recursive: true, force: true });
  }
  ensureDirs();
}

module.exports = {
  DIRS,
  log,
  loadDescriptions,
  saveDescription,
  loadStyleReport,
  saveStyleReport,
  archiveMedia,
  clearOutputs,
  ensureDirs,
};
