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

// ─── Content Filters ────────────────────────────────────────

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

const VIRAL_KEYWORDS = [
  'billion', 'million', 'raises', 'acquired', 'ipo', 'record', 'first-ever',
  'game-changer', 'disrupts', 'beats', 'outperforms', 'surpasses', 'fastest',
  'biggest', 'world\'s', 'revolutionary', 'just dropped', 'breaking',
];

// ─── Freshness & Viral Scoring ──────────────────────────────

const MAX_AGE_HOURS = parseInt(process.env.MAX_CONTENT_AGE_HOURS || '72', 10);

function getArticleAgeHours(article) {
  if (!article.publishedAt) return null;
  const pubTime = new Date(article.publishedAt).getTime();
  if (isNaN(pubTime)) return null;
  return (Date.now() - pubTime) / (1000 * 60 * 60);
}

function scoreArticle(article) {
  const text = `${article.title} ${article.summary || ''}`.toLowerCase();

  let score = 0;

  // Negative keyword penalty
  for (const keyword of NEGATIVE_KEYWORDS) {
    if (text.includes(keyword)) score -= 5;
  }

  // Positive keyword bonus
  for (const keyword of POSITIVE_KEYWORDS) {
    if (text.includes(keyword)) score += 2;
  }

  // Viral keyword bonus (high engagement signal)
  for (const keyword of VIRAL_KEYWORDS) {
    if (text.includes(keyword)) score += 3;
  }

  // Freshness scoring — aggressive recency bias
  const ageHours = getArticleAgeHours(article);
  if (ageHours !== null) {
    if (ageHours < 6) score += 8;        // Published in last 6 hours = huge bonus
    else if (ageHours < 12) score += 6;
    else if (ageHours < 24) score += 4;
    else if (ageHours < 48) score += 2;
    else if (ageHours < 72) score += 1;
    // Beyond MAX_AGE_HOURS gets filtered out entirely (see discoverContent)
  }

  // Bonus for having media (image/PDF signal engagement-worthy content)
  if (article.imageUrl) score += 1;
  if (article.pdfUrl) score += 3; // PDFs are high-value research content

  return score;
}

// ─── RSS Fetching ───────────────────────────────────────────

async function fetchRSSFeeds() {
  const articles = [];

  const feedPromises = config.rssFeeds.map(async (feedUrl) => {
    try {
      const feed = await retry(
        () => rssParser.parseURL(feedUrl),
        { maxAttempts: 2, delayMs: 3000, label: `RSS ${new URL(feedUrl).hostname}` }
      );

      const feedArticles = [];
      for (const item of (feed.items || []).slice(0, 10)) {
        feedArticles.push({
          title: item.title || '',
          url: item.link || '',
          summary: item.contentSnippet || item.content || '',
          source: feed.title || feedUrl,
          publishedAt: item.pubDate || item.isoDate || null,
          imageUrl: item.enclosure?.url || extractImageFromContent(item.content) || null,
          pdfUrl: extractPdfFromContent(item.content, item.link) || null,
        });
      }

      logger.debug(`Fetched ${feedArticles.length} articles from ${new URL(feedUrl).hostname}`);
      return feedArticles;
    } catch (err) {
      logger.warn(`Failed to fetch RSS feed ${feedUrl}: ${err.message}`);
      return [];
    }
  });

  const results = await Promise.all(feedPromises);
  for (const batch of results) {
    articles.push(...batch);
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

function extractPdfFromContent(html, articleUrl) {
  if (!html) return null;
  try {
    const $ = cheerio.load(html);
    // Look for PDF links in RSS content
    let pdfUrl = null;
    $('a[href]').each((_, el) => {
      const href = $(el).attr('href') || '';
      if (href.endsWith('.pdf') || href.includes('/pdf/')) {
        pdfUrl = href;
        return false; // break
      }
    });
    return pdfUrl;
  } catch {
    return null;
  }
}

// ─── Web Scraping ───────────────────────────────────────────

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
            pdfUrl: null,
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

// ─── Article Content Fetching ───────────────────────────────

async function fetchArticleContent(url) {
  try {
    const { data, headers } = await axios.get(url, {
      timeout: 15000,
      headers: { 'User-Agent': 'LinkedInAIAgent/1.0' },
      maxRedirects: 3,
    });

    const contentType = headers['content-type'] || '';

    // Direct PDF link
    if (contentType.includes('application/pdf')) {
      return { text: '', imageUrl: null, pdfUrl: url };
    }

    const $ = cheerio.load(data);

    // Remove noise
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

    text = text.replace(/\s+/g, ' ').substring(0, 5000);

    // Extract first image
    const imageUrl = $('article img, main img, .post-content img').first().attr('src') || null;

    // Extract PDF links from the page
    let pdfUrl = null;
    $('a[href]').each((_, el) => {
      const href = $(el).attr('href') || '';
      if (href.endsWith('.pdf') || href.includes('/pdf/') || href.includes('arxiv.org/pdf')) {
        pdfUrl = href.startsWith('http') ? href : new URL(href, url).href;
        return false;
      }
    });

    return { text, imageUrl, pdfUrl };
  } catch (err) {
    logger.warn(`Failed to fetch article content from ${url}: ${err.message}`);
    return { text: '', imageUrl: null, pdfUrl: null };
  }
}

// ─── Main Discovery ────────────────────────────────────────

async function discoverContent() {
  logger.info('Starting content discovery (RSS + web + trends)...');

  const { discoverTrends } = require('./trends');

  const [rssArticles, scrapedArticles, trendArticles] = await Promise.all([
    fetchRSSFeeds(),
    scrapeWebSites(),
    discoverTrends().catch(err => {
      logger.warn(`Trend discovery failed (non-fatal): ${err.message}`);
      return [];
    }),
  ]);

  const allArticles = [...rssArticles, ...scrapedArticles, ...trendArticles];
  logger.info(`Discovered ${allArticles.length} total articles (${rssArticles.length} RSS, ${scrapedArticles.length} scraped, ${trendArticles.length} trending)`);

  // Filter: not posted, long enough title, and within freshness window
  const candidates = allArticles
    .filter(a => {
      if (store.hasBeenPosted(a.url)) return false;
      if (a.title.length <= 10) return false;

      // Strict freshness: reject articles older than MAX_AGE_HOURS
      const ageHours = getArticleAgeHours(a);
      if (ageHours !== null && ageHours > MAX_AGE_HOURS) {
        return false;
      }

      return true;
    })
    .map(a => ({ ...a, score: scoreArticle(a) }))
    .filter(a => a.score >= 0)
    .sort((a, b) => b.score - a.score);

  const freshCount = candidates.filter(a => {
    const age = getArticleAgeHours(a);
    return age !== null && age < 24;
  }).length;

  logger.info(`${candidates.length} candidates after filtering (${freshCount} from last 24h)`);

  if (candidates.length === 0) {
    logger.warn('No suitable articles found');
    return null;
  }

  const selected = candidates[0];
  const ageStr = (() => {
    const h = getArticleAgeHours(selected);
    if (h === null) return 'unknown age';
    if (h < 1) return `${Math.round(h * 60)}m old`;
    if (h < 24) return `${Math.round(h)}h old`;
    return `${Math.round(h / 24)}d old`;
  })();

  logger.info(`Selected: "${selected.title}" (score: ${selected.score}, ${ageStr}) from ${selected.source}`);

  // Fetch full content
  const content = await fetchArticleContent(selected.url);

  return {
    ...selected,
    fullText: content.text,
    imageUrl: selected.imageUrl || content.imageUrl,
    pdfUrl: selected.pdfUrl || content.pdfUrl,
  };
}

module.exports = { discoverContent, fetchRSSFeeds, scrapeWebSites, scoreArticle, getArticleAgeHours };
