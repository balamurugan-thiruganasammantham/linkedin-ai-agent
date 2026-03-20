const RssParser = require('rss-parser');
const axios = require('axios');
const cheerio = require('cheerio');
const config = require('../../config');
const logger = require('../../utils/logger');
const store = require('../../utils/store');
const retry = require('../../utils/retry');

const rssParser = new RssParser({
  timeout: 15000,
  headers: {
    'User-Agent': 'LinkedInAIAgent/1.0 (RSS Reader)',
  },
});

const NEGATIVE_KEYWORDS = [
  'lawsuit', 'scandal', 'fired', 'layoff', 'controversy', 'hack', 'breach',
  'death', 'killed', 'war', 'attack', 'fraud', 'scam', 'bankrupt', 'crash',
  'shutdown', 'failure', 'accused', 'arrested', 'violation', 'exploit',
];

const POSITIVE_KEYWORDS = [
  'launch', 'release', 'breakthrough', 'innovation', 'partnership', 'funding',
  'growth', 'milestone', 'achievement', 'research', 'discovery', 'improve',
  'advance', 'transform', 'enable', 'empower', 'open-source', 'new',
  'announce', 'introduce', 'develop', 'future', 'opportunity', 'success',
];

function scoreArticle(article) {
  const text = `${article.title} ${article.summary || ''}`.toLowerCase();

  let score = 0;
  for (const keyword of NEGATIVE_KEYWORDS) {
    if (text.includes(keyword)) score -= 3;
  }
  for (const keyword of POSITIVE_KEYWORDS) {
    if (text.includes(keyword)) score += 2;
  }

  // Prefer recent articles
  if (article.publishedAt) {
    const ageHours = (Date.now() - new Date(article.publishedAt).getTime()) / (1000 * 60 * 60);
    if (ageHours < 6) score += 3;
    else if (ageHours < 24) score += 2;
    else if (ageHours < 72) score += 1;
  }

  return score;
}

async function fetchRSSFeeds() {
  const articles = [];

  for (const feedUrl of config.rssFeeds) {
    try {
      const feed = await retry(
        () => rssParser.parseURL(feedUrl),
        { maxAttempts: 2, delayMs: 3000, label: `RSS fetch ${feedUrl}` }
      );

      for (const item of (feed.items || []).slice(0, 10)) {
        articles.push({
          title: item.title || '',
          url: item.link || '',
          summary: item.contentSnippet || item.content || '',
          source: feed.title || feedUrl,
          publishedAt: item.pubDate || item.isoDate || null,
          imageUrl: item.enclosure?.url || extractImageFromContent(item.content) || null,
        });
      }

      logger.debug(`Fetched ${feed.items?.length || 0} articles from ${feedUrl}`);
    } catch (err) {
      logger.warn(`Failed to fetch RSS feed ${feedUrl}: ${err.message}`);
    }
  }

  return articles;
}

function extractImageFromContent(html) {
  if (!html) return null;
  try {
    const $ = cheerio.load(html);
    const img = $('img').first().attr('src');
    return img || null;
  } catch {
    return null;
  }
}

async function scrapeWebSites() {
  const articles = [];

  for (const site of config.scrapeSites) {
    try {
      const { data } = await retry(
        () => axios.get(site.url, {
          timeout: 15000,
          headers: { 'User-Agent': 'LinkedInAIAgent/1.0' },
        }),
        { maxAttempts: 2, delayMs: 3000, label: `Scrape ${site.name}` }
      );

      const $ = cheerio.load(data);
      $(site.selector).each((i, el) => {
        if (i >= 15) return false;
        const title = $(el).text().trim();
        let url = $(el).attr('href') || '';
        if (url && !url.startsWith('http')) {
          url = new URL(url, site.url).href;
        }
        if (title && url) {
          articles.push({
            title,
            url,
            summary: '',
            source: site.name,
            publishedAt: null,
            imageUrl: null,
          });
        }
      });

      logger.debug(`Scraped ${articles.length} articles from ${site.name}`);
    } catch (err) {
      logger.warn(`Failed to scrape ${site.name}: ${err.message}`);
    }
  }

  return articles;
}

async function fetchArticleContent(url) {
  try {
    const { data, headers } = await axios.get(url, {
      timeout: 15000,
      headers: { 'User-Agent': 'LinkedInAIAgent/1.0' },
      maxRedirects: 3,
    });

    const contentType = headers['content-type'] || '';

    // Check for PDF
    if (contentType.includes('application/pdf')) {
      return { text: '', imageUrl: null, pdfUrl: url };
    }

    const $ = cheerio.load(data);

    // Remove scripts, styles, nav, footer
    $('script, style, nav, footer, header, aside, .sidebar, .comments').remove();

    // Extract main content
    const selectors = ['article', '[role="main"]', 'main', '.post-content', '.entry-content', '.article-body'];
    let text = '';
    for (const sel of selectors) {
      const content = $(sel).text().trim();
      if (content && content.length > 200) {
        text = content;
        break;
      }
    }
    if (!text) {
      text = $('body').text().trim();
    }

    // Clean up whitespace
    text = text.replace(/\s+/g, ' ').substring(0, 5000);

    // Extract first image
    const imageUrl = $('article img, main img, .post-content img').first().attr('src') || null;

    return { text, imageUrl, pdfUrl: null };
  } catch (err) {
    logger.warn(`Failed to fetch article content from ${url}: ${err.message}`);
    return { text: '', imageUrl: null, pdfUrl: null };
  }
}

async function discoverContent() {
  logger.info('Starting content discovery...');

  const [rssArticles, scrapedArticles] = await Promise.all([
    fetchRSSFeeds(),
    scrapeWebSites(),
  ]);

  const allArticles = [...rssArticles, ...scrapedArticles];
  logger.info(`Discovered ${allArticles.length} total articles`);

  // Filter out already-posted and negatively scored topics
  const candidates = allArticles
    .filter(a => !store.hasBeenPosted(a.url) && a.title.length > 10)
    .map(a => ({ ...a, score: scoreArticle(a) }))
    .filter(a => a.score >= 0)
    .sort((a, b) => b.score - a.score);

  logger.info(`${candidates.length} candidate articles after filtering`);

  if (candidates.length === 0) {
    logger.warn('No suitable articles found');
    return null;
  }

  const selected = candidates[0];
  logger.info(`Selected article: "${selected.title}" (score: ${selected.score}) from ${selected.source}`);

  // Fetch full content for the selected article
  const content = await fetchArticleContent(selected.url);

  return {
    ...selected,
    fullText: content.text,
    imageUrl: selected.imageUrl || content.imageUrl,
    pdfUrl: content.pdfUrl,
  };
}

module.exports = { discoverContent, fetchRSSFeeds, scrapeWebSites };
