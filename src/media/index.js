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
      // Remove files older than 24 hours
      if (Date.now() - stats.mtimeMs > 24 * 60 * 60 * 1000) {
        fs.unlinkSync(filePath);
        logger.debug(`Cleaned cached file: ${file}`);
      }
    }
  } catch (err) {
    logger.warn(`Cache cleanup failed: ${err.message}`);
  }
}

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
        maxContentLength: 10 * 1024 * 1024, // 10MB limit
      }),
      { maxAttempts: 2, delayMs: 2000, label: 'Image download' }
    );

    const contentType = response.headers['content-type'] || '';
    if (!contentType.includes('image')) {
      logger.debug(`URL is not an image (${contentType}): ${url}`);
      return null;
    }

    // Process image: resize to reasonable dimensions and convert to JPEG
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
        maxContentLength: 50 * 1024 * 1024, // 50MB limit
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

  const media = { imagePath: null, pdfPath: null };

  if (article.pdfUrl) {
    media.pdfPath = await downloadPDF(article.pdfUrl);
  }

  if (article.imageUrl) {
    media.imagePath = await downloadImage(article.imageUrl);
  }

  if (media.imagePath || media.pdfPath) {
    logger.info(`Media prepared: image=${!!media.imagePath}, pdf=${!!media.pdfPath}`);
  } else {
    logger.info('No media available, will post text-only');
  }

  return media;
}

module.exports = { prepareMedia, downloadImage, downloadPDF };
