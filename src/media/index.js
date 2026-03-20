const axios = require('axios');
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const logger = require('../../utils/logger');
const retry = require('../../utils/retry');

const CACHE_DIR = path.join(__dirname, '..', '..', 'data', 'cache');

function ensureCacheDir() {
  if (!fs.existsSync(CACHE_DIR)) {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
  }
}

function cleanCache() {
  try {
    if (!fs.existsSync(CACHE_DIR)) return;
    const files = fs.readdirSync(CACHE_DIR);
    for (const file of files) {
      const filePath = path.join(CACHE_DIR, file);
      const stats = fs.statSync(filePath);
      if (Date.now() - stats.mtimeMs > 24 * 60 * 60 * 1000) {
        fs.unlinkSync(filePath);
        logger.debug(`Cleaned cached file: ${file}`);
      }
    }
  } catch (err) {
    logger.warn(`Cache cleanup failed: ${err.message}`);
  }
}

/**
 * Detect file extension from content-type header or URL.
 */
function detectImageExt(contentType, url) {
  if (contentType.includes('png')) return '.png';
  if (contentType.includes('gif')) return '.gif';
  if (contentType.includes('webp')) return '.webp';
  if (contentType.includes('svg')) return '.svg';
  if (contentType.includes('bmp')) return '.bmp';
  // Check URL extension as fallback
  const urlExt = (url.split('?')[0].match(/\.(png|gif|webp|svg|bmp|jpe?g)$/i) || [])[0];
  if (urlExt) return urlExt.toLowerCase();
  return '.jpg';
}

/**
 * Download the original image WITHOUT any compression or resizing.
 * Saves the raw bytes exactly as received from the source.
 */
async function downloadOriginalImage(url) {
  if (!url) return null;

  ensureCacheDir();

  try {
    const response = await retry(
      () => axios.get(url, {
        responseType: 'arraybuffer',
        timeout: 30000,
        headers: { 'User-Agent': 'LinkedInAIAgent/1.0' },
        maxContentLength: 20 * 1024 * 1024, // 20MB limit for originals
      }),
      { maxAttempts: 2, delayMs: 2000, label: 'Original image download' }
    );

    const contentType = response.headers['content-type'] || '';
    if (!contentType.includes('image')) {
      logger.debug(`URL is not an image (${contentType}): ${url}`);
      return null;
    }

    const ext = detectImageExt(contentType, url);
    const filename = `original_${Date.now()}${ext}`;
    const filePath = path.join(CACHE_DIR, filename);

    // Save raw bytes — no processing
    fs.writeFileSync(filePath, Buffer.from(response.data));

    const sizeKB = (response.data.byteLength / 1024).toFixed(1);
    logger.info(`Original image saved: ${filename} (${sizeKB} KB, ${contentType})`);
    return filePath;
  } catch (err) {
    logger.warn(`Failed to download original image from ${url}: ${err.message}`);
    return null;
  }
}

/**
 * Download and process image for LinkedIn posting (resized, JPEG).
 * Used in production mode for optimized uploads.
 */
async function downloadImage(url) {
  if (!url) return null;

  ensureCacheDir();

  try {
    const filename = `img_${Date.now()}.jpg`;
    const filePath = path.join(CACHE_DIR, filename);

    const response = await retry(
      () => axios.get(url, {
        responseType: 'arraybuffer',
        timeout: 30000,
        headers: { 'User-Agent': 'LinkedInAIAgent/1.0' },
        maxContentLength: 10 * 1024 * 1024,
      }),
      { maxAttempts: 2, delayMs: 2000, label: 'Image download' }
    );

    const contentType = response.headers['content-type'] || '';
    if (!contentType.includes('image')) {
      logger.debug(`URL is not an image (${contentType}): ${url}`);
      return null;
    }

    await sharp(Buffer.from(response.data))
      .resize(1200, 627, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 85 })
      .toFile(filePath);

    logger.info(`Image downloaded and processed: ${filename}`);
    return filePath;
  } catch (err) {
    logger.warn(`Failed to download image from ${url}: ${err.message}`);
    return null;
  }
}

async function downloadPDF(url) {
  if (!url) return null;

  ensureCacheDir();

  try {
    const filename = `doc_${Date.now()}.pdf`;
    const filePath = path.join(CACHE_DIR, filename);

    const response = await retry(
      () => axios.get(url, {
        responseType: 'arraybuffer',
        timeout: 60000,
        headers: { 'User-Agent': 'LinkedInAIAgent/1.0' },
        maxContentLength: 50 * 1024 * 1024,
      }),
      { maxAttempts: 2, delayMs: 3000, label: 'PDF download' }
    );

    fs.writeFileSync(filePath, Buffer.from(response.data));
    logger.info(`PDF downloaded: ${filename}`);
    return filePath;
  } catch (err) {
    logger.warn(`Failed to download PDF from ${url}: ${err.message}`);
    return null;
  }
}

async function prepareMedia(article) {
  cleanCache();

  const media = { imagePath: null, originalImagePath: null, pdfPath: null };

  // Always try PDF if available
  if (article.pdfUrl) {
    media.pdfPath = await downloadPDF(article.pdfUrl);
  }

  if (article.imageUrl) {
    // Download both original (for archival/testing) and processed (for posting)
    const [processed, original] = await Promise.all([
      downloadImage(article.imageUrl),
      downloadOriginalImage(article.imageUrl),
    ]);
    media.imagePath = processed;
    media.originalImagePath = original;
  }

  if (media.imagePath || media.pdfPath) {
    logger.info(`Media prepared: image=${!!media.imagePath}, original=${!!media.originalImagePath}, pdf=${!!media.pdfPath}`);
  } else {
    logger.info('No media available, will post text-only');
  }

  return media;
}

module.exports = { prepareMedia, downloadImage, downloadOriginalImage, downloadPDF };
