/**
 * Trend Discovery — Autonomous source finder
 *
 * Discovers trending topics beyond configured RSS feeds by
 * scraping aggregators and tracking what's viral right now.
 * Feeds results back to the scraper for content discovery.
 */
const axios = require('axios');
const cheerio = require('cheerio');
const logger = require('../../utils/logger');
const retry = require('../../utils/retry');

// Trending topic aggregators to scan
const TREND_SOURCES = [
  {
    name: 'HN Front Page (top 10)',
    url: 'https://hacker-news.firebaseio.com/v0/topstories.json',
    type: 'hn_api',
  },
  {
    name: 'Product Hunt (today)',
    url: 'https://www.producthunt.com/',
    type: 'web',
    selector: 'a[href*="/posts/"]',
    baseUrl: 'https://www.producthunt.com',
  },
  {
    name: 'GitHub Trending',
    url: 'https://github.com/trending?since=daily&spoken_language_code=en',
    type: 'web',
    selector: 'h2.h3 a',
    baseUrl: 'https://github.com',
  },
];

/**
 * Fetch top trending HN stories via Firebase API.
 * Returns array of { title, url, score } sorted by score.
 */
async function fetchHNTrending(limit = 10) {
  try {
    const { data: ids } = await retry(
      () => axios.get('https://hacker-news.firebaseio.com/v0/topstories.json', { timeout: 10000 }),
      { maxAttempts: 2, delayMs: 2000, label: 'HN trending' }
    );

    const topIds = (ids || []).slice(0, limit);
    const stories = await Promise.all(
      topIds.map(async (id) => {
        try {
          const { data } = await axios.get(
            `https://hacker-news.firebaseio.com/v0/item/${id}.json`,
            { timeout: 5000 }
          );
          return {
            title: data.title || '',
            url: data.url || `https://news.ycombinator.com/item?id=${id}`,
            score: data.score || 0,
            source: 'Hacker News (trending)',
            publishedAt: data.time ? new Date(data.time * 1000).toISOString() : null,
          };
        } catch { return null; }
      })
    );

    const valid = stories.filter(Boolean).filter(s => s.score >= 50);
    logger.debug(`HN trending: ${valid.length} stories with 50+ points`);
    return valid;
  } catch (err) {
    logger.warn(`HN trending fetch failed: ${err.message}`);
    return [];
  }
}

/**
 * Scrape trending repositories from GitHub.
 * Returns array of { title, url, source }.
 */
async function fetchGitHubTrending() {
  try {
    const { data } = await retry(
      () => axios.get('https://github.com/trending?since=daily&spoken_language_code=en', {
        timeout: 15000,
        headers: { 'User-Agent': 'LinkedInAIAgent/1.0' },
      }),
      { maxAttempts: 2, delayMs: 3000, label: 'GitHub trending' }
    );

    const $ = cheerio.load(data);
    const repos = [];

    $('h2.h3 a').each((i, el) => {
      if (i >= 10) return false;
      const href = $(el).attr('href');
      const name = $(el).text().replace(/\s+/g, ' ').trim();
      if (href && name) {
        repos.push({
          title: `${name} — trending on GitHub`,
          url: `https://github.com${href}`,
          source: 'GitHub Trending',
          publishedAt: new Date().toISOString(),
        });
      }
    });

    logger.debug(`GitHub trending: ${repos.length} repos`);
    return repos;
  } catch (err) {
    logger.warn(`GitHub trending failed: ${err.message}`);
    return [];
  }
}

/**
 * Discover all trending topics from multiple sources.
 * Returns combined array of trending articles/topics, scored by virality.
 */
async function discoverTrends() {
  logger.info('Scanning for trending topics...');

  const [hnTrending, ghTrending] = await Promise.all([
    fetchHNTrending(15),
    fetchGitHubTrending(),
  ]);

  // Combine and add virality indicators
  const allTrends = [
    ...hnTrending.map(t => ({
      ...t,
      viralityScore: Math.min(100, Math.round(t.score / 5)),
      trendSource: 'hn',
    })),
    ...ghTrending.map(t => ({
      ...t,
      viralityScore: 40, // GitHub trending is inherently viral
      trendSource: 'github',
      summary: '',
      imageUrl: null,
      pdfUrl: null,
    })),
  ];

  // Sort by virality
  allTrends.sort((a, b) => (b.viralityScore || 0) - (a.viralityScore || 0));

  logger.info(`Trends discovered: ${hnTrending.length} from HN, ${ghTrending.length} from GitHub (${allTrends.length} total)`);

  return allTrends;
}

module.exports = { discoverTrends, fetchHNTrending, fetchGitHubTrending };
